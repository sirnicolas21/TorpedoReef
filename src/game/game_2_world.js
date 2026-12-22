// ------------------------------------------------------------- the tank ----
// a big home aquarium standing in a living room: sand bed, reef life inside
// glass walls with a dark frame, water surface, wooden stand; room around it.

// ---------------------------------------------------- ripple heightfield --
// damped wave equation over the tank footprint; impulses arrive from bubbles
// popping at the waterline, pellet entry splashes, sub wakes near the surface
// and the cat's belly-flops plugging cracks. game_7_fix drives update(); the
// surface mesh and the water volume are hooked in inside buildTank below.
const RIP_NX = 48, RIP_NZ = 27;
const RIP_SX = BOUND * 2 + 2 - 0.4, RIP_SZ = BOUND_Z * 2 + 2 - 0.4;
const RIP_CX = RIP_SX / (RIP_NX - 1), RIP_CZ = RIP_SZ / (RIP_NZ - 1);
const WATER_Y = 22.3, WATER_MIN = 7.5;
const RIP_BASE = [0.56, 0.82, 0.94];          // the old flat surface tint
const ripple = {
  mesh: null, water: null, level: WATER_Y,
  h: new Float32Array(RIP_NX * RIP_NZ),
  v: new Float32Array(RIP_NX * RIP_NZ),
  add(x, z, s) {
    const i = Math.round((x + RIP_SX / 2) / RIP_CX);
    const j = Math.round((z + RIP_SZ / 2) / RIP_CZ);
    if (i < 1 || i > RIP_NX - 2 || j < 1 || j > RIP_NZ - 2) return;
    const c = j * RIP_NX + i;
    // displacement dip ("drop a stone"): the Laplacian rebounds it into a
    // symmetric ring. Velocity kicks would bias the whole field negative
    // when pops arrive faster than the oscillation can flip sign.
    this.h[c] -= s;
    this.h[c - 1] += s * 0.25; this.h[c + 1] += s * 0.25;
    this.h[c - RIP_NX] += s * 0.25; this.h[c + RIP_NX] += s * 0.25;
  },
  setLevel(L) {
    this.level = clamp(L, WATER_MIN, WATER_Y);
    if (this.mesh) this.mesh.position.y = this.level;
    if (this.water) {
      const bot = 0.8, top = 23.6;            // water volume span at full level
      const k = (this.level - bot) / (top - bot);
      this.water.scale.y = k;
      this.water.position.y = bot + (top - bot) * k / 2;
    }
  },
  update(dt) {
    const h = this.h, v = this.v, NX = RIP_NX, NZ = RIP_NZ;
    const k = 0.30, damp = 0.982;
    for (let j = 1; j < NZ - 1; j++) {
      const row = j * NX;
      for (let i = 1; i < NX - 1; i++) {
        const c = row + i;
        const lap = (h[c - 1] + h[c + 1] + h[c - NX] + h[c + NX]) * 0.25 - h[c];
        v[c] = (v[c] + lap * k) * damp;
      }
    }
    for (let i = 0; i < NX; i++) {            // boundaries half-reflect
      v[i] = v[NX + i] * 0.5;
      v[(NZ - 1) * NX + i] = v[(NZ - 2) * NX + i] * 0.5;
    }
    for (let j = 0; j < NZ; j++) {
      v[j * NX] = v[j * NX + 1] * 0.5;
      v[j * NX + NX - 1] = v[j * NX + NX - 2] * 0.5;
    }
    const step = dt * 60;
    for (let n = 0; n < NX * NZ; n++) h[n] = clamp(h[n] + v[n] * step, -0.6, 0.6);
    // edge cells copy height from the inner row: without this an edge cell
    // freezes at whatever offset the impulse left it (its v is overwritten
    // from the interior, so at rest h never relaxes) — the "dips above the
    // plugs" that never healed. Plus a whisper of global relaxation so any
    // residual uniform offset bleeds off instead of riding forever.
    for (let i = 0; i < NX; i++) {
      h[i] = h[NX + i];
      h[(NZ - 1) * NX + i] = h[(NZ - 2) * NX + i];
    }
    for (let j = 0; j < NZ; j++) {
      h[j * NX] = h[j * NX + 1];
      h[j * NX + NX - 1] = h[j * NX + NX - 2];
    }
    const relax = 1 - 0.003 * step;
    for (let n = 0; n < NX * NZ; n++) h[n] *= relax;
    if (this.mesh) {
      const pa = this.mesh.geometry.attributes.position;
      const ca = this.mesh.geometry.attributes.color;
      const arr = pa.array, carr = ca.array;
      for (let n = 0; n < NX * NZ; n++) {
        arr[n * 3 + 2] = h[n];
        const q = clamp(1 + h[n] * 1.6, 0.35, 1.8);   // crests glow, troughs dim
        carr[n * 3] = RIP_BASE[0] * q;
        carr[n * 3 + 1] = RIP_BASE[1] * q;
        carr[n * 3 + 2] = RIP_BASE[2] * q;
      }
      pa.needsUpdate = true; ca.needsUpdate = true;
    }
  },
};
function waterY() { return ripple.level; }

(function buildTank() {
  const W = BOUND * 2 + 2, D = BOUND_Z * 2 + 2, H = 24;
  const hx = W / 2, hz = D / 2;

  // glass
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(W, H, D),
    new THREE.MeshPhysicalMaterial({
      color: 0x9fd4e8, transparent: true, opacity: 0.05, roughness: 0.08,
      metalness: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
  glass.position.set(0, H / 2, 0);
  glass.renderOrder = 10;
  scene.add(glass);

  // tinted water volume: near faces of a box, so everything seen "through"
  // the tank gets the underwater tint (rendered before glass/surface)
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.3, H - 1.2, D - 0.3),
    new THREE.MeshBasicMaterial({
      color: 0x1273a6, transparent: true, opacity: 0.34,
      depthWrite: false,
    }));
  water.position.set(0, H / 2 + 0.2, 0);
  water.renderOrder = 9;
  scene.add(water);

  // dark metal frame: corner posts + top/bottom rims
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.4, metalness: 0.6 });
  const t = 0.55;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(t, H, t), frameMat);
    m.position.set(sx * hx, H / 2, sz * hz);
    scene.add(m);
  }
  for (const y of [0.1, H - 0.1]) {
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(W + t, t, t), frameMat);
      m.position.set(0, y, sz * hz);
      scene.add(m);
    }
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, D + t), frameMat);
      m.position.set(sx * hx, y, 0);
      scene.add(m);
    }
  }

  // water surface — segmented; the ripple heightfield above drives its
  // vertices (height + crest tint) and drains the water volume with it
  const surf = new THREE.Mesh(
    new THREE.PlaneGeometry(RIP_SX, RIP_SZ, RIP_NX - 1, RIP_NZ - 1),
    new THREE.MeshBasicMaterial({
      color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.26,
      side: THREE.DoubleSide, depthWrite: false,
    }));
  surf.rotation.x = -Math.PI / 2;
  surf.position.y = 22.3;
  surf.renderOrder = 11;
  scene.add(surf);
  const surfCol = new Float32Array(RIP_NX * RIP_NZ * 3);
  for (let n = 0; n < RIP_NX * RIP_NZ; n++) {
    surfCol[n * 3] = RIP_BASE[0]; surfCol[n * 3 + 1] = RIP_BASE[1]; surfCol[n * 3 + 2] = RIP_BASE[2];
  }
  surf.geometry.setAttribute('color', new THREE.BufferAttribute(surfCol, 3));
  ripple.mesh = surf;
  ripple.water = water;

  // wooden stand cabinet
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(W + 4, 7, D + 4),
    new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.85 }));
  stand.position.set(0, -3.6, 0);
  stand.receiveShadow = true;
  scene.add(stand);
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(W + 5, 0.6, D + 5),
    new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.7 }));
  slab.position.set(0, -0.15, 0);
  scene.add(slab);
})();

(function buildRoom() {
  const F = -7.1; // room floor height
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.7 });

  // wooden floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: 0x40301f, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = F;
  floor.receiveShadow = true;
  scene.add(floor);

  // rug in front of the tank, with a border
  const border = new THREE.Mesh(
    new THREE.PlaneGeometry(78, 52),
    new THREE.MeshStandardMaterial({ color: 0x3a2220, roughness: 1 }));
  border.rotation.x = -Math.PI / 2;
  border.position.set(0, F + 0.03, 8);
  scene.add(border);
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 44),
    new THREE.MeshStandardMaterial({ color: 0x54302c, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, F + 0.06, 8);
  scene.add(rug);

  // walls
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 160),
    new THREE.MeshStandardMaterial({ color: 0x35302a, roughness: 1 }));
  back.position.set(0, 72, -39);
  scene.add(back);
  const side = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 160),
    new THREE.MeshStandardMaterial({ color: 0x312c27, roughness: 1 }));
  side.rotation.y = Math.PI / 2;
  side.position.set(-48, 72, 0);
  scene.add(side);

  // feature wall: warm wood slats behind the tank — the "living mural" backdrop
  const slatA = new THREE.MeshStandardMaterial({
    color: 0x6a4527, roughness: 0.8, emissive: 0x2a1608, emissiveIntensity: 0.25 });
  const slatB = new THREE.MeshStandardMaterial({
    color: 0x59391f, roughness: 0.85, emissive: 0x221206, emissiveIntensity: 0.25 });
  const slatGeo = new THREE.BoxGeometry(1.15, 46, 0.5);
  let slatI = 0;
  for (let x = -28; x <= 28; x += 2.33, slatI++) {
    const m = new THREE.Mesh(slatGeo, slatI % 2 ? slatA : slatB);
    m.position.set(x, F + 23, -38.4);
    scene.add(m);
  }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(60, 0.9, 1.0), darkMat);
  trim.position.set(0, F + 46.4, -38.4);
  scene.add(trim);

  // seating: sofa facing the tank, coffee table between, armchair angled in
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.95 });
  const cushMat = new THREE.MeshStandardMaterial({ color: 0xb0563c, roughness: 0.95 });
  const sofa = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 2.4, 5.5), sofaMat);
  base.position.y = F + 1.2; sofa.add(base);
  for (const cx of [-5.2, 0, 5.2]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(5, 1.1, 4.6), cushMat);
    c.position.set(cx, F + 2.9, -0.3); sofa.add(c);
  }
  const backr = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 1.4), sofaMat);
  backr.position.set(0, F + 3.0, 2.4); sofa.add(backr);
  for (const ax of [-8.6, 8.6]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 5.5), sofaMat);
    arm.position.set(ax, F + 1.6, 0); sofa.add(arm);
  }
  const pil1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.9 }));
  pil1.position.set(-6, F + 4.0, 1.6); pil1.rotation.z = 0.2; sofa.add(pil1);
  const pil2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.9 }));
  pil2.position.set(6, F + 4.0, 1.6); pil2.rotation.z = -0.15; sofa.add(pil2);
  sofa.position.set(0, 0, 27);   // back to the room, faces the tank
  scene.add(sofa);

  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 4.5),
    new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.6 }));
  top.position.y = F + 2.6; table.add(top);
  for (const lx of [-4, 4]) for (const lz of [-1.8, 1.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.4, 0.4), darkMat);
    leg.position.set(lx, F + 1.2, lz); table.add(leg);
  }
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.7, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.5 }));
  mug.position.set(2.5, F + 3.2, 0.8); table.add(mug);
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 1.7),
    new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.8 }));
  book1.position.set(-2.5, F + 3.0, -0.5); table.add(book1);
  const book2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.8 }));
  book2.position.set(-2.4, F + 3.3, -0.4); book2.rotation.y = 0.3; table.add(book2);
  table.position.set(0, 0, 17);
  scene.add(table);

  const chair = new THREE.Group();
  const chMat = new THREE.MeshStandardMaterial({ color: 0x6a6a3a, roughness: 0.95 });
  const cbase = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 5), chMat);
  cbase.position.y = F + 1.1; chair.add(cbase);
  const cback = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 1.2), chMat);
  cback.position.set(0, F + 2.8, 2.2); chair.add(cback);
  for (const ax of [-3.2, 3.2]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.8, 5), chMat);
    arm.position.set(ax, F + 1.4, 0); chair.add(arm);
  }
  chair.position.set(17, 0, 21);
  chair.rotation.y = 0.7;   // angled toward the tank
  scene.add(chair);

  // potted plants
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2e7d4f, roughness: 0.9, flatShading: true });
  function plant(x, z, s) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.9 * s, 1.4 * s, 2.6 * s, 10),
      new THREE.MeshStandardMaterial({ color: 0x8a4a2e, roughness: 0.9 }));
    pot.position.y = F + 1.3 * s; g.add(pot);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 6 * s, 6),
      new THREE.MeshStandardMaterial({ color: 0x4a3a20, roughness: 0.9 }));
    trunk.position.y = F + 5 * s; g.add(trunk);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.2, 2.0) * s, 0), leafMat);
      const a = i * 1.256 + rand(0, 0.5);
      leaf.position.set(Math.cos(a) * 1.5 * s, F + (8.2 + rand(0, 1.6)) * s, Math.sin(a) * 1.5 * s);
      leaf.scale.y = 0.7;
      g.add(leaf);
    }
    g.position.set(x, 0, z);
    scene.add(g);
  }
  plant(-40, -26, 1.2);
  plant(26, 24, 0.9);
  plant(-34, 24, 0.8);

  // bookshelf on the side wall: boards, books, an occasional trinket
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 });
  for (const sy of [F + 8, F + 14]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 14), shelfMat);
    board.position.set(-46.6, sy, -14);
    scene.add(board);
  }
  const bookCols = [0x2ec4b6, 0xd9a441, 0x9a4a32, 0x4a6a8a, 0x6a8a4a, 0xc77dff];
  let bookN = 0;
  for (const sy of [F + 8, F + 14]) {
    for (let z = -18; z < -9; z += 0.75) {
      if (Math.random() < 0.18) continue;   // gaps look natural
      const h = rand(1.6, 2.6);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 0.55),
        new THREE.MeshStandardMaterial({ color: pick(bookCols), roughness: 0.9 }));
      b.position.set(-46.6, sy + 0.2 + h / 2, z);
      scene.add(b);
      if (++bookN > 26) break;
    }
  }
  const trinket = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 0),
    new THREE.MeshStandardMaterial({ color: 0xff7aa2, roughness: 0.8, flatShading: true }));
  trinket.position.set(-46.6, F + 15.2, -20);
  scene.add(trinket);

  // window on the side wall: night sky + moon + mullions
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 15, 11), darkMat);
  winFrame.position.set(-47.6, 14, 10);
  scene.add(winFrame);
  const night = new THREE.Mesh(new THREE.PlaneGeometry(10, 14),
    new THREE.MeshBasicMaterial({ color: 0x0a1e3c }));
  night.rotation.y = Math.PI / 2;
  night.position.set(-47.1, 14, 10);
  scene.add(night);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20),
    new THREE.MeshBasicMaterial({ color: 0xe8f4ff }));
  moon.rotation.y = Math.PI / 2;
  moon.position.set(-47.0, 18, 13);
  scene.add(moon);
  const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14, 0.35), darkMat);
  mullV.position.set(-47.0, 14, 10); scene.add(mullV);
  const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 10), darkMat);
  mullH.position.set(-47.0, 14, 10); scene.add(mullH);

  // framed aquatic prints on the back wall, flanking the slats
  function print(x) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7, 9, 0.5), darkMat);
    frame.position.set(x, 16, -38.5); scene.add(frame);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(6, 8),
      new THREE.MeshBasicMaterial({ color: 0x0e3a44 }));
    art.position.set(x, 16, -38.2); scene.add(art);
    for (const [ox, oy, s] of [[-1.2, 1.5, 1], [1.0, -0.8, 0.7]]) {
      const fbody = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x9adcf0 }));
      fbody.scale.set(0.9 * s, 0.4 * s, 0.1);
      fbody.position.set(x + ox, 16 + oy, -38.1); scene.add(fbody);
      const ftail = new THREE.Mesh(new THREE.ConeGeometry(0.45 * s, 0.9 * s, 4),
        new THREE.MeshBasicMaterial({ color: 0x9adcf0 }));
      ftail.rotation.z = Math.PI / 2;
      ftail.position.set(x + ox - 1.0 * s, 16 + oy, -38.1); scene.add(ftail);
    }
  }
  print(-38); print(38);

  // floor lamp, warm pool of light beside the tank
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 16, 8),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.5 }));
  pole.position.set(-28, 0.9, 18);
  scene.add(pole);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 2.2, 2.6, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x332211, emissive: 0xffb066, emissiveIntensity: 0.9,
      side: THREE.DoubleSide, roughness: 0.8,
    }));
  shade.position.set(-28, 9.6, 18);
  scene.add(shade);
  const lampLight = new THREE.PointLight(0xffa050, 1.3, 80, 2);
  lampLight.position.set(-28, 9.2, 18);
  scene.add(lampLight);
  // soft warm fill so the rug / stand / seating read as a cozy living room
  const fillLight = new THREE.PointLight(0xff9a50, 0.65, 80, 2);
  fillLight.position.set(10, 6, 24);
  scene.add(fillLight);
})();

// -------------------------------------------------- tank interior reef -----
// sandy bed
(function buildFloor() {
  const geo = new THREE.PlaneGeometry(BOUND * 2 + 2, BOUND_Z * 2 + 2, 40, 24);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = Math.sin(x * 0.45) * Math.cos(z * 0.5) * 0.18
            + Math.sin(x * 1.1 + z * 0.9) * 0.08;
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0x9c8452, roughness: 1, metalness: 0,
  }));
  floor.position.y = 0.05;
  floor.receiveShadow = true;
  scene.add(floor);
})();

// rocks
(function buildRocks() {
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x51677a, roughness: 0.95, metalness: 0.05, flatShading: true,
  });
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(geo, mat);
    const s = rand(0.3, 1.2);
    m.scale.set(s * rand(0.7, 1.4), s * rand(0.45, 0.85), s * rand(0.7, 1.4));
    m.position.set(rand(-BOUND + 1, BOUND - 1), rand(-0.2, 0.2), rand(-BOUND_Z + 1, BOUND_Z - 1));
    m.rotation.set(rand(0, 3.1), rand(0, 3.1), rand(0, 3.1));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
})();

// kelp (swaying cones)
const kelps = [];
(function buildKelp() {
  const geo = new THREE.ConeGeometry(1, 1, 5);
  geo.translate(0, 0.5, 0); // base at origin so sway rotates around the root
  const colors = [0x2e7d4f, 0x3a9d5d, 0x1f6e43, 0x4fae6a];
  for (let i = 0; i < 30; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: pick(colors), roughness: 0.9 });
    const m = new THREE.Mesh(geo, mat);
    const h = rand(2.5, 6.5);
    m.scale.set(rand(0.06, 0.14), h, rand(0.06, 0.14));
    m.position.set(rand(-BOUND + 2, BOUND - 2), 0, rand(-BOUND_Z + 2, BOUND_Z - 2));
    scene.add(m);
    kelps.push({ m, phase: rand(0, 6.28), amp: rand(0.05, 0.13) });
  }
})();

// coral clusters
(function buildCoral() {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mats = [0xff7aa2, 0xffb86b, 0xc77dff, 0xff5d5d, 0x63dcff].map(c =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }));
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(geo, pick(mats));
    const s = rand(0.2, 0.5);
    m.scale.set(s, s * rand(0.5, 0.9), s);
    m.position.set(rand(-BOUND + 2, BOUND - 2), s * 0.2, rand(-BOUND_Z + 2, BOUND_Z - 2));
    m.rotation.y = rand(0, 3.1);
    m.castShadow = true;
    scene.add(m);
  }
})();

// god-ray style light shafts inside the water
const shafts = [];
(function buildShafts() {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x9fd8ff, transparent: true, opacity: 0.05,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(rand(2, 4), 26), mat);
    p.position.set(rand(-BOUND + 4, BOUND - 4), 12, rand(-BOUND_Z + 3, BOUND_Z - 3));
    p.rotation.y = rand(0, Math.PI);
    p.rotation.z = rand(-0.14, 0.14);
    scene.add(p);
    shafts.push({ p, phase: rand(0, 6.28) });
  }
})();

// ambient rising bubbles
const ambientBubbles = (function () {
  const N = 200;
  const posArr = new Float32Array(N * 3);
  const spd = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    posArr[i * 3]     = rand(-BOUND, BOUND);
    posArr[i * 3 + 1] = rand(0, 21);
    posArr[i * 3 + 2] = rand(-BOUND_Z, BOUND_Z);
    spd[i] = rand(0.5, 1.6); ph[i] = rand(0, 6.28);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.25, map: softTex, color: 0xbfe9ff, transparent: true, opacity: 0.45,
    depthWrite: false, sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    update(dt, t) {
      for (let i = 0; i < N; i++) {
        let y = posArr[i * 3 + 1] + spd[i] * dt;
        if (y > 21.5) {
          y = 0.3;
          posArr[i * 3] = rand(-BOUND, BOUND);
          posArr[i * 3 + 2] = rand(-BOUND_Z, BOUND_Z);
        }
        posArr[i * 3 + 1] = y;
        posArr[i * 3] += Math.sin(t * 1.3 + ph[i]) * dt * 0.3;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
})();

// ------------------------------------------------------------------- fish --
const fishSchools = [];
(function buildFish() {
  const bodyGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const tailGeo = new THREE.BoxGeometry(0.04, 0.3, 0.26);
  tailGeo.translate(0, 0, -0.13);
  const palettes = [
    [0xff8c1a, 0xffb020, 0xff7326],   // orange school
    [0x2fa8e0, 0x37c8b8, 0x2b9bd4],   // blue school
    [0xff7aa2, 0xffa8c5, 0xe75d8f],   // pink school
  ];
  for (let s = 0; s < 3; s++) {
    const school = {
      center: new THREE.Vector3(rand(-12, 12), rand(5, 15), rand(-6, 6)),
      wp: new THREE.Vector3(), wpT: 0,
      dir: Math.random() < 0.5 ? 1 : -1,
      fish: [],
    };
    school.wp.copy(school.center);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: pick(palettes[s]) });
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, mat);
      body.scale.set(0.75, 0.85, 1.7);
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.position.z = -0.42;
      g.add(body); g.add(tail);
      scene.add(g);
      school.fish.push({
        g, tail,
        a: rand(0, 6.28), r: rand(1, 3.5), yOff: rand(-1.2, 1.2),
        spd: rand(0.45, 0.95) * school.dir, phase: rand(0, 6.28),
        pos: new THREE.Vector3(), prev: new THREE.Vector3(),
      });
    }
    fishSchools.push(school);
  }
})();

function updateFish(dt, t) {
  const fren = life.frenzy > 0;   // feeding frenzy sends schools to the surface
  for (const sc of fishSchools) {
    sc.wpT -= dt;
    if (sc.wpT <= 0) {
      sc.wpT = fren ? 0.5 : rand(5, 9);
      if (fren) sc.wp.set(life.food.x + rand(-3, 3), rand(17, 21), life.food.z + rand(-2, 2));
      else sc.wp.set(rand(-BOUND + 3, BOUND - 3), rand(4, 16), rand(-BOUND_Z + 2, BOUND_Z - 2));
    }
    _v1.copy(sc.wp).sub(sc.center);
    if (_v1.length() > 1.5) sc.center.addScaledVector(_v1.normalize(), (fren ? 3.2 : 1.6) * dt);
    for (const f of sc.fish) {
      f.a += f.spd * dt * (fren ? 1.9 : 1);
      f.prev.copy(f.pos);
      f.pos.set(
        sc.center.x + Math.cos(f.a) * f.r,
        sc.center.y + f.yOff + Math.sin(t * 1.5 + f.phase) * 0.4,
        sc.center.z + Math.sin(f.a) * f.r * 0.6
      );
      f.g.position.copy(f.pos);
      _v2.copy(f.pos).sub(f.prev);
      if (_v2.lengthSq() > 1e-8) f.g.lookAt(_v3.copy(f.pos).add(_v2));
      f.tail.rotation.y = Math.sin(t * 9 + f.phase) * 0.6;
    }
  }
}

// --------------------------------------------------------------- particles --
// one additive point cloud used for sparks, bubbles and debris
const particles = (function () {
  const MAX = 900;
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  const base = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const maxLife = new Float32Array(MAX);
  const buoy = new Float32Array(MAX);
  const drag = new Float32Array(MAX);
  let cursor = 0;
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -9999;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.PointsMaterial({
    size: 0.2, map: softTex, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  function spawn(x, y, z, vx, vy, vz, r, g, b, l, buoyancy, dragK) {
    const i = cursor; cursor = (cursor + 1) % MAX;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    base[i * 3] = r; base[i * 3 + 1] = g; base[i * 3 + 2] = b;
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    life[i] = maxLife[i] = l;
    buoy[i] = buoyancy || 0; drag[i] = dragK || 0;
  }
  return {
    spawn, pos, vel, life, buoy,   // raw pools: game_7 scans them for bubble pops
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -9999; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
        const i3 = i * 3;
        vel[i3 + 1] += buoy[i] * dt;
        const d = Math.max(0, 1 - drag[i] * dt);
        vel[i3] *= d; vel[i3 + 1] *= d; vel[i3 + 2] *= d;
        pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
        const k = life[i] / maxLife[i];
        col[i3] = base[i3] * k; col[i3 + 1] = base[i3 + 1] * k; col[i3 + 2] = base[i3 + 2] * k;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
})();

function spawnBubblePuff(p, n, spread, up) {
  for (let i = 0; i < n; i++) {
    particles.spawn(
      p.x + rand(-0.15, 0.15), p.y + rand(-0.15, 0.15), p.z + rand(-0.15, 0.15),
      rand(-spread, spread), rand(0.1, up), rand(-spread, spread),
      // buoyant enough (terminal ~3.6 u/s) and long-lived enough that mid-water
      // puffs actually race up to the waterline and pop there — game_7 turns
      // every breach into a ripple impulse (the "waves bubbles cause")
      0.62, 0.85, 1.0, rand(2.5, 4.5), 3.6, 1.0
    );
  }
}

// ---------------------------------------------------------------- effects ---
const fx = {
  flash: new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffcc88, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })),
  ring: new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffd9a0, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })),
  flashT: 0, flashScale: 1, ringT: 0, ringScale: 1, shake: 0,
};
fx.flash.visible = fx.ring.visible = false;
scene.add(fx.flash); scene.add(fx.ring);

function explode(pos, scale) {
  scale = clamp(scale, 0.6, 2.2);
  // sparks
  for (let i = 0; i < 34 * scale; i++) {
    _v1.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(2, 6) * scale);
    const warm = Math.random();
    particles.spawn(pos.x, pos.y, pos.z, _v1.x, _v1.y, _v1.z,
      1, 0.55 + warm * 0.35, 0.15 + warm * 0.3, rand(0.35, 0.75), -0.8, 2.6);
  }
  // bubble cloud
  spawnBubblePuff(pos, Math.round(16 * scale), 1.2 * scale, 2);
  // flash + ring + light
  fx.flash.position.copy(pos); fx.flash.visible = true;
  fx.flashT = 0.26; fx.flashScale = scale;
  fx.ring.position.copy(pos); fx.ring.visible = true;
  fx.ringT = 0.42; fx.ringScale = scale;
  flashLight.position.copy(pos);
  flashLight.intensity = 6 * scale;
  fx.shake = Math.min(fx.shake + 0.25 * scale, 1.0);
  SFX.explode(camera.position.distanceTo(pos), scale);
  startleLife(pos, scale);
}

function updateFx(dt, t) {
  if (fx.flashT > 0) {
    fx.flashT -= dt;
    const k = Math.max(0, fx.flashT / 0.26);
    fx.flash.scale.setScalar((1 - k) * 2.6 * fx.flashScale + 0.25);
    fx.flash.material.opacity = k * 0.85;
    if (fx.flashT <= 0) fx.flash.visible = false;
  }
  if (fx.ringT > 0) {
    fx.ringT -= dt;
    const k = Math.max(0, fx.ringT / 0.42);
    fx.ring.scale.setScalar((1 - k) * 3.6 * fx.ringScale + 0.4);
    fx.ring.material.opacity = k * 0.7;
    fx.ring.quaternion.copy(camera.quaternion);
    if (fx.ringT <= 0) fx.ring.visible = false;
  }
  if (flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - 26 * dt);
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 1.4);
  // kelp sway + shaft shimmer
  for (const k of kelps) {
    k.m.rotation.x = Math.sin(t * 0.8 + k.phase) * k.amp;
    k.m.rotation.z = Math.cos(t * 0.6 + k.phase) * k.amp;
  }
  for (const s of shafts) s.p.rotation.y += dt * 0.02 + Math.sin(t * 0.3 + s.phase) * dt * 0.01;
}