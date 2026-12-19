import {calibrateClock} from './clock-calibration.mjs';
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY = 'division2-game-clock-v1';
  // iKia87's third measured day: real seconds for each game hour, 00:00–24:00.
  // https://docs.google.com/spreadsheets/d/1OdxpgWgY2Mh3SQadzX2lnbY6yW4-SUH-BrVGSABcBr8/
  const hours = [135,132,131,136,144,162,218,276,311,281,178,139,128,125,130,147,205,321,291,244,150,116,108,111];
  const boundaries = [0];
  for (const seconds of hours) boundaries.push(boundaries.at(-1) + seconds);
  const total = boundaries.at(-1);
  const wrap = (value, size) => ((value % size) + size) % size;
  const parseTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : null;
  const formatTime = minutes => { const value = Math.floor(wrap(minutes + 1e-7, 1440)); return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0'); };
  function toPosition(minutes) {
    const hour = Math.floor(wrap(minutes, 1440) / 60);
    return (boundaries[hour] + hours[hour] * (minutes % 60) / 60) / total;
  }
  function fromPosition(position) {
    const seconds = wrap(position, 1) * total;
    let hour = 0;
    while (hour < 23 && seconds >= boundaries[hour + 1]) hour++;
    return wrap(hour * 60 + (seconds - boundaries[hour]) / hours[hour] * 60 + 1e-7, 1440);
  }
  let state = { anchor: null, minutes: 0, cycle: 72, day: 360, night: 1260 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && (saved.anchor === null || Number.isFinite(saved.anchor)) && Number.isFinite(saved.minutes) && saved.minutes >= 0 && saved.minutes < 1440 && Number.isFinite(saved.cycle) && saved.cycle >= 1 && saved.cycle <= 1440 && Number.isInteger(saved.day) && saved.day >= 0 && saved.day < 1440 && Number.isInteger(saved.night) && saved.night >= 0 && saved.night < 1440 && saved.day !== saved.night) state = saved;
  } catch {}
  state.night = 1260;
  if (state.day === state.night) state.day = 360;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { $('gameClockNotice').textContent = 'Browser storage is unavailable. Sync will last for this open page only.'; return false; } }
  function positionAt(now) { return wrap(toPosition(state.minutes) + Math.max(0, now - state.anchor) / (state.cycle * 60000), 1); }
  function render() {
    const synced = state.anchor !== null;
    if (!synced) {
      $('gameClockTime').textContent = '--:--'; $('gameClockPhase').textContent = 'AWAITING SYNC'; $('gameClockIcon').textContent = ''; $('gameClockNext').textContent = 'Enter the current time shown in your game.'; $('gameClockReset').disabled = true; return;
    }
    const position = positionAt(Date.now()), minutes = fromPosition(position);
    const day = wrap(minutes - state.day, 1440) < wrap(state.night - state.day, 1440);
    const target = day ? state.night : state.day;
    const seconds = Math.ceil(wrap(toPosition(target) - position, 1) * state.cycle * 60);
    $('gameClockTime').textContent = formatTime(minutes);
    $('gameClockIcon').textContent = day ? '☀' : '☾';
    $('gameClockIcon').dataset.period = day ? 'day' : 'night';
    $('gameClockPhase').textContent = day ? 'DAY' : 'NIGHT';
    $('gameClockPhase').dataset.period = day ? 'day' : 'night';
    $('gameClockNext').textContent = (day ? 'Until night · ' : 'Until sunrise · ') + String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') + ' real time';
    $('gameClockReset').disabled = false;
  }
  $('gameCycleMinutes').value = state.cycle;
  $('gameDayStart').value = formatTime(state.day);
  if (state.anchor !== null) { const time = formatTime(fromPosition(positionAt(Date.now()))); $('gameHourInput').value = time.slice(0, 2); $('gameMinuteInput').value = time.slice(3); }
  $('gameClockForm').addEventListener('submit', event => {
    event.preventDefault();
    const hourText = $('gameHourInput').value, minuteText = $('gameMinuteInput').value;
    const minutes = /^\d{1,2}$/.test(hourText) && /^\d{1,2}$/.test(minuteText) ? parseTime(hourText.padStart(2, '0') + ':' + minuteText.padStart(2, '0')) : null, day = parseTime($('gameDayStart').value), night = 1260, cycle = Number($('gameCycleMinutes').value);
    if (minutes === null || day === null || night === null || day === night || !Number.isFinite(cycle) || cycle < 1 || cycle > 1440) { $('gameClockNotice').textContent = 'Enter valid times, different day/night boundaries, and a cycle of 1–1440 minutes.'; return; }
    const correct = event.submitter?.id === 'gameClockCalibrate';
    try { state = { ...(correct ? calibrateClock(state, minutes, Date.now(), toPosition) : { anchor: Date.now(), minutes, cycle }), day, night }; } catch (error) { $('gameClockNotice').textContent = error.message; return; }
    $('gameCycleMinutes').value = Number(state.cycle.toFixed(3));
    if (save()) $('gameClockNotice').textContent = correct ? 'Clock speed adjusted from your two readings. Recheck in about 5 minutes.' : 'Synced to ' + formatTime(minutes) + '. After about 5 minutes, enter the game time again and choose Correct drift if needed.';
    render();
  });
  $('gameClockReset').addEventListener('click', () => { state.anchor = null; save(); $('gameClockNotice').textContent = ''; render(); });
  for (const type of ['visibilitychange', 'pageshow', 'focus']) window.addEventListener(type, render);
  for (const [id, delta] of [['gameClockBack', -1], ['gameClockAhead', 1]]) $(id).onclick = () => {
    if (state.anchor === null) { $('gameClockNotice').textContent = 'Sync the game time first.'; return; }
    state = { ...state, anchor: Date.now(), minutes: wrap(fromPosition(positionAt(Date.now())) + delta, 1440) };
    save(); render(); const time = formatTime(state.minutes); $('gameHourInput').value = time.slice(0, 2); $('gameMinuteInput').value = time.slice(3);
    $('gameClockNotice').textContent = 'Clock moved ' + (delta > 0 ? 'ahead' : 'back') + ' one game minute. Speed unchanged.';
  };
  render(); setInterval(render, 1000);
})();
