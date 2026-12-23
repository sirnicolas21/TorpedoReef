// ------------------------------------------------- ripples, cracks & cape cat --
// game_7: the custom micro-physics spectacle layer. Feeds the water-surface
// ripple heightfield (game_2) from bubble pops, sub wakes and the cat's
// belly-flops; opens accumulating cracks in the FRONT glass pane (mature
// cracks split siblings open, jets drain the tank until they're plugged); and
// flies the caped ledge cat hole-to-hole — she paw-slams each crack shut, then
// returns to her perch. Closes the shared IIFE opened in game_1_core.

// ------------------------------------------------------------------ holes --
const GL_Z = 11;                        // front glass outer face
const holes = [];
const patches = [];
let holeTimer = rand(24, 40);
let __fixCalls = 0;

const crackMat = new THREE.MeshBasicMaterial({
  color: 0x0a1622, transparent: true, opacity: 0.9,
  side: THREE.DoubleSide, depthWrite: false,
});
const patchFur = new THREE.MeshStandardMaterial({ color: 0x8a8a92, roughness: 0.95 });
const patchRing = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5, metalness: 0.6 });

function makeCrack(x, y, sev) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.3, 10), crackMat));
  const nShards = 5 + ((Math.random() * 3) | 0);
  for (let i = 0; i < nShards; i++) {
    const len = rand(0.5, 1.3);
    const shard = new THREE.Mesh(new THREE.BoxGeometry(0.05, len, 0.02), crackMat);
    const a = (i / nShards) * Math.PI * 2 + rand(-0.3, 0.3);
    shard.position.set(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5, 0);
    shard.rotation.z = a - Math.PI / 2;
    g.add(shard);
  }
  g.position.set(x, y, GL_Z + 0.06);
  g.scale.setScalar(0.7 + sev * 0.8);
  g.userData.crack = true;               // counted by fixDbg as decals
  scene.add(g);
  return g;
}

function openHole(px, py, sev) {
  const x = px !== undefined ? px : rand(-15, 15);
  const y = py !== undefined ? py : rand(4.5, 16.5);
  const s = sev !== undefined ? sev : 0.15;
  const h = { x, y, sev: s, crack: makeCrack(x, y, s), child: false };
  holes.push(h);
  feedLine('<span class="x">CRACK in the front glass — cape on, the cat flies!</span>');
  SFX.blip(190);
  ripple.add(x, 9.6, 0.5);
  return h;
}

function plugHole(h) {
  // cat-hair patch over the crack
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 18), patchRing));
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), patchFur);
  tuft.scale.set(1, 1, 0.45);
  g.add(tuft);
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), patchFur);
    const a = rand(0, 6.28);
    w.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
    g.add(w);
  }
  g.position.set(h.x, h.y, GL_Z + 0.1);
  scene.add(g);
  g.userData.age = 0;
  patches.push(g);
  if (patches.length > 8) scene.remove(patches.shift());
  // the crack decal dies with the plugged hole — no forever-scars on the pane
  scene.remove(h.crack);
  h.crack.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  const idx = holes.indexOf(h);
  if (idx >= 0) holes.splice(idx, 1);
  feedLine('<span class="x">the cat plugged a crack [belly flop]</span>');
  SFX.blip(760);
  ripple.add(h.x, 9.4, 0.55);           // the flop shakes the water near the pane
  for (let i = 0; i < 10; i++) {
    particles.spawn(h.x + rand(-0.3, 0.3), h.y + rand(-0.3, 0.3), GL_Z - 0.2,
      rand(-1, 1), rand(-0.5, 1.5), rand(-2.5, -0.8),
      0.55, 0.8, 1.0, rand(0.5, 0.9), -1.5, 0.6);
  }
}

// ------------------------------------------------- cape flight & the slam --
// no crane: the cat wears a cape (game_6) and flies ledge-to-hole in arcs,
// paw-slams each crack shut, then flies home to her perch.
const flight = { phase: 'idle', target: null, t: 0, dur: 1, routed: false };
const flyFrom = new THREE.Vector3();
const _hv = new THREE.Vector3();
const _ht = new THREE.Vector3();
const _homeV = new THREE.Vector3();

// --- routed flight paths -------------------------------------------------
// The tank is a glass box (front face z=GL_Z, rim top y=RIM_Y) with an open
// top. The cat must never cross the glass or swim through the water: any leg
// that would cut the front-glass plane below the rim is bent up and over the
// open top via a point above the rim, out in the room. Legs that stay outside
// the glass (or wholly above the rim) fly straight.
const RIM_Y = 24;            // glass rim top
const OVER_Y = 27.4;         // cruise height: clears rim, feeder arm and cranes
const OUT_Z = 12.4;          // room side of the front glass (outer face z=11)
const _route = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

function routeFlight(from, to) {
  _route[0].copy(from);
  _route[2].copy(to);
  const crosses = (from.z - GL_Z) * (to.z - GL_Z) < 0;   // opposite sides of glass
  if (crosses && Math.min(from.y, to.y) < OVER_Y - 1) {
    _route[1].set((from.x + to.x) * 0.5, OVER_Y, OUT_Z);
    return true;
  }
  _route[1].lerpVectors(from, to, 0.5);                   // collinear -> straight
  return false;
}
function routeLen() {
  return _route[0].distanceTo(_route[1]) + _route[1].distanceTo(_route[2]);
}
function routeAt(u, out) {
  const l0 = _route[0].distanceTo(_route[1]);
  const l1 = _route[1].distanceTo(_route[2]);
  const d = u * (l0 + l1);
  if (d <= l0) return out.lerpVectors(_route[0], _route[1], l0 > 0 ? d / l0 : 0);
  return out.lerpVectors(_route[1], _route[2], l1 > 0 ? (d - l0) / l1 : 0);
}

function holeApproach(h) {
  // hover point just outside the glass, feet a little below the crack
  return _ht.set(h.x, h.y - 1.35, GL_Z + 1.05);
}

function updateFlight(dt, t) {
  const active = holes;                 // plugged holes leave the array
  if ((cat.mode === 'sit' || cat.mode === 'walk') && active.length) {
    cat.mode = 'fly';
    flight.phase = 'toHole'; flight.target = null;
  }
  // a fresh crack outranks the bottle run: abandon the quest, intercept
  if (active.length && flight.phase !== 'idle' && flight.phase !== 'toHole' &&
      flight.phase !== 'slam') {
    carried.visible = false;
    giveBackBottle();
    pump.stream.visible = false;
    pump.handle.rotation.z = 0;
    cat.g.scale.y = 1;                          // undo any mid-grab crouch
    cat.paw.position.set(0.42, 1.1, -0.5);
    cat.g.rotation.y = 0;
    flight.phase = 'toHole'; flight.target = null; flight.t = 0;
    flyFrom.copy(cat.g.position);
  }
  // thirsty tank, quiet glass, cat at leisure: the bottle quest begins
  if ((cat.mode === 'sit' || cat.mode === 'walk') && flight.phase === 'idle' &&
      !active.length && questCd <= 0 && ripple.level < WATER_Y - 0.15) {
    cat.mode = 'fly';
    flight.phase = 'toRack'; flight.target = null; flight.t = 0;
    flyFrom.copy(cat.g.position);
    flight.dur = clamp(0.8 + flyFrom.distanceTo(RACK_HOVER) * 0.08, 1.2, 3.0);
  }
  if (flight.phase === 'toHole') {
    let h = flight.target;
    if (!h || active.indexOf(h) < 0) {
      h = flight.target = active[0] || null;
      if (h) {
        flight.t = 0; flyFrom.copy(cat.g.position);
        flight.routed = routeFlight(flyFrom, holeApproach(h));
        flight.dur = flight.routed ? clamp(0.9 + routeLen() * 0.07, 1.4, 3.0)
                                   : clamp(0.7 + routeLen() * 0.09, 0.9, 1.8);
      }
    }
    if (!h) { flight.phase = 'idle'; return; }
    flight.t += dt / flight.dur;
    const u = clamp(flight.t, 0, 1);
    routeAt(u, _hv);
    cat.g.position.copy(_hv);
    cat.g.position.y += Math.sin(u * Math.PI) *
      (1.2 + routeLen() * (flight.routed ? 0.04 : 0.12));
    cat.g.rotation.z = Math.sin(u * Math.PI * 2) * 0.18;   // bank into the turn
    if (u >= 1) { flight.phase = 'slam'; flight.t = 0; cat.g.rotation.z = 0; }
  } else if (flight.phase === 'slam') {
    flight.t += dt * 1.5;
    const k = Math.sin(clamp(flight.t, 0, 1) * Math.PI);
    cat.g.scale.y = 1 - 0.18 * k;       // crouch...
    cat.paw.position.set(0.42 + Math.sin(t * 26) * 0.1 * k, 1.1 + k * 1.3, -0.5 - k * 0.55);
    if (flight.t > 0.5 && flight.target && active.indexOf(flight.target) >= 0) plugHole(flight.target);
    if (flight.t >= 1) {
      flight.t = 0;
      cat.g.scale.y = 1;
      cat.paw.position.set(0.42, 1.1, -0.5);
      if (active.length) { flight.phase = 'toHole'; flight.target = null; }
      else { flight.phase = 'home'; cat.mode = 'flyback'; flyFrom.copy(cat.g.position); }
      _homeV.set(6, CAT_Y, CAT_Z);
      flight.dur = clamp(0.9 + flyFrom.distanceTo(_homeV) * 0.08, 1.1, 2.4);
    }
  } else if (flight.phase === 'home') {
    flight.t += dt / flight.dur;
    const u = clamp(flight.t, 0, 1);
    _hv.set(6, CAT_Y, CAT_Z);
    cat.g.position.lerpVectors(flyFrom, _hv, u);
    cat.g.position.y += Math.sin(u * Math.PI) * 2.0;
    cat.g.rotation.z = Math.sin(u * Math.PI * 2) * 0.15;
    if (u >= 1) {
      flight.phase = 'idle'; flight.target = null;
      cat.mode = 'sit'; cat.sitT = rand(4, 8);
      cat.g.position.set(6, CAT_Y, CAT_Z);
      cat.g.rotation.set(0, 0, 0);
    }
  } else if (flight.phase === 'toRack') {
    flight.t += dt / flight.dur;
    const u = clamp(flight.t, 0, 1);
    _hv.copy(RACK_HOVER);
    cat.g.position.lerpVectors(flyFrom, _hv, u);
    cat.g.position.y += Math.sin(u * Math.PI) * (1.0 + flyFrom.distanceTo(_hv) * 0.06);
    cat.g.rotation.z = Math.sin(u * Math.PI * 2) * 0.15;
    if (u >= 1) {
      flight.phase = 'grab'; flight.t = 0;
      cat.g.rotation.z = 0; cat.g.rotation.y = -Math.PI / 2;  // face the crate
    }
  } else if (flight.phase === 'grab') {
    flight.t += dt / 1.6;
    const u = clamp(flight.t, 0, 1);
    const down = clamp(u * 2.2, 0, 1);                        // sink to the ledge
    cat.g.position.set(RACK.x - 1.6,
      RACK_HOVER.y - down * (RACK_HOVER.y - CAT_Y), RACK.z);
    const crouch = Math.sin(clamp((u - 0.3) / 0.55, 0, 1) * Math.PI);
    cat.g.scale.y = 1 - 0.15 * crouch;
    cat.paw.position.set(0.42, 1.1 - crouch * 0.45, -0.5 - crouch * 0.5);
    if (u >= 0.62 && rackTaken < 0) {        // the grab itself
      rackTaken = 0;
      rackBottles[0].visible = false;
      carried.visible = true;
    }
    if (flight.t >= 1) {
      flight.t = 0;
      cat.g.scale.y = 1;
      cat.g.position.y = CAT_Y;
      cat.paw.position.set(0.42, 1.1, -0.5);
      cat.g.rotation.y = 0;                  // face the tank: the pump is that way
      flight.phase = 'toPump'; flight.target = null;
      flyFrom.copy(cat.g.position);
      routeFlight(flyFrom, POUR_HOVER);
      flight.dur = clamp(0.8 + routeLen() * 0.06, 1.6, 3.8);
    }
  } else if (flight.phase === 'toPump') {
    flight.t += dt / flight.dur;
    const u = clamp(flight.t, 0, 1);
    routeAt(u, _hv);
    cat.g.position.copy(_hv);
    cat.g.position.y += Math.sin(u * Math.PI) * (1.2 + routeLen() * 0.04);
    cat.g.rotation.z = Math.sin(u * Math.PI * 2) * 0.15;
    if (u >= 1) { flight.phase = 'pour'; flight.t = 0; cat.g.rotation.z = 0; }
  } else if (flight.phase === 'pour') {
    flight.t += dt / 3.5;
    cat.g.position.set(POUR_HOVER.x, POUR_HOVER.y + Math.sin(t * 5) * 0.12, POUR_HOVER.z);
    cat.g.rotation.set(-0.38, 0, Math.sin(t * 8) * 0.06);     // lean over the funnel
    cat.paw.position.set(0.42, 1.15, -0.85);
    // the bottle, tipped over the funnel mouth
    carried.position.set(FUNNEL.x + 0.78, FUNNEL.y + 1.32, FUNNEL.z + 0.05);
    carried.rotation.set(0, 0, 2.35);
    // water arcs bottle -> funnel
    if (Math.random() < 0.9) {
      particles.spawn(FUNNEL.x + rand(-0.1, 0.1), FUNNEL.y + 0.55, FUNNEL.z + rand(-0.1, 0.1),
        rand(-0.4, 0.1), -1.6, rand(-0.1, 0.1), 0.62, 0.85, 1.0, rand(0.3, 0.5), -3.5, 0.45);
    }
    // the pump answers: handle works, stream falls into the tank, level climbs
    pump.handle.rotation.z = Math.sin(t * 12) * 0.45;
    pump.stream.visible = true;
    pump.stream.scale.set(1 + Math.sin(t * 21) * 0.18,
      Math.max(0.3, SPOUT.y - waterY()), 1 + Math.cos(t * 17) * 0.18);
    __pourRipT -= dt;
    if (__pourRipT <= 0) {
      __pourRipT = 0.14;
      ripple.add(SPOUT.x + rand(-0.4, 0.4), SPOUT.z + rand(-0.4, 0.4), 0.13);
      particles.spawn(SPOUT.x + rand(-0.3, 0.3), waterY() + 0.1, SPOUT.z + rand(-0.3, 0.3),
        rand(-1.2, 1.2), rand(0.8, 2.2), rand(-1.2, 1.2),
        0.7, 0.88, 1.0, rand(0.3, 0.5), -4, 0.4);
    }
    ripple.setLevel(ripple.level + 0.95 * dt);
    if (flight.t >= 1) {
      flight.t = 0;
      carried.visible = false;
      giveBackBottle();
      bottlesDelivered++;
      pump.stream.visible = false;
      pump.handle.rotation.z = 0;
      cat.paw.position.set(0.42, 1.1, -0.5);
      questCd = rand(2.5, 4.5);              // a breather before the next run
      flight.phase = 'questHome'; cat.mode = 'flyback';
      flight.t = 0;
      routeFlight(POUR_HOVER, _homeV.set(6, CAT_Y, CAT_Z));
      flight.dur = clamp(0.8 + routeLen() * 0.06, 1.6, 3.8);
    }
  } else if (flight.phase === 'questHome') {
    flight.t += dt / flight.dur;
    const u = clamp(flight.t, 0, 1);
    routeAt(u, _hv);
    cat.g.position.copy(_hv);
    cat.g.position.y += Math.sin(u * Math.PI) * (1.2 + routeLen() * 0.04);
    cat.g.rotation.z = Math.sin(u * Math.PI * 2) * 0.15;
    if (u >= 1) {
      flight.phase = 'idle'; flight.target = null;
      cat.mode = 'sit'; cat.sitT = rand(4, 8);
      cat.g.position.set(6, CAT_Y, CAT_Z);
      cat.g.rotation.set(0, 0, 0);
    }
  }
}

// ------------------------------------------------- bottle quest & faucet pump --
// the tank refills the hard way: the caped cat hauls bottles from a rack on
// the ledge up to a faucet pump on the back rim, pours one into the funnel;
// the pump answers with a stream into the tank and the level rises while she
// pours. One bottle per round trip, repeating while the tank stays thirsty.
const PUMP = { x: -12, z: -11, baseY: 24.17 };
const FUNNEL = { x: PUMP.x, y: 25.35, z: PUMP.z + 0.4 };
const SPOUT = { x: PUMP.x + 1.0, y: 24.8, z: PUMP.z + 2.6 };   // over the water
const RACK = { x: -9, y: 0.15, z: 12 };
let __pourRipT = 0;

const jugMat = new THREE.MeshStandardMaterial({
  color: 0xbfe6f2, transparent: true, opacity: 0.65, roughness: 0.25,
});
function makeBottle(mat) {
  const b = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.9, 10), mat);
  body.position.y = 0.45; b.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.25, 8), mat);
  neck.position.y = 1.0; b.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x2274b0, roughness: 0.4 }));
  cap.position.y = 1.15; b.add(cap);
  return b;
}

const pump = (function () {
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5, metalness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.55, metalness: 0.2 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.5, 12), red);
  body.position.set(PUMP.x, PUMP.baseY + 0.75, PUMP.z);
  g.add(body);
  const funnel = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.5, 12, 1, true), steel);
  funnel.rotation.x = Math.PI;          // open-top cone
  funnel.position.set(FUNNEL.x, FUNNEL.y, FUNNEL.z);
  g.add(funnel);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), steel);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(PUMP.x + 0.5, PUMP.baseY + 1.15, PUMP.z + 1.3);
  g.add(arm);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 8), steel);
  tip.position.set(SPOUT.x, PUMP.baseY + 0.95, SPOUT.z);
  g.add(tip);
  const handle = new THREE.Group();
  handle.position.set(PUMP.x - 0.35, PUMP.baseY + 1.35, PUMP.z);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), steel);
  lever.position.x = -0.45;
  handle.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), red);
  knob.position.x = -0.9;
  handle.add(knob);
  g.add(handle);
  scene.add(g);
  // the pump's stream into the tank: thin additive core, scaled to the fall
  const streamGeo = new THREE.CylinderGeometry(0.05, 0.07, 1, 6, 1, true);
  streamGeo.translate(0, -0.5, 0);
  const stream = new THREE.Mesh(streamGeo, new THREE.MeshBasicMaterial({
    color: 0x9fd8f0, transparent: true, opacity: 0.55, depthWrite: false,
  }));
  stream.position.set(SPOUT.x, SPOUT.y, SPOUT.z);
  stream.visible = false;
  scene.add(stream);
  return { g, handle, stream };
})();

const rackBottles = [];
const rack = (function () {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x6a4527, roughness: 0.9 }));
  crate.position.set(RACK.x, RACK.y + 0.45, RACK.z);
  scene.add(crate);
  for (let i = 0; i < 3; i++) {
    const b = makeBottle(jugMat);
    b.position.set(RACK.x - 0.6 + i * 0.6, RACK.y + 0.9, RACK.z);
    scene.add(b);
    rackBottles.push(b);
  }
  return crate;
})();

const carried = makeBottle(jugMat);
carried.visible = false;
scene.add(carried);

// quest bookkeeping
const RACK_HOVER = new THREE.Vector3(RACK.x - 1.6, 2.3, RACK.z);
const POUR_HOVER = new THREE.Vector3(FUNNEL.x, FUNNEL.y + 0.85, FUNNEL.z + 1.3);
let questCd = 0;             // breather between round trips
let bottlesDelivered = 0;
let rackTaken = -1;          // index into rackBottles currently hauled

function giveBackBottle() {
  if (rackTaken >= 0) { rackBottles[rackTaken].visible = true; rackTaken = -1; }
}

function poseCarried() {
  if (!carried.visible || flight.phase === 'pour') return;  // pour poses it by hand
  const p = cat.g.position, yaw = cat.g.rotation.y;
  const lx = 0.45, lz = -0.75;                              // paw hold, body space
  carried.position.set(
    p.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    p.y + 1.45,
    p.z - lx * Math.sin(yaw) + lz * Math.cos(yaw));
  carried.rotation.set(0, yaw, 0);
}

// ------------------------------------------------------ holes: jets & drain --
function updateHoles(dt) {
  let drain = 0;
  for (const h of holes) {
    h.sev = Math.min(1, h.sev + dt * 0.055);
    h.crack.scale.setScalar(0.7 + h.sev * 0.9);
    drain += 0.28 + h.sev * 0.5;
    const n = 1 + ((h.sev * 3) | 0);    // droplets arcing out of the pane
    for (let i = 0; i < n; i++) {
      particles.spawn(
        h.x + rand(-0.15, 0.15), h.y + rand(-0.15, 0.15), GL_Z + 0.15,
        rand(-0.6, 0.6), rand(0.4, 1.6), 2.5 + h.sev * 4,
        0.45, 0.75, 0.95, rand(0.5, 1.0), -3.5, 0.35);
    }
    // cracks worsen: a mature crack splits a sibling open
    if (h.sev > 0.7 && !h.child && holes.length < 5) {
      h.child = true;
      openHole(h.x + rand(-3, 3), clamp(h.y + rand(-2.5, 2.5), 4, 17), 0.25);
    }
  }
  // drain only — no passive top-up: the caped cat hauls bottles to the
  // faucet pump (quest phases in updateFlight) to raise the level again.
  if (drain > 0) ripple.setLevel(ripple.level - drain * dt);
  // __TR.fix.noHoles: screenshot staging flag — pauses new cracks so the
  // quest/flight poses stay put while a slow GPU queues the capture.
  const noHoles = window.__TR && window.__TR.fix && window.__TR.fix.noHoles;
  if (holes.length < 5 && !noHoles) {
    holeTimer -= dt;
    if (holeTimer <= 0) { openHole(); holeTimer = rand(26, 46); }
  }
}

// -------------------------------------------- bubble pops, wakes, integration --
let popsTotal = 0;
function updateWaterFx(dt) {
  const P = particles, wy = waterY();
  for (let i = 0; i < 900; i++) {       // bubbles breaching the surface pop
    if (P.life[i] <= 0 || P.buoy[i] <= 0) continue;
    if (P.pos[i * 3 + 1] >= wy - 0.05 && P.vel[i * 3 + 1] > 0) {
      const x = P.pos[i * 3], z = P.pos[i * 3 + 2];
      popsTotal++;
      ripple.add(x, z, 0.10 + P.buoy[i] * 0.05);
      for (let s = 0; s < 3; s++) {
        particles.spawn(x, wy + 0.05, z, rand(-0.7, 0.7), rand(0.5, 1.2), rand(-0.7, 0.7),
          0.75, 0.9, 1.0, rand(0.25, 0.45), -2, 1.5);
      }
      P.life[i] = 0;
    }
  }
  for (const s of subs) {               // hulls brushing the surface leave wakes
    if (!s.alive || s.carry) continue;
    const p = s.group.position;
    if (p.y < wy - 2.6 || Math.abs(p.x) > 19 || Math.abs(p.z) > 10) continue;
    if (s.__wakeT === undefined) s.__wakeT = 0;
    s.__wakeT -= dt;
    if (s.__wakeT <= 0) { s.__wakeT = 0.3; ripple.add(p.x, p.z, 0.1); }
  }
  ripple.update(dt);
}

function updatePatches(dt) {
  for (let i = patches.length - 1; i >= 0; i--) {
    const p = patches[i];
    p.userData.age += dt;
    if (p.userData.age > 100) {          // ~100 s of glory, then shrug off
      const s = p.scale.x - dt * 0.3;
      if (s <= 0.02) { scene.remove(p); patches.splice(i, 1); }
      else p.scale.setScalar(s);
    }
  }
}

function updateFix(dt, t) {
  __fixCalls++;
  if (questCd > 0) questCd -= dt;
  updateHoles(dt);
  updateFlight(dt, t);
  poseCarried();
  updateWaterFx(dt);
  updatePatches(dt);
}

window.__fixReady = true;                       // game_5 loop may now call updateFix
if (window.__TR) window.__TR.ripple = ripple;
if (window.__TR) window.__TR.fix = { openHole, ripple, cat, patches, flight, pump, rackBottles };
if (window.__TR) window.__TR.fixDbg = () => ({
  calls: __fixCalls, pops: popsTotal,
  holes: holes.length, patches: patches.length,
  decals: scene.children.filter(o => o.userData.crack).length,
  level: Math.round(ripple.level * 10) / 10,
  catMode: cat.mode, flightPhase: flight.phase,
  bottles: bottlesDelivered,
});

})();