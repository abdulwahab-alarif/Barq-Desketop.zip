const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path');
app.disableHardwareAcceleration();
const URIS = { short: 'barq://c?v=1&i=ab12cd34ef56ab78&h=192.168.1.10&p=8990', three_ips: 'barq://c?v=1&i=ab12cd34ef56ab78&h=192.168.1.10,192.168.137.1,10.0.0.123&p=8990' };
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 600, height: 600, show: true, webPreferences: { sandbox: true } });
  await w.loadFile(path.join(__dirname, 'qrtest.html'));
  for (const k of Object.keys(URIS)) for (const size of [300, 420]) {
    await w.webContents.executeJavaScript(`document.getElementById('q').innerHTML = BarqQR.render(${JSON.stringify(URIS[k])}, ${size})`);
    await new Promise((r) => setTimeout(r, 250));
    fs.writeFileSync(`/tmp/qrf_${k}_${size}.png`, (await w.webContents.capturePage()).toPNG());
  }
  app.quit();
});
