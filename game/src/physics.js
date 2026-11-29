// physics.js — the custom 2D verlet engine.
// One job: particles, links, gravity, collisions, breaking. No game rules.
//
// A part is a set of particles joined by links. A beam is three particles
// (two ends + middle) with two half-links and one chord link, so a load on
// its middle stretches the halves until they snap — that is how a plank
// breaks under a weight while a girder holds. Solid links also act as
// collision segments, so balls rest on beams and boxes stack.

import { GRAVITY, ITERATIONS, DAMPING } from './config.js';

let nextParticleId = 1;
let nextLinkId = 1;

export class Particle {
  constructor(x, y, invMass, radius) {
    this.id = nextParticleId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.invMass = invMass; // 0 = pinned / static
    this.r = radius; // collision radius
    this.joint = false; // may snap other parts onto this point
    this.partId = 0;
    this.grounded = false; // touched ground or a solid segment this step
    this.groundNx = 0;
    this.groundNy = -1;
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
}

export class Link {
  // a, b: particles; rest: rest length; stiff: 0..1 correction per pass;
  // breakStrain: fractional stretch that snaps it (Infinity = unbreakable);
  // strength: total resting mass the link carries before it snaps
  // (Infinity = unbreakable); solid: acts as a collision segment with
  // radius segR; chord: long link that only resists stretch, never collision.
  constructor(a, b, { stiff = 1, breakStrain = Infinity, strength = Infinity, solid = false, segR = 0, chord = false } = {}) {
    this.id = nextLinkId++;
    this.a = a;
    this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 0.001;
    this.stiff = stiff;
    this.breakStrain = breakStrain;
    this.strength = strength;
    this.solid = solid;
    this.segR = segR;
    this.chord = chord;
    this.broken = false;
    this.partId = 0;
    this.maxStrain = 0; // diagnostics: worst stretch seen this step
    this.load = 0; // resting mass carried this substep
    this.loadHold = 0; // consecutive substeps overloaded
  }
  strain() {
    const d = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    return (d - this.rest) / this.rest;
  }
}

export class Physics {
  constructor() {
    this.particles = [];
    this.links = [];
    this.ground = []; // static segments {x1,y1,x2,y2, friction}
    this.brokenLinks = []; // links that snapped this step (for effects)
    this.impacts = []; // {x, y, mag} hard hits this step (for effects)
    this.noCollide = new Set(); // "partA:partB" pairs that never collide
  }

  /** Parts joined by an axle never collide with each other (else a wheel
   * wedged under its own chassis explodes the vehicle). */
  ignoreCollision(partA, partB) {
    this.noCollide.add(partA < partB ? `${partA}:${partB}` : `${partB}:${partA}`);
  }

  pairIgnored(a, b) {
    return this.noCollide.has(a < b ? `${a}:${b}` : `${b}:${a}`);
  }

  addParticle(p) { this.particles.push(p); return p; }
  addLink(l) { this.links.push(l); return l; }
  addGround(x1, y1, x2, y2, friction = 0.6) {
    // Ground is one-sided: the "up" normal is the segment normal that
    // points most toward the top of the screen. A particle that ends up
    // below a ground segment is pushed back up through it, never further
    // down — otherwise a resting box's bottom corner gets pulled just
    // below the line by its links and then leaks through the ground.
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 0.0001;
    const n1x = -dy / len;
    const n1y = dx / len;
    const n2x = dy / len;
    const n2y = -dx / len;
    const up = n1y < n2y || (n1y === n2y && n1x < n2x) ? { x: n1x, y: n1y } : { x: n2x, y: n2y };
    this.ground.push({ x1, y1, x2, y2, friction, upX: up.x, upY: up.y });
  }

  removeParticles(list) {
    const dead = new Set(list);
    this.particles = this.particles.filter((p) => !dead.has(p));
    this.links = this.links.filter((l) => !dead.has(l.a) && !dead.has(l.b));
  }

  removeLinks(list) {
    const dead = new Set(list);
    this.links = this.links.filter((l) => !dead.has(l));
  }

  /** One fixed step. motors: fn(particle) adding acceleration. */
  step(dt, damping, motors) {
    this.brokenLinks.length = 0;
    this.impacts.length = 0;
    for (const l of this.links) l.load = 0;
    const g = GRAVITY * dt * dt;
    for (const p of this.particles) {
      if (p.invMass === 0) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * damping;
      const vy = (p.y - p.py) * damping;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
      if (motors) motors(p, dt);
      p.grounded = false;
    }
    for (let i = 0; i < ITERATIONS; i++) this.solveLinks();
    this.collide();
    // Two more link passes after collisions: the collision push-out can
    // stretch a stiff link (a beam resting on a corner, a wheel axle),
    // and re-satisfying it right away keeps structures from sagging.
    for (let i = 0; i < 2; i++) this.solveLinks();
    this.checkBreaks();
  }

  solveLinks() {
    for (const l of this.links) {
      if (l.broken) continue;
      const dx = l.b.x - l.a.x;
      const dy = l.b.y - l.a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = ((d - l.rest) / d) * l.stiff;
      const w = l.a.invMass + l.b.invMass;
      if (w === 0) continue;
      const fa = l.a.invMass / w;
      const fb = l.b.invMass / w;
      l.a.x += dx * diff * fa;
      l.a.y += dy * diff * fa;
      l.b.x -= dx * diff * fb;
      l.b.y -= dy * diff * fb;
    }
  }

  checkBreaks() {
    for (const l of this.links) {
      if (l.broken) continue;
      // Overload: a solid link carrying more resting mass than its
      // strength for 3 substeps in a row snaps (a plank under the weight).
      if (l.solid && isFinite(l.strength)) {
        if (l.load > l.strength) {
          l.loadHold++;
          if (l.loadHold >= 3) {
            l.broken = true;
            this.brokenLinks.push(l);
            continue;
          }
        } else {
          // Slow decay: a rolling load that briefly loses contact still
          // accumulates toward the break instead of resetting outright.
          l.loadHold = Math.max(0, l.loadHold - 0.25);
        }
      }
      if (!isFinite(l.breakStrain)) continue;
      const s = l.strain();
      l.maxStrain = Math.max(l.maxStrain, s);
      if (s > l.breakStrain) {
        l.broken = true;
        this.brokenLinks.push(l);
      }
    }
    if (this.brokenLinks.length > 0) {
      const dead = new Set(this.brokenLinks);
      this.links = this.links.filter((l) => !dead.has(l));
    }
  }

  collide() {
    // Particle vs static ground segments.
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      for (const s of this.ground) this.collideSegment(p, s.x1, s.y1, s.x2, s.y2, p.r, s.friction, null, s.upX, s.upY);
    }
    // Particle vs solid link segments (beams, box edges).
    for (const l of this.links) {
      if (l.broken || !l.solid) continue;
      const r = l.segR;
      for (const p of this.particles) {
        if (p.invMass === 0 || p === l.a || p === l.b) continue;
        // A part never collides with its own segments: a beam's middle
        // particle lies exactly on its own chord, and the d=0 fallback
        // would launch it upward and tear the beam apart.
        if (p.partId === l.partId) continue;
        if (p.noCollide || this.pairIgnored(p.partId, l.partId)) continue;
        this.collideSegment(p, l.a.x, l.a.y, l.b.x, l.b.y, p.r + r, 0.35, l);
      }
    }
    // Particle vs particle (circles).
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.noCollide) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.noCollide || this.pairIgnored(a.partId, b.partId)) continue;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const rr = a.r + b.r;
        let d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        if (d2 === 0) {
          // Exactly coincident particles (stacked box corners land on each
          // other): separate along the direction they came from, or
          // vertically if even that is coincident.
          dx = b.px - a.px;
          dy = b.py - a.py;
          d2 = dx * dx + dy * dy;
          if (d2 === 0) { dx = 0; dy = -1; d2 = 1; }
        }
        const d = Math.sqrt(d2);
        const push = ((rr - d) / d) * 0.8;
        const fa = a.invMass / w;
        const fb = b.invMass / w;
        a.x -= dx * push * fa;
        a.y -= dy * push * fa;
        b.x += dx * push * fb;
        b.y += dy * push * fb;
      }
    }
  }

  // Push particle p out of the segment (x1,y1)-(x2,y2); p's radius is rad.
  // Returns nothing; records impacts and marks p grounded on hard contact.
  /** True if segments AB and CD intersect (including touching). */
  static segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
    const o1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const o2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const o3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
    const o4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
    return ((o1 > 0) !== (o2 > 0)) && ((o3 > 0) !== (o4 > 0));
  }

  collideSegment(p, x1, y1, x2, y2, rad, friction, link, upX, upY) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 0.0001;
    let t = ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    let nx = p.x - cx;
    let ny = p.y - cy;
    let d = Math.hypot(nx, ny);
    if (d < 0.001) {
      // Particle exactly ON the segment: no direction. Stacked box corners
      // land exactly on the edge below them, and skipping them lets the
      // boxes interpenetrate and sink. Fall back to the side the particle
      // came from (its previous position), and to straight up if even that
      // is on the segment.
      nx = p.px - cx;
      ny = p.py - cy;
      d = Math.hypot(nx, ny);
      if (d < 0.001) { nx = 0; ny = -1; d = 1; }
      else { nx /= d; ny /= d; d = 0; }
    } else {
      nx /= d;
      ny /= d;
      // Crossed the segment this step? If the previous position was on the
      // opposite side, the particle tunneled through — push it back toward
      // where it came from instead of further down the wrong side (a
      // resting box's bottom corner gets pulled just below the ground line
      // by its links, and a wrong-side push drops it through for good).
      const tp = Math.max(0, Math.min(1, ((p.px - x1) * dx + (p.py - y1) * dy) / len2));
      const qx = x1 + dx * tp;
      const qy = y1 + dy * tp;
      const sx = p.px - qx;
      const sy = p.py - qy;
      const sd = Math.hypot(sx, sy);
      if (sd > 0.001 && nx * sx + ny * sy < 0) { nx = sx / sd; ny = sy / sd; }
    }
    // One-sided ground, only for mostly-horizontal ground (up points
    // mostly up): if the computed normal points the other way, the
    // particle is on the wrong side — push it back up through the surface,
    // never further down. Vertical walls are two-sided (a particle may
    // legitimately stand on either side of one), so they keep the
    // pp-based crossing rule below instead of a forced side.
    const oneSided = upX !== undefined && upY < -0.5;
    if (oneSided && nx * upX + ny * upY < 0) { nx = upX; ny = upY; }
    // Signed distance along the final normal. For a one-sided ground
    // segment a negative s means the particle is below the surface: push
    // it back up through it — but only when it is within radius of the
    // surface. A particle far on the wrong side (e.g. beside a vertical
    // wall, 160 px away) is not penetrating anything and must be left
    // alone; pushing it by (rad - s) teleports it across the world.
    const s = (p.x - cx) * nx + (p.y - cy) * ny;
    let depth;
    if (oneSided && s < 0) {
      if (s <= -rad) return; // far on the wrong side: not a collision
      depth = rad - s;
    } else if (s >= rad) {
      // Too far on the normal side. Ground needs no swept check (the
      // wrong-side rule above already recovers a tunnel-through). For a
      // solid (two-sided) segment, a genuine tunnel-through means the
      // previous position was on the opposite side within the segment's
      // span — push it back to full radius on the side it came from.
      // (A plain segment-intersection test false-fires for a ball rolling
      // exactly at radius along a surface, launching it.)
      if (upX !== undefined) return;
      const tp = Math.max(0, Math.min(1, ((p.px - x1) * dx + (p.py - y1) * dy) / len2));
      const qx = x1 + dx * tp;
      const qy = y1 + dy * tp;
      const sPrev = (p.px - qx) * nx + (p.py - qy) * ny;
      if (sPrev < -0.001 && tp >= 0 && tp <= 1 && t >= 0 && t <= 1) {
        nx = -nx;
        ny = -ny;
        depth = s + rad;
      } else return;
    } else {
      depth = rad - s;
    }
    const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
    // Push the particle out of the segment, moving its previous position
    // by the same amount: a positional correction must not inject velocity
    // (an uncorrected push-out bounces a resting box up at ~2 px/step,
    // which then falls back fast enough to tunnel through the ground).
    p.x += nx * depth;
    p.y += ny * depth;
    p.px += nx * depth;
    p.py += ny * depth;
    if (vn < 0) {
      // Bounce: flip the normal speed to 18% of its incoming size.
      const targetVn = -vn * 0.18;
      const dvx = nx * (targetVn - vn);
      const dvy = ny * (targetVn - vn);
      p.px = p.x - ((p.x - p.px) + dvx);
      p.py = p.y - ((p.y - p.py) + dvy);
      // Friction: scale the tangential velocity down a little on contact.
      // Proportional (not Coulomb-capped): a resting ball must still roll
      // down a gentle slope instead of being glued by the normal press.
      const tx = -ny;
      const ty = nx;
      const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
      const f = vt * friction * 0.002;
      p.px += tx * f;
      p.py += ty * f;
      if (-vn > 2.2) this.impacts.push({ x: p.x, y: p.y, mag: -vn });
    }
    p.grounded = true;
    p.groundNx = nx;
    p.groundNy = ny;
    // A particle resting on a solid segment loads it with its whole mass.
    if (link && p.invMass > 0) link.load += 1 / p.invMass;
  }
}

function clampf(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
