/* Dot vote prototype.
   Each question is a grid with four statements. A visitor places one dot,
   submits it, then sees everyone's dots (refreshing live).
   Coordinates are saved 0..1: x = 0 is the LEFT statement, y = 0 is the TOP one. */
(function () {
  "use strict";
  var CFG = window.VOTE_CONFIG || { backend: "demo", pollSeconds: 8, content: "content/questions.json" };
  var app = document.getElementById("app");
  var sr = document.getElementById("sr-status");

  // Sticker colours, taken from the dot-voting posters
  var COLOURS = ["#1c1c1e", "#6b4f8a", "#ffffff", "#f5d84a", "#c9a34a", "#f4a640",
                 "#e0533a", "#f6b9bd", "#23605f", "#3f72b5"];
  var LIGHT = { "#ffffff": 1, "#f5d84a": 1, "#f6b9bd": 1 };

  // ---------- small storage helpers (storage can be unavailable) ----------
  function load(key, fallback) { try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function uid() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).toLowerCase(); }

  var DATA, PROJECT;
  var me = load("dv-me", null);
  if (!me) { me = { session: uid(), colour: COLOURS[Math.floor(Math.random() * COLOURS.length)] }; save("dv-me", me); }
  var myVotes = load("dv-votes", {}); // key "project/question" -> {x, y, c}
  var pollTimer = null;

  // ---------- backends ----------
  function seeded(str) { // deterministic made-up dots for demo mode
    var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  var demo = {
    fetch: function (qid) {
      var r = seeded(PROJECT + qid), out = [], n = 38 + Math.floor(r() * 25);
      var cx = .15 + r() * .7, cy = .15 + r() * .7;
      for (var i = 0; i < n; i++) {
        var spread = i % 5 === 0 ? .45 : .17;
        var x = Math.min(.98, Math.max(.02, cx + (r() + r() - 1) * spread));
        var y = Math.min(.98, Math.max(.02, cy + (r() + r() - 1) * spread));
        out.push({ id: "d" + i, x: x, y: y, c: COLOURS[Math.floor(r() * COLOURS.length)] });
      }
      var local = load("dv-demo-" + PROJECT + "-" + qid, []);
      return Promise.resolve(out.concat(local));
    },
    submit: function (v) {
      var key = "dv-demo-" + v.project + "-" + v.question, list = load(key, []);
      list = list.filter(function (d) { return d.id !== v.session; });
      list.push({ id: v.session, x: v.x, y: v.y, c: v.colour }); save(key, list);
      return Promise.resolve();
    }
  };
  var sheet = {
    fetch: function (qid) {
      var url = CFG.endpoint + "?action=votes&project=" + encodeURIComponent(PROJECT) + "&question=" + encodeURIComponent(qid);
      return fetch(url).then(function (r) { return r.json(); }).then(function (j) { return j.votes || []; });
    },
    submit: function (v) {
      // text/plain avoids a CORS preflight, which Apps Script can't answer
      return fetch(CFG.endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(v) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || "Not saved"); });
    }
  };
  var backend = CFG.backend === "apps-script" && CFG.endpoint ? sheet : demo;

  // ---------- helpers ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function isPh(t) { return /PLACEHOLDER/.test(t || ""); }
  function txt(tag, cls, t) { var e = el(tag, cls, (t || "").replace(/ (—+)$/, "\u00a0$1")); if (isPh(t)) { e.classList.add("ph"); if (!CFG.showPlaceholders) e.hidden = true; } return e; }
  function go(hash) { location.hash = hash; }
  function pager(active) {
    var p = el("div", "pager"); p.setAttribute("aria-hidden", "true");
    DATA.questions.forEach(function (_, i) { var d = el("i"); if (i === active) d.className = "on"; p.appendChild(d); });
    return p;
  }
  function dotEl(d, pop, delay) {
    var e = el("div", "dot" + (LIGHT[d.c] ? " light" : "") + (pop ? " pop" : ""));
    e.style.left = d.x * 100 + "%"; e.style.top = d.y * 100 + "%"; e.style.background = d.c;
    if (pop) e.style.animationDelay = delay + "ms";
    return e;
  }
  function describe(q, x, y) {
    var h = x < .45 ? "closer to “" + q.left + "”" : x > .55 ? "closer to “" + q.right + "”" : "in the middle left to right";
    var v = y < .45 ? "closer to “" + q.top + "”" : y > .55 ? "closer to “" + q.bottom + "”" : "in the middle top to bottom";
    return "Your dot is " + v + ", and " + h + ".";
  }

  // ---------- screens ----------
  function intro() {
    var s = el("section", "screen page");
    s.appendChild(txt("p", "eyebrow", DATA.intro.eyebrow));
    s.appendChild(txt("h1", "", DATA.intro.title));
    s.appendChild(txt("p", "", DATA.intro.text));
    s.appendChild(el("p", "small", "Pick your sticker colour:"));
    var pick = el("div", "sticker-pick"); pick.setAttribute("role", "group"); pick.setAttribute("aria-label", "Sticker colour");
    COLOURS.forEach(function (c, i) {
      var b = el("button"); b.type = "button"; b.style.background = c;
      b.setAttribute("aria-label", "Colour " + (i + 1)); b.setAttribute("aria-pressed", String(c === me.colour));
      b.onclick = function () { me.colour = c; save("dv-me", me); [].forEach.call(pick.children, function (x) { x.setAttribute("aria-pressed", "false"); }); b.setAttribute("aria-pressed", "true"); };
      pick.appendChild(b);
    });
    s.appendChild(pick);
    s.appendChild(txt("p", "small", DATA.intro.privacy));
    var start = el("button", "btn", DATA.intro.start); start.onclick = function () { go("#/q/1"); };
    var bar = el("div", "bar"); bar.appendChild(el("span")); bar.appendChild(start);
    s.appendChild(bar);
    return s;
  }

  function end() {
    var s = el("section", "screen page");
    s.appendChild(txt("h1", "", DATA.end.title));
    s.appendChild(txt("p", "", DATA.end.text));
    var list = el("p", "small"); list.textContent = "Look back at the results: ";
    DATA.questions.forEach(function (q, i) {
      var a = el("a", "", String(i + 1)); a.href = "#/q/" + (i + 1); a.style.marginRight = "10px"; a.style.color = "inherit"; list.appendChild(a);
    });
    s.appendChild(list);
    s.appendChild(txt("p", "foot", DATA.end.footer));
    return s;
  }

  function question(i) {
    var q = DATA.questions[i], key = PROJECT + "/" + q.id;
    var mine = myVotes[key] || null, placed = mine ? { x: mine.x, y: mine.y } : null, done = !!mine;
    var s = el("section", "screen");
    s.appendChild(txt("h1", "prompt", q.prompt));

    var board = el("div", "board");
    board.appendChild(txt("p", "lab lab-top", q.top));
    board.appendChild(txt("p", "lab lab-left", q.left));
    var plot = el("div", "plot"); plot.tabIndex = 0; plot.setAttribute("role", "application");
    plot.setAttribute("aria-label", "Voting grid. Tap or use the arrow keys to place your dot. Top: " + q.top + " Bottom: " + q.bottom + " Left: " + q.left + " Right: " + q.right);
    board.appendChild(plot);
    board.appendChild(txt("p", "lab lab-right", q.right));
    board.appendChild(txt("p", "lab lab-bottom", q.bottom));
    s.appendChild(board);

    var bar = el("div", "bar"), status = el("span", "status"), btn = el("button", "btn");
    bar.appendChild(status); bar.appendChild(btn); s.appendChild(bar);
    s.appendChild(pager(i));
    if (q.footer) s.appendChild(txt("p", "foot", q.footer));

    var myDot = null, youTag = null, others = {}, hint = null;
    function drawMine() {
      if (!placed) return;
      if (!myDot) {
        myDot = dotEl({ x: 0, y: 0, c: me.colour }, false); myDot.classList.add("mine", "placing");
        youTag = el("span", "you", "You"); plot.appendChild(myDot); plot.appendChild(youTag);
        if (hint) { hint.remove(); hint = null; }
      }
      myDot.style.left = youTag.style.left = placed.x * 100 + "%";
      myDot.style.top = youTag.style.top = placed.y * 100 + "%";
    }
    function setButton() {
      if (done) {
        var last = i === DATA.questions.length - 1;
        btn.textContent = last ? "Finish" : "Next question"; btn.disabled = false;
        btn.onclick = function () { go(last ? "#/end" : "#/q/" + (i + 2)); };
      } else {
        btn.textContent = "Stick my dot"; btn.disabled = !placed; btn.onclick = submit;
      }
    }
    function showResults(firstTime) {
      plot.classList.add("locked");
      return backend.fetch(q.id).then(function (votes) {
        var n = 0;
        votes.forEach(function (d) {
          if (d.id === me.session || others[d.id]) return; // own dot is drawn separately
          var e = dotEl(d, true, firstTime ? Math.min(n * 22, 1400) : 0);
          plot.insertBefore(e, myDot); others[d.id] = e; n++;
        });
        var total = Object.keys(others).length;
        status.textContent = "You and " + total + " other" + (total === 1 ? "" : "s") + ". Updates live.";
      }).catch(function () { status.textContent = "Couldn't load other dots. Trying again…"; });
    }
    function submit() {
      if (!placed || done) return;
      btn.disabled = true; btn.textContent = "Sticking…";
      var vote = { project: PROJECT, question: q.id, x: +placed.x.toFixed(4), y: +placed.y.toFixed(4), colour: me.colour, session: me.session };
      backend.submit(vote).then(function () {
        done = true; myVotes[key] = { x: vote.x, y: vote.y, c: me.colour }; save("dv-votes", myVotes);
        myDot.classList.remove("placing"); setButton(); sr.textContent = "Your dot is stuck. Showing everyone's dots.";
        showResults(true); poll();
      }).catch(function () { btn.disabled = false; btn.textContent = "Try again"; status.textContent = "That didn't save. Check your connection."; });
    }
    function poll() {
      clearInterval(pollTimer);
      pollTimer = setInterval(function () { if (!document.hidden) showResults(false); }, (CFG.pollSeconds || 8) * 1000);
    }

    // placing by pointer
    function posFrom(ev) {
      var r = plot.getBoundingClientRect();
      return { x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) };
    }
    plot.addEventListener("pointerdown", function (ev) {
      if (done) return; plot.setPointerCapture(ev.pointerId); placed = posFrom(ev); drawMine(); setButton();
    });
    plot.addEventListener("pointermove", function (ev) {
      if (done || !plot.hasPointerCapture(ev.pointerId)) return; placed = posFrom(ev); drawMine();
    });
    plot.addEventListener("pointerup", function () { if (!done && placed) sr.textContent = describe(q, placed.x, placed.y); });
    // placing by keyboard
    plot.addEventListener("keydown", function (ev) {
      if (done) return;
      var step = ev.shiftKey ? .1 : .03, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
      if (ev.key === "Enter" && placed) { submit(); return; }
      if (!d) return; ev.preventDefault();
      if (!placed) placed = { x: .5, y: .5 };
      placed = { x: Math.min(1, Math.max(0, placed.x + d[0])), y: Math.min(1, Math.max(0, placed.y + d[1])) };
      drawMine(); setButton(); sr.textContent = describe(q, placed.x, placed.y);
    });

    if (done) { drawMine(); myDot.classList.remove("placing"); showResults(true); poll(); }
    else { hint = el("div", "hint"); hint.appendChild(el("span", "", "Tap where you are")); plot.appendChild(hint); }
    setButton();
    return s;
  }

  // ---------- routing ----------
  function render() {
    clearInterval(pollTimer);
    var m = location.hash.match(/^#\/q\/(\d+)/), view;
    if (m && DATA.questions[+m[1] - 1]) view = question(+m[1] - 1);
    else if (location.hash === "#/end") view = end();
    else view = intro();
    app.replaceChildren(view);
    var h = view.querySelector("h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }

  fetch(CFG.content).then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; PROJECT = d.project || "prototype";
    if (backend === demo) { var f = el("div", "demo-flag", "Demo data"); document.body.appendChild(f); document.body.classList.add("demo"); }
    window.addEventListener("hashchange", render); render();
  }).catch(function () { app.textContent = "Couldn't load the questions."; });
})();
