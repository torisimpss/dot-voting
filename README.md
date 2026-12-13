# Dot vote: nature and art (prototype)

A prototype for Kerry Lemon QR experiences: full-screen grid questions about nature, art and feeling connected. Each visitor places one coloured dot on each grid, then sees everyone's dots, which refresh live, so they can see where people agree.

Based on the HfG AI Forum dot-voting posters: a question, four statements around a cross, and sticker dots.

Built jointly by Tori Simpson (Studio Simmo) and Harry Hosker for Kerry Lemon Ltd.

## Files

| File | What it is |
|---|---|
| `index.html` | The single page |
| `content/questions.json` | All the words: intro, questions, end screen. Edit this to change questions |
| `assets/vote.js` | The page engine: screens, placing dots, saving, showing results |
| `assets/vote.css` | Styles. Plain for now; not yet on the design system |
| `assets/config.js` | Chooses where votes are saved (demo or Google Sheet) |
| `backend/Code.gs` | The Google Apps Script that saves votes to a Google Sheet |

## Writing questions

Each question in `content/questions.json` has:

- `id`: short, lower case, hyphens only. **Never change an id once it is live**, or its votes are split in two.
- `prompt`: the question, ending in "——" like the posters.
- `top`, `bottom`, `left`, `right`: the four statements. Top and bottom are opposites; left and right are opposites.
- `footer`: optional small line at the bottom.

Add as many questions as you like; each one is its own screen. Text containing `PLACEHOLDER` is hidden on the site. Set `showPlaceholders: true` in `assets/config.js` to show it with a red dashed outline while writing.

`project` at the top separates the data for each QR (e.g. `portal`, `woad`), so one Google Sheet can hold every QR's votes.

## What gets saved

Per dot: time, project, question id, x and y (0 to 1; x = 0 is the left statement, y = 0 is the top statement), sticker colour, and a random anonymous id made on the visitor's phone. No names, emails, locations or IP addresses. If someone votes again on the same question from the same phone, only their latest dot counts.

## Where votes are saved

GitHub Pages only serves files, so it can't receive votes from visitors. Votes need somewhere to go:

- **Demo mode** (the default, `backend: "demo"` in `assets/config.js`): your dots stay on your own phone, mixed with made-up dots so the results look busy. A yellow "Demo data" label shows in the corner. For trying the design only.
- **Google Sheet** (`backend: "apps-script"`): votes go into a Google Sheet in Kerry's Drive through a small Google Apps Script. Free, no new accounts, and Kerry can open the Sheet for her research.

### Connecting the Google Sheet

1. In Kerry's Google Drive (QR Site Admin folder), create a Google Sheet called "QR dot votes".
2. In the Sheet: Extensions, Apps Script. Delete what's there and paste in `backend/Code.gs`. Save.
3. Click Deploy, New deployment, type "Web app". Execute as: **Me**. Who has access: **Anyone**. Click Deploy and allow the permissions.
4. Copy the web app URL (ends in `/exec`).
5. In `assets/config.js`, set `backend: "apps-script"` and paste the URL into `endpoint`.
6. Vote once on the live site and check a row appears in the "votes" tab.

After changing `Code.gs`, use Deploy, Manage deployments, edit, Version: New version, so the URL stays the same.

## Running it locally

The page loads its questions with `fetch`, so open it through a small local server, not by double-clicking:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Accessibility

Visitors can place their dot by tapping, dragging, or with the arrow keys (Shift for bigger steps, Enter to submit). A screen reader hears where their dot sits relative to the four statements. Dots pop in with a short animation, switched off when "reduce motion" is on.

## Known limits of the prototype

- Not yet on the Kerry Lemon QR design system (colours, fonts, components).
- Anyone determined could send fake votes to the Apps Script URL. Fine for a prototype; for a busy public QR we might add rate limits or a different backend.
- "Live" means the results refresh every 8 seconds, not instantly.
- Apps Script has daily quotas; fine for QR-level traffic.
