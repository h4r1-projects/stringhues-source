// Common room: stored records, upgrades, care logs, the practice log, the door and Back. Run: npm test
// Runs the app's own code from tuner.html with only localStorage, toast and the screens stubbed.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };
const INSTRUMENTS = ['Guitar', '12-String', 'Bass', 'Ukulele', 'Violin', 'Cello'];
const records = grab(/const ROOM_KEY = [\s\S]*?\/\/ Room records end/);

function load(store = {}) {
  const calls = { set: [], toast: [] };
  const localStorage = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { calls.set.push(k); store[k] = String(v); } };
  const m = new Function('INSTRUMENTS', 'localStorage', 'toast', `${records}\nlet room = loadRoom();\nreturn { cleanRoom, R, opensDoor, loadRoom, saveRoom: () => saveRoom(), get room() { return room; }, isoDay, ROOM_KEY, dayPart, activeStreak, fireLevel, weekPlayed, rainyDay, SCALES, scaleMarks, makeBackup, readBackup };`)(
    INSTRUMENTS, localStorage, msg => calls.toast.push(msg));
  return { m, store, calls };
}

// A fresh install: valid empty records, the door still to play
{
  const { m } = load();
  const r = m.room;
  assert.equal(r.v, 1); assert.equal(r.intro, false);
  assert.deepEqual([r.journal, r.care, r.tuned].map(x => Object.keys(x).length), [0, 0, 0]);
  for (const gone of ['lists', 'templates', 'setlists', 'fretBest']) assert.equal(gone in r, false, `${gone} was removed`);
}

// Upgrading from 1.0.x: the tuner's own settings key is never read or written by the room
{
  const settings = JSON.stringify({ inst: 'Bass', tuning: 'Drop D', custom: { Guitar: 'D2 A2 D3 G3 B3 E4' }, onboarded: true, a4: 442 });
  const { m, store, calls } = load({ tunerrific: settings });
  m.room.intro = true; m.saveRoom();
  assert.equal(store.tunerrific, settings, 'tuner settings changed');
  assert.deepEqual(calls.set, ['tunerrific-room'], 'room wrote a key other than its own');
}

// Upgrading from the first room build (journal entries without titles): nothing is lost
{
  const old = { v: 1, intro: true, templates: [], lists: [{ id: 'g1', name: 'Friday', items: [{ id: 'i1', text: 'Capo', done: true }] }], setlists: [{ name: 'Set', songs: [{ title: 'Jolene' }] }],
    journal: [{ id: 'j1', date: '2026-09-01', kind: 'goal', inst: 'Violin', text: 'Vibrato', done: true }, { id: 'j2', date: '2026-09-02', kind: 'practice', inst: '', text: 'Scales' }, { id: 'j3', date: '2026-09-03', kind: 'idea', inst: '', text: 'A riff' }],
    care: { Violin: { changes: [{ id: 'c1', date: '2026-08-30', note: 'Dominants' }], checks: ['Wiped'], notes: 'Bridge leans' } }, tuned: { Violin: '2026-09-02' } };
  const { m, store } = load({ 'tunerrific-room': JSON.stringify(old) });
  const r = m.room;
  assert.equal(r.intro, true, 'the door would play again after an upgrade');
  assert.deepEqual(r.journal.map(e => [e.id, e.kind, e.inst, e.text, e.title, e.done]), [['j1', 'goal', 'Violin', 'Vibrato', '', true], ['j2', 'practice', '', 'Scales', '', false], ['j3', 'note', '', 'A riff', '', false]], 'old idea entries keep their text as notes');
  assert.deepEqual(r.care, { Violin: { changes: old.care.Violin.changes, notes: 'Bridge leans' } }, 'the maintenance ticks are dropped, the string records and notes stay'); assert.deepEqual(r.tuned, old.tuned);
  for (const gone of ['lists', 'templates', 'setlists']) assert.equal(gone in r, false);
  m.saveRoom(); assert.deepEqual(load(store).m.room, r, 'save and reload changed the upgraded record');
}

// Upgrading from 1.0.2, which had no room yet: the room starts fresh and the door plays once, then never again
{
  const { m, store } = load({ tunerrific: JSON.stringify({ inst: 'Cello', onboarded: true }) });
  assert.equal(m.opensDoor(m.room, false), true);
  m.room.intro = true; m.saveRoom();
  assert.equal(load(store).m.opensDoor(load(store).m.room, false), false);
}

// A record written by a newer build: fields this build knows are kept, unknown ones don't break loading
{
  const newer = JSON.stringify({ v: 2, intro: true, theme: 'zen', future: { x: 1 }, journal: [{ text: 'Hi', kind: 'setlist', mood: 'good' }] });   // a kind this build no longer has
  const { m, store } = load({ 'tunerrific-room': newer });
  assert.deepEqual([m.room.v, m.room.intro, m.room.journal[0].kind, m.room.journal[0].text], [1, true, 'note', 'Hi']);
  assert.equal('theme' in m.room, false, 'the retired Zen theme setting is dropped');
  assert.equal(store['tunerrific-room-newer'], newer, 'the newer record was not kept whole');
  assert.equal(load({ 'tunerrific-room': JSON.stringify({ v: 1 }) }).store['tunerrific-room-newer'], undefined);
}

// Cleaning is idempotent
{
  const { m } = load();
  const once = m.cleanRoom({ intro: true, journal: [{ id: 'a', text: 'Scales', kind: 'practice', date: '2026-10-01' }], care: { Cello: { notes: 'Peg slips', changes: [] } } });
  assert.deepEqual(m.cleanRoom(JSON.parse(JSON.stringify(once))), once, 'cleaning twice changed the data');
}

// Broken or hostile storage: unreadable JSON is kept aside, bad fields are dropped, sizes are capped
{
  const { m, store } = load({ 'tunerrific-room': '{"lists":[{' });
  assert.equal(m.room.intro, false);
  assert.equal(store['tunerrific-room-unreadable'], '{"lists":[{', 'unreadable data was not kept');
  const r = m.cleanRoom({ intro: 'yes', journal: [{ text: '' }, { text: 'x'.repeat(9000), kind: 'rant', inst: 'Theremin', date: 'soon' }, 7],
    care: { Guitar: { changes: [{ date: '2026-02-30x' }, { date: '2026-02-01', note: 'D’Addario 12s' }], notes: 5 }, Kazoo: { notes: 'hi' } },
    tuned: { Guitar: '2026-01-02', Bass: 'today' } });
  assert.equal(r.intro, false);
  assert.equal(r.journal.length, 1);
  assert.deepEqual([r.journal[0].text.length, r.journal[0].kind, r.journal[0].inst], [4000, 'note', '']);
  assert.deepEqual(Object.keys(r.care), ['Guitar']);
  assert.deepEqual(r.care.Guitar.changes.map(c => c.date), ['2026-02-01']);
  assert.equal(r.care.Guitar.notes, '');
  assert.deepEqual(r.tuned, { Guitar: '2026-01-02' });
  assert.equal(m.cleanRoom({ journal: Array.from({ length: 1500 }, () => ({ text: 'x' })) }).journal.length, 1000);
}

// Care records stay with their instrument, newest first; bad dates and unknown instruments are refused
{
  const { m } = load();
  const { R, room } = m;
  R.addChange(room, 'Violin', '2026-03-01', 'Dominants');
  R.addChange(room, 'Violin', '2026-05-09', '');
  R.addChange(room, 'Guitar', '2026-04-04', '10s');
  assert.deepEqual(room.care.Violin.changes.map(c => c.date), ['2026-05-09', '2026-03-01']);
  assert.deepEqual(room.care.Guitar.changes.map(c => c.note), ['10s']);
  R.addChange(room, 'Violin', '2026-05-09', 'Evening restring'); assert.equal(room.care.Violin.changes[0].note, 'Evening restring', 'a same-day record goes first');
  room.care.Violin.changes.shift();
  assert.equal(R.addChange(room, 'Violin', '9 May', 'x'), null);
  assert.equal(R.addChange(room, 'Kazoo', '2026-05-09', 'x'), null);
  assert.equal(room.care.Violin.changes.length, 2);
}

// Journal: entries are trimmed, newest first, keep their kind and title, and survive a save and reload
{
  const { m, store } = load();
  const { R, room } = m;
  assert.equal(R.addEntry(room, 'goal', 'Guitar', '   '), null);
  R.addEntry(room, 'goal', 'Guitar', ' Clean F barre chord ');
  R.addEntry(room, 'practice', 'Nope', 'Scales and slow arpeggios', ' Friday session ');
  assert.deepEqual(room.journal.map(e => [e.kind, e.inst, e.text, e.title]), [['practice', '', 'Scales and slow arpeggios', 'Friday session'], ['goal', 'Guitar', 'Clean F barre chord', '']]);
  room.journal[1].done = true; m.saveRoom();
  const again = load(store).m.room;
  assert.deepEqual(again.journal.map(e => [e.text, e.done]), [['Scales and slow arpeggios', false], ['Clean F barre chord', true]]);
}

// Storage full: the save fails loudly instead of losing changes silently
{
  const { m, calls } = (() => { const x = load(); return x; })();
  const full = new Function('INSTRUMENTS', 'localStorage', 'toast', `${records}\nlet room = cleanRoom(null);\nreturn () => saveRoom();`)(
    INSTRUMENTS, { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }, msg => calls.toast.push(msg));
  assert.equal(full(), false); assert.match(calls.toast[0], /storage/i);
}

// The window follows the clock: boundaries fall where the light changes
{
  const { m } = load();
  assert.deepEqual([0, 5, 6, 10, 11, 16, 17, 19, 20, 23].map(h => m.dayPart(h)), ['night', 'night', 'morning', 'morning', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
  assert(['morning', 'day', 'dusk', 'night'].includes(m.dayPart()));
}

// The fire burns by how recently you played; the streak counts days in a row; rain is the same for everyone on a date
{
  const { m } = load();
  const r = m.cleanRoom({ tuned: { Guitar: '2026-10-27', Violin: '2026-10-26' }, journal: [{ kind: 'practice', text: 'Scales', date: '2026-10-25' }, { kind: 'idea', text: 'Riff', date: '2026-10-24' }] });
  assert.equal(m.activeStreak(r, '2026-10-27'), 3, 'an idea is not practice; three days played');
  assert.equal(m.activeStreak(r, '2026-10-28'), 3, 'yesterday still counts until today ends');
  assert.equal(m.activeStreak(r, '2026-10-30'), 0);
  assert.deepEqual(['2026-10-27', '2026-10-28', '2026-10-30', '2026-11-03', '2026-12-01'].map(d => m.fireLevel(r, d)), [1.2, 1, .8, .6, .45]);
  assert.equal(m.fireLevel(m.cleanRoom(null), '2026-10-27'), .6, 'a new room starts with a low fire');
  // the weekly goal: distinct days played in the last 7, and meeting it makes the fire roar
  const g = m.cleanRoom({ goalDays: 3, tuned: { Guitar: '2026-10-28', Violin: '2026-10-26' }, journal: [{ id: 'a', kind: 'practice', date: '2026-10-24', text: 'x' }, { id: 'b', kind: 'practice', date: '2026-10-20', text: 'old' }] });
  assert.equal(m.weekPlayed(g, '2026-10-28'), 3, 'days inside the week count, the old one does not');
  assert.equal(m.fireLevel(g, '2026-10-28'), 1.3, 'goal met');
  assert.equal(m.fireLevel({ ...g, goalDays: 4 }, '2026-10-28'), 1.2, 'goal not met');
  assert.equal(m.fireLevel({ ...g, goalDays: 0 }, '2026-10-28'), 1.2, 'no goal set');
  const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)), wet = days.filter(m.rainyDay).length;
  assert(wet > 60 && wet < 160, `rainy days per year: ${wet}`); assert.equal(m.rainyDay('2026-10-27'), m.rainyDay('2026-10-27'));
  assert.equal(m.cleanRoom(null).sound, true, 'fire and rain sounds are on until turned off');
  assert.deepEqual([m.cleanRoom(null).goalDays, m.cleanRoom({ goalDays: 4 }).goalDays, m.cleanRoom({ goalDays: 9 }).goalDays, m.cleanRoom({ goalDays: 2.5 }).goalDays], [0, 4, 0, 0]);
  assert.deepEqual([m.cleanRoom({ remindAt: '07:30' }).remindAt, m.cleanRoom({ remindAt: '25:00' }).remindAt, m.cleanRoom({ remindAt: 7 }).remindAt], ['07:30', '', '']);
  assert.equal(m.cleanRoom({ lastInst: 'Violin' }).lastInst, 'Violin'); assert.equal(m.cleanRoom({ lastInst: 7 }).lastInst, ''); assert.equal(m.cleanRoom({ lite: true }).lite, true); assert.equal(m.cleanRoom({ lite: 1 }).lite, false); assert.equal(m.cleanRoom({ startTuner: true }).startTuner, true); assert.equal(m.cleanRoom({ startTuner: 'yes' }).startTuner, false); assert.equal(m.cleanRoom({ goalAsked: true }).goalAsked, true);
  assert.equal(m.cleanRoom({ sound: false }).sound, false);
}

// Scale positions land on the right frets
{
  const { m } = load();
  const marks = m.scaleMarks([40, 45, 50, 55, 59, 64], 43, m.SCALES['Major pentatonic'], 12);   // G major pentatonic on a guitar
  assert(marks.every(({ s, f }) => [0, 2, 4, 7, 9].includes(((([40, 45, 50, 55, 59, 64][s] + f) - 43) % 12 + 12) % 12)), 'a mark off the scale');
  assert.deepEqual(marks.filter(x => x.s === 0).map(x => x.f), [0, 3, 5, 7, 10, 12], 'low E string, G major pentatonic');
  assert.deepEqual(marks.filter(x => x.root).map(x => [x.s, x.f]).slice(0, 3), [[0, 3], [1, 10], [2, 5]]);
}

// A running practice timer is kept only if it is a real time
{
  const { m } = load();
  assert.equal(m.cleanRoom({ practiceStart: 'soon' }).practiceStart, 0); assert.equal(m.cleanRoom({ practiceStart: 1761000000000 }).practiceStart, 1761000000000);
}

// Backup file: a round trip keeps everything; foreign, newer or tampered files are refused or cleaned before anything is replaced
{
  const { m } = load();
  const { R, room } = m;
  R.addEntry(room, 'goal', 'Violin', 'Vibrato on the A string', 'Vibrato');
  R.addChange(room, 'Violin', '2026-10-01', 'Dominants');
  const settings = { inst: 'Violin', tuning: 'Standard', a4: 442, onboarded: true }, file = m.makeBackup(settings, room);
  const back = m.readBackup(file);
  assert.deepEqual(back.settings, settings);
  assert.deepEqual(back.room, m.cleanRoom(JSON.parse(JSON.stringify(room))), 'the room did not survive the round trip');
  assert.equal(back.saved, new Date().toISOString().slice(0, 10));
  for (const bad of ['not json', '{"app":"Other","v":1}', '[]', 'null']) assert.throws(() => m.readBackup(bad), /isn’t an Emberluth backup/);
  assert.throws(() => m.readBackup(JSON.stringify({ app: 'Emberluth', v: 99 })), /newer Emberluth/);
  const evil = m.readBackup(JSON.stringify({ app: 'Emberluth', v: 1, settings: [1], room: { journal: [{ text: 'x'.repeat(9000), kind: '<script>' }], care: 'nope' } }));
  assert.equal(evil.settings, null, 'settings must be an object');
  assert.deepEqual([evil.room.journal[0].text.length, evil.room.journal[0].kind, Object.keys(evil.room.care).length], [4000, 'note', 0]);
}

// The door: first entry only, never with reduced motion
{
  const { m } = load();
  assert.equal(m.opensDoor({ intro: false }, false), true);
  assert.equal(m.opensDoor({ intro: true }, false), false);
  assert.equal(m.opensDoor({ intro: false }, true), false);
}

// Back walks the screens in order; a double tap doesn't stack a screen twice; leaving the tuner stops the mic
{
  const els = {}, log = [];
  const $ = id => els[id] ||= { hidden: true, children: [], querySelector: () => null };
  const document = { body: { classList: { toggle() {} } } };
  const nav = new Function('document', '$', 'closeSheet', 'stopAmbience', 'stopMic', 'startMic', 'idle', 'scrollTo', 'renderRoom', 'renderGallery', 'renderHub', 'renderTunings', 'renderCare', 'renderGig', 'renderChecklist', 'renderJournal', 'renderSettings', 'renderPractice', 'requestAnimationFrame', 'inst', 'stream',
    `${grab(/const SCREENS = [\s\S]*?\/\/ Navigation end/)}\nreturn { go, back, tab, stack, showScreen };`)(
    document, $, () => log.push('closeSheet'), () => log.push('stopAmbience'), () => log.push('stopMic'), () => log.push('startMic'), () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, 'Guitar', null);
  const visible = () => ['welcome', 'room', 'gallery', 'hub', 'tunings', 'tuner', 'practice', 'care', 'journal', 'settings'].filter(s => !$(s).hidden);
  nav.stack.push('room'); nav.showScreen('room');
  nav.go('hub'); nav.go('hub'); nav.go('tuner');
  assert.deepEqual(nav.stack, ['room', 'hub', 'tuner']); assert.deepEqual(visible(), ['tuner']);
  assert(log.includes('startMic'));
  assert.equal(nav.back(), true); assert.deepEqual(visible(), ['hub']); assert(log.includes('stopMic'), 'mic left running after leaving the tuner');
  assert(log.includes('stopAmbience'), 'fire and rain kept playing after leaving the room');
  assert.equal(nav.back(), true); assert.deepEqual(visible(), ['room']);
  assert.equal(nav.back(), false, 'Back at the room should let Android leave the app');
  // Tabs are top-level: from deep inside, a tab sits directly on the room, and the tab bar shows only on tab screens
  nav.go('hub'); nav.go('care'); nav.tab('journal');
  assert.deepEqual(nav.stack, ['room', 'journal']); assert.equal($('tabs').hidden, false);
  nav.go('care'); assert.equal($('tabs').hidden, true, 'tab bar shown on a screen that is not a tab');
  nav.back(); nav.back(); assert.deepEqual(visible(), ['room']);
}
console.log('common room records, upgrades, care, practice log, scales, backup, door and Back pass');
