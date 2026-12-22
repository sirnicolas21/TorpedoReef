/* ============================================================================
   TORPEDO REEF — a 3D submarine aquarium battle
   Two teams of AI submarines (Scout / Assault / Heavy) patrol a reef aquarium,
   hunt each other and fire homing torpedoes. Everything is drawn procedurally
   with Three.js — no external assets. Runs from a double-clicked file.
   ============================================================================ */
(() => {
'use strict';

// ---------------------------------------------------------------- tunables --
const BOUND        = 19;   // tank interior half-size in x
const BOUND_Z      = 10;   // tank interior half-size in z
const SUB_MIN_Y    = 2.5;  // submarines stay above this
const SUB_MAX_Y    = 21;   // ...and below this
const DETECT_RANGE = 20;   // how far a sub spots enemies
const WEAPON_RANGE = 13;   // torpedo effective range
const RESPAWN_TIME = 4.5;
const SPAWN_GUARD  = 2.0;  // seconds of spawn protection
// shared "tank life" state (feeding frenzy); populated by game_6_life.js
const life = { frenzy: 0, food: new THREE.Vector3() };

const TEAMS = [
  { name: 'CRIMSON', color: 0xe63946, dark: 0x6e1420, glow: 0xff7a80 },
  { name: 'TEAL',    color: 0x2ec4b6, dark: 0x0d5450, glow: 0x6ffbe9 },
];

// six hull types from the Blender concept lineup; team 0 fields the first
// trio of the starting fleet, team 1 the second (see spawnFleet)
const SUB_TYPES = [
  { key: 'hering',   name: 'Herring Scout',    len: 1.7, r: 0.26, speed: 4.6, hp: 45,
    dmg: 8,  cd: 2.0, tSpeed: 8,   tTurn: 2.3, range: 8 },
  { key: 'stingray', name: 'Stingray Hunter',  len: 2.3, r: 0.34, speed: 3.4, hp: 80,
    dmg: 14, cd: 2.8, tSpeed: 7,   tTurn: 1.8, range: 9 },
  { key: 'leviathan',name: 'Leviathan Boomer', len: 3.2, r: 0.50, speed: 1.9, hp: 170,
    dmg: 26, cd: 4.6, tSpeed: 5.2, tTurn: 1.2, range: 10 },
  { key: 'irond',    name: 'Iron Duck Raider', len: 2.4, r: 0.32, speed: 2.9, hp: 95,
    dmg: 19, cd: 3.6, tSpeed: 6.5, tTurn: 1.6, range: 8 },
  { key: 'glowcap',  name: 'Glowcap Surveyor', len: 1.9, r: 0.30, speed: 2.6, hp: 70,
    dmg: 10, cd: 3.0, tSpeed: 6,   tTurn: 1.9, range: 12 },
  { key: 'abyss',    name: 'Abyss Diver',      len: 2.0, r: 0.34, speed: 1.6, hp: 200,
    dmg: 12, cd: 4.0, tSpeed: 5.5, tTurn: 1.1, range: 7 },
];

// ------------------------------------------------------------------ utils --
const rand  = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick  = arr => arr[(Math.random() * arr.length) | 0];
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const ORIGIN = new THREE.Vector3(0, 0, 0);
const UP     = new THREE.Vector3(0, 1, 0);
const FWD    = new THREE.Vector3(0, 0, 1);

// surface fatal errors on the page instead of failing silently
window.addEventListener('error', ev => {
  const el = document.getElementById('err');
  el.style.display = 'block';
  el.textContent += (el.textContent ? '\n' : '') +
    'ERROR: ' + ev.message + ' @ ' + (ev.lineno || '?');
});

// ------------------------------------------------------------------- SFX ---
const SFX = {
  ctx: null, master: null, noiseBuf: null, muted: true,   // silent until the viewer opts in
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate | 0;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      const p = this.ctx.resume();
      // resume can reject without a user gesture; ensure() retries on next input
      if (p && p.catch) p.catch(() => {});
    }
    return true;
  },
  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.45;
    if (!this.muted) this.ensure();
  },
  toggle() { this.setMuted(!this.muted); return this.muted; },
  vol(dist) { return clamp(1 - dist / 95, 0.05, 1); },
  fire(dist) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(280, t + 0.24);
    const g = this.ctx.createGain();
    const v = this.vol(dist) * 0.30;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 0.3);
  },
  explode(dist, scale) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const v = this.vol(dist) * clamp(0.45 + scale * 0.4, 0.25, 1);
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 0.5);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(v * 0.8, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 0.65);
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.45);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(v * 0.7, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g2); g2.connect(this.master);
    o.start(t); o.stop(t + 0.55);
  },
  blip(f) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = f || 620;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.09);
  },
};
window.addEventListener('pointerdown', () => SFX.ensure(), { passive: true });
window.addEventListener('keydown', () => SFX.ensure(), { passive: true });

// ------------------------------------------------- renderer / scene / lights
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (e) {
  const el = document.getElementById('err');
  el.style.display = 'block';
  el.textContent = 'WebGL could not start on this machine: ' + e.message;
  return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x081016);
scene.fog = new THREE.FogExp2(0x0a141c, 0.006);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 20, 48);

scene.add(new THREE.HemisphereLight(0x9fd4ff, 0x02101c, 0.4));
const sun = new THREE.DirectionalLight(0xcfeaff, 0.55);
sun.position.set(20, 60, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;   sun.shadow.camera.bottom = -30;
sun.shadow.camera.near = 15;  sun.shadow.camera.far = 140;
sun.shadow.bias = -0.0006;
scene.add(sun);
const flashLight = new THREE.PointLight(0xffaa55, 0, 55, 2);
scene.add(flashLight);
// aquarium glow: the tank lights itself from inside, the room stays moody
const tankGlow = new THREE.PointLight(0x7fd4ff, 0.9, 50, 2);
tankGlow.position.set(0, 20, 0);
scene.add(tankGlow);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// soft round sprite texture, shared by particles and bubbles
function makeSoftTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const softTex = makeSoftTexture();