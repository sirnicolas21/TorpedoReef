// -------------------------------------------------------- aquarium life -----
// the fun stuff: feeding frenzy with a pellet feeder, a cleaning crew
// (shrimp / glass snails / a digging goby), an ink-spraying octopus,
// pulsing jellyfish, goofy pom-pom crabs, a shipwreck whose treasure chest
// pops open now and then — and a cat watching the battle from the rug.
// (the shared `life` object is declared in game_1_core.js)

// ---------------------------------------------------------------- feeder ---
const feeder = (function () {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 8), steel);
  pole.position.set(0, 26, -11);
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 11), steel);
  arm.position.set(0, 28.6, -5.5);
  g.add(arm);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.5, 1.6, 10),
    new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.4 }));
  hopper.position.set(0, 27.6, 0);
  g.add(hopper);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.35, 10),
    new THREE.MeshStandardMaterial({ color: 0xe63946, emissive: 0xe63946, emissiveIntensity: 0.4 }));
  band.position.set(0, 27.9, 0);
  g.add(band);
  scene.add(g);
  return { x: 0, y: 26.6, z: 0 };
})();

// ---------------------------------------------------------------- pellets --
const pellets = (function () {
  const geo = new THREE.SphereGeometry(0.13, 6, 5);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.8 });
  const pool = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    scene.add(m);
    pool.push({ m, state: 'off', vy: 0, t: 0, ph: rand(0, 6.28) });
  }
  let next = 0;
  function drop(n) {
    for (let i = 0; i < n; i++) {
      const p = pool[next]; next = (next + 1) % pool.length;
      p.state = 'fall';
      p.vy = rand(-1, 0);
      p.t = rand(5, 8);
      p.m.visible = true;
      p.m.scale.setScalar(1);
      p.m.position.set(feeder.x + rand(-2.5, 2.5), feeder.y + rand(-0.3, 0.3), feeder.z + rand(-2, 2));
    }
  }
  // fish nip at pellets that get close
  function eaten(p) {
    p.state = 'off'; p.m.visible = false;
    spawnBubblePuff(p.m.position, 3, 0.4, 1);
  }
  function update(dt, t) {
    let any = false;
    for (const p of pool) {
      if (p.state === 'off') continue;
      any = true;
      const m = p.m;
      if (p.state === 'fall') {
        p.vy -= 3 * dt;
        m.position.y += p.vy * dt;
        m.position.x += Math.sin(t * 3 + p.ph) * dt * 0.3;
        if (m.position.y <= waterY()) {
          p.state = 'float'; m.position.y = waterY();
          ripple.add(m.position.x, m.position.z, 0.35);     // entry splash
          spawnBubblePuff(m.position, 2, 0.3, 0.8);
        }
      } else {
        p.t -= dt;
        m.position.y = waterY() + Math.sin(t * 2 + p.ph) * 0.08;
        m.scale.setScalar(Math.max(0.05, Math.min(1, p.t * 0.5)));
        if (p.t <= 0) { p.state = 'off'; m.visible = false; continue; }
      }
      for (const sc of fishSchools) {
        for (const f of sc.fish) {
          if (f.g.position.distanceToSquared(m.position) < 0.8) { eaten(p); break; }
        }
        if (p.state === 'off') break;
      }
    }
    life.food.set(feeder.x, 19, feeder.z);
    return any;
  }
  return { drop, update, dbg: () => pool.filter(p => p.state !== 'off').length };
})();

// ------------------------------------------------------------ cleaning crew --
const crew = (function () {
  // cherry shrimp hopping the sand
  const shrimp = [];
  const shMat = new THREE.MeshStandardMaterial({
    color: 0xff6e40, transparent: true, opacity: 0.92, roughness: 0.6 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a22 });
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), shMat);
    body.scale.set(0.8, 0.7, 1.6); g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 6), shMat);
    tail.rotation.x = Math.PI / 2; tail.position.z = -0.42; g.add(tail);
    for (const s of [-1, 1]) {           // tiny dark eyes so they read as creatures
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), eyeMat);
      eye.position.set(s * 0.09, 0.1, 0.28); g.add(eye);
    }
    g.position.set(rand(-BOUND + 2, BOUND - 2), 0.25, rand(-BOUND_Z + 2, BOUND_Z - 2));
    scene.add(g);
    shrimp.push({ g, restT: rand(0.5, 3), vy: 0, baseY: 0.25 });
  }
  // snails grazing the glass
  const snails = [];
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.5 });
  const snBodyMat = new THREE.MeshStandardMaterial({
    color: 0x8a9a6a, transparent: true, opacity: 0.85 });
  const spots = [
    new THREE.Vector3(BOUND - 0.25, rand(4, 12), rand(-5, 5)),
    new THREE.Vector3(-BOUND + 0.25, rand(4, 12), rand(-5, 5)),
    new THREE.Vector3(rand(-8, 8), rand(4, 10), BOUND_Z - 0.25),
  ];
  for (const sp of spots) {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), shellMat);
    shell.scale.set(1, 1, 0.6); g.add(shell);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), snBodyMat);
    body.scale.set(0.8, 0.6, 1.8); body.position.set(0, -0.25, 0.25); g.add(body);
    g.position.copy(sp);
    g.lookAt(0, sp.y, 0);
    scene.add(g);
    snails.push({ g, dir: new THREE.Vector2(rand(-1, 1), rand(-1, 1)).normalize(), t: 0 });
  }
  // sand-sifting goby that plows little craters
  const goby = new THREE.Group();
  const gbMat = new THREE.MeshStandardMaterial({ color: 0xc9b26b, roughness: 0.8 });
  const gbBody = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), gbMat);
  gbBody.scale.set(0.7, 0.6, 1.5); goby.add(gbBody);
  const gbTail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.2), gbMat);
  gbTail.position.z = -0.42; goby.add(gbTail);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0x1a1a22 }));
    eye.position.set(s * 0.09, 0.09, 0.3); goby.add(eye);
  }
  goby.position.set(rand(-6, 6), 0.6, rand(-4, 4));
  scene.add(goby);
  return {
    shrimp, snails, goby,
    gobyT: rand(4, 8), gobyTarget: new THREE.Vector3(), gobyDig: 0,
  };
})();

function updateCrew(dt, t) {
  for (const s of crew.shrimp) {
    if (s.vy !== 0 || s.g.position.y > s.baseY + 0.01) {
      s.vy -= 6 * dt;
      s.g.position.y += s.vy * dt;
      if (s.g.position.y <= s.baseY) { s.g.position.y = s.baseY; s.vy = 0; s.restT = rand(0.6, 3); }
    } else {
      s.restT -= dt;
      if (s.restT <= 0) {
        s.vy = rand(1.5, 2.5);
        s.g.position.x = clamp(s.g.position.x + rand(-1.5, 1.5), -BOUND + 2, BOUND - 2);
        s.g.position.z = clamp(s.g.position.z + rand(-1.2, 1.2), -BOUND_Z + 2, BOUND_Z - 2);
        s.g.rotation.y = rand(0, 6.28);
      }
    }
  }
  for (const sn of crew.snails) {
    sn.t -= dt;
    if (sn.t <= 0) { sn.t = rand(2, 5); sn.dir.set(rand(-1, 1), rand(-1, 1)).normalize(); }
    const p = sn.g.position;
    p.x += sn.dir.x * 0.35 * dt;
    p.z += sn.dir.y * 0.35 * dt;
    if (Math.abs(p.x) > BOUND - 0.6) { p.x = clamp(p.x, -BOUND + 0.6, BOUND - 0.6); sn.dir.x *= -1; }
    if (Math.abs(p.z) > BOUND_Z - 0.6) { p.z = clamp(p.z, -BOUND_Z + 0.6, BOUND_Z - 0.6); sn.dir.y *= -1; }
  }
  // goby: idle near sand, then dart down and sift
  if (crew.gobyDig > 0) {
    crew.gobyDig -= dt;
    crew.goby.position.y = 0.25 + Math.abs(Math.sin(crew.gobyDig * 10)) * 0.15;
    if (Math.random() < dt * 8) {
      particles.spawn(crew.goby.position.x, 0.15, crew.goby.position.z,
        rand(-0.4, 0.4), rand(0.3, 0.9), rand(-0.4, 0.4),
        0.55, 0.45, 0.3, rand(0.5, 1), 1.2, 1.5);
    }
    if (crew.gobyDig <= 0) {
      crew.goby.position.y = 0.6;
      crew.gobyT = rand(5, 9);
    }
  } else {
    crew.gobyT -= dt;
    crew.goby.position.x += Math.sin(t * 0.7) * dt * 0.6;
    crew.goby.position.z += Math.cos(t * 0.5) * dt * 0.5;
    crew.goby.rotation.y = t * 0.4;
    if (crew.gobyT <= 0) {
      crew.gobyTarget.set(rand(-BOUND + 3, BOUND - 3), 0, rand(-BOUND_Z + 3, BOUND_Z - 3));
      crew.gobyDig = rand(1.2, 2);
    }
  }
}

// ---------------------------------------------------------------- octopus ---
const octo = (function () {
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a4a7a, roughness: 0.7 });
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), mat);
  head.scale.set(1, 1.25, 1); head.position.y = 1.0; g.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfdf6e3 }));
    eye.position.set(s * 0.35, 1.15, 0.55); g.add(eye);
  }
  const tents = [];
  const tentGeo = new THREE.ConeGeometry(0.16, 1.5, 6);
  tentGeo.translate(0, -0.75, 0);
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    const a = i / 8 * Math.PI * 2;
    pivot.position.set(Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45);
    pivot.add(new THREE.Mesh(tentGeo, mat));
    g.add(pivot);
    tents.push({ pivot, phase: rand(0, 6.28) });
  }
  g.position.set(rand(-8, 8), 0.05, rand(-5, 5));
  scene.add(g);
  return { g, tents, startleT: 0, crawlT: rand(2, 5), target: new THREE.Vector3() };
})();

const inks = [];
const inkGeo = new THREE.SphereGeometry(0.6, 8, 6);
function inkBurst(pos) {
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(inkGeo, new THREE.MeshBasicMaterial({
      color: 0x0a0a14, transparent: true, opacity: 0.85, depthWrite: false }));
    m.position.set(pos.x + rand(-0.9, 0.9), pos.y + rand(0.3, 1.6), pos.z + rand(-0.9, 0.9));
    scene.add(m);
    inks.push({ m, t: 2.2 });
  }
  SFX.blip(160);
}

function updateOcto(dt, t) {
  const o = octo;
  if (o.startleT > 0) o.startleT -= dt;
  o.crawlT -= dt;
  if (o.crawlT <= 0) {
    o.crawlT = rand(2.5, 6);
    o.target.set(rand(-BOUND + 3, BOUND - 3), 0.05, rand(-BOUND_Z + 3, BOUND_Z - 3));
  }
  const spd = o.startleT > 0 ? 3.2 : 0.7;
  _v1.copy(o.target).sub(o.g.position); _v1.y = 0;
  if (_v1.length() > 0.4) _v1.normalize().multiplyScalar(spd * dt), o.g.position.add(_v1);
  o.g.rotation.y = Math.atan2(_v1.x, _v1.z);
  for (const tn of o.tents) {
    tn.pivot.rotation.x = Math.sin(t * 2.2 + tn.phase) * 0.35;
    tn.pivot.rotation.z = Math.cos(t * 1.7 + tn.phase) * 0.3;
  }
}

// ---------------------------------------------------------------- jellyfish --
const jellies = [];
(function () {
  const cols = [0x7fd4ff, 0xc77dff, 0xff9ad5, 0x8ffbe9];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const bellMat = new THREE.MeshBasicMaterial({
      color: cols[i], transparent: true, opacity: 0.3,
      depthWrite: false, side: THREE.DoubleSide });
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bellMat);
    g.add(bell);
    for (let k = 0; k < 5; k++) {
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 1.4, 4), bellMat);
      tent.position.set(Math.cos(k * 1.26) * 0.3, -0.7, Math.sin(k * 2.1) * 0.3);
      g.add(tent);
    }
    g.position.set(rand(-14, 14), rand(6, 18), rand(-6, 6));
    scene.add(g);
    jellies.push({ g, bell, phase: rand(0, 6.28), vy: rand(0.25, 0.5) });
  }
})();

function updateJellies(dt, t) {
  for (const j of jellies) {
    const pulse = Math.sin(t * 2 + j.phase);
    j.bell.scale.set(1 + pulse * 0.12, 1 - pulse * 0.18, 1 + pulse * 0.12);
    j.g.position.y += j.vy * (0.6 + 0.4 * pulse) * dt;
    j.g.position.x += Math.sin(t * 0.4 + j.phase) * dt * 0.4;
    j.g.position.z += Math.cos(t * 0.33 + j.phase) * dt * 0.3;
    if (j.g.position.y > 20.5) j.g.position.y = 5;
    if (Math.abs(j.g.position.x) > BOUND - 2) j.g.position.x *= 0.98;
    if (Math.abs(j.g.position.z) > BOUND_Z - 2) j.g.position.z *= 0.98;
  }
}

// ------------------------------------------------------------------- crabs --
const crabs = [];
(function () {
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xe25822, roughness: 0.7, flatShading: true });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), mat);
    body.scale.set(1.3, 0.7, 1.1); body.position.y = 0.3; g.add(body);
    for (const s of [-1, 1]) {
      const claw = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), mat);
      claw.position.set(s * 0.35, 0.25, 0.45); g.add(claw);
      for (let l = 0; l < 3; l++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.4), mat);
        leg.position.set(s * 0.4, 0.15, -0.15 + l * 0.2);
        leg.rotation.y = s * 0.5;
        g.add(leg);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0xffffff }));
      eye.position.set(s * 0.12, 0.52, 0.3); g.add(eye);
    }
    g.position.set(rand(-12, 12), 0.05, rand(-6, 6));
    scene.add(g);
    crabs.push({ g, dir: rand(0, 6.28), turnT: 0, startleT: 0 });
  }
})();

function updateCrabs(dt) {
  for (const c of crabs) {
    const spd = c.startleT > 0 ? 3.5 : 0.7;
    if (c.startleT > 0) {
      c.startleT -= dt;
      c.g.rotation.z += 9 * dt;              // goofy tumble
      if (c.startleT <= 0) c.g.rotation.z = 0;
    }
    c.turnT -= dt;
    if (c.turnT <= 0) { c.turnT = rand(0.8, 2.4); c.dir += rand(-1.6, 1.6); }
    c.g.position.x = clamp(c.g.position.x + Math.cos(c.dir) * spd * dt, -BOUND + 2, BOUND - 2);
    c.g.position.z = clamp(c.g.position.z + Math.sin(c.dir) * spd * dt, -BOUND_Z + 2, BOUND_Z - 2);
    c.g.rotation.y = -c.dir;
  }
}

// called by explode(): startle the tank life
function startleLife(pos, scale) {
  if (!window.__lifeReady) return;   // game_6 not loaded yet
  if (octo.g.position.distanceTo(pos) < 7) {
    inkBurst(octo.g.position);
    octo.startleT = 1.2;
  }
  for (const c of crabs) {
    if (c.g.position.distanceTo(pos) < 6) c.startleT = 1.3;
  }
}

// ------------------------------------------------------- wreck + treasure ---
const wreck = (function () {
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3620, roughness: 0.9 });
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 4.5, 10, 1, true, 0, Math.PI), wood);
  hull.rotation.set(0.2, 0.4, Math.PI / 2 + 0.35);
  hull.position.y = 0.5;
  hull.castShadow = true;
  g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4, 6), wood);
  mast.position.set(0.9, 1.6, 0); mast.rotation.z = -0.5; g.add(mast);
  g.position.set(-11, 0, -5);
  g.rotation.y = 0.6;
  scene.add(g);
  const chest = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1), wood);
  base.position.y = 0.45; chest.add(base);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.9, -0.5);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 }));
  lid.position.set(0, 0.22, 0.5);
  lidPivot.add(lid);
  chest.add(lidPivot);
  chest.position.set(-8.5, 0, -3.5);
  scene.add(chest);
  return { lidPivot, state: 'closed', t: 0, timer: rand(12, 18) };
})();

function updateWreck(dt) {
  const w = wreck;
  if (w.state === 'closed') {
    w.timer -= dt;
    w.lidPivot.rotation.x += (0 - w.lidPivot.rotation.x) * Math.min(1, 6 * dt);
    if (w.timer <= 0) {
      w.state = 'opening'; w.t = 0.6;
      // coins!
      for (let i = 0; i < 26; i++) {
        particles.spawn(-8.5, 1.2, -3.5,
          rand(-1.4, 1.4), rand(2.5, 4.5), rand(-1.4, 1.4),
          1, 0.78, 0.18, rand(0.9, 1.6), -3.2, 0.5);
      }
      SFX.blip(1568);
    }
  } else if (w.state === 'opening') {
    w.t -= dt;
    w.lidPivot.rotation.x = -1.9 * Math.min(1, (0.6 - w.t) * 3);
    if (w.t <= 0) { w.state = 'open'; w.t = 3.5; }
  } else if (w.state === 'open') {
    w.t -= dt;
    if (w.t <= 0) { w.state = 'closing'; }
  } else {
    w.lidPivot.rotation.x += (0 - w.lidPivot.rotation.x) * Math.min(1, 6 * dt);
    if (Math.abs(w.lidPivot.rotation.x) < 0.05) {
      w.lidPivot.rotation.x = 0;
      w.state = 'closed';
      w.timer = rand(18, 30);
    }
  }
}

// -------------------------------------------------------------------- cat ---
// perches on the slab ledge at the base of the glass — head tracking fish
// through the pane, paws close enough to scratch it — and occasionally pads
// along the ledge to a new spot.
const _cv = new THREE.Vector3();
const CAT_Z = 12.0;                 // on the ledge (slab top y=0.15, glass z=11)
const CAT_Y = 0.15;
const cat = (function () {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x8a8a92, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5a5a62, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), fur);
  body.scale.set(0.85, 1.0, 0.75); body.position.y = 0.95; g.add(body);
  // head is its own group so the cat can swivel it toward the fish
  const headG = new THREE.Group();
  headG.position.set(0, 1.9, -0.15);
  g.add(headG);
  headG.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), fur));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), dark);
  nose.position.set(0, -0.06, -0.54); headG.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 4), dark);
    ear.position.set(s * 0.3, 0.52, -0.02); headG.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x9fff9a }));
    eye.position.set(s * 0.24, 0.12, -0.5);   // proud of the head, always visible
    headG.add(eye);
  }
  // tail: a connected chain of tapered segments, arcing up and back off the
  // rump — each segment sits on the previous one's tip so it can never unlink
  const tail = [];
  let parent = g;
  const segLen = [0.5, 0.46, 0.42];
  const basePitch = [0.16, 0.12, 0.1];  // upright alert tail: reads as a plume
                                        // above the cape gap, never a dark slot
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(0, 0.72, 0.55);          // rooted in the rump
    else seg.position.set(0, segLen[i - 1] - 0.04, 0);     // overlap the joint
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105 - i * 0.025, 0.13 - i * 0.025, segLen[i], 6), dark);
    m.position.y = segLen[i] / 2;
    seg.add(m);
    parent.add(seg);
    parent = seg;
    tail.push({ seg, basePitch: basePitch[i] });
  }
  const paw = new THREE.Group();
  paw.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), fur));
  paw.position.set(0.42, 1.1, -0.5);
  g.add(paw);
  // the cape: a red mantle wrapping the shoulders with an OPEN back, so the
  // tail streams through the gap instead of spearing through flat cloth
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0xc0392b, roughness: 0.7, side: THREE.DoubleSide,
  });
  const cape = new THREE.Group();
  cape.position.set(0, 1.42, 0.05);
  // cylinder sector: theta 0 faces +z (the back), so the gap sits there
  const mantle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.92, 0.85, 18, 1, true, 0.65, Math.PI * 2 - 1.3),
    capeMat);
  cape.add(mantle);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), capeMat);
  knot.position.set(0, 0.32, -0.62);   // at the throat
  cape.add(knot);
  g.add(cape);
  g.position.set(6, CAT_Y, CAT_Z);
  scene.add(g);
  return {
    g, headG, tail, paw, cape,
    mode: 'sit', sitT: rand(5, 9), targetX: 6,
    slapT: rand(4, 8), slapAnim: 0,
    yaw: 0, headYaw: 0, headPitch: 0,
  };
})();

function updateCat(dt, t) {
  const c = cat;
  const fren = life.frenzy > 0;

  // --- cape flight (game_7_fix poses the transform) ----------------------
  if (c.mode === 'fly' || c.mode === 'flyback') {
    const flap = Math.sin(t * 14) * 0.3;
    c.cape.rotation.x = -0.1 - flap * 0.35;    // mantle rocks in the wind
    c.cape.rotation.y = Math.sin(t * 7) * 0.15;
    c.g.rotation.x = -0.22;                    // lean into the flight
    for (let i = 0; i < c.tail.length; i++) {
      const s = c.tail[i];
      s.seg.rotation.x = s.basePitch + 0.25 + Math.sin(t * 6 + i * 0.8) * 0.12;
      s.seg.rotation.z = Math.sin(t * 9 + i * 0.6) * 0.3;   // tail streams out
    }
    c.headG.rotation.y *= Math.max(0, 1 - 4 * dt);
    c.headG.rotation.x *= Math.max(0, 1 - 4 * dt);
    return;
  }

  // --- sit / patrol state machine -------------------------------------
  if (c.mode === 'sit') {
    c.sitT -= dt * (fren ? 1.6 : 1);
    c.g.position.y = CAT_Y + Math.sin(t * 1.8) * 0.02;   // breathing
    c.g.rotation.z = 0;
    if (c.sitT <= 0) {
      c.mode = 'walk';
      // patrol the right-hand stretch of the ledge, clear of the cranes
      let tx = rand(4.5, 12.5);
      if (Math.abs(tx - c.g.position.x) < 1.5) {
        tx = c.g.position.x > 8.5 ? rand(4.5, 7.5) : rand(9.5, 12.5);
      }
      c.targetX = tx;
    }
  } else {
    const dx = c.targetX - c.g.position.x;
    const step = Math.sign(dx) * 2.4 * dt;
    if (Math.abs(dx) <= Math.abs(step)) {
      c.g.position.x = c.targetX;
      c.mode = 'sit';
      c.sitT = rand(6, 12);
      c.g.position.y = CAT_Y;
      c.g.rotation.z = 0;
    } else {
      c.g.position.x += step;
      c.g.position.y = CAT_Y + Math.abs(Math.sin(t * 9)) * 0.14;  // pad-bob
      c.g.rotation.z = Math.sin(t * 9) * 0.05;
    }
  }
  // face the walk direction while patrolling, settle back to the stand when sitting
  const wantYaw = c.mode === 'walk'
    ? (c.targetX >= c.g.position.x ? -Math.PI / 2 : Math.PI / 2)
    : 0;
  c.yaw += (wantYaw - c.yaw) * Math.min(1, 7 * dt);
  c.g.rotation.y = c.yaw;

  // --- head tracks the nearest sub through the glass -------------------
  let best = null, bestD = 1e9;
  for (const s of subs) {
    if (!s.alive || s.carry) continue;
    const p = s.group.position;
    const d2 = p.distanceToSquared(c.g.position);
    if (d2 < bestD) { bestD = d2; best = p; }
  }
  let wantHeadYaw = 0, wantPitch = 0;
  if (best) {
    _cv.set(best.x - c.g.position.x, best.y - (CAT_Y + 1.9), best.z - CAT_Z);
    const cosY = Math.cos(c.yaw), sinY = Math.sin(c.yaw);
    const lx = _cv.x * cosY - _cv.z * sinY;   // into body space (face = -z)
    const lz = _cv.x * sinY + _cv.z * cosY;
    wantHeadYaw = clamp(Math.atan2(-lx, -lz), -1.15, 1.15);
    wantPitch = clamp(Math.atan2(_cv.y, Math.max(1.5, Math.hypot(_cv.x, _cv.z))), 0, 0.9);
  }
  c.headYaw += (wantHeadYaw - c.headYaw) * Math.min(1, 5 * dt);
  c.headPitch += (wantPitch - c.headPitch) * Math.min(1, 5 * dt);
  c.headG.rotation.y = c.headYaw;
  c.headG.rotation.x = c.headPitch;   // +x tips the -z face up: craning at the tank

  // --- tail: swish side to side, with a little curl shimmer --------------
  const sp = fren ? 7 : (c.mode === 'walk' ? 5.5 : 2.2);
  const amp = c.mode === 'walk' ? 0.45 : 0.3;
  for (let i = 0; i < c.tail.length; i++) {
    const s = c.tail[i];
    s.seg.rotation.x = s.basePitch + Math.sin(t * sp * 0.7 + i * 0.8) * 0.1;
    s.seg.rotation.z = Math.sin(t * sp + i * 0.6) * amp;
  }

  // --- paw: rises up and scratches the glass ----------------------------
  if (c.slapAnim > 0) {
    c.slapAnim -= dt * 2.2;
    const k = Math.sin(clamp(c.slapAnim, 0, 1) * Math.PI);
    const wig = Math.sin(t * 28) * 0.12 * k;
    c.paw.position.set(0.42 + wig, 1.1 + k * 1.15, -0.5 - k * 0.34);
  } else {
    c.paw.position.set(0.42, 1.1, -0.5);
    if (c.mode === 'sit') {
      c.slapT -= dt;
      if (c.slapT <= 0) {
        c.slapT = rand(5, 10) / (fren ? 2 : 1);
        c.slapAnim = 1;
        SFX.blip(300);
      }
    }
  }
}

// ------------------------------------------------------------ main update ---
let feedTimer = 16;
let __ulCalls = 0;
function updateLife(dt, t) {
  __ulCalls++;
  // feeding frenzy state machine
  if (life.frenzy > 0) {
    life.frenzy -= dt;
    if (!pellets.update(dt, t)) life.frenzy = Math.min(life.frenzy, 1.5);
  } else {
    feedTimer -= dt;
    if (feedTimer <= 0) {
      feedTimer = rand(40, 60);
      life.frenzy = 9;
      pellets.drop(16);
      feedLine('<span class="x">FEEDING TIME — pellets away!</span>');
      SFX.blip(880);
    }
  }
  updateCrew(dt, t);
  updateOcto(dt, t);
  updateJellies(dt, t);
  updateCrabs(dt);
  updateWreck(dt);
  updateCat(dt, t);
  for (let i = inks.length - 1; i >= 0; i--) {
    const k = inks[i];
    k.t -= dt;
    k.m.scale.setScalar(1 + (2.2 - k.t) * 1.4);
    k.m.material.opacity = Math.max(0, k.t / 2.2) * 0.85;
    k.m.position.y += dt * 0.3;
    if (k.t <= 0) { scene.remove(k.m); k.m.material.dispose(); inks.splice(i, 1); }
  }
}
window.__lifeReady = true;                        // game_5 loop may now call updateLife
if (window.__TR) window.__TR.life = life;         // debug handle for smoke tests
if (window.__TR) window.__TR.lifeDbg = () => ({
  calls: __ulCalls, feedTimer: Math.round(feedTimer * 10) / 10,
  frenzy: Math.round(life.frenzy * 10) / 10, pellets: pellets.dbg(),
  chest: wreck.state,
  catX: Math.round(cat.g.position.x * 10) / 10, catMode: cat.mode,
  catHeadYaw: Math.round(cat.headYaw * 100) / 100,
});
// the shared IIFE (opened in game_1_core) is closed at the end of game_7_fix