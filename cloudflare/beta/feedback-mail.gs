/* Feedback by email. This runs inside the studio's own Google account and can only email that same account, so no address is written here.
   Set up (once): script.google.com > New project > paste this > Project Settings > Script Properties: add KEY = a long random password.
   Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone > Deploy. Then give the address it shows, and the same KEY,
   to the intake as secrets (never in the repository):  wrangler secret put MAIL_URL / MAIL_KEY  -c wrangler.api.jsonc */
function doPost(e) {
  var out = function (ok) { return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON); };
  try {
    var key = PropertiesService.getScriptProperties().getProperty('KEY'), m = JSON.parse(e.postData.contents);
    if (!key || key.length < 20 || m.key !== key) return out(false);
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), name: 'Calamity War feedback', subject: '[Calamity War] ' + m.category + ' · ' + m.version,
      body: m.message + '\n\n--\n' + m.category + ' · ' + m.version + ' · ' + m.place + ' · ' + m.device + '\nSent ' + m.day + ' · No. ' + m.id });
    return out(true);
  } catch (err) { return out(false); }
}
