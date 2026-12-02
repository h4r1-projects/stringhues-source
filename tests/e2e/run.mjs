// node tests/e2e/run.mjs (after npm run sync or copying tuner.html to www/index.html): run e2e.js against the real app in headless Chrome (no phone). Mic and native-plugin checks that need a device are expected to differ.
import { spawn } from 'node:child_process'; import { readFileSync } from 'node:fs';
const url = new URL("../../www/index.html", import.meta.url).href;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9335', `--user-data-dir=${process.env.TMPDIR || '/tmp'}/stringhues-e2e`, '--allow-file-access-from-files', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9335/json')).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}; ws.onmessage = e => { const m = JSON.parse(e.data); wait[m.id]?.(m.result); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url }); await sleep(1500);
await send('Runtime.evaluate', { expression: "localStorage.clear();localStorage.setItem('tunerrific', JSON.stringify({onboarded:true,inst:'Guitar'}));localStorage.setItem('tunerrific-room', JSON.stringify({v:1,intro:true,goalAsked:true,walked:true}))" });
await send('Page.navigate', { url }); await sleep(1800);
const r = await send('Runtime.evaluate', { expression: readFileSync(new URL('e2e.js', import.meta.url), 'utf8'), awaitPromise: true, returnByValue: true });
console.log(r.exceptionDetails ? 'ERROR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) : r.result.value);
chrome.kill(); process.exit(0);
