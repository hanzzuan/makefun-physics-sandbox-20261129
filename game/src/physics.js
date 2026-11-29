// Tumbleworks verlet physics engine — points, sticks and rolling circles.
// Written from scratch for this game: no physics library is used anywhere.

export const GRAVITY = 1400; // px per second squared, tuned for a 1000x620 yard

/** One verlet point: current position, previous position, pin state. */
export class VerletPoint {
  constructor(x, y, pinned = false) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.pinned = pinned;
    this.radius = 5;
    this.id = VerletPoint.nextId++;
  }
  /** Nudge the point as if dragged: move it and its previous spot together. */
  teleport(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    this.x = x;
    this.y = y;
    this.px += dx;
    this.py += dy;
  }
  /** Verlet step: keep velocity from the last step, add gravity, damp a little. */
  step(dt, gravity, damping) {
    if (this.pinned) {
      this.px = this.x;
      this.py = this.y;
      return;
    }
    const vx = (this.x - this.px) * damping;
    const vy = (this.y - this.py) * damping;
    this.px = this.x;
    this.py = this.y;
    this.x += vx;
    this.y += vy + gravity * dt * dt;
  }
}
VerletPoint.nextId = 1;

/** A stick (beam) holding two points at a fixed rest length. */
export class Stick {
  constructor(a, b, kind = 'beam') {
    this.a = a;
    this.b = b;
    this.kind = kind; // 'beam' | 'brace' | 'chain' | 'spoke'
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    this.broken = false;
    // Chains sag and stretch; beams and braces stay rigid.
    this.stiffness = kind === 'chain' ? 0.6 : 1;
  }
  /** Pull both ends toward the rest length, splitting the correction. */
  satisfy() {
    if (this.broken) return;
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const diff = ((dist - this.rest) / dist) * 0.5 * this.stiffness;
    const ox = dx * diff;
    const oy = dy * diff;
    const aFree = this.a.pinned ? 0 : 1;
    const bFree = this.b.pinned ? 0 : 1;
    const total = aFree + bFree;
    if (total === 0) return;
    this.a.x += (ox * 2 * aFree) / total;
    this.a.y += (oy * 2 * aFree) / total;
    this.b.x -= (ox * 2 * bFree) / total;
    this.b.y -= (oy * 2 * bFree) / total;
  }
}

/** A rolling ball: one point with a radius, drawn as a circle. */
export class Ball {
  constructor(x, y, radius, color) {
    this.point = new VerletPoint(x, y);
    this.point.radius = radius;
    this.radius = radius;
    this.color = color;
    this.spin = 0;
    this.id = Ball.nextId++;
  }
}
Ball.nextId = 1;

/** A wheel: a ball with a hub and rim points joined by spokes, so it rolls visibly. */
export class Wheel {
  constructor(x, y, radius) {
    this.hub = new VerletPoint(x, y);
    this.hub.radius = 6;
    this.radius = radius;
    this.rim = [];
    this.spokes = [];
    const count = 6;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const p = new VerletPoint(x + Math.cos(ang) * radius, y + Math.sin(ang) * radius);
      p.radius = 4;
      this.rim.push(p);
      this.spokes.push(new Stick(this.hub, p, 'spoke'));
    }
    for (let i = 0; i < count; i++) {
      this.spokes.push(new Stick(this.rim[i], this.rim[(i + 1) % count], 'spoke'));
    }
    this.id = Wheel.nextId++;
  }
  get points() {
    return [this.hub, ...this.rim];
  }
}
Wheel.nextId = 1;

/** A block: four corner points with edge sticks and two cross braces. */
export class Block {
  constructor(x, y, size, color) {
    const h = size / 2;
    this.corners = [
      new VerletPoint(x - h, y - h),
      new VerletPoint(x + h, y - h),
      new VerletPoint(x + h, y + h),
      new VerletPoint(x - h, y + h),
    ];
    this.sticks = [];
    for (let i = 0; i < 4; i++) {
      this.sticks.push(new Stick(this.corners[i], this.corners[(i + 1) % 4], 'beam'));
    }
    this.sticks.push(new Stick(this.corners[0], this.corners[2], 'brace'));
    this.sticks.push(new Stick(this.corners[1], this.corners[3], 'brace'));
    this.size = size;
    this.color = color;
    this.id = Block.nextId++;
    // The block's home spot, used by the shake test to judge "still standing".
    this.homeX = x;
    this.homeY = y;
  }
  get points() {
    return this.corners;
  }
  /** Centre of the block right now. */
  centre() {
    let x = 0;
    let y = 0;
    for (const p of this.corners) {
      x += p.x;
      y += p.y;
    }
    return { x: x / 4, y: y / 4 };
  }
  /** How far the block has wandered from where it was built. */
  drift() {
    const c = this.centre();
    return Math.hypot(c.x - this.homeX, c.y - this.homeY);
  }
}
Block.nextId = 1;

/** The whole yard: every point, stick, ball, wheel and block, stepped together. */
export class Engine {
  constructor(width, height, groundY) {
    this.width = width;
    this.height = height;
    this.groundY = groundY;
    this.points = [];
    this.sticks = [];
    this.balls = [];
    this.wheels = [];
    this.blocks = [];
    this.gravity = GRAVITY;
    this.damping = 0.995;
    this.iterations = 5;
    this.shake = 0; // remaining shake seconds; ground jolts while > 0
    this.shakeTime = 0;
    this.onImpact = null; // (strength, x, y) => void, for sound + particles
  }

  addPoint(p) {
    this.points.push(p);
    return p;
  }
  addStick(s) {
    this.sticks.push(s);
    return s;
  }
  addBall(ball) {
    this.balls.push(ball);
    this.points.push(ball.point);
    return ball;
  }
  addWheel(wheel) {
    this.wheels.push(wheel);
    this.points.push(...wheel.points);
    this.sticks.push(...wheel.spokes);
    return wheel;
  }
  addBlock(block) {
    this.blocks.push(block);
    this.points.push(...block.points);
    this.sticks.push(...block.sticks);
    return block;
  }

  /** Remove every part whose points all lie within `radius` of (x, y). */
  eraseAt(x, y, radius = 26) {
    const hit = (p) => Math.hypot(p.x - x, p.y - y) <= radius;
    const dropPoints = new Set();
    for (const b of this.blocks) if (b.points.some(hit)) b.points.forEach((p) => dropPoints.add(p));
    for (const w of this.wheels) if (w.points.some(hit)) w.points.forEach((p) => dropPoints.add(p));
    for (const b of this.balls) if (hit(b.point)) dropPoints.add(b.point);
    for (const p of this.points) if (hit(p)) dropPoints.add(p);
    if (dropPoints.size === 0) return 0;
    this.blocks = this.blocks.filter((b) => !b.points.some((p) => dropPoints.has(p)));
    this.wheels = this.wheels.filter((w) => !w.points.some((p) => dropPoints.has(p)));
    this.balls = this.balls.filter((b) => !dropPoints.has(b.point));
    this.sticks = this.sticks.filter((s) => !dropPoints.has(s.a) && !dropPoints.has(s.b));
    this.points = this.points.filter((p) => !dropPoints.has(p));
    return dropPoints.size;
  }

  /** The nearest free point within `radius` of (x, y), or null. */
  nearestPoint(x, y, radius = 22) {
    let best = null;
    let bestD = radius;
    for (const p of this.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  clear() {
    this.points = [];
    this.sticks = [];
    this.balls = [];
    this.wheels = [];
    this.blocks = [];
    this.shake = 0;
  }

  /** One fixed step of the world. */
  step(dt) {
    // A shake jolts the ground sideways in a quick sine wobble.
    let groundShift = 0;
    if (this.shake > 0) {
      this.shake -= dt;
      this.shakeTime += dt;
      groundShift = Math.sin(this.shakeTime * 28) * 26 * Math.min(1, this.shake * 2);
    }
    for (const p of this.points) p.step(dt, this.gravity, this.damping);
    for (let i = 0; i < this.iterations; i++) {
      for (const s of this.sticks) s.satisfy();
      this.collideCircles();
      this.collideGround(groundShift);
      this.collideWalls();
    }
    // Spin balls and wheels from how far their point travelled sideways.
    for (const b of this.balls) {
      b.spin += (b.point.x - b.point.px) / Math.max(1, b.radius);
    }
  }

  /** Circles push each other apart: balls, wheels and block corners. */
  collideCircles() {
    const circles = [];
    for (const b of this.balls) circles.push(b.point);
    for (const w of this.wheels) circles.push(w.hub);
    for (const p of this.points) {
      if (p.radius >= 5) circles.push(p);
    }
    // De-duplicated by point identity: a point may appear twice above.
    const seen = new Set();
    const list = circles.filter((p) => {
      if (seen.has(p)) return false;
      seen.add(p);
      return true;
    });
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        // Points joined by a stick already hold their distance; skip them.
        if (this.areJoined(a, b)) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        const ox = dx * push;
        const oy = dy * push;
        const aFree = a.pinned ? 0 : 1;
        const bFree = b.pinned ? 0 : 1;
        const total = aFree + bFree;
        if (total === 0) continue;
        a.x -= (ox * 2 * aFree) / total;
        a.y -= (oy * 2 * aFree) / total;
        b.x += (ox * 2 * bFree) / total;
        b.y += (oy * 2 * bFree) / total;
      }
    }
  }

  /** True when a stick directly joins points a and b. */
  areJoined(a, b) {
    for (const s of this.sticks) {
      if ((s.a === a && s.b === b) || (s.a === b && s.b === a)) return true;
    }
    return false;
  }

  /** The floor: points rest on it, bounce a little, and report hard landings. */
  collideGround(groundShift) {
    for (const p of this.points) {
      if (p.y + p.radius > this.groundY) {
        const impact = p.y - p.py;
        p.y = this.groundY - p.radius;
        // A little bounce: reflect part of the downward speed.
        p.py = p.y + (p.y - p.py) * 0.35;
        if (groundShift !== 0 && !p.pinned) p.x += groundShift * 0.06;
        if (impact > 9 && this.onImpact) this.onImpact(Math.min(1, impact / 26), p.x, p.y);
      }
    }
  }

  /** The yard's side walls and ceiling keep parts inside. */
  collideWalls() {
    for (const p of this.points) {
      if (p.x < p.radius) p.x = p.radius;
      if (p.x > this.width - p.radius) p.x = this.width - p.radius;
      if (p.y < p.radius) p.y = p.radius;
    }
  }

  /** How many player-built blocks are still near where they were built. */
  standingBlocks(maxDrift = 60) {
    return this.blocks.filter((b) => b.drift() < maxDrift);
  }

  get partCount() {
    return this.blocks.length + this.balls.length + this.wheels.length + this.sticks.filter((s) => s.kind === 'beam').length;
  }
}
