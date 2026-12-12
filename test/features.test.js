'use strict';
// اختبارات: الكود والعنوان، المجلدات، الاتصال اليدوي، الإعدادات، الحافظة
const assert = require('assert');
const fs = require('fs'); const os = require('os'); const path = require('path'); const crypto = require('crypto');
const { execFileSync } = require('child_process');
const A = require('../src/pairing');
const { Engine } = require('../src/engine');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'barq-feat-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (m) => console.log('  ✓', m);

(async () => {
  console.log('\n[1] كود الاتصال');
  for (const ip of ['192.168.1.23', '10.0.0.1', '172.16.254.9', '192.168.137.1', '255.255.255.255', '0.0.0.0']) {
    const c = A.encodeAddress(ip); assert.match(c, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/); assert.strictEqual(A.decodeCode(c), ip);
    assert.strictEqual(A.decodeCode(c.toLowerCase().replace('-', ' ')), ip, 'حروف صغيرة ومسافات');
  }
  const good = A.encodeAddress('192.168.1.23');
  const typo = good.slice(0, 2) + (good[2] === 'A' ? 'B' : 'A') + good.slice(3);
  assert.strictEqual(A.decodeCode(typo), null); assert.strictEqual(A.decodeCode('1234'), null);
  assert.deepStrictEqual(A.parseTarget('192.168.1.5'), { host: '192.168.1.5', port: 8990 });
  assert.deepStrictEqual(A.parseTarget('192.168.1.5:9000'), { host: '192.168.1.5', port: 9000 });
  assert.deepStrictEqual(A.parseTarget(good), { host: '192.168.1.23', port: 8990 });
  assert.strictEqual(A.parseTarget('999.1.1.1'), null); assert.strictEqual(A.parseTarget('كلام'), null);
  const uri = A.buildPairUri({ id: 'abc123', addresses: ['192.168.1.10', '192.168.137.1'], port: 8990 });
  assert.deepStrictEqual(A.parsePairUri(uri), { id: 'abc123', hosts: ['192.168.1.10', '192.168.137.1'], port: 8990 });
  assert.deepStrictEqual(A.parseTarget(uri), { host: '192.168.1.10', port: 8990 });
  ok(`ترميز/فك 6 عناوين، كشف خطأ الكتابة، IP:port، رابط QR (${uri.length} حرفاً فقط → QR صغير سهل المسح)`);

  console.log('\n[2] إرسال مجلد (ZIP) وحافظة ونقل حقيقي');
  const pc = new Engine({ configDir: path.join(tmp, 'pc'), downloadDir: path.join(tmp, 'pc-dl'), discoveryPort: 51989, transferPort: 51990 });
  const other = new Engine({ configDir: path.join(tmp, 'o'), downloadDir: path.join(tmp, 'o-dl'), discoveryPort: 52989, transferPort: 52990 });
  await pc.start(); await other.start(); other.setName('حاسوب الغرفة'); pc.setName('حاسوب المكتب');
  other.on('offer', (o) => other.respondOffer(o.id, true, false));
  pc.peerBook.seen({ id: other.config.data.id, name: 'حاسوب الغرفة', platform: 'windows', host: '127.0.0.1', port: other.port });
  const dir = path.join(tmp, 'مشروع'); fs.mkdirSync(path.join(dir, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'a.txt'), 'hello'); fs.writeFileSync(path.join(dir, 'sub', 'b.bin'), crypto.randomBytes(2_500_000));
  const phases = []; pc.on('transfer', (t) => phases.push(t.phase));
  await pc.send(other.config.data.id, [dir]);
  await wait(1200);
  assert.ok(phases.includes('preparing'), 'مرحلة التجهيز ظهرت'); assert.strictEqual(pc.t.phase, 'done', JSON.stringify(pc.t));
  const got = other.listReceived().find((f) => f.name === 'مشروع.zip'); assert.ok(got, 'وصل مشروع.zip');
  const listing = execFileSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(",".join(sorted(i.filename for i in z.infolist())))`, got.path]).toString().trim();
  assert.strictEqual(listing, 'مشروع/a.txt,مشروع/sub/b.bin');
  assert.ok(!fs.readdirSync(os.tmpdir()).some((n) => n.startsWith('barq-zip-') && fs.existsSync(path.join(os.tmpdir(), n, 'مشروع.zip'))), 'الملف المؤقت حُذف');
  ok('مجلد بمجلد فرعي وصل كـ"مشروع.zip" صحيح، والمؤقت حُذف');
  pc.dismissTransfer(); other.dismissTransfer();
  await pc.sendText(other.config.data.id, 'رابط مهم: https://example.com\nسطر ثانٍ'); await wait(900);
  const txt = other.listReceived().find((f) => f.name === 'نص من برق.txt');
  assert.ok(txt && fs.readFileSync(txt.path, 'utf8') === 'رابط مهم: https://example.com\nسطر ثانٍ'); ok('إرسال نص الحافظة كملف .txt بمحتوى مطابق');

  console.log('\n[3] الاتصال اليدوي');
  pc.peerBook.map.clear(); // نبدأ بلا أجهزة حقيقية معروفة
  const r1 = await pc.addManual('كلام فارغ'); assert.ok(r1.error); ok('كود خاطئ يعطي رسالة واضحة');
  const r2 = await pc.addManual('127.0.0.1:' + other.port);
  assert.ok(r2.peer && r2.peer.id.startsWith('manual-') && r2.peer.host === '127.0.0.1' && r2.peer.port === other.port, JSON.stringify(r2)); ok('عنوان:منفذ يضيف الجهاز (مثبّتاً)');
  pc.peerBook.ttl = 1; await wait(30); pc.peerBook.prune(); assert.ok(pc.peers().some((p) => p.id.startsWith('manual-')), 'اليدوي لا يسقط'); ok('الجهاز اليدوي لا يسقط بانتهاء المهلة');
  const r3 = await pc.addManual('127.0.0.1:1'); assert.ok(r3.error && /ما رد/.test(r3.error)); ok('جهاز لا يرد → رسالة إرشادية');

  console.log('\n[4] الإعدادات');
  const s0 = pc.getSettings(); assert.strictEqual(s0.keepInTray, true); assert.strictEqual(s0.autoStart, false);
  pc.setSetting('autoStart', 1); pc.setSetting('notifications', 0); assert.strictEqual(pc.getSettings().autoStart, true); assert.strictEqual(pc.getSettings().notifications, false);
  const nd = path.join(tmp, 'مجلد جديد', 'Barq'); pc.setSetting('downloadDir', nd); assert.strictEqual(pc.downloadDir, nd); assert.ok(fs.existsSync(nd));
  assert.throws(() => pc.setSetting('evil', 1)); 
  const reread = new Engine({ configDir: path.join(tmp, 'pc'), downloadDir: path.join(tmp, 'x') }); assert.strictEqual(reread.getSettings().downloadDir, nd); assert.strictEqual(reread.getSettings().autoStart, true);
  pc.config.data.trusted = { t1: 'جوال أحمد', t2: 'جوال سارة' }; assert.strictEqual(pc.trustedList().length, 2); assert.strictEqual(pc.removeTrusted('t1').length, 1);
  ok('حفظ الإعدادات بعد إعادة التشغيل، مجلد استلام جديد، إدارة الموثوقين، رفض مفاتيح غريبة');

  pc.stop(); other.stop(); console.log('\nنجحت اختبارات الميزات'); process.exit(0);
})().catch((e) => { console.error('فشل:', e); process.exit(1); });
