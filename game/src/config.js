// config.js — every tunable number of TUMBLEWORKS in one place.
// One job: constants, materials, palette, part catalogue. No logic.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOOLBAR_H = 64;
export const GRAVITY = 1500; // px / s^2
export const DT = 1 / 60; // fixed step
export const SUBSTEPS = 2; // physics substeps per frame
export const ITERATIONS = 12; // constraint relaxation passes per substep
export const DAMPING = 0.998; // verlet velocity retention
export const SETTLE_DAMPING = 0.92; // extra damping during the first 0.5 s of a run
export const SNAP_RADIUS = 28; // px: snap a beam end onto a joint / anchor
export const GRID = 10; // px: placement grid

// Materials: how a part behaves under load. breakStrain is the fractional
// stretch of a link at which it snaps; strength is only used for display.
export const MATERIALS = {
  wood: { name: 'Wood beam', density: 1.0, breakStrain: 0.045, strength: 500, thick: 10, color: '#b07a3e', dark: '#7d5527', light: '#d9a55f' },
  steel: { name: 'Steel girder', density: 1.1, breakStrain: 0.11, strength: 1500, thick: 12, color: '#8d99a8', dark: '#5b6673', light: '#c3cedb' },
  plank: { name: 'Plank', density: 0.6, breakStrain: 0.028, strength: 200, thick: 6, color: '#c89a5a', dark: '#966f35', light: '#e8c184' },
  stone: { name: 'Stone block', density: 2.6, breakStrain: 0.09, strength: 2000, thick: 0, color: '#9a9a94', dark: '#6d6d68', light: '#c4c4bd' },
  rubber: { name: 'Wheel', density: 1.4, breakStrain: 0.2, strength: Infinity, thick: 0, color: '#2e2e33', dark: '#17171a', light: '#55555c' },
  rope: { name: 'Rope', density: 0.25, breakStrain: 1.5, strength: Infinity, thick: 3, color: '#c8a06a', dark: '#8f713f', light: '#e3c491' },
  spring: { name: 'Spring', density: 0.5, breakStrain: 1.2, strength: Infinity, thick: 4, color: '#d8b13c', dark: '#9a7c1e', light: '#f2d878' },
};

// Toolbar catalogue, in display order.
export const PARTS = [
  { id: 'beam', label: 'Beam', kind: 'beam', mat: 'wood', hint: 'Drag to span a gap' },
  { id: 'girder', label: 'Girder', kind: 'beam', mat: 'steel', hint: 'Heavy, strong steel' },
  { id: 'plank', label: 'Plank', kind: 'beam', mat: 'plank', hint: 'Light, snaps easily' },
  { id: 'box', label: 'Block', kind: 'box', mat: 'stone', hint: 'Click to drop a block' },
  { id: 'ball', label: 'Ball', kind: 'ball', mat: 'rubber', hint: 'Click to drop a ball' },
  { id: 'wheel', label: 'Wheel', kind: 'wheel', mat: 'rubber', hint: 'Motor wheel, drives right' },
  { id: 'spring', label: 'Spring', kind: 'spring', mat: 'spring', hint: 'Drag between two points' },
  { id: 'rope', label: 'Rope', kind: 'rope', mat: 'rope', hint: 'Drag to hang things' },
  { id: 'weight', label: 'Weight', kind: 'weight', mat: 'stone', hint: 'Very heavy ball' },
  { id: 'erase', label: 'Erase', kind: 'erase', mat: null, hint: 'Click a part to remove it' },
];

export const PALETTE = {
  skyTop: '#f7e8c8',
  skyBottom: '#efd9a7',
  ground: '#8a5a2e',
  groundDark: '#6b4423',
  groundTop: '#a9743f',
  steel: '#7d8896',
  hazard: '#e8b93a',
  hazardDark: '#2b2b2b',
  ink: '#2b2118',
  paper: '#fff8e7',
  accent: '#d95d2b',
  good: '#3f8f4f',
  bad: '#c23b2a',
  toolbar: '#3a2f24',
  toolbarBtn: '#57473a',
  toolbarBtnHot: '#d95d2b',
  ghost: 'rgba(217, 93, 43, 0.55)',
};

export const SCORE = {
  base: 1000,
  perSecond: 12,
  perPart: 6,
  min: 100,
};
