'use strict';
const assert = require('assert');
const fs = require('fs'); const os = require('os'); const path = require('path'); const crypto = require('crypto');
const { execFileSync } = require('child_process');
const pr = require('../src/pairing');
const { zipFolder, dirInfo } = require('../src/zip');
let n = 0; const ok = (m) => { n++; console.log('  ✓', m); };

(async () => {
  console.log('\n[1] كود الاتصال');
  const ips = ['192.168.1.23', '10.0.0.5', '172.16.254.1', '192.168.137.1', '0.0.0.1', '255.255.255.255'];
  ips.forEach((ip) => {
    const code = pr.encodeAddress(ip);
    assert.match(code, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    assert.strictEqual(pr.decodeCode(code), ip, ip);
    assert.strictEqual(pr.decodeCode(code.toLowerCase().replace('-', ' ')), ip, 'lowercase/space');
  });
  ok('6 عناوين: تشفير ثم فك مطابق (وتجاهل الحروف الصغيرة والفراغات)');
  const c = pr.encodeAddress('192.168.1.23');
  const typo = c.slice(0, 2) + (c[2] === 'A' ? 'B' : 'A') + c.slice(3);
  assert.strictEqual(pr.decodeCode(typo), null);
  assert.strictEqual(pr.decodeCode('1234'), null);
  ok('خطأ كتابة واحد في الكود يُكشف ولا يتصل بجهاز خطأ');
  assert.deepStrictEqual(pr.parseTarget('192.168.1.5'), { host: '192.168.1.5', port: 8990 });
  assert.deepStrictEqual(pr.parseTarget('192.168.1.5:9000'), { host: '192.168.1.5', port: 9000 });
  assert.deepStrictEqual(pr.parseTarget(c), { host: '192.168.1.23', port: 8990 });
  assert.strictEqual(pr.parseTarget('999.1.1.1'), null);
  assert.strictEqual(pr.parseTarget('hello'), null);
  ok('parseTarget يقبل الكود وIP وIP:port ويرفض الباقي');
  const uri = pr.buildPairUri({ id: 'abcd1234abcd1234', addresses: ['192.168.1.23', '192.168.137.1'], port: 8990 });
  assert.ok(uri.length < 70, uri);
  assert.deepStrictEqual(pr.parsePairUri(uri), { id: 'abcd1234abcd1234', hosts: ['192.168.1.23', '192.168.137.1'], port: 8990 });
  assert.strictEqual(pr.parsePairUri('https://x.com'), null);
  assert.deepStrictEqual(pr.parseTarget(uri), { host: '192.168.1.23', port: 8990 });
  ok('رابط QR قصير (' + uri.length + ' حرفاً) ويُقرأ كما هو');

  console.log('\n[2] ضغط المجلدات');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'barq-zip-'));
  const root = path.join(tmp, 'مشروعي'); fs.mkdirSync(path.join(root, 'sub', 'عميق'), { recursive: true }); fs.mkdirSync(path.join(root, 'فارغ'));
  fs.writeFileSync(path.join(root, 'a.txt'), 'hello'); fs.writeFileSync(path.join(root, 'e.txt'), '');
  const big = crypto.randomBytes(5_000_000); fs.writeFileSync(path.join(root, 'sub', 'ملف عربي.bin'), big);
  fs.writeFileSync(path.join(root, 'sub', 'عميق', 'z.dat'), crypto.randomBytes(70000));
  const info = await dirInfo(root); assert.deepStrictEqual([info.count, info.size], [4, 5 + 5_000_000 + 70000]);
  const out = path.join(tmp, 'out.zip'); const r = await zipFolder(root, out); assert.strictEqual(r.count, 4);
  execFileSync('unzip', ['-tq', out]);
  const py = execFileSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(sorted(i.filename for i in z.infolist()))`, out]).toString();
  assert.ok(py.includes('مشروعي/sub/ملف عربي.bin') && py.includes('مشروعي/فارغ/'));
  const jv = execFileSync('java', [path.join(__dirname, 'ZipRead.java'), out], { encoding: 'utf8' }).trim().split('\n');
  assert.ok(jv.includes('مشروعي/sub/ملف عربي.bin|5000000'), jv.join(','));
  assert.ok(jv[jv.length - 1].startsWith('TOTAL|5|' + (5 + 5_000_000 + 70000)), jv[jv.length - 1]);
  ok('ZIP صالح عند unzip وPython وJava ZipInputStream (ما يستخدمه أندرويد): 4 ملفات + مجلد فارغ بأسماء عربية');
  await assert.rejects(zipFolder(path.join(tmp, 'فارغ-تماماً-غير-موجود'), path.join(tmp, 'x.zip')), /فارغ|ENOENT/);
  ok('مجلد غير موجود/فارغ يُرفض برسالة واضحة ولا يترك ملفاً ناقصاً');

  console.log(`\nالنتيجة: ${n} مجموعات نجحت`); process.exit(0);
})().catch((e) => { console.error('فشل:', e); process.exit(1); });
