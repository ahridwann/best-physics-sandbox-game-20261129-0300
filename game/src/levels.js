// levels.js — the four levels: terrain, anchors, goals, pre-placed parts.
// One job: level data + win/lose rules + autopilot builders. No rendering.
//
// Coordinates are canvas pixels (1280x720). Ground segments are static.
// Anchors are static joint particles a beam end can snap onto.

export const LEVELS = [
  {
    id: 'bridge',
    name: '1 · Bridge the Gap',
    objective: 'Span the pit so the weight rolls across to the gold zone.',
    hint: 'A plank snaps under the weight — a beam or girder holds it.',
    timeLimit: 30,
    terrain: [
      { x1: 0, y1: 450, x2: 380, y2: 565 },
      { x1: 700, y1: 565, x2: 1280, y2: 572 },
      { x1: 380, y1: 565, x2: 380, y2: 720 },
      { x1: 700, y1: 565, x2: 700, y2: 720 },
      { x1: 1260, y1: 580, x2: 1260, y2: 470 },
    ],
    anchors: [{ x: 380, y: 565 }, { x: 700, y: 565 }],
    goalZone: { x: 1050, y: 500, w: 230, h: 70 },
    setup(world) {
      // The weight waits on the left slope; it rolls right when you press Play.
      world.addPart('weight', 'stone', 150, 465);
    },
    autopilot(world) {
      world.addPart('beam', 'steel', 380, 565, 700, 565);
    },
    winCheck(world) {
      const w = world.parts.find((p) => p.kind === 'weight');
      if (!w) return false;
      const p = w.particles[0];
      return p.x > 1050 && p.y < 640;
    },
    loseCheck(world) {
      const w = world.parts.find((p) => p.kind === 'weight');
      if (!w) return false;
      const p = w.particles[0];
      if (p.y > 690) return true;
      // Fell into the pit: over the gap, below the bridge line, and not
      // resting on a bridge (ungrounded). A ball on a bridge is grounded,
      // so it never trips this even when the bridge sags.
      if (p.x > 380 && p.x < 700 && p.y > 548 && !p.grounded) return true;
      return false;
    },
  },
  {
    id: 'vehicle',
    name: '2 · Cross the Rough',
    objective: 'Build a cart with motor wheels and drive it to the flag.',
    hint: 'Wheels need a chassis link — snap them onto a beam.',
    timeLimit: 30,
    terrain: [
      { x1: 0, y1: 600, x2: 300, y2: 600 },
      { x1: 300, y1: 600, x2: 420, y2: 560 },
      { x1: 420, y1: 560, x2: 540, y2: 600 },
      { x1: 540, y1: 600, x2: 660, y2: 565 },
      { x1: 660, y1: 565, x2: 780, y2: 600 },
      { x1: 780, y1: 600, x2: 900, y2: 570 },
      { x1: 900, y1: 570, x2: 1020, y2: 600 },
      { x1: 1020, y1: 600, x2: 1280, y2: 600 },
    ],
    anchors: [],
    goalZone: { x: 1150, y: 520, w: 130, h: 90 },
    setup() {},
    autopilot(world) {
      const beam = world.addPart('beam', 'wood', 150, 540, 330, 540);
      const w1 = world.addPart('wheel', 'rubber', 175, 574);
      const w2 = world.addPart('wheel', 'rubber', 305, 574);
      // Axles: each wheel is welded to TWO chassis points (end + middle),
      // so the frame is a rigid truss and the chassis cannot swing under
      // the wheels and drag on the ground.
      world.addAxle(w1, beam.particles[0]);
      world.addAxle(w1, beam.particles[1]);
      world.addAxle(w2, beam.particles[2]);
      world.addAxle(w2, beam.particles[1]);
    },
    winCheck(world) {
      return world.parts.some((p) => p.kind === 'wheel' && p.particles[0].x > 1150);
    },
    loseCheck() { return false; },
  },
  {
    id: 'tower',
    name: '3 · Bring Down the Tower',
    objective: 'Swing the wrecking ball into the tower. Knock down 8 of 10 blocks.',
    hint: 'Drag the ball back to the right, then press Play and let go.',
    timeLimit: 25,
    terrain: [
      { x1: 0, y1: 600, x2: 1280, y2: 600 },
    ],
    anchors: [{ x: 820, y: 300 }],
    goalZone: null,
    setup(world) {
      // A low, wide wall of stone blocks (10 total): two rows of five.
      // Wide base, only two high, so it stands on its own until the ball
      // smashes it. Centred at x=640 — in the wrecking ball's swing path.
      for (let i = 0; i < 5; i++) {
        world.addPart('box', 'stone', 520 + i * 60, 572);
        world.addPart('box', 'stone', 520 + i * 60, 512);
      }
      // Wrecking ball on a rope from the crane anchor.
      const rope = world.addPart('rope', 'rope', 820, 300, 820, 514);
      const ball = world.addPart('weight', 'stone', 820, 540);
      world.weld(ball.particles[0], rope.particles[rope.particles.length - 1]);
    },
    autopilot(world) {
      // Pull the ball back to the right before running.
      const w = world.parts.find((p) => p.kind === 'weight');
      const p = w.particles[0];
      p.x = 1010; p.y = 540; p.px = 1010; p.py = 540;
      // Straighten the rope to the pulled position.
      const rope = world.parts.find((p) => p.kind === 'rope');
      if (rope) {
        rope.particles.forEach((rp, i) => {
          const t = i / (rope.particles.length - 1);
          rp.x = 820 + (1010 - 820) * t;
          rp.y = 300 + (540 - 300) * t;
          rp.px = rp.x; rp.py = rp.y;
        });
      }
    },
    winCheck(world) {
      const boxes = world.parts.filter((p) => p.kind === 'box');
      let down = 0;
      for (const b of boxes) {
        const home = b.home;
        if (!home) continue;
        const dx = b.particles[0].x - home[0].x;
        const dy = b.particles[0].y - home[0].y;
        // A block counts as knocked down only if it moved a long way (off
        // the tower). The stack settles a little on its own (up to ~100px),
        // which must not count.
        if (Math.hypot(dx, dy) > 120) down++;
      }
      return down >= 8;
    },
    loseCheck() { return false; },
  },
  {
    id: 'free',
    name: 'Free Play',
    objective: 'Build anything. No timer, no score — just tumble.',
    hint: 'Try a tall tower, a rope swing, or a spring launcher.',
    timeLimit: 0,
    terrain: [
      { x1: 0, y1: 620, x2: 1280, y2: 620 },
    ],
    anchors: [{ x: 200, y: 420 }, { x: 1080, y: 420 }],
    goalZone: null,
    setup() {},
    autopilot() {},
    winCheck() { return false; },
    loseCheck() { return false; },
  },
];
