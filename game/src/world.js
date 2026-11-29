// world.js — the game world: one level, its parts, and the run.
// One job: own the physics instance, build/run/reset, win/lose, effects.

import { Physics, Particle, Link } from './physics.js';
import { makePart, snapJoints, removePart } from './parts.js';
import { LEVELS } from './levels.js';
import { DT, SUBSTEPS, DAMPING, SETTLE_DAMPING, SNAP_RADIUS, SCORE } from './config.js';
import { mulberry32 } from './util.js';

export class World {
  constructor(levelId, seed = 1234) {
    this.rng = mulberry32(seed);
    this.load(levelId);
  }

  load(levelId) {
    this.level = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    this.phys = new Physics();
    this.parts = [];
    this.mode = 'build'; // build | run | win | lose
    this.time = 0;
    this.runTime = 0;
    this.winHold = 0;
    this.score = 0;
    this.dust = [];
    this.shake = 0;
    this.events = [];
    this.builtCount = 0;
    for (const s of this.level.terrain) this.phys.addGround(s.x1, s.y1, s.x2, s.y2);
    // Anchors are static joint particles the player can snap beams onto.
    // They never collide: they sit in the path of rolling balls.
    this.anchors = this.level.anchors.map((a) => {
      const p = new Particle(a.x, a.y, 0, 6);
      p.joint = true;
      p.noCollide = true;
      this.phys.addParticle(p);
      return p;
    });
    this.level.setup(this);
    this.snapshotBuild();
    this.setFrozen(true);
  }

  /** Place a part; kind/mat/x1/y1/x2/y2 follow the toolbar contract. */
  addPart(kind, mat, x1, y1, x2, y2, opts = {}) {
    const part = makePart(this.phys, kind, mat, x1, y1, x2 ?? x1, y2 ?? y1, opts);
    snapJoints(this.phys, part, SNAP_RADIUS);
    this.parts.push(part);
    if (this.mode === 'build') this.builtCount++;
    return part;
  }

  /** Weld a wheel/ball particle onto another particle (axle, rope end). */
  addAxle(part, targetParticle) {
    const p = part.particles[0];
    const l = new Link(p, targetParticle, { stiff: 1, breakStrain: Infinity });
    l.partId = part.id;
    this.phys.addLink(l);
    part.links.push(l);
    this.phys.ignoreCollision(part.id, targetParticle.partId);
    return l;
  }

  weld(a, b) {
    const l = new Link(a, b, { stiff: 1, breakStrain: Infinity });
    this.phys.addLink(l);
    return l;
  }

  removePartById(id) {
    const i = this.parts.findIndex((p) => p.id === id);
    if (i < 0) return;
    removePart(this.phys, this.parts[i]);
    this.parts.splice(i, 1);
  }

  /** Freeze every part particle (build mode) or free it (run mode). */
  setFrozen(frozen) {
    for (const part of this.parts) {
      for (const p of part.particles) {
        if (p.frozenMass === undefined) p.frozenMass = p.invMass;
        p.invMass = frozen ? 0 : p.frozenMass;
      }
    }
  }

  snapshotBuild() {
    this.buildSnapshot = this.phys.particles.map((p) => ({ p, x: p.x, y: p.y }));
    this.buildLinks = this.phys.links.slice();
    for (const part of this.parts) {
      part.home = part.particles.map((p) => ({ x: p.x, y: p.y }));
    }
  }

  restoreBuild() {
    for (const s of this.buildSnapshot) {
      s.p.x = s.x; s.p.y = s.y; s.p.px = s.x; s.p.py = s.y;
    }
    for (const l of this.buildLinks) l.broken = false;
    this.phys.links = this.buildLinks.slice();
    this.setFrozen(true);
    this.dust = [];
    this.shake = 0;
    this.winHold = 0;
    this.runTime = 0;
  }

  startRun() {
    if (this.mode === 'run') return;
    this.snapshotBuild();
    this.setFrozen(false);
    this.mode = 'run';
    this.runTime = 0;
    this.winHold = 0;
    this.events.push('run');
  }

  stopToBuild() {
    this.restoreBuild();
    this.mode = 'build';
    this.events.push('build');
  }

  /** One frame: advance the simulation when running. */
  update(dt) {
    this.time += dt;
    if (this.mode !== 'run') return;
    this.runTime += dt;
    const damping = this.runTime < 0.5 ? SETTLE_DAMPING : DAMPING;
    const motors = (p, sdt) => {
      const part = this.parts.find((pt) => pt.id === p.partId);
      if (part && part.motor && p.grounded) {
        // Motor wheels drive right while touching something.
        p.x += 620 * sdt * sdt * part.dir;
      }
    };
    for (let s = 0; s < SUBSTEPS; s++) this.phys.step(DT / SUBSTEPS, damping, motors);
    // Breaks and impacts become dust, shake and sound events.
    for (const l of this.phys.brokenLinks) {
      const mx = (l.a.x + l.b.x) / 2;
      const my = (l.a.y + l.b.y) / 2;
      this.spawnDust(mx, my, 10);
      this.shake = Math.min(10, this.shake + 4);
      this.events.push('break');
    }
    for (const im of this.phys.impacts) {
      this.spawnDust(im.x, im.y, 3);
      this.shake = Math.min(8, this.shake + im.mag * 0.4);
      this.events.push('impact');
    }
    this.shake *= 0.88;
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 300 * dt;
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    // Win / lose.
    if (this.level.winCheck(this)) {
      this.winHold += dt;
      if (this.winHold > 0.8 && this.mode === 'run') {
        this.mode = 'win';
        this.score = Math.max(
          SCORE.min,
          Math.round(SCORE.base - this.runTime * SCORE.perSecond - this.builtCount * SCORE.perPart),
        );
        this.events.push('win');
      }
    } else {
      this.winHold = 0;
    }
    if (this.level.loseCheck(this)) {
      this.mode = 'lose';
      this.events.push('lose');
    } else if (this.level.timeLimit > 0 && this.runTime > this.level.timeLimit) {
      this.mode = 'lose';
      this.events.push('timeout');
    }
  }

  spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x, y,
        vx: (this.rng() - 0.5) * 160,
        vy: -this.rng() * 120 - 20,
        r: 2 + this.rng() * 4,
        life: 0.5 + this.rng() * 0.5,
      });
    }
  }

  status() {
    return {
      level: this.level.id,
      mode: this.mode,
      runTime: +this.runTime.toFixed(2),
      parts: this.parts.length,
      particles: this.phys.particles.length,
      links: this.phys.links.length,
      score: this.score,
    };
  }
}
