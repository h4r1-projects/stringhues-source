// Microphone refusals and leaving the app, run through the app's own startMic() and visibilitychange handler. Run: npm test
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };
const el = (o = {}) => ({ hidden: false, textContent: '', classList: { add() {}, remove() {} }, querySelector: () => null, ...o });

// Refusals: Android reports a prompt dismissed with Back like a permanent denial, so the first refusal offers
// "Try again" and only a second one sends you to Settings; a granted mic resets the count
{
  const shown = {}, els = { retry: el(), tuner: el({ hidden: true }), dial: el() };
  let allow = false;
  const navigator = { mediaDevices: { getUserMedia: async () => { if (!allow) throw new Error('denied'); return { getTracks: () => [{ stop() {} }] }; } } };
  const cap = { nativePromise: async () => ({ permanentlyDenied: true }), isPluginAvailable: () => true };
  const mic = new Function('navigator', 'cap', '$', 'setColor', 'setDir', 'put', `let stream = null;
    ${grab(/let micToken = [\s\S]*?\nasync function startMic\(\) \{[\s\S]*?\n\}\n/)}
    return { startMic, state: () => ({ micInSettings, micFails }) };`)(navigator, cap, id => els[id], () => {}, () => {}, (id, v) => { shown[id] = v; });
  await mic.startMic();
  assert.equal(els.retry.textContent, 'Try again', 'first refusal should offer Try again, not Settings');
  assert.equal(mic.state().micInSettings, false);
  await mic.startMic();
  assert.equal(els.retry.textContent, 'Open Settings', 'second refusal should send you to Settings');
  allow = true; await mic.startMic();
  assert.equal(mic.state().micFails, 0, 'a granted mic should reset the refusal count');
}

// Leaving the app releases the audio output once the fades end, unless you come straight back
{
  let flushed = 0;
  const run = async comeBack => { let suspended = 0, handler;
    const document = { hidden: true, addEventListener: (_, fn) => { handler = fn; } }, ctx = { suspend: () => { suspended++; } };
    new Function('document', 'ctx', '$', 'stopMic', 'metroStop', 'pipeStop', 'startMic', 'pipeHtml', 'micInSettings', 'flushNotes',
      grab(/document\.addEventListener\('visibilitychange'[\s\S]*?\n\}\);\n/))(document, ctx, () => el(), () => {}, () => {}, () => {}, () => {}, () => '', false, () => flushed++);
    handler();
    if (comeBack) { await new Promise(r => setTimeout(r, 100)); document.hidden = false; handler(); }
    await new Promise(r => setTimeout(r, 500));
    return suspended; };
  assert.equal(await run(false), 1, 'the audio output stays open after leaving the app');
  assert.equal(await run(true), 0, 'audio suspended although the app came straight back');
  assert.equal(flushed, 2, 'a care note waiting to save was not saved when the app went to the background');
}
console.log('mic refusal and background tests pass');
