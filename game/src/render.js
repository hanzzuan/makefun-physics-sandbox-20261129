// Canvas drawing for Tumbleworks: sky, yard, parts, ghosts and HUD hints.
// Nothing here loads anything — every shape is drawn with canvas paths.

import { PALETTE, YARD } from './world.js';

/** Draw the whole yard for one frame. */
export function drawScene(ctx, engine, view) {
  const { width, height, groundY } = YARD;
  drawSky(ctx, width, height, groundY);
  drawGround(ctx, width, height, groundY, engine.shakeTime);
  drawPad(ctx, groundY);
  drawTowerMarker(ctx);
  drawSticks(ctx, engine);
  drawBlocks(ctx, engine);
  drawWheels(ctx, engine);
  drawBalls(ctx, engine);
  drawJoints(ctx, engine);
  drawGhost(ctx, view);
  drawDragLine(ctx, view);
}

function drawSky(ctx, width, height, groundY) {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#7fb8e8');
  sky.addColorStop(1, '#d8ecf9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);
  // A few lazy clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  cloud(ctx, 120, 80, 1);
  cloud(ctx, 420, 55, 0.7);
  cloud(ctx, 760, 95, 0.9);
  cloud(ctx, 900, 50, 0.6);
  // The sun.
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath();
  ctx.arc(905, 70, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,61,0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(905, 70, 44, 0, Math.PI * 2);
  ctx.stroke();
  // Distant hills.
  ctx.fillStyle = '#a8c98a';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(180, groundY - 90, 380, groundY);
  ctx.quadraticCurveTo(620, groundY - 70, 820, groundY);
  ctx.quadraticCurveTo(920, groundY - 50, 1000, groundY);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 20 * s, y - 6 * s, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 40 * s, y, 16 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, width, height, groundY, shakeTime) {
  const shift = engineShakeOffset(shakeTime);
  ctx.fillStyle = '#8a6b3f';
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.fillStyle = '#6f9e4f';
  ctx.fillRect(0, groundY, width, 12);
  // Grass tufts, shifted a touch while the ground shakes.
  ctx.strokeStyle = '#5d8a42';
  ctx.lineWidth = 2;
  for (let x = 20; x < width; x += 46) {
    const gx = x + shift;
    ctx.beginPath();
    ctx.moveTo(gx, groundY + 2);
    ctx.lineTo(gx - 4, groundY - 8);
    ctx.moveTo(gx + 4, groundY + 2);
    ctx.lineTo(gx + 8, groundY - 7);
    ctx.stroke();
  }
  // Pebbles.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 60; x < width; x += 90) {
    ctx.beginPath();
    ctx.ellipse(x + shift * 0.5, groundY + 34, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function engineShakeOffset(shakeTime) {
  return 0; // the engine jolts parts, not the drawing; kept for symmetry
}

function drawPad(ctx, groundY) {
  const { padX, padW } = YARD;
  ctx.save();
  ctx.fillStyle = 'rgba(255,210,61,0.25)';
  ctx.fillRect(padX, groundY - 6, padW, 6);
  ctx.strokeStyle = '#e8a91c';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(padX, groundY - 150, padW, 150);
  ctx.setLineDash([]);
  ctx.fillStyle = '#7a5a10';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD PAD — shake test scores here', padX + padW / 2, groundY - 158);
  ctx.restore();
}

function drawTowerMarker(ctx) {
  const { towerX, towerBaseY } = YARD;
  ctx.save();
  ctx.fillStyle = '#c0392b';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ TARGET TOWER — knock it down! ▼', towerX, towerBaseY - 268);
  ctx.restore();
}

function drawSticks(ctx, engine) {
  for (const s of engine.sticks) {
    if (s.broken) continue;
    ctx.beginPath();
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    if (s.kind === 'chain') {
      ctx.strokeStyle = PALETTE.chain;
      ctx.lineWidth = 3;
    } else if (s.kind === 'brace') {
      ctx.strokeStyle = 'rgba(138,90,43,0.75)';
      ctx.lineWidth = 3;
    } else if (s.kind === 'spoke') {
      ctx.strokeStyle = '#5a6675';
      ctx.lineWidth = 3;
    } else {
      ctx.strokeStyle = PALETTE.beam;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
    }
    ctx.stroke();
  }
}

function drawBlocks(ctx, engine) {
  for (const block of engine.blocks) {
    const [a, b, c, d] = block.corners;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = block.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // A rivet dot in the middle so blocks read as built parts, not tiles.
    const ctr = block.centre();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(ctr.x, ctr.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheels(ctx, engine) {
  for (const wheel of engine.wheels) {
    ctx.beginPath();
    ctx.arc(wheel.hub.x, wheel.hub.y, wheel.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#2f3a49';
    ctx.fill();
    ctx.strokeStyle = '#1d232e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wheel.hub.x, wheel.hub.y, wheel.radius - 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.arc(wheel.hub.x, wheel.hub.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBalls(ctx, engine) {
  for (const ball of engine.balls) {
    const p = ball.point;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = ball.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // A spoke line that turns with the roll, so motion is visible.
    const ang = ball.spin;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(ang) * ball.radius, p.y + Math.sin(ang) * ball.radius);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJoints(ctx, engine) {
  ctx.fillStyle = PALETTE.joint;
  for (const p of engine.points) {
    if (p.pinned) {
      // Pinned joints wear a gold star.
      drawStar(ctx, p.x, p.y, 9);
      continue;
    }
    if (p.radius <= 4) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = PALETTE.pin;
  ctx.strokeStyle = '#7a5a10';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The ghost preview of the part about to be placed. */
function drawGhost(ctx, view) {
  if (!view.ghost) return;
  const g = view.ghost;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([6, 5]);
  if (g.kind === 'block') {
    ctx.strokeStyle = '#e2574c';
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x - 22, g.y - 22, 44, 44);
  } else if (g.kind === 'ball') {
    ctx.strokeStyle = '#4c9be2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (g.kind === 'wheel') {
    ctx.strokeStyle = '#2f3a49';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (g.kind === 'wrecker') {
    ctx.strokeStyle = '#5a6675';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(g.x, g.y - 30);
    ctx.lineTo(g.x, 60);
    ctx.stroke();
  }
  ctx.restore();
}

/** The beam being dragged out, from its start joint to the cursor. */
function drawDragLine(ctx, view) {
  if (!view.dragStart) return;
  ctx.save();
  ctx.strokeStyle = '#ffb63d';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(view.dragStart.x, view.dragStart.y);
  ctx.lineTo(view.mouse.x, view.mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffb63d';
  ctx.beginPath();
  ctx.arc(view.dragStart.x, view.dragStart.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Small floating text particles, drawn over the scene. */
export function drawParticles(ctx, particles) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.font = `bold ${p.size}px "Trebuchet MS", sans-serif`;
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();
}
