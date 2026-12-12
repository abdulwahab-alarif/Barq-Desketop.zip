
'use strict';
const { app, BrowserWindow } = require('electron');
const path = require('path'); const fs = require('fs');
app.disableHardwareAcceleration();
fs.mkdirSync('/tmp/shots', { recursive: true });
const peers = [
  { id: 'p1', name: 'Pixel أحمد', platform: 'android', host: '192.168.1.23', port: 8990 },
  { id: 'p2', name: 'حاسوب الغرفة', platform: 'windows', host: '192.168.1.40', port: 8990 }
];
const mk = (w, h, file) => new BrowserWindow({ width: w, height: h, show: true, backgroundColor: '#0C0D10', webPreferences: { preload: path.join(__dirname, 'demo-preload.js'), contextIsolation: true, sandbox: true } });
app.whenReady().then(async () => {
  const win = mk(1060, 720); const errors = [];
  win.webContents.on('console-message', (e, level, msg) => { if (level >= 2) errors.push('main:' + msg); });
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  const js = (c) => win.webContents.executeJavaScript(c); const emit = (ev, p) => win.webContents.send('demo', { ev, payload: p });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (w, n) => { await wait(900); fs.writeFileSync(`/tmp/shots/${n}.png`, (await w.webContents.capturePage()).toPNG()); };
  const click = (sel) => js(`document.querySelector('${sel}').click()`);
  await wait(500); await shot(win, '01-empty-qr');
  await click('[data-act=qr]'); await wait(300); await shot(win, '02-qr-dialog'); await click('[data-act=closeModal]');
  await click('[data-act=settings]'); await wait(300); await shot(win, '03-settings'); await click('[data-act=closeModal]');
  await click('[data-act=manual]'); await wait(300); await shot(win, '04-manual'); await click('[data-act=closeModal]');
  emit('peers', peers); await wait(300); await click('[data-act=selectPeer][data-id=p1]'); await wait(200);
  await click('[data-act=pick]'); await wait(300); await shot(win, '05-queue-folder');
  emit('transfer', { phase: 'preparing', direction: 'send', peerName: 'Pixel أحمد', fileName: 'مشروع التخرج' }); await shot(win, '06-preparing');
  const slow = { phase: 'active', direction: 'send', peerName: 'Pixel أحمد', count: 2, index: 1, fileName: 'فيديو الرحلة.mp4', total: 419960000, done: 120000000, speed: 1_300_000 };
  emit('transfer', slow); await wait(6500); emit('transfer', slow); await shot(win, '07-slow-hint');
  const wq = mk(460, 660); wq.webContents.on('console-message', (e, level, msg) => { if (level >= 2) errors.push('quick:' + msg); });
  await wq.loadFile(path.join(__dirname, '..', 'renderer', 'quick.html')); await wait(600);
  await shot(wq, '08-quick-empty');
  wq.webContents.send('demo', { ev: 'peers', payload: peers }); await shot(wq, '09-quick-pick');
  wq.webContents.send('demo', { ev: 'transfer', payload: { phase: 'active', direction: 'send', peerName: 'Pixel أحمد', count: 3, index: 0, fileName: 'IMG_2041.jpg', total: 93e6, done: 41e6, speed: 28e6 } }); await shot(wq, '10-quick-sending');
  wq.webContents.send('demo', { ev: 'transfer', payload: { phase: 'done', direction: 'send', peerName: 'Pixel أحمد', count: 3, done: 93e6 } }); await shot(wq, '11-quick-done');
  fs.writeFileSync('/tmp/shots/report.json', JSON.stringify({ errors }));
  app.exit(0);
});
