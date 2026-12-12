'use strict';
/**
 * ضغط مجلد إلى ZIP بلا ضغط (STORED): أسرع ما يمكن، وحجم الناتج معروف قبل الإرسال.
 * يُقرأ كل ملف مرتين (حساب CRC ثم النسخ) كي تكون الترويسات صحيحة فتفتحه كل البرامج (ويندوز، أندرويد، 7-Zip).
 * الحدود: 4 جيجابايت للمجلد كله و65534 عنصراً (بدون Zip64).
 */
const fs = require('fs');
const path = require('path');

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crcUpdate(crc, buf) {
  let c = crc ^ 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

const MAX_ENTRIES = 65534;
const MAX_BYTES = 0xFFFFFFFF - 4 * 1024 * 1024;

async function walk(root, limit = MAX_ENTRIES + 1) {
  const out = [];
  let total = 0;
  async function rec(dir, rel) {
    let items;
    try { items = await fs.promises.readdir(dir, { withFileTypes: true }); } catch (_) { return; }
    if (!items.length && rel) out.push({ rel: rel + '/', dir: true, size: 0, mtime: new Date(), abs: dir });
    for (const it of items) {
      if (out.length > limit) return;
      const abs = path.join(dir, it.name);
      const r = rel ? rel + '/' + it.name : it.name;
      if (it.isDirectory()) await rec(abs, r);
      else if (it.isFile()) {
        try { const st = await fs.promises.stat(abs); out.push({ rel: r, abs, size: st.size, mtime: st.mtime }); total += st.size; } catch (_) { /* غير مقروء */ }
      }
    }
  }
  await rec(root, '');
  return { entries: out, total };
}

/** معلومات سريعة عن مجلد: عدد الملفات والحجم الكلي. */
async function dirInfo(dir) {
  const { entries, total } = await walk(dir);
  return { count: entries.filter((e) => !e.dir).length, size: total, tooBig: entries.length > MAX_ENTRIES || total > MAX_BYTES };
}

function dosDateTime(d) {
  const y = Math.max(1980, d.getFullYear());
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  };
}

function fileCrc(abs) {
  return new Promise((resolve, reject) => {
    let c = 0;
    fs.createReadStream(abs, { highWaterMark: 1 << 20 })
      .on('data', (b) => { c = crcUpdate(c, b); })
      .on('end', () => resolve(c))
      .on('error', reject);
  });
}

/** ينشئ [outPath] من محتوى [dir] (الاسم الأعلى = اسم المجلد). */
async function zipFolder(dir, outPath, { onProgress } = {}) {
  const base = path.basename(dir) || 'folder';
  const { entries, total } = await walk(dir);
  if (entries.length > MAX_ENTRIES) throw new Error('المجلد فيه ملفات كثيرة جداً (أكثر من 65 ألف عنصر)');
  if (total > MAX_BYTES) throw new Error('المجلد أكبر من 4 جيجابايت؛ أرسل ملفاته على دفعات');
  if (!entries.length) throw new Error('المجلد فارغ');

  const out = fs.createWriteStream(outPath, { highWaterMark: 1 << 20 });
  let offset = 0;
  const write = (buf) => new Promise((res, rej) => {
    offset += buf.length;
    out.write(buf, (e) => (e ? rej(e) : res()));
  });
  const central = [];
  let done = 0;
  try {
    for (const e of entries) {
      const name = Buffer.from(base + '/' + e.rel, 'utf8');
      const crc = e.dir ? 0 : await fileCrc(e.abs);
      const { time, date } = dosDateTime(e.mtime);
      const h = Buffer.alloc(30);
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8);
      h.writeUInt16LE(time, 10); h.writeUInt16LE(date, 12); h.writeUInt32LE(crc, 14);
      h.writeUInt32LE(e.size, 18); h.writeUInt32LE(e.size, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
      const localOffset = offset;
      await write(h); await write(name);
      if (!e.dir) {
        let n = 0;
        for await (const chunk of fs.createReadStream(e.abs, { highWaterMark: 1 << 20 })) { n += chunk.length; await write(chunk); }
        if (n !== e.size) throw new Error('تغيّر حجم ملف أثناء الضغط: ' + e.rel);
      }
      central.push({ name, crc, size: e.size, time, date, offset: localOffset, dir: !!e.dir });
      done += e.size;
      if (onProgress) onProgress(done, total);
    }
    const cdStart = offset;
    for (const c of central) {
      const h = Buffer.alloc(46);
      h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(0x0800, 8); h.writeUInt16LE(0, 10);
      h.writeUInt16LE(c.time, 12); h.writeUInt16LE(c.date, 14); h.writeUInt32LE(c.crc, 16);
      h.writeUInt32LE(c.size, 20); h.writeUInt32LE(c.size, 24); h.writeUInt16LE(c.name.length, 28);
      h.writeUInt32LE(c.dir ? 0x10 : 0, 38); h.writeUInt32LE(c.offset, 42);
      await write(h); await write(c.name);
    }
    const cdSize = offset - cdStart;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10);
    end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(cdStart, 16);
    await write(end);
    await new Promise((res, rej) => { out.end((e) => (e ? rej(e) : res())); });
  } catch (err) {
    out.destroy();
    try { fs.unlinkSync(outPath); } catch (_) { /* ignore */ }
    throw err;
  }
  return { count: central.filter((c) => !c.dir).length, size: offset };
}

module.exports = { zipFolder, dirInfo, crcUpdate };
