/**
 * Adds one row to the job search survey spreadsheet.
 *
 * The Cloudflare Worker calls this. Visitors never open it.
 * Setup is in SETUP.md at the top of the project. In short:
 *   1. Paste this file into Extensions → Apps Script on the Google Sheet.
 *   2. Add script properties SHEET_ID and WEBHOOK_SECRET.
 *   3. Run checkSetup.
 *   4. Deploy as a web app: Execute as Me, Who has access: Anyone.
 *
 * The secret stays in Script properties. It is never written into the sheet.
 */

var HEADERS = [
  "Timestamp",
  "Email",
  "Country",
  "Stage",
  "Transcript",
  "Typed answers",
  "Pay answer",
  "First name",
  "Last name",
  "Frustration voice note",
  "Help voice note",
];

var VOICE_FOLDER_NAME = "Survey voice notes";

/**
 * Run this once from the Apps Script editor before you deploy.
 * The log at the bottom should say Ready.
 */
function checkSetup() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty("SHEET_ID");
  var secret = props.getProperty("WEBHOOK_SECRET");
  if (!sheetId) {
    throw new Error("Add a script property named SHEET_ID. It is the long id in the spreadsheet address, between /d/ and /edit.");
  }
  if (!secret || String(secret).length < 16) {
    throw new Error("Add a script property named WEBHOOK_SECRET. Use at least 16 random letters and numbers. You will paste the same value into Cloudflare.");
  }
  var sheet = SpreadsheetApp.openById(sheetId).getSheets()[0];
  ensureHeaders_(sheet);
  var folder = voiceFolder_();
  Logger.log("Voice notes will be saved in the Drive folder \"" + folder.getName() + "\": " + folder.getUrl());
  Logger.log("Ready. Column titles are on the sheet \"" + sheet.getName() + "\". Deploy the web app next.");
}

function doGet() {
  return ContentService
    .createTextOutput("This address receives survey answers. It does not show them.")
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var expected = props.getProperty("WEBHOOK_SECRET") || "";
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
    if (!safeEqual_(String(body.secret || ""), String(expected)) || expected.length < 16) {
      return json_({ ok: false, error: "unauthorized" });
    }

    var sheet = SpreadsheetApp.openById(props.getProperty("SHEET_ID")).getSheets()[0];
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      ensureHeaders_(sheet);
      var values = [
        text_(body.timestamp),
        text_(body.email),
        text_(body.country),
        text_(body.stage),
        text_(body.transcript),
        text_(body.typedAnswers),
        text_(body.payAnswer),
        text_(body.firstName),
        text_(body.lastName),
        saveVoice_(body.frustrationAudio),
        saveVoice_(body.fixAudio),
      ];
      var row = sheet.getLastRow() + 1;
      sheet.getRange(row, 1, 1, values.length).setValues([values]);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: "save_failed" });
  }
}

function ensureHeaders_(sheet) {
  var current = String(sheet.getRange(1, 1).getValue() || "");
  if (current) {
    // Sheets made before a column was added: fill in any missing titles at the end.
    for (var i = 0; i < HEADERS.length; i++) {
      var cell = sheet.getRange(1, i + 1);
      if (!String(cell.getValue() || "")) cell.setValue(HEADERS[i]).setFontWeight("bold");
    }
    return;
  }
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 210);
  sheet.setColumnWidth(5, 420);
  sheet.setColumnWidth(6, 420);
  sheet.getRange("A:K").setWrap(true);
}

// Saves a voice note to the private Drive folder and returns a link to it.
// The file is only visible to the owner of this script.
function saveVoice_(audio) {
  if (!audio || !audio.data) return "";
  try {
    var bytes = Utilities.base64Decode(String(audio.data));
    var mime = /^audio\/[a-z0-9.+-]+$/i.test(String(audio.mimeType || "")) ? String(audio.mimeType) : "audio/webm";
    var name = String(audio.name || "voice note").replace(/[\\\/:*?"<>|]/g, "").slice(0, 120);
    var file = voiceFolder_().createFile(Utilities.newBlob(bytes, mime, name));
    return file.getUrl();
  } catch (err) {
    return "[voice note could not be saved]";
  }
}

function voiceFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("VOICE_FOLDER_ID");
  if (id) {
    try {
      var existing = DriveApp.getFolderById(id);
      if (!existing.isTrashed()) return existing;
    } catch (err) {
      // Folder was deleted or is not reachable: make a new one below.
    }
  }
  var folder = DriveApp.createFolder(VOICE_FOLDER_NAME);
  props.setProperty("VOICE_FOLDER_ID", folder.getId());
  return folder;
}

function text_(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function safeEqual_(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  var mismatch = 0;
  for (var i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
