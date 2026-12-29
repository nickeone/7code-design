/**
 * 7code careers page → "Job Application - 7code" response Sheet.
 *
 * The website page (/careers) asks the same questions as the Google Form.
 * Google Forms only accepts CV uploads from signed-in Google users, so the
 * page cannot post to the form directly. This Apps Script web app receives
 * the page's submission, saves the CV in Drive, and writes one row into the
 * SAME response tab the form fills, column by column, matched by header name.
 *
 * Setup (once, signed in as nicu.mardari@7code.ro):
 *   1. Open the response Sheet → Extensions → Apps Script. Paste this file.
 *   2. CV_FOLDER_ID is already set to the form's own CV folder.
 *   3. Deploy → New deployment → Web app.
 *        Execute as: Me.   Who has access: Anyone.
 *   4. Copy the web app URL into CAREERS_ENDPOINT in project/pages.jsx.
 *
 * Live: Apps Script project "7code Careers page to Job Application Sheet"
 * (nicu.mardari@7code.ro), web app deployment version 3 (29 Dec 2026, adds "Consent to share CV").
 * To change it: edit there, then Deploy → Manage deployments → edit →
 * New version (keeps the same URL).
 */
const SHEET_ID = "1V_kmsCAvI0-XqkF3626HI_9m1o3l4BKUK1lQQIRdUpE";
const SHEET_NAME = "Form Responses 1";
const CV_FOLDER_ID = "1qIBwmXTNg3wkM45t6JRuDaGShs6B46VGnvC7w8G1gFAhocJpYFGiIT3t62gsxcZf63dxFKET"; // "Upload you CV (File responses)", same folder the Google Form uses
const MAX_CV_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

// Sheet header (start of the text, case-insensitive) → payload field.
const COLUMNS = [
  ["Email Address", "email"],
  ["Full Name", "name"],
  ["Phone (with country code)", "phone"],
  ["Location (city, country)", "location"],
  ["LinkedIn profile URL", "linkedin"],
  ["Which role are you applying for?", "role"],
  ["Key technologies", "tech"],
  ["English level", "english"],
  ["Notice period before starting the collaboration", "noticeStart"],
  ["Notice period before interview", "noticeInterview"],
  ["What is the desired form of collaboration", "collab"],
  ["Upload you", "cvUrl"],
  ["Expected salary", "salary"],
  ["Consent to share CV", "consentShare"], // "Yes" when the box on /careers was ticked
];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json({ ok: true }); // honeypot: bots fill hidden field
    const required = ["email", "name", "phone", "location", "linkedin", "role", "tech", "english", "noticeStart", "noticeInterview", "collab", "salary", "cvData"];
    for (const k of required) if (!String(d[k] || "").trim()) return json({ ok: false, error: "Missing field: " + k });

    const bytes = Utilities.base64Decode(d.cvData);
    if (bytes.length > MAX_CV_BYTES) return json({ ok: false, error: "CV is larger than 10 MB." });
    const type = ALLOWED_TYPES.indexOf(d.cvType) >= 0 ? d.cvType : "application/pdf";
    const safeName = String(d.cvName || "cv.pdf").replace(/[\\/:*?"<>|]/g, "_");
    const blob = Utilities.newBlob(bytes, type, d.name.trim() + " - " + safeName);
    const folder = CV_FOLDER_ID ? DriveApp.getFolderById(CV_FOLDER_ID) : DriveApp.getRootFolder();
    const file = folder.createFile(blob);
    d.cvUrl = "https://drive.google.com/open?id=" + file.getId();

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
      const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim().toLowerCase());
      const row = headers.map(() => "");
      const ts = headers.indexOf("timestamp");
      if (ts >= 0) row[ts] = new Date();
      COLUMNS.forEach(([title, key]) => {
        const i = headers.findIndex(h => h.indexOf(title.toLowerCase()) === 0);
        if (i >= 0) row[i] = asText(d[key]);
      });
      sh.appendRow(row);
    } finally {
      lock.releaseLock();
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: "Server error. Please try again or email office@7code.ro." });
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Leading apostrophe keeps every answer as plain text in Sheets:
// "+40 7..." or "0757..." stay intact and formulas (=, +, -, @) never run.
function asText(v) {
  const s = String(v || "").trim();
  return s ? "'" + s : "";
}
