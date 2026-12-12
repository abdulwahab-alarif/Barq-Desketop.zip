'use strict';
/** قائمة الزر الأيمن في ويندوز: إرسال إلى ← "إرسال عبر برق" (اختصار في مجلد SendTo). */
const fs = require('fs');
const path = require('path');

const NAME = 'إرسال عبر برق.lnk';

function shortcutPath(appData) { return path.join(appData, 'Microsoft', 'Windows', 'SendTo', NAME); }

/** ينشئ الاختصار أو يحدّثه أو يحذفه. يرجع: created | ok | removed | failed | unsupported */
function ensure({ shell, appData, target, enabled }) {
  const p = shortcutPath(appData);
  if (!enabled) { try { fs.unlinkSync(p); return 'removed'; } catch (_) { return 'removed'; } }
  if (!target) return 'unsupported';
  let current = null;
  try { current = shell.readShortcutLink(p).target; } catch (_) { /* غير موجود */ }
  if (current && current.toLowerCase() === target.toLowerCase()) return 'ok';
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const done = shell.writeShortcutLink(p, 'create', {
      target, cwd: path.dirname(target), description: 'إرسال الملفات عبر برق', icon: target, iconIndex: 0
    });
    return done ? 'created' : 'failed';
  } catch (_) { return 'failed'; }
}

/** الملفات الممرَّرة في سطر الأوامر (من SendTo أو سحب ملف على البرنامج). */
function filesFromArgv(argv, isPackaged) {
  return argv.slice(isPackaged ? 1 : 2).filter((a) => a && !a.startsWith('--') && fs.existsSync(a));
}

module.exports = { ensure, shortcutPath, filesFromArgv, NAME };
