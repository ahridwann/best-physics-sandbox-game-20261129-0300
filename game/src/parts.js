// parts.js — part factory: build physics bodies for each toolbar part.
// One job: turn a placement (kind + points) into particles and links.
//
// Every part gets an id and a `solids` list of links that also collide as
// segments. Beam-like parts are three particles (ends + middle) with two
// half-links and one chord link, so a load on the middle stretches the
// halves until they snap. Joints are zero-length rigid links that weld a
// new endpoint onto an existing joint particle or anchor.

import { Particle, Link } from './physics.js';
import { MATERIALS } from './config.js';

let nextPartId = 1;

function massFor(mat, area) {
  // area in px^2; density scales it. invMass must stay sane for verlet.
  return 1 / Math.max(1, area * MATERIALS[mat].density * 0.02);
}

function addJoint(phys, part, a, b) {
  const j = new Link(a, b, { stiff: 1, breakStrain: Infinity });
  j.partId = part.id;
  phys.addLink(j);
  part.links.push(j);
  return j;
}

export function makePart(phys, kind, mat, x1, y1, x2, y2, opts = {}) {
  const part = { id: nextPartId++, kind, mat, particles: [], links: [], solids: [], x: x1, y: y1, angle: opts.angle || 0 };
  const M = MATERIALS[mat] || MATERIALS.wood;

  if (kind === 'beam') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const mass = massFor(mat, len * M.thick);
    const a = new Particle(x1, y1, mass, M.thick / 2);
    const m = new Particle(mx, my, mass, M.thick / 2);
    const b = new Particle(x2, y2, mass, M.thick / 2);
    a.joint = true; b.joint = true;
    for (const p of [a, m, b]) { p.partId = part.id; phys.addParticle(p); part.particles.push(p); }
    const stiff = mat === 'steel' ? 1.0 : mat === 'plank' ? 0.45 : 0.6;
    const half1 = new Link(a, m, { stiff, breakStrain: M.breakStrain, strength: M.strength, solid: true, segR: M.thick / 2 });
    const half2 = new Link(m, b, { stiff, breakStrain: M.breakStrain, strength: M.strength, solid: true, segR: M.thick / 2 });
    const chord = new Link(a, b, { stiff: stiff * 0.9, breakStrain: M.breakStrain * 1.6, chord: true });
    for (const l of [half1, half2, chord]) { l.partId = part.id; phys.addLink(l); part.links.push(l); }
    part.solids.push(half1, half2);
    part.len = len;
  } else if (kind === 'box') {
    const w = opts.w || 56;
    const h = opts.h || 56;
    const cx = x1; const cy = y1;
    const corners = [
      [-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2],
    ];
    const mass = massFor(mat, w * h);
    const pts = corners.map(([ox, oy]) => {
      const p = new Particle(cx + ox, cy + oy, mass, 2);
      p.partId = part.id; phys.addParticle(p); part.particles.push(p); return p;
    });
    const edge = (i, j) => {
      const l = new Link(pts[i], pts[j], { stiff: 0.9, breakStrain: M.breakStrain, strength: M.strength, solid: true, segR: 5 });
      l.partId = part.id; phys.addLink(l); part.links.push(l); part.solids.push(l); return l;
    };
    edge(0, 1); edge(1, 2); edge(2, 3); edge(3, 0);
    const d1 = new Link(pts[0], pts[2], { stiff: 0.9, breakStrain: M.breakStrain, chord: true });
    const d2 = new Link(pts[1], pts[3], { stiff: 0.9, breakStrain: M.breakStrain, chord: true });
    for (const l of [d1, d2]) { l.partId = part.id; phys.addLink(l); part.links.push(l); }
    part.w = w; part.h = h;
  } else if (kind === 'ball' || kind === 'weight' || kind === 'wheel') {
    const r = kind === 'weight' ? 24 : kind === 'wheel' ? 26 : 18;
    const heavy = kind === 'weight' ? 3.2 : 1;
    const inv = (1 / (Math.PI * r * r * 0.02 * MATERIALS[mat].density)) * (kind === 'weight' ? 1 / heavy : 1);
    const p = new Particle(x1, y1, inv, r);
    p.partId = part.id; p.joint = kind === 'wheel';
    phys.addParticle(p); part.particles.push(p);
    part.r = r;
    part.motor = kind === 'wheel';
    part.dir = 1;
  } else if (kind === 'spring') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const inv = 1 / 20;
    const a = new Particle(x1, y1, inv, 4);
    const b = new Particle(x2, y2, inv, 4);
    a.joint = true; b.joint = true;
    for (const p of [a, b]) { p.partId = part.id; phys.addParticle(p); part.particles.push(p); }
    const l = new Link(a, b, { stiff: 0.25, breakStrain: M.breakStrain });
    l.partId = part.id; phys.addLink(l); part.links.push(l);
    part.len = len;
  } else if (kind === 'rope') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(2, Math.round(len / 14));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Heavy rope particles: a light chain under a 300-mass ball stretches
      // until it snaps. Mass 40 keeps the ratio sane.
      const p = new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1 / 40, 3);
      p.partId = part.id; p.joint = i === 0 || i === n;
      phys.addParticle(p); part.particles.push(p);
      if (prev) {
        const l = new Link(prev, p, { stiff: 0.9, breakStrain: M.breakStrain });
        l.partId = part.id; phys.addLink(l); part.links.push(l);
      }
      prev = p;
    }
    part.len = len;
  }
  return part;
}

/** Weld part endpoints onto nearby joints/anchors (within snap radius). */
export function snapJoints(phys, part, snapRadius) {
  const joints = [];
  for (const p of phys.particles) {
    if (p.partId === part.id) continue;
    if (p.invMass === 0 || p.joint) joints.push(p);
  }
  for (const p of part.particles) {
    if (!p.joint) continue;
    let best = null;
    let bestD = snapRadius;
    for (const j of joints) {
      const d = Math.hypot(j.x - p.x, j.y - p.y);
      if (d < bestD) { bestD = d; best = j; }
    }
    if (best) {
      p.x = best.x; p.y = best.y; p.px = best.x; p.py = best.y;
      addJoint(phys, part, p, best);
    }
  }
}

/** Remove a part's particles and links from the physics world. */
export function removePart(phys, part) {
  phys.removeParticles(part.particles);
}
