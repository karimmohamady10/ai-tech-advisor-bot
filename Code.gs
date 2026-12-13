/**
 * AI Tech Advisor - Telegram bot on Google Apps Script (100% free)
 *
 * Script properties: TG_TOKEN, GEMINI_KEY, SHEET_ID
 * Texts (welcome / text-only / agent instructions) live in the "Config"
 * tab of the spreadsheet: column A = key, column B = value.
 */

var MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];

function props_() { return PropertiesService.getScriptProperties(); }

/** Redacts the webhook secret and the bot token from anything we log. */
function scrub_(v) {
  var out = String(v === undefined || v === null ? '' : v);
  var p = props_();
  var secret = p.getProperty('TG_SECRET');
  var token = p.getProperty('TG_TOKEN');
  if (secret) out = out.split(secret).join('***');
  if (token) out = out.split(token).join('***');
  return out;
}
function out_(s) { return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT); }
function ok_() { return ContentService.createTextOutput('ok'); }

function doGet(e) {
  // Public surface: one static line. No admin actions here, because anything
  // reachable from the outside could hand out the webhook URL (which carries
  // the shared secret) or re-register it. Use installWebhook()/webhookInfo()
  // from the Apps Script editor instead.
  return out_('AI Tech Advisor bot is running.');
}

/**
 * Editor-only. Registers the webhook with Telegram, including the shared
 * secret in the URL. Run it from the Apps Script editor (Run menu), not over
 * HTTP. WEBAPP_URL in Script Properties is optional: it pins the deployment
 * URL when the editor cannot resolve it.
 */
function installWebhook() {
  var p = props_();
  var secret = p.getProperty('TG_SECRET');
  if (!secret) {
    Logger.log('TG_SECRET is not set in Script Properties');
    return;
  }
  var base = p.getProperty('WEBAPP_URL') || ScriptApp.getService().getUrl();
  var url = base + '?s=' + encodeURIComponent(secret);
  Logger.log('registering the webhook (secret length ' + secret.length + ', url length ' + url.length + ')');
  Logger.log('setWebhook: ' + scrub_(tg_('setWebhook', { url: url, drop_pending_updates: true })));
}

/** Editor-only. Logs what Telegram currently has registered. */
function webhookInfo() {
  Logger.log('getWebhookInfo: ' + scrub_(tg_('getWebhookInfo', {})));
}

/** Editor-only. Logs who the token actually belongs to (no secrets). */
function botIdentity() {
  var r = tg_('getMe', {});
  try {
    var b = JSON.parse(r).result || {};
    Logger.log('bot: id=' + b.id + ' is_bot=' + b.is_bot +
      ' first_name=' + b.first_name + ' username=' + b.username);
  } catch (err) {
    Logger.log('getMe failed: ' + scrub_(r));
  }
}

function doPost(e) {
  try {
    if (!fromTelegram_(e)) {
      console.warn('rejected: request did not carry the webhook secret');
      return out_('forbidden');
    }
    var u = JSON.parse(e.postData.contents);
    var m = u.message || u.edited_message;
    if (!m || !m.chat || !m.chat.id) return ok_();
    if (!claim_(u, m)) {
      console.log('duplicate update ' + u.update_id + ' ignored');
      return ok_();
    }
    var chatId = String(m.chat.id);
    var text = (m.text || '').trim();
    console.log('update ' + u.update_id + ' from chat ' + chatId);
    if (text === '/start') { send_(chatId, cfg_('WELCOME')); return ok_(); }
    if (!text) { send_(chatId, cfg_('TEXT_ONLY')); return ok_(); }
    send_(chatId, runAgent_(chatId, text));
  } catch (err) {
    console.error('doPost: ' + err);
  }
  return ok_();
}

/**
 * The web app is published for anyone, so every request must prove it came
 * from Telegram. Apps Script web apps do not receive request headers, so the
 * shared secret travels in the webhook URL that setWebhook registers
 * (.../exec?s=SECRET). Telegram keeps that URL; the secret itself lives only
 * in Script Properties, never in the code or the repo.
 */
function fromTelegram_(e) {
  var secret = props_().getProperty('TG_SECRET');
  if (!secret) return false;
  var q = (e && e.parameter && e.parameter.s) || '';
  if (q === secret) return true;
  var h = (e && e.headers) || {};
  for (var k in h) {
    if (String(k).toLowerCase() === 'x-telegram-bot-api-secret-token') {
      return String(h[k]) === secret;
    }
  }
  return false;
}

/**
 * Telegram retries a webhook update when the first delivery is slow or does
 * not answer 200 in time, so the same update can arrive twice. Claim each
 * update_id (and message_id as a fallback) once, for 6 hours.
 */
function claim_(u, m) {
  var cache = CacheService.getScriptCache();
  var keys = [];
  if (u && u.update_id) keys.push('u' + u.update_id);
  if (m && m.message_id) keys.push('m' + m.chat.id + '_' + m.message_id);
  if (!keys.length) return true;
  var lock = LockService.getScriptLock();
  var locked = false;
  try { locked = lock.tryLock(2000); } catch (e) { locked = false; }
  try {
    for (var i = 0; i < keys.length; i++) {
      if (cache.get(keys[i])) return false;
    }
    for (var j = 0; j < keys.length; j++) cache.put(keys[j], '1', 21600);
    return true;
  } finally {
    if (locked) lock.releaseLock();
  }
}

function tg_(method, payload) {
  var token = props_().getProperty('TG_TOKEN');
  return UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify(payload), muteHttpExceptions: true
  }).getContentText();
}

function send_(chatId, text) {
  var body = String(text || '').slice(0, 3800) || '...';
  return tg_('sendMessage', { chat_id: chatId, text: body });
}

function book_() {
  return SpreadsheetApp.openById(props_().getProperty('SHEET_ID'));
}

function cfg_(key) {
  var sh = book_().getSheetByName('Config');
  if (!sh) return '';
  var v = sh.getDataRange().getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === key) return String(v[i][1] || '');
  return '';
}

function devices_() {
  return book_().getSheetByName('SavedDevices');
}

function getHistory_(chatId) {
  var raw = CacheService.getScriptCache().get('h' + chatId);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch (e) { return []; }
}

function setHistory_(chatId, h) {
  CacheService.getScriptCache().put('h' + chatId, JSON.stringify(h.slice(-8)), 21600);
}

function parseAction_(reply) {
  var t = String(reply || '').trim();
  if (t.charAt(0) !== '{') return null;
  try {
    var j = JSON.parse(t);
    if (j && (j.action === 'save' || j.action === 'list')) return j;
  } catch (e) {}
  return null;
}

function runAgent_(chatId, text) {
  var hist = getHistory_(chatId);
  hist.push({ role: 'user', parts: [{ text: text }] });
  var reply = gemini_(hist);
  var a = parseAction_(reply);
  if (a) reply = (a.action === 'save') ? saveDevice_(chatId, a) : listDevices_(chatId);
  hist.push({ role: 'model', parts: [{ text: reply }] });
  setHistory_(chatId, hist);
  return reply;
}

function gemini_(hist) {
  var key = props_().getProperty('GEMINI_KEY');
  var body = {
    system_instruction: { parts: [{ text: cfg_('INSTRUCTIONS') }] },
    contents: hist,
    generationConfig: { temperature: 0.4, maxOutputTokens: 800 }
  };
  for (var i = 0; i < MODELS.length; i++) {
    var res = UrlFetchApp.fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + MODELS[i] + ':generateContent?key=' + key,
      { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      var j = JSON.parse(res.getContentText());
      var p = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      if (p && p.length) {
        var s = '';
        for (var k = 0; k < p.length; k++) s += (p[k].text || '');
        if (s.trim()) return s.trim();
      }
    }
  }
  return 'Sorry, the assistant is unavailable right now. Try again shortly.';
}

function saveDevice_(chatId, a) {
  var name = String(a.device || '').trim();
  if (!name) return 'Which device should I save?';
  devices_().appendRow([chatId, name, String(a.brand || '').trim(),
    String(a.category || 'Other').trim(), String(a.reason || '').trim(), new Date()]);
  return 'Saved: ' + name;
}

function listDevices_(chatId) {
  var v = devices_().getDataRange().getValues();
  var mine = [];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(chatId) && String(v[i][1] || '').trim()) mine.push(v[i]);
  }
  if (!mine.length) return 'No saved devices yet.';
  var lines = [];
  for (var j = 0; j < mine.length && j < 20; j++) {
    var r = mine[j];
    lines.push((j + 1) + '. ' + r[1] + (r[2] ? ' - ' + r[2] : '') + (r[3] ? ' (' + r[3] + ')' : ''));
  }
  return lines.join('\n');
}

function selfTest() {
  var p = props_();
  Logger.log('TG_TOKEN: ' + !!p.getProperty('TG_TOKEN'));
  Logger.log('GEMINI_KEY: ' + !!p.getProperty('GEMINI_KEY'));
  Logger.log('SHEET_ID: ' + !!p.getProperty('SHEET_ID'));
  Logger.log('webhook: ' + scrub_(tg_('getWebhookInfo', {})));
  Logger.log('gemini: ' + gemini_([{ role: 'user', parts: [{ text: 'Say OK' }] }]));
  Logger.log('TG_SECRET: ' + !!p.getProperty('TG_SECRET'));
  Logger.log('config keys: ' + (cfg_('WELCOME') ? 'WELCOME ok' : 'WELCOME missing'));
}
