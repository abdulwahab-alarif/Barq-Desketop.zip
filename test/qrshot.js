const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path');
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 600, height: 600, show: true, webPreferences: { sandbox: true } });
  await w.loadFile(path.join(__dirname, 'qrtest.html')); await new Promise((r) => setTimeout(r, 500));
  fs.writeFileSync('/tmp/qr.png', (await w.webContents.capturePage()).toPNG()); app.quit();
});
