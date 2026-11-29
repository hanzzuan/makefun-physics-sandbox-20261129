// Tumbleworks — Beam & Ball Sandbox: game loop, screens, scoring, shake test.
// An original 2D verlet-physics building sandbox. Build on the pad, swing
// the wrecker, shake the ground, and count what is still standing.

import { Ball, Block, Engine, Stick, VerletPoint, Wheel } from './physics.js';
import { PALETTE, YARD, buildStarterYard, buildTargetTower, buildTower, spawnWrecker } from './world.js';
import { drawParticles, drawScene } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './sound.js';
import { applyScene, sceneFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const hudParts = document.getElementById('hud-parts');
const hudScore = document.getElementById('hud-score');
const hudBest = document.getElementById('hud-best');
const hudMode = document.getElementById('hud-mode');
const btnPlay = document.getElementById('btn-play');
const btnShake = document.getElementById('btn-shake');
const btnWreck = document.getElementById('btn-wreck');
const btnClear = document.getElementById('btn-clear');
const btnSound = document.getElementById('btn-sound');

const engine = new Engine(YARD.width, YARD.height, YARD.groundY);
const sounds = new SoundBank();
const particles = [];

// ---- game state ------------------------------------------------------------
const state = {
  screen: 'title', // 'title' | 'play' | 'result'
  running: false, // physics stepping
  tool: 'beam',
  score: 0,
  best: 0,
  shakePhase: 'idle', // 'idle' | 'shaking' | 'scored'
  shakeTimer: 0,
  shakeBefore: 0, // blocks standing when the shake started
  shakeAfter: 0,
  targetBefore: 0, // target-tower blocks standing when play began
  mouse: { x: 0, y: 0 },
  dragStart: null, // beam start joint
  dragPoint: null, // point the mouse is pulling
  ghost: null, // placement preview
  note: '',
  crashCooldown: 0,
};

try {
  state.best = Number(window.localStorage.getItem('tumbleworks-best') || 0) || 0;
} catch {
  state.best = 0;
}

function saveBest() {
  try {
    window.localStorage.setItem('tumbleworks-best', String(state.best));
  } catch {
    // Private mode or no storage — the best score just lives for the session.
  }
}

// ---- scoring ---------------------------------------------------------------
function refreshHud() {
  hudParts.textContent = String(engine.partCount);
  hudScore.textContent = String(state.score);
  hudBest.textContent = String(state.best);
  hudMode.textContent = state.shakePhase === 'shaking'
    ? 'SHAKE!'
    : state.running ? 'PLAY' : 'BUILD';
  btnPlay.textContent = state.running ? '❚❚ Pause' : '▶ Play';
  btnPlay.classList.toggle('danger', state.running);
}

function addScore(points, x, y, label) {
  if (points <= 0) return;
  state.score += points;
  if (state.score > state.best) {
    state.best = state.score;
    saveBest();
  }
  particles.push({
    x, y, text: `+${points} ${label}`, life: 1.6, maxLife: 1.6,
    size: 22, color: '#ffd23d',
  });
  sounds.chime();
  refreshHud();
}

/** Count the target tower's blocks that are still upright, for knockdown points. */
function targetStanding() {
  let count = 0;
  for (const block of engine.blocks) {
    const c = block.centre();
    if (c.x > YARD.towerX - 110 && c.x < YARD.towerX + 110 && block.drift() < 90) count++;
  }
  return count;
}

/** Award knockdown points whenever a target block falls off its perch. */
function checkKnockdown() {
  const now = targetStanding();
  if (now < state.targetBefore) {
    const fallen = state.targetBefore - now;
    state.targetBefore = now;
    addScore(fallen * 5, YARD.towerX, YARD.groundY - 260, 'tower down!');
    if (state.crashCooldown <= 0) {
      sounds.crash();
      state.crashCooldown = 1;
    }
  }
}

// ---- shake test ------------------------------------------------------------
function startShake() {
  if (state.shakePhase === 'shaking' || state.screen !== 'play') return;
  if (engine.blocks.length === 0) {
    state.note = 'Build something on the pad first — then shake it!';
    return;
  }
  state.shakePhase = 'shaking';
  state.shakeTimer = 3;
  state.shakeBefore = engine.standingBlocks(60).length;
  engine.shake = 3;
  state.running = true;
  state.note = 'SHAKE TEST — hold on tight!';
  sounds.tone(180, 320, 0.25, 'sawtooth', 0.6);
  refreshHud();
}

function finishShake() {
  state.shakePhase = 'scored';
  state.shakeAfter = engine.standingBlocks(60).length;
  const earned = state.shakeAfter * 10;
  addScore(earned, YARD.padX + YARD.padW / 2, YARD.groundY - 200, 'stood firm!');
  state.screen = 'result';
  state.running = false;
  showResult();
  refreshHud();
}

// ---- screens ----------------------------------------------------------------
function showTitle() {
  state.screen = 'title';
  overlay.innerHTML = `
    <div class="panel">
      <h1>TUMBLEWORKS</h1>
      <p><b>Build it. Swing it. Shake it. See what survives.</b></p>
      <p>Place beams, blocks, balls and wheels on the build pad, pin the
      joints that matter, then press <b>Space</b> and let gravity in.
      Swing the wrecking ball at the red target tower, or run the
      <b>shake test (S)</b> — every block still standing scores 10.</p>
      <p>Drag parts with the mouse · <b>1–7</b> tools · <b>Space</b> play/pause</p>
      <button id="btn-start">Start building</button>
    </div>`;
  document.getElementById('btn-start').addEventListener('click', () => {
    sounds.ensure();
    startPlay();
  });
}

function showResult() {
  const kept = state.shakeAfter;
  const total = state.shakeBefore;
  const verdict = kept === total
    ? 'Rock solid — nothing moved!'
    : kept >= Math.ceil(total / 2)
      ? 'Mostly standing — a good build!'
      : 'It came down — build it stronger!';
  overlay.innerHTML = `
    <div class="panel">
      <h2>Shake test over</h2>
      <div class="big">${kept} / ${total} blocks standing</div>
      <p>${verdict}</p>
      <p>Score <b>${state.score}</b> · Best <b>${state.best}</b></p>
      <button id="btn-again">Build again</button>
    </div>`;
  document.getElementById('btn-again').addEventListener('click', () => {
    sounds.ensure();
    startPlay();
  });
}

function startPlay() {
  state.screen = 'play';
  state.shakePhase = 'idle';
  overlay.innerHTML = '';
  state.targetBefore = targetStanding();
  refreshHud();
}

function clearYard() {
  engine.clear();
  buildStarterYard(engine);
  particles.length = 0;
  state.score = 0;
  state.shakePhase = 'idle';
  state.screen = 'play';
  overlay.innerHTML = '';
  state.targetBefore = targetStanding();
  state.note = '';
  refreshHud();
}

// ---- placing parts ----------------------------------------------------------
function colorCycle(list, n) {
  return list[n % list.length];
}

function placeAt(tool, x, y) {
  if (tool === 'block') {
    const color = colorCycle(PALETTE.block, engine.blocks.length);
    engine.addBlock(new Block(x, y, 44, color));
    sounds.place();
  } else if (tool === 'ball') {
    const color = colorCycle(PALETTE.ball, engine.balls.length);
    engine.addBall(new Ball(x, y, 18, color));
    sounds.place();
  } else if (tool === 'wheel') {
    engine.addWheel(new Wheel(x, y, 22));
    sounds.place();
  } else if (tool === 'wrecker') {
    spawnWrecker(engine, x, 60, x, y);
    sounds.place();
  } else if (tool === 'pin') {
    const p = engine.nearestPoint(x, y, 24);
    if (p) {
      p.pinned = !p.pinned;
      sounds.pin();
    }
  } else if (tool === 'erase') {
    if (engine.eraseAt(x, y) > 0) sounds.tone(300, 120, 0.1, 'square', 0.5);
  }
  refreshHud();
}

function onMouseDown(pos) {
  sounds.ensure();
  if (state.screen !== 'play') return;
  state.mouse = pos;
  const tool = state.tool;
  if (tool === 'beam') {
    // Start a beam: snap to a nearby joint, or start a fresh one.
    const near = engine.nearestPoint(pos.x, pos.y, 24);
    state.dragStart = near ? { x: near.x, y: near.y, point: near } : { x: pos.x, y: pos.y, point: null };
    return;
  }
  if (tool === 'block' || tool === 'ball' || tool === 'wheel' || tool === 'wrecker' || tool === 'pin' || tool === 'erase') {
    placeAt(tool, pos.x, pos.y);
    return;
  }
  // Otherwise the mouse grabs the nearest loose part and pulls it.
  const p = engine.nearestPoint(pos.x, pos.y, 26);
  if (p && !p.pinned) state.dragPoint = p;
}

function onMouseUp(pos) {
  if (state.dragStart) {
    const start = state.dragStart;
    const dist = Math.hypot(pos.x - start.x, pos.y - start.y);
    if (dist > 14) {
      let a = start.point;
      if (!a) {
        a = new VerletPoint(start.x, start.y);
        engine.addPoint(a);
      }
      let b = engine.nearestPoint(pos.x, pos.y, 24);
      if (!b) {
        b = new VerletPoint(pos.x, pos.y);
        engine.addPoint(b);
      }
      if (a !== b) {
        engine.addStick(new Stick(a, b, 'beam'));
        sounds.place();
      }
    }
    state.dragStart = null;
    refreshHud();
  }
  state.dragPoint = null;
}

function onMouseMove(pos) {
  state.mouse = pos;
  if (state.dragPoint) {
    // Pull the grabbed point toward the cursor, gently.
    state.dragPoint.teleport(
      state.dragPoint.x + (pos.x - state.dragPoint.x) * 0.5,
      state.dragPoint.y + (pos.y - state.dragPoint.y) * 0.5,
    );
  }
  // Ghost preview for the click-to-place tools.
  const tool = state.tool;
  if (tool === 'block') state.ghost = { kind: 'block', x: pos.x, y: pos.y };
  else if (tool === 'ball') state.ghost = { kind: 'ball', x: pos.x, y: pos.y };
  else if (tool === 'wheel') state.ghost = { kind: 'wheel', x: pos.x, y: pos.y };
  else if (tool === 'wrecker') state.ghost = { kind: 'wrecker', x: pos.x, y: pos.y };
  else state.ghost = null;
}

// ---- toolbar ----------------------------------------------------------------
function setTool(tool) {
  state.tool = tool;
  input.tool = tool;
  document.querySelectorAll('#toolbar .tool').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
}

const input = new Input(canvas, {
  onTool: (tool) => setTool(tool),
  onPlayPause: () => {
    if (state.screen !== 'play') return;
    state.running = !state.running;
    refreshHud();
  },
  onShake: () => startShake(),
  onClear: () => clearYard(),
  onWreck: () => {
    if (state.screen !== 'play') return;
    spawnWrecker(engine, 620, 60, 700, 260);
    sounds.place();
    refreshHud();
  },
  onMute: () => {
    sounds.setMuted(!sounds.muted);
    btnSound.textContent = sounds.muted ? 'Sound off' : 'Sound on';
  },
  onDelete: (pos) => {
    engine.eraseAt(pos.x, pos.y);
    refreshHud();
  },
  onConfirm: () => {
    if (state.screen === 'title') startPlay();
    else if (state.screen === 'result') startPlay();
  },
  onMouseDown,
  onMouseUp,
  onMouseMove,
  onMouseLeave: () => { state.ghost = null; },
});

document.querySelectorAll('#toolbar .tool').forEach((btn) => {
  btn.addEventListener('click', () => {
    sounds.ensure();
    setTool(btn.dataset.tool);
  });
});
btnPlay.addEventListener('click', () => {
  sounds.ensure();
  if (state.screen !== 'play') {
    startPlay();
    return;
  }
  state.running = !state.running;
  refreshHud();
});
btnShake.addEventListener('click', () => { sounds.ensure(); startShake(); });
btnWreck.addEventListener('click', () => {
  sounds.ensure();
  if (state.screen === 'play') spawnWrecker(engine, 620, 60, 700, 260);
  refreshHud();
});
btnClear.addEventListener('click', () => { sounds.ensure(); clearYard(); });
btnSound.addEventListener('click', () => {
  sounds.ensure();
  sounds.setMuted(!sounds.muted);
  btnSound.textContent = sounds.muted ? 'Sound off' : 'Sound on';
});

// Impact sounds: the engine calls back on hard landings.
engine.onImpact = (strength, x, y) => {
  if (state.crashCooldown <= 0) {
    sounds.thud(strength);
    state.crashCooldown = 0.12;
  }
};

// ---- boot -------------------------------------------------------------------
buildStarterYard(engine);
state.targetBefore = targetStanding();

const scene = sceneFromUrl();
if (scene) {
  const setup = applyScene(engine, scene);
  state.screen = setup.screen;
  state.running = setup.running;
  state.score = setup.score || 0;
  state.note = setup.note || '';
  if (scene === 'build' && setup.dragFrom && setup.dragTo) {
    state.dragStart = { x: setup.dragFrom.x, y: setup.dragFrom.y, point: null };
    state.mouse = { x: setup.dragTo.x, y: setup.dragTo.y };
  }
  if (scene === 'result') {
    state.shakeBefore = setup.total || 0;
    state.shakeAfter = setup.standing || 0;
    state.shakePhase = 'scored';
    showResult();
  } else if (scene === 'title') {
    showTitle();
  }
  refreshHud();
} else {
  showTitle();
  refreshHud();
}

// ---- main loop ---------------------------------------------------------------
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.crashCooldown = Math.max(0, state.crashCooldown - dt);

  if (state.running) {
    acc += dt;
    while (acc >= STEP) {
      engine.step(STEP);
      acc -= STEP;
    }
    if (state.shakePhase === 'shaking') {
      state.shakeTimer -= dt;
      if (state.shakeTimer <= 0) finishShake();
    }
    checkKnockdown();
  }

  // Particles age out.
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].life -= dt;
    particles[i].y -= 24 * dt;
    if (particles[i].life <= 0) particles.splice(i, 1);
  }

  drawScene(ctx, engine, state);
  drawParticles(ctx, particles);

  // A one-line note under the yard while it matters.
  if (state.note) {
    ctx.save();
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,26,34,0.85)';
    const w = ctx.measureText(state.note).width + 24;
    ctx.fillRect((YARD.width - w) / 2, YARD.height - 34, w, 26);
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(state.note, YARD.width / 2, YARD.height - 15);
    ctx.restore();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A hook the screenshot driver uses: the scene is settled once the first
// frames have drawn, so a headless capture can wait for this flag.
window.__tumbleworksReady = true;
