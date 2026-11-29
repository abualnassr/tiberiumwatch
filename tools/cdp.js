const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const SP = __dirname;
const ROOT = path.dirname(__dirname);
fs.mkdirSync(path.join(SP, 'shots'), { recursive: true });

const args = process.argv.slice(2);
const hash = args.shift() || '';
let size = '1280,800';
if (/^\d+,\d+$/.test(args[0])) size = args.shift();
const port = 9300 + Math.floor(Math.random() * 500);
const prof = path.join(os.tmpdir(), 'tw-chrome-' + port);

const chrome = spawn(process.env.CHROME || '/usr/bin/google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
  '--force-device-scale-factor=' + (process.env.DPR || 1),
  '--window-size=' + size,
  '--remote-debugging-port=' + port,
  '--user-data-dir=' + prof,
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let ws = null;
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(150);
    try {
      const r = await fetch('http://127.0.0.1:' + port + '/json');
      const j = await r.json();
      const pg = j.find(t => t.type === 'page');
      if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl);
    } catch (e) {}
  }
  if (!ws) { console.error('Failed to connect to Chrome'); process.exit(1); }
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0;
  const pend = new Map();
  let hadErr = false;
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.consoleAPICalled') {
      console.log('[console.' + m.params.type + ']', m.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' ').slice(0, 600));
    } else if (m.method === 'Runtime.exceptionThrown') {
      hadErr = true;
      const d = m.params.exceptionDetails;
      console.log('[EXCEPTION]', (d.exception && d.exception.description || d.text).slice(0, 900), 'line', d.lineNumber);
    }
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  const [vw, vh] = size.split(',').map(Number), dsf = +(process.env.DPR || 1), mobile = !!process.env.MOBILE;
  if (mobile) {
    await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: dsf, mobile: true, screenOrientation: { type: vw > vh ? 'landscapePrimary' : 'portraitPrimary', angle: vw > vh ? 90 : 0 } });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }
  const baseUrl = process.env.BASE_URL || ('file://' + ROOT + '/index.html');
  await send('Page.navigate', { url: baseUrl + '#' + hash });
  await sleep(800);
  for (const op of args) {
    const idx = op.indexOf(':');
    const k = op.slice(0, idx), v = op.slice(idx + 1);
    if (k === 'wait') await sleep(+v);
    else if (k === 'shot') {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const out = path.join(SP, 'shots', v + '.png');
      fs.writeFileSync(out, Buffer.from(r.result.data, 'base64'));
      console.log('shot', out);
    } else if (k === 'eval') {
      const r = await send('Runtime.evaluate', { expression: v, returnByValue: true, awaitPromise: true });
      const val = r.result.result.value !== undefined ? r.result.result.value : (r.result.exceptionDetails ? r.result.exceptionDetails.exception.description : r.result.result.description);
      console.log('eval>', String(JSON.stringify(val)).slice(0, 1200));
    }
  }
  ws.close(); chrome.kill(); await sleep(200);
  try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {}
  process.exit(hadErr ? 1 : 0);
})();
