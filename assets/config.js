// Where votes are saved.
//   backend: "demo"        -> votes stay on this device, with made-up dots so the
//                             results look busy. For trying the design only.
//   backend: "apps-script" -> votes go to a Google Sheet through the Apps Script
//                             in backend/Code.gs. Paste its web app URL below.
window.VOTE_CONFIG = {
  backend: "apps-script",
  // Apps Script attached to the "QR dot votes" Sheet (torimsimpson99@gmail.com)
  endpoint: "https://script.google.com/macros/s/AKfycby_Qrq1jxHiGkTi2PBVMDkH6LoDMRIMrv8PsC4frD7mjgdl0XWtHivTZ47cqxgaab0F/exec",
  pollSeconds: 8,          // how often the results refresh while someone is looking
  showPlaceholders: false, // true shows text marked PLACEHOLDER with a red dashed outline
  content: "content/questions.json"
};
