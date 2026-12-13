// Where votes are saved.
//   backend: "demo"        -> votes stay on this device, with made-up dots so the
//                             results look busy. For trying the design only.
//   backend: "apps-script" -> votes go to a Google Sheet through the Apps Script
//                             in backend/Code.gs. Paste its web app URL below.
window.VOTE_CONFIG = {
  backend: "demo",
  endpoint: "",          // e.g. "https://script.google.com/macros/s/XXXX/exec"
  pollSeconds: 8,        // how often the results refresh while someone is looking
  content: "content/questions.json"
};
