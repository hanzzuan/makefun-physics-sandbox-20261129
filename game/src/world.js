// The yard: ground, build pad, target tower and the demo scenes.
// All geometry here is the game's own — no copied level from any other game.

import { Ball, Block, Stick, VerletPoint, Wheel } from './physics.js';

export const YARD = {
  width: 1000,
  height: 620,
  groundY: 560,
  padX: 300, // build pad: a striped strip the shake test scores on
  padW: 260,
  towerX: 780, // the red target tower's centre
  towerBaseY: 560,
};

/** A cheerful palette, one colour per part kind. */
export const PALETTE = {
  beam: '#8a5a2b',
  block: ['#e2574c', '#f2a541', '#4c9be2', '#57b26a', '#9b6dd6'],
  ball: ['#e2574c', '#f2a541', '#4c9be2', '#57b26a'],
  wheel: '#3a4556',
  chain: '#5a6675',
  joint: '#2b2f36',
  pin: '#ffd23d',
};

/** Build a stack of blocks into a tower, `rows` high, `cols` wide. */
export function buildTower(engine, cx, baseY, rows, cols, size = 44) {
  const blocks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = cx + (c - (cols - 1) / 2) * (size + 2);
      const y = baseY - size / 2 - r * (size + 2);
      const color = PALETTE.block[(r + c) % PALETTE.block.length];
      blocks.push(engine.addBlock(new Block(x, y, size, color)));
    }
  }
  return blocks;
}

/** Build a little bridge of beams across a gap, pinned at both ends. */
export function buildBridge(engine, x0, x1, y, segments = 5) {
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const x = x0 + ((x1 - x0) * i) / segments;
    const p = new VerletPoint(x, y, i === 0 || i === segments);
    engine.addPoint(p);
    points.push(p);
  }
  const sticks = [];
  for (let i = 0; i < segments; i++) {
    sticks.push(engine.addStick(new Stick(points[i], points[i + 1], 'beam')));
  }
  // A shallow arch above the deck keeps the bridge from sagging flat.
  const mid = points[Math.floor(segments / 2)];
  const peak = new VerletPoint((x0 + x1) / 2, y - 46);
  engine.addPoint(peak);
  sticks.push(engine.addStick(new Stick(points[0], peak, 'brace')));
  sticks.push(engine.addStick(new Stick(points[segments], peak, 'brace')));
  sticks.push(engine.addStick(new Stick(mid, peak, 'brace')));
  return { points, sticks };
}

/** Build a wobbly cart: two wheels joined by a beam deck with a block on top. */
export function buildCart(engine, x, groundY) {
  const wheelR = 22;
  const y = groundY - wheelR;
  const front = engine.addWheel(new Wheel(x + 52, y, wheelR));
  const back = engine.addWheel(new Wheel(x - 52, y, wheelR));
  const deckA = new VerletPoint(x - 52, y - wheelR - 4);
  const deckB = new VerletPoint(x + 52, y - wheelR - 4);
  engine.addPoint(deckA);
  engine.addPoint(deckB);
  engine.addStick(new Stick(deckA, front.hub, 'beam'));
  engine.addStick(new Stick(deckB, back.hub, 'beam'));
  engine.addStick(new Stick(deckA, deckB, 'beam'));
  const crate = engine.addBlock(new Block(x, y - wheelR - 30, 40, '#f2a541'));
  engine.addStick(new Stick(deckA, crate.corners[3], 'brace'));
  engine.addStick(new Stick(deckB, crate.corners[2], 'brace'));
  return { front, back, deckA, deckB, crate };
}

/** Hang a wrecking ball from a crane point at the top of the yard. */
export function spawnWrecker(engine, anchorX, anchorY, ballX, ballY) {
  const anchor = new VerletPoint(anchorX, anchorY, true);
  engine.addPoint(anchor);
  const ball = new Ball(ballX, ballY, 30, '#3a4556');
  engine.addBall(ball);
  // A short chain of links so the ball swings instead of hanging stiff.
  const links = 5;
  let prev = anchor;
  const chain = [anchor];
  for (let i = 1; i < links; i++) {
    const t = i / links;
    const p = new VerletPoint(
      anchorX + (ballX - anchorX) * t,
      anchorY + (ballY - anchorY) * t,
    );
    p.radius = 3;
    engine.addPoint(p);
    engine.addStick(new Stick(prev, p, 'chain'));
    chain.push(p);
    prev = p;
  }
  engine.addStick(new Stick(prev, ball.point, 'chain'));
  // Give the ball a sideways shove so it starts swinging at once.
  ball.point.px = ball.point.x + 14;
  return { anchor, ball, chain };
}

/** The red target tower on the right of the yard — the wrecker's job. */
export function buildTargetTower(engine) {
  return buildTower(engine, YARD.towerX, YARD.towerBaseY, 4, 2, 44);
}

/** A ready-made starter yard: bridge, cart and target tower, for new players. */
export function buildStarterYard(engine) {
  engine.clear();
  buildBridge(engine, 90, 250, 470, 5);
  buildCart(engine, 430, YARD.groundY);
  buildTargetTower(engine);
  return engine;
}

// ---------------------------------------------------------------- demo scenes
// Deterministic setups for the screenshots (?scene=...). Each one builds a
// real yard with the same tools the player uses, then lets physics run.

/** A half-built tower on the pad with a beam mid-drag and the toolbar up. */
export function sceneBuild(engine) {
  engine.clear();
  buildTower(engine, YARD.padX + YARD.padW / 2, YARD.groundY, 3, 2, 44);
  buildCart(engine, 640, YARD.groundY);
  buildTargetTower(engine);
  // A fresh beam, freshly placed, still held by the builder's drag.
  const a = new VerletPoint(430, 330);
  const b = new VerletPoint(500, 300);
  engine.addPoint(a);
  engine.addPoint(b);
  engine.addStick(new Stick(a, b, 'beam'));
  return { dragFrom: { x: 430, y: 330 }, dragTo: { x: 500, y: 300 } };
}

/** The collapse moment: tower mid-topple with the wrecker swinging through. */
export function sceneCollapse(engine) {
  engine.clear();
  const tower = buildTower(engine, YARD.towerX, YARD.towerBaseY, 5, 2, 44);
  // Tip the top two rows so the tower is visibly mid-collapse.
  for (const block of tower.slice(6)) {
    for (const p of block.points) {
      p.x += 26;
      p.px = p.x + 6;
      p.py = p.y - 4;
    }
  }
  buildTower(engine, YARD.padX + YARD.padW / 2, YARD.groundY, 3, 2, 44);
  const wrecker = spawnWrecker(engine, 620, 60, 700, 260);
  wrecker.ball.point.px = wrecker.ball.point.x + 22;
  buildCart(engine, 300, YARD.groundY);
  // Let physics run a few beats so parts are genuinely in motion.
  for (let i = 0; i < 14; i++) engine.step(1 / 60);
  return { wrecker };
}

/** The result: the shake test has finished, blocks counted, score on screen. */
export function sceneResult(engine) {
  engine.clear();
  const tower = buildTower(engine, YARD.padX + YARD.padW / 2, YARD.groundY, 3, 3, 44);
  // One block has tumbled off the pad — the honest result of a shake.
  const fallen = tower[tower.length - 1];
  for (const p of fallen.points) {
    p.x += 150;
    p.y -= 10;
  }
  buildTargetTower(engine);
  for (let i = 0; i < 30; i++) engine.step(1 / 60);
  const standing = engine.standingBlocks(60).length;
  return { standing, total: tower.length };
}
