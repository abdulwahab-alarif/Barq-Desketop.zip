'use strict';
// واجهة تجريبية بدل المحرك الحقيقي، لتصوير كل حالات الواجهة
const { contextBridge, ipcRenderer } = require('electron');
const cbs = {};
const on = (ev, cb) => { cbs[ev] = cb; };
ipcRenderer.on('demo', (_e, m) => { if (cbs[m.ev]) cbs[m.ev](m.payload); });
const peers = [
  { id: 'p1', name: 'Pixel أحمد', platform: 'android', host: '192.168.1.23', port: 8990 },
  { id: 'p2', name: 'Galaxy سارة', platform: 'android', host: '192.168.1.40', port: 8990 }
];
const folder = { path: 'C:\\a\\مشروع التخرج', name: 'مشروع التخرج', size: 85_000_000, isDir: true, count: 214 };
const files = [
  { path: 'C:\\a\\تقرير المشروع.pdf', name: 'تقرير المشروع.pdf', size: 4_820_000 },
  { path: 'C:\\a\\IMG_2041.jpg', name: 'IMG_2041.jpg', size: 3_140_000 },
  { path: 'C:\\a\\فيديو الرحلة.mp4', name: 'فيديو الرحلة.mp4', size: 412_000_000 }
];
const received = [
  { name: 'WhatsApp 2.24.apk', path: 'C:\\d\\WhatsApp.apk', size: 62_000_000, mtime: Date.now() - 3600e3 },
  { name: 'صورة العائلة.jpg', path: 'C:\\d\\f.jpg', size: 2_900_000, mtime: Date.now() - 86400e3 },
  { name: 'محاضرة 3.mp4', path: 'C:\\d\\m.mp4', size: 188_000_000, mtime: Date.now() - 3 * 86400e3 }
];
const settings = { downloadDir: 'C:\\Users\\Ahmed\\Downloads\\Barq', autoStart: false, keepInTray: true, notifications: true, sendTo: true };
const pairUri = 'barq://c?v=1&i=ab12cd34ef56ab78&h=192.168.1.10,192.168.137.1&p=8990';
contextBridge.exposeInMainWorld('barq', {
  pairInfo: async () => ({ id: 's', name: 'حاسوب المكتب', port: 8990, addresses: ['192.168.1.10'], uri: pairUri, code: '7K3P-9XQ2' }),
  getSettings: async () => ({ settings: settings, trusted: [{ id: 't1', name: 'Pixel أحمد' }, { id: 't2', name: 'Galaxy سارة' }], version: '1.1.0', sendToSupported: true, pair: { code: '7K3P-9XQ2', uri: pairUri } }),
  setSetting: async (k, v) => { settings[k] = v; return { settings: settings }; }, chooseDir: async () => null, removeTrusted: async () => [{ id: 't2', name: 'Galaxy سارة' }],
  addManual: async () => ({ peer: { id: 'manual-1', name: 'حاسوب الغرفة', platform: 'windows', host: '192.168.1.50', port: 8990 } }),
  pickFolder: async () => [folder], sendClipboard: async () => ({ ok: true }),
  quickInfo: async () => ({ items: [files[0], files[1], folder], total: 93_000_000 }), quickSend: async () => ({ ok: true }), quickClose: async () => {},
  onSettings: () => {}, onQuickFiles: () => {},
  getState: async () => ({ self: { id: 's', name: 'حاسوب المكتب', addresses: ['192.168.1.10'], port: 8990 }, peers: [], transfer: { phase: 'idle' }, offers: [] }),
  refresh: async () => {}, pickFiles: async () => files.concat([folder]), statFiles: async () => files, send: async () => ({ ok: true }),
  cancel: async () => {}, dismissTransfer: async () => {}, setName: async (n) => n, respondOffer: async () => {},
  listReceived: async () => received, openFile: async () => {}, reveal: async () => {}, openFolder: async () => {},
  onPeers: (cb) => on('peers', cb), onSelf: (cb) => on('self', cb), onTransfer: (cb) => on('transfer', cb),
  onOffer: (cb) => on('offer', cb), onOfferClosed: (cb) => on('offer-closed', cb), onReceived: (cb) => on('received', cb)
});
