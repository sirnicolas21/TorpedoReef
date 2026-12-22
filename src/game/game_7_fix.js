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
const flight = { phase: 'idle', target: null, t: 0, dur: 1 };
const flyFrom = new THREE.Vector3();
const _hv = new THREE.Vector3();
const _ht = new THREE.Vector3();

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
  if (flight.phase === 'toHole') {
    let h = flight.target;
    if (!h || active.indexOf(h) < 0) {
      h = flight.target = active[0] || null;
      if (h) {
        flight.t = 0; flyFrom.copy(cat.g.position);
        flight.dur = clamp(0.7 + flyFrom.distanceTo(holeApproach(h)) * 0.09, 0.9, 1.8);
      }
    }
    if (!h) { flight.phase = 'idle'; return; }
    flight.t += dt / flight.dur;
    const u = clamp(flight.t, 0, 1);
    _hv.copy(holeApproach(h));
    cat.g.position.lerpVectors(flyFrom, _hv, u);
    cat.g.position.y += Math.sin(u * Math.PI) * (1.2 + flyFrom.distanceTo(_hv) * 0.12);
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
    }
  } else if (flight.phase === 'home') {
    flight.t += dt / 1.3;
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
  }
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
  if (drain > 0) ripple.setLevel(ripple.level - drain * dt);
  else ripple.setLevel(ripple.level + 0.9 * dt);
  if (holes.length < 5) {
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
  updateHoles(dt);
  updateFlight(dt, t);
  updateWaterFx(dt);
  updatePatches(dt);
}

window.__fixReady = true;                       // game_5 loop may now call updateFix
if (window.__TR) window.__TR.ripple = ripple;
if (window.__TR) window.__TR.fix = { openHole, ripple, cat, patches, flight };
if (window.__TR) window.__TR.fixDbg = () => ({
  calls: __fixCalls, pops: popsTotal,
  holes: holes.length, patches: patches.length,
  decals: scene.children.filter(o => o.userData.crack).length,
  level: Math.round(ripple.level * 10) / 10,
  catMode: cat.mode, flightPhase: flight.phase,
});

})();