(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms)), out = [], errs = [];
  addEventListener('error', e => errs.push(e.message));
  const vis = () => SCREENS.filter(s => !$(s).hidden).join(',');
  const ok = (name, cond, detail = '') => out.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
  const tap = async (el, ms = 300) => { el.click(); await w(ms); };
  const sheetTitle = () => $('sheet').hidden ? '' : $('sheetBody').querySelector('h2')?.textContent || '';
  const saved = () => JSON.parse(localStorage.getItem('tunerrific-room'));

  // The room: painted, alive, seven places; the card says what the room knows and opens each place
  tab('room'); await w(800);
  ok('room shows with tabs', vis() === 'room' && !$('tabs').hidden);
  ok('home offers five instruments and an All instruments key, each labelled', $('homeGrid').querySelectorAll('[data-act="pickInst"]').length === 5 && !!$('homeGrid').querySelector('[data-act="changeInst"]') && [...$('homeGrid').querySelectorAll('.icard')].every(b => b.textContent.trim().length > 2));
  ok('home has no guitar-first action', !/Tune guitar/i.test($('room').textContent) && /Choose your instrument/.test($('room').textContent));
  ok('home is StringHues, with no pixel room, fire or sound button', /StringHues/.test($('room').textContent) && !document.getElementById('roomArt') && !document.getElementById('soundBtn') && !/fire|ember/i.test($('room').textContent));
  ok('every instrument key carries its colour band', [...$('homeGrid').querySelectorAll('[data-act="pickInst"]')].every(b => /--h:var\(--hue-/.test(b.getAttribute('style')) && b.querySelector('.bar-h')));
  ok('every home tool is a labelled button', $('homeTools').querySelectorAll('button').length === 5 && [...$('homeTools').querySelectorAll('b')].map(b => b.textContent).join() === 'Metronome,Pitch pipe,Chord library,Scales,Practice timer');
  room.lastInst = ''; saveRoom(); renderRoom(); ok('no last-used shortcut on a first visit', !$('homeLast').children.length);
  await tap($('homeGrid').querySelector('[data-act="changeInst"]'), 400); ok('All instruments opens every instrument, grouped', $('sheetBody').querySelectorAll('[data-act="pickInst"]').length === INSTRUMENTS.length && $('sheetBody').querySelectorAll('.grp').length === 2); await tap($('sheetBody').querySelector('[data-inst="Cello"]'), 700);
  ok('choosing an instrument goes straight to its tuner', vis() === 'tuner' && inst === 'Cello');
  ok('the choice is remembered as last used', saved().lastInst === 'Cello');
  ok('tuner title shows the instrument; chips show mic, tuning with mode, and reference pitch', /Cello/.test($('titleBtn').textContent) && $('chipTuneText').textContent === 'Standard' && $('chipRefText').textContent === 'A4 440 Hz' && /^Mic (live|off)$/.test($('chipMicText').textContent) && $('chipMic').tagName === 'SPAN');
  ok('the LCD shows the target string and mode', /Target C2/.test($('target').textContent) && $('modeTag').textContent === 'Auto' && $('matrix').children.length === 25 && !!$('sigFill') && !!$('sigDb'));
  ok('strings stand as rails by default, numbered from the highest string', $('strings').classList.contains('rail') && !$('strings').classList.contains('head') && $('strings').querySelector('.n').textContent === '4' && /Tuned 0 of 4/.test($('tunedCount').textContent));
  ok('every rail is a labelled tap target of at least 48 px with its own wire and note', [...$('strings').children].length === 4 && [...$('strings').children].every(b => b.getBoundingClientRect().height >= 48 && !!b.querySelector('.wire') && b.getAttribute('aria-label')));
  ok('the signal line starts empty and reads off or a dash, never a number', !!$('signal') && /^(off|– dB)$/.test($('sigDb').textContent));
  await tap($('chipTune'), 400); ok('the tuning chip opens the tuning sheet', sheetTitle() === 'Tuning'); closeSheet(); await w(300);
  await tap($('chipRef'), 400); ok('the reference chip opens the pitch stepper', sheetTitle() === 'Reference pitch'); closeSheet(); await w(300);
  // a reading 20 cents flat: Low lamp, dots to the left, plain words; then in tune
  const feed = async (hz, n = 12) => { for (let i = 0; i < n; i++) show(hz); await w(250); };
  const c2 = 440 * 2 ** ((36 - 69) / 12);
  await feed(c2 * 2 ** (-20 / 1200));
  ok('flat: Low lamp on, Too low, tune up', $('lampLow').classList.contains('on') && !$('lampOk').classList.contains('on') && $('state').textContent === 'Too low, tune up', $('state').textContent);
  ok('flat: the cents read -20 and the dots light left of the mark', /^−20/.test($('cents').textContent) && [...$('matrix').children].slice(0, 12).some(d => d.classList.contains('lit')) && ![...$('matrix').children].slice(13).some(d => d.classList.contains('lit')), $('cents').textContent);
  await feed(c2 * 2 ** (25 / 1200), 40); ok('sharp: High lamp on, Too high, tune down', $('lampHigh').classList.contains('on') && $('state').textContent === 'Too high, tune down', $('state').textContent);
  await feed(c2, 30); ok('in tune: In tune lamp and words', $('lampOk').classList.contains('on') && $('state').textContent === 'In tune', $('state').textContent);
  idle(); await feed(c2 * 2 ** (-17 / 12), 20); ok('a reading far below every string is ignored, never shown as huge cents', $('state').textContent !== 'Too low, tune up' && !/\d{3}/.test($('cents').textContent), $('cents').textContent);
  idle(); ok('idle clears the lamps', !document.querySelector('.lamp.on'));
  await tap($('manualBtn'), 300); ok('Manual key switches detection and shows pressed', mode === 'manual' && $('manualBtn').getAttribute('aria-pressed') === 'true' && $('autoBtn').getAttribute('aria-pressed') === 'false' && $('modeTag').textContent === 'Manual');
  await tap($('autoBtn'), 300); ok('Auto key switches back', mode === 'auto' && $('autoBtn').getAttribute('aria-pressed') === 'true');
  await tap($('titleBtn'), 400); ok('the title opens the tuning sheet with instrument and reference rows', sheetTitle() === 'Tuning' && !!$('sheetBody').querySelector('[data-act="changeInst"]') && !!$('sheetBody').querySelector('[data-act="openRef"]'));
  await tap($('sheetBody').querySelector('[data-act="changeInst"]'), 400); ok('Change instrument opens the picker with every instrument', sheetTitle() === 'Choose an instrument' && $('sheetBody').querySelectorAll('[data-act="pickInst"]').length === INSTRUMENTS.length);
  await tap($('sheetBody').querySelector('[data-inst="Violin"]'), 500); ok('picking another instrument stays on the tuner', vis() === 'tuner' && inst === 'Violin' && $('sheet').hidden || vis() === 'tuner' && inst === 'Violin');
  selectInst('Guitar'); await w(300); await tap($('titleBtn'), 400); { const rows = $('sheetBody').querySelectorAll('[data-act="tuning"]').length; ok('Tuning sheet lists every Guitar tuning', rows === Object.keys(TUNINGS.Guitar).filter(t => t !== 'Custom').length + (TUNINGS.Guitar.Custom ? 1 : 0), String(rows)); } closeSheet(); await w(350);
  selectInst('12-String'); await w(300); ok('12-string tuner uses the production string controls, no simulated readings', !document.querySelector('[data-tune]') && $('strings').children.length > 0, String($('strings').children.length)); selectInst('Violin'); await w(300);
  selectInst('12-String'); await w(300); ok('12 strings keep the grid of keys (rails stop at six strings)', !$('strings').classList.contains('rail') && $('strings').children.length === 12, `${$('strings').className} | ${$('strings').children.length} | ${inst}`);
  await tap($('titleBtn'), 400); await tap($('sheetBody').querySelector('[data-act="openRef"]'), 400); ok('Reference row opens the stepper', sheetTitle() === 'Reference pitch'); await tap($('sheetBody').querySelector('[data-act="a4"][data-d="1"]'), 300);
  ok('reference pitch changes in the sheet and in the title', a4 === 441 && /441/.test($('sheetBody').textContent) && /441/.test($('chipRefText').textContent)); await tap($('sheetBody').querySelector('[data-act="a4"][data-d="-1"]'), 300); closeSheet(); await w(350);
  room.lastInst = ''; saveRoom(); tab('gallery'); await w(300); await tap($('ggrid').querySelector('[data-inst="Mandolin"]'), 800); ok('opening a tuner from the Instruments tab records it as last used', saved().lastInst === 'Mandolin'); selectInst('Violin'); room.lastInst = 'Violin'; saveRoom();
  tab('room'); await w(300); ok('Tune last-used appears on later visits', /Tune violin/i.test($('homeLast').textContent));
  await tap($('homeLast').querySelector('button'), 500); ok('Tune last-used goes straight to the tuner', vis() === 'tuner' && inst === 'Violin'); tab('room'); await w(300);
  for (const [act, h] of [['deskMetro', 'Metronome'], ['deskPipe', 'Pitch pipe'], ['deskChords', 'Chord'], ['deskScales', 'Scales']]) { await tap($('homeTools').querySelector(`[data-act="${act}"]`), 400); ok(`home tool ${act}`, sheetTitle().startsWith(h), sheetTitle()); closeSheet(); await w(350); }
  await tap($('homeTools').querySelector('[data-act="toPractice"]'), 400); ok('Practice timer opens Practice', vis() === 'practice'); tab('room'); await w(300);
  ok('no ambience: nothing plays on Home', typeof startAmbience === 'undefined' && typeof amb === 'undefined');
  // weekly goal and status card
  await tap($('status'), 500); ok('status card opens the goal sheet', sheetTitle() === 'Weekly goal');
  await tap($('sheetBody').querySelector('[data-act="setGoal"][data-n="3"]'), 500);
  ok('goal saved and shown', saved().goalDays === 3 && /of 3 days/.test($('statusText').textContent) && $('statusDots').children.length === 3, $('statusText').textContent);
  const wasPlayed = !$('played').hidden; if (wasPlayed) { await tap($('played'), 400); ok('I played logs today and hides', $('played').hidden && saved().journal.some(e => e.title === 'Played today')); } else ok('I played hidden once played today', true);
  tab('room'); await w(300);
  ok('settings list the practice rows', (tab('settings'), await w(400), $('setBody').textContent.includes('Weekly goal') && $('setBody').textContent.includes('Start on the tuner')));
  await tap($('setBody').querySelector('[data-act="startTuner"]'), 300); ok('Start on the tuner saves', saved().startTuner === true && $('setBody').querySelector('[data-act="startTuner"]').getAttribute('aria-checked') === 'true');
  await tap($('setBody').querySelector('[data-act="startTuner"]'), 300); ok('and turns off', saved().startTuner === false);
  tab('room'); await w(300);

  // The wall: 12 painted instruments with strings; tapping one rings it and opens it; no quick-tune button anywhere
  tab('gallery'); await w(500);
  ok('wall lists every instrument with its colour band', $('ggrid').querySelectorAll('.grow .bar-h').length === INSTRUMENTS.length && !$('ggrid').querySelector('canvas'));
  ok('every instrument has a visible Tunings key with a full label', $('ggrid').querySelectorAll('.gmore').length === INSTRUMENTS.length && [...$('ggrid').querySelectorAll('.gmore')].every(b => b.textContent.trim() === 'Tunings' && /^Tunings, care and notes for /.test(b.getAttribute('aria-label'))));
  ok('the wall has no hidden hold gesture', !/hold/i.test($('galSub').textContent));
  ok('no quick tune or last-used bar', !document.getElementById('quickTune') && !document.getElementById('lastUsed'));
  await tap($('ggrid').querySelector('[data-inst="Violin"]'), 800);
  ok('tapping the violin opens the tuner', vis() === 'tuner' && inst === 'Violin');
  ok('Back returns to the wall', tunerBack() === true && vis() === 'gallery');
  await tap($('ggrid').querySelector('[data-more="Cello"]'), 400);
  ok('More opens the cello\'s page, not the tuner', vis() === 'hub' && inst === 'Cello' && /Cello/.test($('hubName').textContent));
  await tap($('hubActs').querySelector('[data-act="toCare"]'), 400); ok('the care screen offers the instrument list', vis() === 'care' && !!$('careOther'));
  await tap($('careOther'), 400); ok('the care instrument list opens', sheetTitle() === 'Instrument care');
  await tap($('sheetBody').querySelector('[data-act="careFor"][data-inst="Viola"]'), 500); ok('choosing an instrument there shows its care page', vis() === 'care' && inst === 'Viola' && /Viola/.test($('careSub').textContent) && $('sheet').hidden || vis() === 'care' && inst === 'Viola');
  tab('practice'); await w(300); ok('Practice rows carry their current value', /bpm/.test($('valMetro').textContent) && $('valPipe').textContent.length > 0 && parseInt($('valTunings').textContent) > 0 && parseInt($('valScales').textContent) > 10);
  { let bad = ''; for (const k of INSTRUMENTS) { try { selectInst(k); pluck(strings[0].midi, 0, undefined, 1); pipePlay(strings[0].midi); pipePlay(strings[0].midi); await w(30); } catch (e) { bad += `${k}: ${e.message}; `; } }
    ok('every instrument plays its tap sound and pitch pipe without error', bad === '', bad); selectInst('Guitar'); }
  { room.walked = false; tab('room'); await w(1100);
    ok('the Home walkthrough starts on a first visit with Skip and 4 steps', !$('walk').hidden && $('walkSkip').textContent === 'Skip' && /^1 of [34]$/.test($('walkStep').textContent) && walkSteps.some(x => x.h === 'Find your way around') && $('walkNext').textContent === 'Next');
    ok('its spotlight sits over the control and Next is a 48 px target', $('walkHole').getBoundingClientRect().height > 20 && $('walkNext').getBoundingClientRect().height >= 48);
    while ($('walkNext').textContent === 'Next') await tap($('walkNext'), 250);
    ok('the last step says Done', /^(\d) of \1$/.test($('walkStep').textContent) && $('walkNext').textContent === 'Done');
    await tap($('walkNext'), 300); ok('Done closes it and it is not shown again', $('walk').hidden && room.walked === true);
    tab('settings'); await w(300); await tap($('setBody').querySelector('[data-act="walk"]'), 700); ok('Settings can replay the walkthrough', !$('walk').hidden && vis() === 'room');
    back(); await w(200); ok('Back skips the walkthrough', $('walk').hidden); }
  { const seen = onboarded; onboarded = false; tourI = 0; showScreen('tour'); await w(300);
    ok('the intro tour opens with Skip, Next and 4 steps', vis() === 'tour' && $('tourSkip').textContent === 'Skip' && $('tourNext').textContent === 'Next' && $('tourProg').children.length === 4 && /1 of 4/.test($('tourStep').textContent));
    ok('Skip and Next are 48 px targets', $('tourSkip').getBoundingClientRect().height >= 48 && $('tourNext').getBoundingClientRect().height >= 48);
    await tap($('tourNext'), 300); await tap($('tourNext'), 300); await tap($('tourNext'), 300);
    ok('the last step says Get started', /4 of 4/.test($('tourStep').textContent) && $('tourNext').textContent === 'Get started');
    back(); await w(200); ok('Back steps to the previous tour step', /3 of 4/.test($('tourStep').textContent));
    await tap($('tourSkip'), 300); ok('Skip goes to the welcome screen on a first run', vis() === 'welcome');
    onboarded = seen; tab('settings'); await w(300); await tap($('setBody').querySelector('[data-act="tour"]'), 400); ok('Settings can replay the tour', vis() === 'tour'); await tap($('tourSkip'), 400); ok('Skip after a replay returns to Settings', vis() === 'settings'); }
  { const seen = onboarded; onboarded = false; showScreen('welcome'); await w(200); ok('the welcome page has one Get started button and no instrument chooser', !!$('getStarted') && $('getStarted').getBoundingClientRect().height >= 48 && !document.getElementById('welcomeInst') && !document.getElementById('skipMic')); room.walked = true; await tap($('getStarted'), 500); ok('Get started saves onboarding and opens Home', onboarded === true && vis() === 'room'); onboarded = seen; tab('room'); await w(300); }
  tab('practice'); await w(300); await tap($('practiceBody').querySelector('[data-act="toTunings"]'), 400); ok('Alternate tunings is reachable from Practice', vis() === 'tunings'); back(); await w(300); tab('gallery'); await w(300); selectInst('Cello'); go('hub'); await w(300);
  await tap($('hubActs').querySelector('.arow.tune'), 400); ok('Tune opens the tuner', vis() === 'tuner');
  while (tunerBack()); ok('Back walks out to the room, then lets Android exit', vis() === 'room' && tunerBack() === false);

  // Practice, care and the practice log
  tab('practice'); await w(300);
  for (const [act, h] of [['deskMetro', 'Metronome'], ['deskPipe', 'Pitch pipe'], ['deskChords', 'Chord'], ['deskScales', 'Scales']]) {
    await tap($('practiceBody').querySelector(`[data-act="${act}"]`)); ok(`practice: ${act}`, sheetTitle().startsWith(h), sheetTitle()); closeSheet(); await w(350);
  }
  selectInst('Guitar'); go('care'); await w(300); await tap($('careTabs').querySelector('[data-t="strings"]'));
  $('chNote').value = 'Elixir 12s'; await tap($('careBody').querySelector('[data-care="addChange"]')); ok('string change logged', room.care.Guitar.changes[0]?.note === 'Elixir 12s');
  tab('journal'); await w(300); await tap($('jBody').querySelector('[data-j="compose"]'));
  $('jKind').value = 'goal'; $('jTitle').value = 'Clean barre chords'; $('jText').value = 'F major at 70 BPM'; await tap($('jBody').querySelector('[data-j="add"]'));
  ok('journal goal added', room.journal[0]?.title === 'Clean barre chords');
  tab('room'); await w(300); ok('status counts today', /1 of 3|2 of 3|3 of 3|Goal met/.test($('statusText').textContent), $('statusText').textContent);

  // Practice timer and scales
  tab('practice'); await w(300);
  ok('practice timer shows', /Practice session|row/.test($('ptimer').textContent));
  await tap($('ptimer').querySelector('[data-act="practiceStart"]')); ok('timer starts and saves', saved().practiceStart > 0);
  room.practiceStart = Date.now() - 3 * 60000; const nJ = room.journal.length;
  await tap($('ptimer').querySelector('[data-act="practiceStop"]')); ok('stopping logs the session in the journal', room.journal.length === nJ + 1 && room.journal[0].kind === 'practice' && /3 minutes/.test(room.journal[0].text), room.journal[0]?.text);
  selectInst('Guitar'); setTuning(); await tap($('practiceBody').querySelector('[data-act="deskScales"]'));
  ok('scales sheet draws the fretboard', $('sheetBody').querySelectorAll('.fboard .mark').length > 20, `${$('sheetBody').querySelectorAll('.fboard .mark').length} marks`);
  const kind = $('scKind'); kind.value = 'Major arpeggio'; kind.dispatchEvent(new Event('change', { bubbles: true })); await w(100);
  ok('changing the scale redraws it', $('sheetBody').querySelector('.reading').textContent.replace(/\s/g, '') === 'GBD');
  closeSheet(); await w(350);
  ok('cut features are gone', !document.querySelector('[data-act="deskEar"], [data-act="deskCapo"], [data-act="deskTrainer"], [data-act="deskChanges"]') && !document.getElementById('gig') && !document.getElementById('checklist'));
  ok('practice is one list of five tools, no tile grid', $('practiceBody').querySelectorAll('.ptools .row').length === 5 && !$('practiceBody').querySelector('.pgrid, .pcard'));
  tab('settings'); await w(300); ok('settings has the practice rows', $('setBody').textContent.includes('Weekly goal') && !$('setBody').querySelector('[data-act="replayIntro"]'));
  ok('no theme setting any more', !$('setBody').textContent.includes('Theme'));
  ok('the room remembers the goal', saved().goalDays === 3 && saved().goalAsked === true);
  const s = JSON.parse(localStorage.getItem('tunerrific'));
  ok('tuner settings intact', s && TUNINGS[s.inst]);
  // user text renders as text everywhere (XSS)
  const evil = '<img src=x onerror="window.__xss=1">';
  R.addEntry(room, 'note', inst, evil, evil); saveRoom(); tab('journal'); await w(400);
  room.care.Guitar.notes = evil; selectInst('Guitar'); careTab = 'maintenance'; go('care'); await w(400);
  ok('hostile text in the log and care notes renders as text', !window.__xss && !document.querySelector('#jBody img, #careBody img') && $('jBody').textContent.includes('<img'));
  // oriented transitions: forward, back and tab direction are marked for the CSS
  tab('room'); go('hub'); ok('going deeper marks a forward transition', document.body.dataset.dir === 'fwd'); back(); ok('Back marks a backward transition', document.body.dataset.dir === 'back');
  tab('settings'); ok('a tab to the right slides from the right', document.body.dataset.dir === 'right'); tab('room'); ok('and back to the left', document.body.dataset.dir === 'left');
  ok('backup is labelled StringHues', /"app": "StringHues"/.test(makeBackup({}, room)));
  let big; try { readBackup('x'.repeat(2e6 + 1)); } catch (e) { big = e.message; } ok('an oversized restore file is refused before parsing', /too large/.test(big || ''));
  tab('room');
  out.push('errors: ' + JSON.stringify(errs));
  return out.join('\n');
})()
