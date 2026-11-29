// render.js — every pixel of TUMBLEWORKS.
// One job: draw the world, toolbar, HUD and overlays on one canvas.

import { VIEW_W, VIEW_H, TOOLBAR_H, PARTS, MATERIALS, PALETTE } from './config.js';

// Toolbar geometry (shared with input.js hit-testing).
export const TOOLBAR = {
  buttons: PARTS.map((p, i) => ({ id: p.id, label: p.label, x: 10 + i * 92, y: 8, w: 86, h: 48 })),
  play: { x: 942, y: 8, w: 96, h: 48 },
  reset: { x: 1044, y: 8, w: 96, h: 48 },
  levels: [0, 1, 2, 3].map((i) => ({ index: i, x: 1150 + (i % 2) * 62, y: 8 + Math.floor(i / 2) * 26, w: 58, h: 22 })),
};

export function toolbarHit(x, y) {
  if (y > TOOLBAR_H) return null;
  for (const b of TOOLBAR.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { type: 'part', id: b.id };
  }
  const p = TOOLBAR.play;
  if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return { type: 'play' };
  const r = TOOLBAR.reset;
  if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'reset' };
  for (const l of TOOLBAR.levels) {
    if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) return { type: 'level', index: l.index };
  }
  return { type: 'bar' };
}

export function draw(ctx, world, ui) {
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world);
  drawGoalZone(ctx, world);
  drawTerrain(ctx, world);
  drawAnchors(ctx, world);
  for (const part of world.parts) drawPart(ctx, part, world);
  drawDust(ctx, world);
  ctx.restore();
  drawToolbar(ctx, world, ui);
  drawHud(ctx, world, ui);
  if (ui.drag) drawGhost(ctx, ui);
  if (ui.screen === 'title') drawTitle(ctx, world);
  else if (world.mode === 'win') drawWin(ctx, world);
  else if (world.mode === 'lose') drawLose(ctx, world);
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Workshop back wall: faint pegboard dots + a big window frame.
  ctx.fillStyle = 'rgba(120, 85, 40, 0.10)';
  for (let x = 30; x < VIEW_W; x += 46) {
    for (let y = 90; y < 460; y += 46) {
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(90, 60, 25, 0.25)';
  ctx.lineWidth = 10;
  ctx.strokeRect(60, 90, 260, 190);
  ctx.strokeStyle = 'rgba(90, 60, 25, 0.15)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(190, 90); ctx.lineTo(190, 280); ctx.moveTo(60, 185); ctx.lineTo(320, 185); ctx.stroke();
  // Sun glow through the window.
  const sun = ctx.createRadialGradient(190, 185, 10, 190, 185, 150);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.55)');
  sun.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(40, 70, 300, 230);
}

function drawGoalZone(ctx, world) {
  const z = world.level.goalZone;
  if (!z) return;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = PALETTE.hazard;
  ctx.fillRect(z.x, z.y, z.w, z.h);
  ctx.fillStyle = PALETTE.hazardDark;
  for (let x = z.x - z.h; x < z.x + z.w; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, z.y + z.h); ctx.lineTo(x + 14, z.y + z.h); ctx.lineTo(x + 14 + z.h, z.y); ctx.lineTo(x + z.h, z.y);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.paper;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', z.x + z.w / 2, z.y + z.h / 2 + 7);
  ctx.restore();
}

function drawTerrain(ctx, world) {
  for (const s of world.level.terrain) {
    // Earth below the segment.
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.lineTo(s.x2, VIEW_H);
    ctx.lineTo(s.x1, VIEW_H);
    ctx.closePath();
    ctx.fillStyle = PALETTE.ground;
    ctx.fill();
    // Grass / workbench top edge.
    ctx.strokeStyle = PALETTE.groundTop;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    ctx.strokeStyle = PALETTE.groundDark;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1 + 6); ctx.lineTo(s.x2, s.y2 + 6); ctx.stroke();
  }
}

function drawAnchors(ctx, world) {
  for (const a of world.anchors) {
    ctx.fillStyle = '#4a4a52';
    ctx.beginPath(); ctx.arc(a.x, a.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c3cedb';
    ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a4a52';
    ctx.beginPath(); ctx.arc(a.x, a.y, 2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPart(ctx, part, world) {
  const M = MATERIALS[part.mat] || MATERIALS.wood;
  if (part.kind === 'beam') {
    const [a, m, b] = part.particles;
    drawThickLine(ctx, a, m, M);
    drawThickLine(ctx, m, b, M);
    for (const p of [a, b]) {
      ctx.fillStyle = M.dark;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (part.kind === 'box') {
    const pts = part.particles;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = M.color;
    ctx.fill();
    ctx.strokeStyle = M.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Crack lines for a stone look.
    const cx = (pts[0].x + pts[2].x) / 2;
    const cy = (pts[0].y + pts[2].y) / 2;
    ctx.strokeStyle = M.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 8); ctx.lineTo(cx - 2, cy + 2); ctx.lineTo(cx + 8, cy - 4);
    ctx.moveTo(cx + 4, cy + 10); ctx.lineTo(cx + 12, cy + 14);
    ctx.stroke();
  } else if (part.kind === 'ball' || part.kind === 'weight') {
    const p = part.particles[0];
    ctx.fillStyle = part.kind === 'weight' ? '#6d6d68' : M.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.3, 0, Math.PI * 2); ctx.fill();
    if (part.kind === 'weight') {
      ctx.fillStyle = '#2b2118';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KG', p.x, p.y + 5);
    }
  } else if (part.kind === 'wheel') {
    const p = part.particles[0];
    ctx.fillStyle = M.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#17171a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spokes rotate with distance travelled.
    const ang = p.x * 0.05;
    ctx.strokeStyle = '#8d99a8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = ang + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(a) * (p.r - 5), p.y - Math.sin(a) * (p.r - 5));
      ctx.lineTo(p.x + Math.cos(a) * (p.r - 5), p.y + Math.sin(a) * (p.r - 5));
      ctx.stroke();
    }
    ctx.fillStyle = '#c3cedb';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
  } else if (part.kind === 'rope') {
    ctx.strokeStyle = M.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(part.particles[0].x, part.particles[0].y);
    for (const p of part.particles) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  } else if (part.kind === 'spring') {
    const [a, b] = part.particles;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.strokeStyle = M.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const coils = 7;
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = (i % 2 === 0 ? 1 : -1) * 8;
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawThickLine(ctx, a, b, M) {
  ctx.strokeStyle = M.dark;
  ctx.lineWidth = M.thick + 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = M.color;
  ctx.lineWidth = M.thick;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = M.light;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}

function drawDust(ctx, world) {
  for (const d of world.dust) {
    ctx.globalAlpha = Math.max(0, d.life * 1.6);
    ctx.fillStyle = '#cbb98f';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawToolbar(ctx, world, ui) {
  ctx.fillStyle = PALETTE.toolbar;
  ctx.fillRect(0, 0, VIEW_W, TOOLBAR_H);
  for (const b of TOOLBAR.buttons) {
    const hot = ui.selected === b.id;
    ctx.fillStyle = hot ? PALETTE.toolbarBtnHot : PALETTE.toolbarBtn;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 20);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,248,231,0.75)';
    const def = PARTS.find((p) => p.id === b.id);
    ctx.fillText(def.kind === 'erase' ? 'remove' : def.mat || '', b.x + b.w / 2, b.y + 36);
  }
  const play = TOOLBAR.play;
  ctx.fillStyle = world.mode === 'run' ? '#c98a2b' : PALETTE.good;
  roundRect(ctx, play.x, play.y, play.w, play.h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.mode === 'run' ? '❚❚ PAUSE' : '▶ PLAY', play.x + play.w / 2, play.y + 30);
  const reset = TOOLBAR.reset;
  ctx.fillStyle = '#6d5a44';
  roundRect(ctx, reset.x, reset.y, reset.w, reset.h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.fillText('↺ RESET', reset.x + reset.w / 2, reset.y + 30);
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const names = ['Bridge', 'Vehicle', 'Tower', 'Free'];
  for (const l of TOOLBAR.levels) {
    const hot = world.level.id === ['bridge', 'vehicle', 'tower', 'free'][l.index];
    ctx.fillStyle = hot ? PALETTE.toolbarBtnHot : PALETTE.toolbarBtn;
    roundRect(ctx, l.x, l.y, l.w, l.h, 5);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(names[l.index], l.x + 5, l.y + 15);
  }
}

function drawHud(ctx, world, ui) {
  ctx.fillStyle = 'rgba(43, 33, 24, 0.82)';
  roundRect(ctx, 10, TOOLBAR_H + 8, 460, 64, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.level.name, 22, TOOLBAR_H + 32);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,248,231,0.85)';
  ctx.fillText(world.level.objective, 22, TOOLBAR_H + 54);
  // Right HUD: timer + parts.
  ctx.fillStyle = 'rgba(43, 33, 24, 0.82)';
  roundRect(ctx, VIEW_W - 250, TOOLBAR_H + 8, 240, 64, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const t = world.level.timeLimit > 0
    ? `⏱ ${Math.max(0, world.level.timeLimit - world.runTime).toFixed(1)}s`
    : '⏱ ∞';
  ctx.fillText(t, VIEW_W - 22, TOOLBAR_H + 32);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,248,231,0.85)';
  ctx.fillText(`Parts: ${world.parts.length}   ${world.mode === 'run' ? 'RUNNING' : world.mode.toUpperCase()}`, VIEW_W - 22, TOOLBAR_H + 54);
  if (ui.hint) {
    ctx.fillStyle = 'rgba(43, 33, 24, 0.7)';
    roundRect(ctx, 10, VIEW_H - 34, ctx.measureText(ui.hint).width + 24, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ui.hint, 22, VIEW_H - 17);
  }
}

function drawGhost(ctx, ui) {
  const d = ui.drag;
  ctx.save();
  ctx.strokeStyle = PALETTE.ghost;
  ctx.fillStyle = PALETTE.ghost;
  ctx.lineWidth = 5;
  ctx.setLineDash([8, 6]);
  if (d.kind === 'beam' || d.kind === 'spring' || d.kind === 'rope') {
    ctx.beginPath(); ctx.moveTo(d.x1, d.y1); ctx.lineTo(d.x2, d.y2); ctx.stroke();
    ctx.beginPath(); ctx.arc(d.x1, d.y1, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(d.x2, d.y2, 7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(d.x2, d.y2, d.r || 24, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(30, 20, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = PALETTE.paper;
  roundRect(ctx, VIEW_W / 2 - 320, VIEW_H / 2 - 130, 640, 260, 16);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '17px system-ui, sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, VIEW_W / 2, VIEW_H / 2 + 10 + i * 28));
}

function drawTitle(ctx, world) {
  overlay(ctx, 'TUMBLEWORKS', [
    'Build it. Run it. Watch it tumble.',
    'Pick a part, drag to build, press PLAY — then improve the wreck.',
    'Keys: 1-4 levels · Space play/pause · R reset · Click to start',
  ], PALETTE.accent);
}

function drawWin(ctx, world) {
  overlay(ctx, 'LEVEL CLEAR!', [
    `${world.level.name}  ·  Score ${world.score}`,
    `Time ${world.runTime.toFixed(1)}s  ·  ${world.builtCount} parts built`,
    'Press N for the next level, or R to rebuild it better.',
  ], PALETTE.good);
}

function drawLose(ctx, world) {
  overlay(ctx, 'TUMBLED!', [
    'That build did not hold. Break it down and try a stronger one.',
    'Planks snap, girders hold — and a second beam shares the load.',
    'Press R to rebuild.',
  ], PALETTE.bad);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
