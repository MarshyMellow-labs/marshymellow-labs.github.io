import {advance, height, maxAllies, maxShipHp, newRun, scoreFor, weaponNames, width} from './simulation.js';
import {createRenderer, drawPickupBadge} from './render.js';
import {threatTier} from './enemies.js';
import {loadSecrets, recordBest, upgradeProgressLabel} from './progress.js';
import {listScores, postScore} from './leaderboard.js';

const element = id => document.getElementById(id);
const arcade = element('alien-arcade');
const flightScreen = element('flight-screen');
const resultScreen = element('results-screen');
const resultTitle = element('results-title');
const results = element('run-results');
const stage = element('alien-stage');
const canvas = element('alien-field');
const draw = createRenderer(canvas.getContext('2d'));
const overlay = element('alien-overlay');
const message = element('run-message');
const briefing = element('flight-briefing');
const start = element('start-run');
const replay = element('fly-again');
const pause = element('pause-run');
const notice = element('flight-notice');
const bonusProgress = element('bonus-progress');
const bonusEffects = element('bonus-effects');
const bossStrip = element('boss-strip');
const bossName = element('boss-name');
const bossHealth = element('boss-health');
const statNodes = ['run-distance', 'run-score', 'run-threat', 'run-hull', 'run-fleet', 'run-weapon'].map(element);
const form = element('score-form');
const alias = element('arcade-name');
const submit = form.querySelector('button');
const scoreStatus = element('score-status');
const leaderboard = element('alien-scores');
const boardMessage = element('board-message');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const format = new Intl.NumberFormat('en-GB');
const actions = new Map([
  ['ArrowLeft','left'], ['KeyA','left'], ['ArrowRight','right'], ['KeyD','right'],
  ['ArrowUp','up'], ['KeyW','up'], ['ArrowDown','down'], ['KeyS','down'],
  ['Space','fire'], ['ShiftLeft','focus'], ['ShiftRight','focus'],
]);
const step = 1 / 60;
const pressed = new Set();
let pointer = null;
let lastTime = 0;
let frame = 0;
let carry = 0;
let mode = 'ready';
let run = newRun(loadSecrets());
let runId;
let completed;
let loading;

function write(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function syncHud() {
  const values = [
    format.format(Math.floor(run.distance)) + ' km', format.format(scoreFor(run)), String(threatTier(run.elapsed)),
    run.player.hp + '/' + maxShipHp, run.allies.length + '/' + maxAllies, weaponNames[run.weapon],
  ];
  statNodes.forEach((node,index) => write(node,values[index]));
  const boss = run.enemies.find(enemy => enemy.kind === 'boss');
  bossStrip.hidden = !boss;
  if (boss) {
    write(bossName,boss.name);
    bossHealth.max = boss.maxHp;
    bossHealth.value = Math.ceil(boss.hp);
  }
  const timers = [
    run.shields > 0 ? 'Fleet shield · ' + Math.ceil(run.shields) + 's' : '',
    run.freeze > 0 ? 'Time freeze · ' + Math.ceil(run.freeze) + 's' : '',
  ].filter(Boolean).join('  |  ');
  const current = run.player.hp <= 0 ? 'Lead ship lost' : timers || (run.notice?.time > 0 ? run.notice.text : '');
  write(notice,current);
  notice.hidden = !current;
  notice.style.color = run.player.hp <= 0 ? '#ffd19c' : timers ? '#b3eaff' : run.notice?.color ?? '';
}

function clearInputs() {
  pressed.clear();
  pointer = null;
}

function showResults() {
  flightScreen.hidden = true;
  resultScreen.hidden = false;
  resultScreen.scrollIntoView({block:'start',behavior:'instant'});
  resultTitle.focus({preventScroll:true});
}

function finish() {
  mode = 'ended';
  pause.disabled = true;
  clearInputs();
  const distance = Math.floor(run.distance);
  const score = scoreFor(run);
  const best = recordBest(distance);
  write(element('result-distance'),format.format(distance) + ' km');
  write(element('result-score'),format.format(score));
  write(element('personal-best'),format.format(best) + ' km');
  results.hidden = false;
  if (score > 0) {
    completed = {run_id:runId, score, distance};
    form.hidden = false;
  }
  showResults();
}

function loop(now) {
  frame = 0;
  if (mode !== 'running') return;
  carry += Math.min((now - lastTime) / 1000, 0.10);
  lastTime = now;
  const active = new Set([...pressed].map(code => actions.get(code)));
  const input = {
    left:active.has('left'), right:active.has('right'), up:active.has('up'), down:active.has('down'),
    fire:active.has('fire') || pointer !== null, focus:active.has('focus'), pointer,
  };
  while (carry >= step && !run.end) {
    advance(run,input,step);
    carry -= step;
  }
  draw(run,reducedMotion.matches);
  syncHud();
  if (run.end) finish();
  else frame = requestAnimationFrame(loop);
}

function startOrResume() {
  if (mode === 'running') return;
  if (mode !== 'paused') {
    run = newRun(loadSecrets());
    runId = crypto.randomUUID();
    completed = undefined;
    form.hidden = true;
    results.hidden = true;
    alias.setCustomValidity('');
    write(scoreStatus,'');
    syncHud();
    draw(run,reducedMotion.matches);
  }
  clearInputs();
  mode = 'running';
  pause.disabled = false;
  resultScreen.hidden = true;
  flightScreen.hidden = false;
  overlay.hidden = true;
  arcade.scrollIntoView({block:'center',behavior:'instant'});
  stage.focus({preventScroll:true});
  lastTime = performance.now();
  carry = 0;
  frame = requestAnimationFrame(loop);
}

function pauseRun(focusTarget = start) {
  if (mode !== 'running') return;
  mode = 'paused';
  clearInputs();
  cancelAnimationFrame(frame);
  frame = 0;
  pause.disabled = true;
  overlay.hidden = false;
  briefing.hidden = true;
  write(message,'Flight paused');
  write(start,'Resume flight');
  focusTarget?.focus({preventScroll:true});
}

start.addEventListener('click', startOrResume);
replay.addEventListener('click',startOrResume);
pause.addEventListener('click', () => pauseRun());
arcade.addEventListener('keydown',event => {
  if (mode === 'ended' && event.code === 'Space' && (event.target === resultTitle || event.repeat && event.target === replay)) {
    event.preventDefault();
    return;
  }
  if (mode !== 'running' || event.repeat && ['KeyP','Escape'].includes(event.code)) return;
  if (event.code === 'KeyP' || event.code === 'Escape') {
    event.preventDefault();
    pauseRun();
  } else if (event.target === stage && actions.has(event.code)) {
    event.preventDefault();
    pressed.add(event.code);
  }
});
window.addEventListener('keyup',event => pressed.delete(event.code));
window.addEventListener('blur', () => pauseRun(null));
document.addEventListener('marshy-game-selected',event => {
  if (event.detail === 'space-bullet-hell') syncBonusProgress();
  else pauseRun(null);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseRun(null);
});
arcade.addEventListener('focusout',event => {
  if (!arcade.contains(event.relatedTarget)) pauseRun(null);
});

function aim(event) {
  const rect = canvas.getBoundingClientRect();
  pointer = {
    id:event.pointerId,
    x:(event.clientX - rect.left) * width / rect.width,
    y:(event.clientY - rect.top) * height / rect.height - (event.pointerType === 'touch' ? 27 : 0),
  };
}
canvas.addEventListener('pointerdown',event => {
  if (mode !== 'running' || pointer || event.button !== 0) return;
  event.preventDefault();
  stage.focus({preventScroll:true});
  canvas.setPointerCapture(event.pointerId);
  aim(event);
});
canvas.addEventListener('pointermove',event => {
  if (pointer?.id === event.pointerId) aim(event);
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(type,event => {
    if (pointer?.id === event.pointerId) pointer = null;
  });
}

async function refreshScores() {
  loading?.abort();
  const controller = new AbortController();
  loading = controller;
  try {
    const entries = await listScores(AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]));
    if (controller.signal.aborted) return;
    const rows = entries.map(({player_name,score,distance}) => {
      const row = document.createElement('li');
      const line = document.createElement('div');
      const player = document.createElement('span');
      const value = document.createElement('strong');
      player.textContent = player_name;
      value.textContent = format.format(distance) + ' km';
      line.append(player,value);
      row.append(line);
      row.title = format.format(score) + ' points';
      return row;
    });
    leaderboard.replaceChildren(...rows);
    leaderboard.hidden = rows.length === 0;
    write(boardMessage,rows.length ? '' : 'No scores yet. Set the first one.');
  } catch {
    if (!controller.signal.aborted) write(boardMessage,'Scores are unavailable. You can still launch a run.');
  }
}

alias.addEventListener('input', () => alias.setCustomValidity(''));
form.addEventListener('submit',async event => {
  event.preventDefault();
  if (!completed || submit.disabled) return;
  const name = alias.value.trim();
  if (!/^[a-z0-9][a-z0-9 ._!-]{0,19}$/i.test(name)) {
    alias.setCustomValidity('Use 1–20 letters, numbers, spaces or . _ ! -, starting with a letter or number.');
    alias.reportValidity();
    return;
  }
  const submission = completed;
  submit.disabled = true;
  write(scoreStatus,'Posting score…');
  try {
    await postScore({...submission, player_name:name});
    if (completed === submission) {
      const focusWasInForm = form.contains(document.activeElement);
      form.hidden = true;
      completed = undefined;
      write(scoreStatus,'Run submitted. The leaderboard keeps your highest score.');
      if (focusWasInForm) scoreStatus.focus({preventScroll:true});
    }
    refreshScores();
  } catch (error) {
    if (completed === submission) write(scoreStatus,error.message || 'Could not post the score. Try again.');
  } finally {
    submit.disabled = false;
  }
});

for (const icon of document.querySelectorAll('[data-pickup-icon]')) {
  drawPickupBadge(icon.getContext('2d'),icon.dataset.pickupIcon,16,16);
}
function syncBonusProgress() {
  const bonuses = loadSecrets();
  write(bonusProgress,upgradeProgressLabel(bonuses));
  const wingmen = bonuses.wingman === 1 ? 'wingman' : 'wingmen';
  const boosts = bonuses.range === 1 ? 'boost' : 'boosts';
  write(bonusEffects,'Future runs get ' + bonuses.wingman + ' extra ' + wingmen + ' and ' + bonuses.range + ' pickup-range ' + boosts + '.');
}
window.addEventListener('storage',syncBonusProgress);
document.addEventListener('marshy-flight-upgrade-collected',syncBonusProgress);
syncBonusProgress();
syncHud();
draw(run,reducedMotion.matches);
start.disabled = false;
refreshScores();
