// ------------------------------------------------------- submarine factory --
// Six hull types from the Blender concept lineup — Herring, Stingray,
// Leviathan, Iron Duck, Glowcap, Abyss Diver. The main hull keeps the team
// tint so the two sides stay readable at a glance; each type's identity lives
// in its silhouette plus fixed-palette accent parts (sail, pods, dome, float,
// deck gun, basket...). Forward is +Z, up +Y, same as the Sub AI steering.
function buildSub(type, teamIdx) {
  const T = TEAMS[teamIdx];
  const L = type.len, R = type.r;
  const RX90 = Math.PI / 2;
  const group = new THREE.Group();   // physics / orientation
  const model = new THREE.Group();   // visuals: bob, tilt, rings
  group.add(model);

  const hullMat  = new THREE.MeshStandardMaterial({ color: T.color, roughness: 0.42, metalness: 0.35, emissive: T.color, emissiveIntensity: 0.06 });
  const darkMat  = new THREE.MeshStandardMaterial({ color: T.dark, roughness: 0.55, metalness: 0.45 });
  const bronzeMat= new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x223038, emissive: 0xffe9a0, emissiveIntensity: 1.1, roughness: 0.2 });
  const glowMat  = new THREE.MeshStandardMaterial({ color: T.glow, emissive: T.glow, emissiveIntensity: 0.55, roughness: 0.3 });
  const tubeMat  = new THREE.MeshStandardMaterial({ color: 0x22282c, roughness: 0.5, metalness: 0.6 });
  // fixed type-palette accents (never team-tinted)
  const charMat  = new THREE.MeshStandardMaterial({ color: 0x2b333b, roughness: 0.5,  metalness: 0.4 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x39424d, roughness: 0.55, metalness: 0.4 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x565f68, roughness: 0.45, metalness: 0.6 });
  const rustMat  = new THREE.MeshStandardMaterial({ color: 0x7a4a32, roughness: 0.9 });
  const yellwMat = new THREE.MeshStandardMaterial({ color: 0xe8c23a, emissive: 0xe8c23a, emissiveIntensity: 0.12, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.4 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a05a, roughness: 0.3, metalness: 0.85 });
  const redMat   = new THREE.MeshStandardMaterial({ color: 0xd64a28, emissive: 0xd64a28, emissiveIntensity: 0.3, roughness: 0.5 });
  const domeMat  = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x66d9ff, emissiveIntensity: 1.0, roughness: 0.15 });
  const lampMat  = new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffe9a0, emissiveIntensity: 1.6 });
  const navRMat  = new THREE.MeshStandardMaterial({ color: 0xff2a22, emissive: 0xff2a22, emissiveIntensity: 1.5 });
  const navGMat  = new THREE.MeshStandardMaterial({ color: 0x2aff5a, emissive: 0x2aff5a, emissiveIntensity: 1.5 });
  const cyanMat  = new THREE.MeshStandardMaterial({ color: 0x4de8ff, emissive: 0x4de8ff, emissiveIntensity: 1.1, roughness: 0.3 });

  const add = (geo, mat, px, py, pz, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true;
    model.add(m);
    return m;
  };
  // team glow stripe — every hull carries one, placed per shape
  const stripe = (rad, pz) => add(new THREE.TorusGeometry(rad, R * 0.07, 8, 22), glowMat, 0, 0, pz);
  // propeller: hub + n blades on pivots around local Z (Sub.update spins it)
  const makeProp = (pz, n, bl, hubR, mat) => {
    const prop = new THREE.Group();
    prop.position.z = pz;
    model.add(prop);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR * 1.4, hubR * 2.2, 8), mat);
    hub.rotation.x = RX90;
    prop.add(hub);
    const bladeGeo = new THREE.BoxGeometry(bl * 0.34, bl, 0.035);
    for (let i = 0; i < n; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.z = i * Math.PI * 2 / n;
      const blade = new THREE.Mesh(bladeGeo, mat);
      blade.position.y = bl * 0.55;
      pivot.add(blade);
      prop.add(pivot);
    }
    return prop;
  };

  let prop = null;
  if (type.key === 'hering') {
    // coastal minisub: rounded hull, blended sail, side thruster pods
    add(new THREE.CylinderGeometry(R, R, L * 0.6, 14), hullMat, 0, 0, 0, RX90);
    add(new THREE.SphereGeometry(R, 12, 9), hullMat, 0, 0, L * 0.3).scale.z = 1.5;
    add(new THREE.CylinderGeometry(R, R * 0.5, L * 0.18, 14), hullMat, 0, 0, -L * 0.39, RX90);
    add(new THREE.SphereGeometry(R * 0.8, 12, 9), hullMat, 0, R * 0.95, L * 0.05).scale.set(1.4, 0.8, 1.6);
    add(new THREE.CylinderGeometry(R * 0.05, R * 0.05, R * 0.6, 6), charMat, R * 0.15, R * 1.6, L * 0.05);
    add(new THREE.CylinderGeometry(R * 0.05, R * 0.05, R * 0.5, 6), charMat, -R * 0.15, R * 1.55, L * 0.02);
    add(new THREE.BoxGeometry(R * 2.2, R * 0.07, R * 0.4), charMat, 0, R * 0.9, L * 0.05);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(R * 0.22, R * 0.22, L * 0.3, 10), darkMat, s * R, -R * 0.1, -L * 0.25, RX90);
      add(new THREE.TorusGeometry(R * 0.26, R * 0.05, 6, 14), darkMat, s * R, -R * 0.1, -L * 0.42);
    }
    add(new THREE.SphereGeometry(R * 0.1, 6, 5), cyanMat, 0, R * 0.25, L * 0.48);
    stripe(R * 1.02, -L * 0.05);
    prop = makeProp(-L * 0.55, 4, R * 0.8, R * 0.1, bronzeMat);
  } else if (type.key === 'stingray') {
    // sleek attack boat: cone bow, faired sail, X-rudder, pump-jet shroud
    add(new THREE.CylinderGeometry(R, R, L * 0.66, 14), hullMat, 0, 0, 0, RX90);
    add(new THREE.CylinderGeometry(R * 0.12, R, L * 0.22, 14), hullMat, 0, 0, L * 0.44, RX90);
    add(new THREE.CylinderGeometry(R, R * 0.45, L * 0.2, 14), hullMat, 0, 0, -L * 0.43, RX90);
    add(new THREE.BoxGeometry(R * 0.7, R * 1.1, L * 0.26), hullMat, 0, R, L * 0.1);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.7, L * 0.14), charMat, 0, R * 0.85, L * 0.3);
    add(new THREE.BoxGeometry(R * 2.6, R * 0.08, R * 0.5), charMat, 0, R * 1.05, L * 0.08);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.7, 6), charMat, R * 0.15, R * 1.75, L * 0.12);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.6, 6), charMat, -R * 0.15, R * 1.7, L * 0.1);
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group();
      piv.rotation.z = Math.PI / 4 + i * Math.PI / 2;
      const pl = new THREE.Mesh(new THREE.BoxGeometry(R * 0.08, R * 0.8, R * 0.5), charMat);
      pl.position.y = R * 0.55;
      piv.add(pl);
      piv.position.z = -L * 0.5;
      model.add(piv);
    }
    add(new THREE.TorusGeometry(R * 0.5, R * 0.09, 8, 18), charMat, 0, 0, -L * 0.56);
    add(new THREE.TorusGeometry(R * 1.02, R * 0.05, 8, 22), cyanMat, 0, 0, L * 0.3);
    stripe(R * 1.02, -L * 0.1);
    prop = makeProp(-L * 0.56, 4, R * 0.8, R * 0.12, tubeMat);
  } else if (type.key === 'leviathan') {
    // missile boomer: bulbous bow, hatch covers, tall sail, sponsons, cruciform
    add(new THREE.CylinderGeometry(R, R, L * 0.66, 16), hullMat, 0, 0, 0, RX90);
    add(new THREE.SphereGeometry(R, 14, 10), hullMat, 0, 0, L * 0.33).scale.z = 1.35;
    add(new THREE.CylinderGeometry(R, R * 0.35, L * 0.18, 16), hullMat, 0, 0, -L * 0.42, RX90);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1])
      add(new THREE.BoxGeometry(R * 0.5, R * 0.1, R * 0.5), slateMat, s * R * 0.45, R * 0.98, L * (0.02 + i * 0.1));
    add(new THREE.BoxGeometry(R * 0.75, R * 1.5, L * 0.22), hullMat, 0, R * 1.3, L * 0.18);
    add(new THREE.BoxGeometry(R * 0.5, R * 1.0, L * 0.12), hullMat, 0, R * 1.1, L * 0.34);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.8, 6), charMat, 0, R * 2.3, L * 0.2);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.7, L * 0.5), darkMat, R * 1.05, -R * 0.2, -L * 0.05);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.7, L * 0.5), darkMat, -R * 1.05, -R * 0.2, -L * 0.05);
    add(new THREE.BoxGeometry(R * 0.08, R * 1.6, L * 0.3), hullMat, 0, R * 0.4, -L * 0.5);
    add(new THREE.BoxGeometry(R * 2.6, R * 0.08, L * 0.28), hullMat, 0, 0, -L * 0.5);
    add(new THREE.SphereGeometry(R * 0.09, 6, 5), navRMat, R * 0.42, R * 2.0, L * 0.18);
    add(new THREE.SphereGeometry(R * 0.09, 6, 5), navGMat, -R * 0.42, R * 2.0, L * 0.18);
    stripe(R * 1.02, 0);
    prop = makeProp(-L * 0.56, 4, R, R * 0.16, bronzeMat);
  } else if (type.key === 'irond') {
    // WWII surfacing boat: conning tower + rail ring, deck gun, rust streaks
    add(new THREE.CylinderGeometry(R, R, L * 0.68, 14), hullMat, 0, 0, 0, RX90);
    add(new THREE.CylinderGeometry(R * 0.3, R, L * 0.2, 14), hullMat, 0, 0, L * 0.44, RX90);
    add(new THREE.SphereGeometry(R, 12, 9), hullMat, 0, 0, -L * 0.44).scale.z = 1.15;
    add(new THREE.BoxGeometry(R * 0.8, R * 1.5, L * 0.3), steelMat, 0, R * 1.35, L * 0.05);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.9, L * 0.15), steelMat, 0, R, L * 0.26);
    add(new THREE.TorusGeometry(R * 0.85, R * 0.035, 6, 18), charMat, 0, R * 2.12, L * 0.05, RX90).scale.set(1.15, 0.75, 1);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.8, 6), charMat, R * 0.15, R * 2.4, L * 0.08);
    add(new THREE.CylinderGeometry(R * 0.05, R * 0.05, R * 0.7, 6), charMat, -R * 0.15, R * 2.35, L * 0.05);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.9, 6), charMat, 0, R * 2.45, 0);
    add(new THREE.CylinderGeometry(R * 0.3, R * 0.34, R * 0.2, 10), tubeMat, 0, R * 1.05, L * 0.42);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.5, R * 0.08), tubeMat, 0, R * 1.15, L * 0.46);
    add(new THREE.CylinderGeometry(R * 0.07, R * 0.07, L * 0.3, 8), tubeMat, 0, R * 1.2, L * 0.62, RX90 - 0.12);
    add(new THREE.BoxGeometry(R * 0.08, R * 1.1, L * 0.25), hullMat, 0, R * 0.4, -L * 0.55);
    add(new THREE.BoxGeometry(R * 1.8, R * 0.07, L * 0.22), hullMat, 0, 0, -L * 0.55);
    add(new THREE.BoxGeometry(R * 0.03, R * 0.45, R * 0.5), rustMat, R * 0.99, R * 0.15, -L * 0.1);
    add(new THREE.BoxGeometry(R * 0.03, R * 0.45, R * 0.5), rustMat, -R * 0.99, R * 0.25, L * 0.05);
    stripe(R * 1.02, L * 0.15);
    prop = makeProp(-L * 0.6, 3, R * 0.9, R * 0.11, bronzeMat);
  } else if (type.key === 'glowcap') {
    // research submersible: glowing dome, triangular sail fin, basket, arm, skids
    add(new THREE.CylinderGeometry(R, R, L * 0.6, 14), hullMat, 0, 0, 0, RX90);
    add(new THREE.SphereGeometry(R, 12, 9), hullMat, 0, 0, L * 0.3);
    add(new THREE.CylinderGeometry(R, R * 0.65, L * 0.15, 14), hullMat, 0, 0, -L * 0.375, RX90);
    add(new THREE.SphereGeometry(R * 0.55, 12, 10), domeMat, 0, R * 0.35, L * 0.42);
    add(new THREE.TorusGeometry(R * 0.55, R * 0.06, 8, 18), whiteMat, 0, R * 0.35, L * 0.38);
    const finShape = new THREE.Shape();
    finShape.moveTo(-L * 0.4, 0); finShape.lineTo(L * 0.45, 0); finShape.lineTo(L * 0.02, L * 0.34);
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: R * 0.16, bevelEnabled: false });
    finGeo.translate(0, 0, -R * 0.08);
    add(finGeo, yellwMat, 0, R * 0.85, -L * 0.05, 0, -RX90, 0);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(R * 0.2, R * 0.2, L * 0.3, 10), steelMat, s * R * 0.95, 0, -L * 0.2, RX90);
      add(new THREE.TorusGeometry(R * 0.24, R * 0.05, 6, 14), steelMat, s * R * 0.95, 0, -L * 0.36);
      add(new THREE.BoxGeometry(R * 0.03, R * 0.12, L * 0.5), yellwMat, s * R * 0.97, R * 0.15, 0);
      add(new THREE.BoxGeometry(R * 0.1, R * 0.1, L * 0.8), steelMat, s * R * 0.55, -R * 1.1, 0);
    }
    add(new THREE.BoxGeometry(R * 1.2, R * 0.08, R * 0.1), steelMat, 0, -R * 1.1, L * 0.25);
    add(new THREE.BoxGeometry(R * 1.2, R * 0.08, R * 0.1), steelMat, 0, -R * 1.1, -L * 0.25);
    add(new THREE.BoxGeometry(R * 0.7, R * 0.06, R * 0.45), steelMat, 0, -R * 0.95, -L * 0.32);
    for (const px of [-1, 1]) for (const pz of [-1, 1])
      add(new THREE.BoxGeometry(R * 0.05, R * 0.35, R * 0.05), steelMat, px * R * 0.3, -R * 0.78, -L * 0.32 + pz * R * 0.18);
    add(new THREE.SphereGeometry(R * 0.16, 6, 5), rustMat, R * 0.05, -R * 0.85, -L * 0.3);
    add(new THREE.BoxGeometry(R * 0.08, R * 0.08, L * 0.3), steelMat, R * 0.35, -R * 0.55, L * 0.32, 0.35);
    add(new THREE.BoxGeometry(R * 0.07, R * 0.07, L * 0.22), steelMat, R * 0.35, -R * 0.75, L * 0.5, -0.2);
    stripe(R * 1.02, L * 0.05);
    prop = makeProp(-L * 0.48, 4, R * 0.8, R * 0.1, bronzeMat);
  } else {
    // abyss: bathyscaphe — hatched pressure sphere, red float, struts, skids
    add(new THREE.SphereGeometry(R * 1.15, 16, 12), hullMat, 0, 0, 0);
    add(new THREE.TorusGeometry(R * 0.5, R * 0.07, 8, 18), brassMat, 0, 0, R * 1.05);
    add(new THREE.CylinderGeometry(R * 0.45, R * 0.45, R * 0.1, 12), steelMat, 0, 0, R * 1.1, RX90);
    add(new THREE.BoxGeometry(R * 1.1, R * 0.75, L * 0.8), redMat, 0, R * 1.7, 0);
    add(new THREE.SphereGeometry(R * 0.75, 10, 8), redMat, 0, R * 1.7, L * 0.4).scale.set(0.7, 1, 1);
    add(new THREE.SphereGeometry(R * 0.75, 10, 8), redMat, 0, R * 1.7, -L * 0.4).scale.set(0.7, 1, 1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.9, 6), steelMat, sx * R * 0.45, R * 1.15, sz * R * 0.3);
    add(new THREE.BoxGeometry(R * 0.12, R * 0.1, L * 0.9), darkMat, R * 0.6, -R * 1.3, 0);
    add(new THREE.BoxGeometry(R * 0.12, R * 0.1, L * 0.9), darkMat, -R * 0.6, -R * 1.3, 0);
    for (const zz of [-0.3, 0, 0.3])
      add(new THREE.BoxGeometry(R * 1.2, R * 0.08, R * 0.1), darkMat, 0, -R * 1.3, L * zz);
    add(new THREE.BoxGeometry(R * 0.4, R * 0.35, R * 0.45), darkMat, R * 0.7, -R * 0.4, -L * 0.45);
    add(new THREE.BoxGeometry(R * 0.4, R * 0.35, R * 0.45), darkMat, -R * 0.7, -R * 0.4, -L * 0.45);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.08, R * 0.08), steelMat, 0, 0, -R * 1.3);
    add(new THREE.SphereGeometry(R * 0.09, 6, 5), lampMat, R * 0.35, R * 1.7, R * 0.95);
    add(new THREE.SphereGeometry(R * 0.09, 6, 5), lampMat, -R * 0.35, R * 1.7, R * 0.95);
    add(new THREE.CylinderGeometry(R * 0.03, R * 0.03, R * 0.7, 5), steelMat, 0, R * 2.3, -R * 0.3);
    add(new THREE.TorusGeometry(R * 0.8, R * 0.06, 8, 20), glowMat, 0, R * 1.7, 0);
    prop = makeProp(-R * 1.45, 3, R * 0.7, R * 0.09, steelMat);
  }

  // warm cabin portholes (cylindrical hulls only)
  if (type.key !== 'abyss') {
    const phGeo = new THREE.SphereGeometry(R * 0.16, 8, 6);
    for (const s of [-1, 1]) {
      for (const zz of [-0.14, 0.04, 0.22]) {
        const ph = new THREE.Mesh(phGeo, glassMat);
        ph.position.set(s * R * 0.93, R * 0.18, L * zz);
        model.add(ph);
      }
    }
  }

  // selection ring (hidden until selected)
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(R * 1.8, R * 2.15, 36),
    new THREE.MeshBasicMaterial({
      color: T.glow, transparent: true, opacity: 0.6, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = -R * 1.5;
  selRing.visible = false;
  model.add(selRing);

  // health bar (scene level, billboarded toward camera)
  const barGroup = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x0a1420, transparent: true, opacity: 0.7, depthTest: false, depthWrite: false }));
  bg.renderOrder = 998;
  const fillGeo = new THREE.PlaneGeometry(1.92, 0.16);
  fillGeo.translate(0.96, 0, 0); // anchor left edge so scale.x drains from the right
  const fill = new THREE.Mesh(fillGeo,
    new THREE.MeshBasicMaterial({ color: 0x37d67a, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }));
  fill.position.x = -0.96;
  fill.renderOrder = 999;
  barGroup.add(bg); barGroup.add(fill);
  barGroup.visible = false;

  return { group, model, prop, selRing, barGroup, barFill: fill, hullMat };
}

// ------------------------------------------------------------- Sub class ---
// dedicated scratch vectors for firing paths — these must NOT clobber the
// _v1.._v3 temporaries that Sub.update is mid-way through using for steering
const _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _s3 = new THREE.Vector3();
// heading turn cap (rad/s): subs arc smoothly instead of whipping around
// when the desired direction flips in the tight tank
const MAX_TURN = 1.6;

// random ability mutations rolled per sub
const ABILITIES = [
  { key: 'SPRINTER',    speed: 1.45, color: 0x7cfc00 },
  { key: 'PLATED',      hp: 1.7,     color: 0x9adcf0 },
  { key: 'RAPID FIRE',  cd: 0.55,    color: 0xffe066 },
  { key: 'HEAVY SHELL', dmg: 1.6, tSpeed: 1.15, color: 0xff8c42 },
  { key: 'HUNTER',      tTurn: 1.6, range: 1.2, detect: 1.2, color: 0xff5d5d },
  { key: 'SILENT RUN',  detect: 0.75, speed: 1.15, color: 0xc77dff },
  { key: 'TWIN TUBES',  double: true, color: 0x63dcff },
];
function rollAbility() {
  return Math.random() < 0.55 ? pick(ABILITIES) : null;
}

class Sub {
  constructor(typeIdx, teamIdx, spawnPos) {
    this.type = SUB_TYPES[typeIdx];
    this.team = teamIdx;
    this.spawn = spawnPos.clone();
    const parts = buildSub(this.type, teamIdx);
    this.group = parts.group;
    this.model = parts.model;
    this.group.userData.sub = this;
    this.prop = parts.prop;
    this.selRing = parts.selRing;
    this.barGroup = parts.barGroup;
    this.barFill = parts.barFill;
    this.hullMat = parts.hullMat;

    // randomized abilities: per-sub stat rolls + optional mutation
    this.ability = rollAbility();
    const m = this.ability || {};
    this.speed  = this.type.speed * rand(0.85, 1.2)  * (m.speed  || 1);
    this.maxHp  = Math.round(this.type.hp * rand(0.85, 1.4) * (m.hp || 1));
    this.dmg    = this.type.dmg * rand(0.85, 1.35) * (m.dmg   || 1);
    this.cdMax  = this.type.cd * rand(0.75, 1.3)   * (m.cd    || 1);
    this.tSpeed = this.type.tSpeed * rand(0.85, 1.25) * (m.tSpeed || 1);
    this.tTurn  = this.type.tTurn * rand(0.85, 1.3)  * (m.tTurn  || 1);
    this.range  = this.type.range * rand(0.85, 1.2)  * (m.range  || 1);
    this.detect = DETECT_RANGE * rand(0.85, 1.2) * (m.detect || 1);
    this.double = !!m.double;

    this.hp = this.maxHp;
    this.vel = new THREE.Vector3();
    this.alive = true;
    this.carry = false;   // hanging from a crane, AI paused
    this.guard = SPAWN_GUARD;
    this.cdTime = rand(1, 3);
    this.hitFlash = 0;
    this.bobPhase = rand(0, 6.28);
    this.bubbleT = rand(0.5, 2);
    this.roll = 0;
    this.prevFwd = null;
    this.target = null;
    this.retargetT = 0;
    this.strafeSign = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = rand(2, 4);
    this.deadT = 0;
    this.gone = false;
    this.kills = 0;

    this.group.position.copy(spawnPos);
    // face the arena centre
    _v1.copy(spawnPos).setY(0).negate();
    if (_v1.lengthSq() < 0.01) _v1.set(teamIdx === 0 ? 1 : -1, 0, 0);
    _v1.normalize();
    _m1.lookAt(_v1, ORIGIN, UP);
    this.group.quaternion.setFromRotationMatrix(_m1);
    this.prevFwd = _v1.clone();
    this.waypoint = this.patrolPoint();

    scene.add(this.group);
    scene.add(this.barGroup);

    // ability badge glowing on the sail
    if (this.ability) {
      const R = this.type.r, L = this.type.len;
      const badge = new THREE.Mesh(
        new THREE.SphereGeometry(R * 0.16, 8, 6),
        new THREE.MeshStandardMaterial({
          color: this.ability.color, emissive: this.ability.color, emissiveIntensity: 1.2,
        }));
      badge.position.set(R * 0.5, R * 1.6, L * 0.08);
      this.model.add(badge);
    }
  }

  patrolPoint() {
    // bias waypoints toward the nearest enemy so the battle keeps happening
    const e = this.nearestEnemyAny();
    if (e && Math.random() < 0.6) {
      const ep = e.group.position;
      return new THREE.Vector3(
        clamp(ep.x + rand(-8, 8), -BOUND + 3, BOUND - 3),
        clamp(ep.y + rand(-3, 3), SUB_MIN_Y + 1.5, SUB_MAX_Y - 2),
        clamp(ep.z + rand(-5, 5), -BOUND_Z + 2, BOUND_Z - 2));
    }
    return new THREE.Vector3(
      rand(-BOUND + 3, BOUND - 3), rand(SUB_MIN_Y + 1.5, SUB_MAX_Y - 2), rand(-BOUND_Z + 2, BOUND_Z - 2));
  }

  nearestEnemy() {
    let best = null, bd = this.detect;
    for (const s of subs) {
      if (!s.alive || s.guard > 0 || s.team === this.team || s.carry) continue;
      const d = this.group.position.distanceTo(s.group.position);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  nearestEnemyAny() {
    let best = null, bd = Infinity;
    for (const s of subs) {
      if (!s.alive || s.team === this.team || s.carry) continue;
      const d = this.group.position.distanceTo(s.group.position);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  launch(dir, target, isSecond) {
    const from = _s1.copy(this.group.position);
    const fwd = _s2.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    from.addScaledVector(fwd, this.type.len * 0.55);
    from.y -= this.type.r * 0.25;
    torpedoes.push(new Torpedo(this, from, dir, target));
    spawnBubblePuff(from, 5, 0.8, 1.5);
    SFX.fire(camera.position.distanceTo(from));
    // TWIN TUBES mutation: a second torpedo with a slight spread
    if (this.double && !isSecond) {
      this.launch(dir.clone().applyAxisAngle(UP, 0.12), target, true);
    }
  }

  // AI shot at a target sub (with lead prediction)
  fireAt(target) {
    this.cdTime = this.cdMax * rand(0.85, 1.15);
    const dist = this.group.position.distanceTo(target.group.position);
    const lead = clamp(dist / this.tSpeed * 0.8, 0, 1.2);
    const aim = _s3.copy(target.group.position).addScaledVector(target.vel, lead);
    const from = _s1.copy(this.group.position);
    const fwd = _s2.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    from.addScaledVector(fwd, this.type.len * 0.55);
    aim.sub(from);
    if (aim.lengthSq() < 1e-6) return;
    this.launch(aim.normalize(), target);
  }

  // player-commanded shot at a world point
  fireAtPoint(p) {
    if (!this.alive) return false;
    if (this.cdTime > 0) {
      showToast('TUBES RELOADING — ' + this.cdTime.toFixed(1) + 's');
      return false;
    }
    const from = _s1.copy(this.group.position);
    const fwd = _s2.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    from.addScaledVector(fwd, this.type.len * 0.55);
    from.y -= this.type.r * 0.25;
    const dir = _s3.copy(p).sub(from);
    if (dir.lengthSq() < 0.5) return false;
    this.cdTime = this.cdMax;
    this.launch(dir.normalize(), null);
    return true;
  }

  takeDamage(dmg, attacker) {
    if (!this.alive || this.guard > 0) return;
    this.hp -= dmg;
    this.hitFlash = 1;
    if (this.hp <= 0) { this.hp = 0; this.die(attacker); }
  }

  die(attacker) {
    this.alive = false;
    this.deadT = 1.7;
    explode(this.group.position, clamp(this.dmg / 12, 1.0, 2.2));
    spawnBubblePuff(this.group.position, 18, 2, 3);
    this.selRing.visible = false;
    this.barGroup.visible = false;
    this.target = null;
    if (selected === this) setSelected(null);
    if (attacker && attacker.team !== this.team) {
      attacker.kills++;
      scores[attacker.team]++;
      updateScoreHud();
      feedLine(
        '<b class="' + (attacker.team === 0 ? 'r' : 't') + '">' + TEAMS[attacker.team].name + '</b> ' +
        attacker.type.name + ' <span class="x">destroyed</span> ' +
        '<b class="' + (this.team === 0 ? 'r' : 't') + '">' + TEAMS[this.team].name + '</b> ' + this.type.name +
        (this.ability ? ' <span class="x">[' + this.ability.key + ']</span>' : ''));
    }
  }

  // sunk for good: the crane on that team's side launches a replacement
  dispose() {
    scene.remove(this.group);
    scene.remove(this.barGroup);
    this.group.traverse(o => {
      if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
    });
    this.barGroup.traverse(o => {
      if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
    });
  }

  updateBar() {
    if (!this.alive || this.carry) { this.barGroup.visible = false; return; }
    this.barGroup.visible = true;
    this.barGroup.position.copy(this.group.position);
    this.barGroup.position.y += this.type.r * 1.8 + 0.7;
    this.barGroup.quaternion.copy(camera.quaternion);
    const pct = clamp(this.hp / this.maxHp, 0, 1);
    this.barFill.scale.x = Math.max(0.001, pct);
    this.barFill.material.color.setHSL(pct * 0.33, 0.85, 0.55);
  }

  update(dt, t) {
    // hanging from a delivery crane — the crane poses it, AI is paused
    if (this.carry) return;
    // ---- dead: sink like a stone, fade out, then leave the tank for good
    if (!this.alive) {
      if (this.deadT > 0) {
        this.deadT -= dt;
        this.model.rotation.z += dt * 0.55;
        this.model.rotation.x += dt * 0.2;
        this.group.position.y -= dt * 1.2;
        this.group.position.addScaledVector(this.vel, dt * 0.3);
        this.vel.multiplyScalar(Math.max(0, 1 - 2 * dt));
        if (Math.random() < dt * 12) {
          _v1.copy(this.group.position);
          _v1.y += rand(0, 1);
          spawnBubblePuff(_v1, 2, 0.5, 2);
        }
      } else {
        this.hullMat.transparent = true;
        this.hullMat.opacity = Math.max(0, this.hullMat.opacity - dt * 2.2);
        this.barGroup.visible = false;
        if (this.hullMat.opacity <= 0.02) {
          this.group.visible = false;
          this.gone = true;
        }
      }
      return;
    }

    this.cdTime -= dt;
    if (this.guard > 0) this.guard -= dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3);

    // ---- target acquisition
    this.retargetT -= dt;
    if (this.retargetT <= 0 || !this.target || !this.target.alive) {
      this.retargetT = rand(0.8, 1.4);
      this.target = this.nearestEnemy();
    }

    const p = this.group.position;
    _v1.set(0, 0, 0); // desired direction
    let speedMul = 1;

    if (this.target) {
      _v2.copy(this.target.group.position).sub(p);
      const dist = _v2.length();
      _v2.normalize();
      if (dist > this.range + 4) {
        _v1.copy(_v2);                       // close in
      } else if (dist < this.range - 4) {
        _v1.copy(_v2).negate();              // keep distance
      } else {
        this.strafeT -= dt;                  // orbit the target
        if (this.strafeT <= 0) { this.strafeT = rand(2.5, 5); this.strafeSign *= -1; }
        _v1.set(-_v2.z * this.strafeSign, 0, _v2.x * this.strafeSign);
        _v1.y += clamp((this.target.group.position.y - p.y) * 0.06, -0.35, 0.35);
        speedMul = 0.8;
      }
      // fire solution: tubes ready, in range, roughly facing the target
      if (this.cdTime <= 0 && dist < this.range * 1.35) {
        _v3.set(0, 0, 1).applyQuaternion(this.group.quaternion);
        if (_v3.dot(_v2) > 0.8) this.fireAt(this.target);
      }
    } else {
      _v2.copy(this.waypoint).sub(p);
      if (_v2.length() < 5) this.waypoint = this.patrolPoint();
      _v1.copy(_v2).normalize();
    }

    // soft arena bounds
    if (p.x >  BOUND - 5) _v1.x -= (p.x - (BOUND - 5)) * 0.35;
    if (p.x < -BOUND + 5) _v1.x += (-BOUND + 5 - p.x) * 0.35;
    if (p.z >  BOUND_Z - 4) _v1.z -= (p.z - (BOUND_Z - 4)) * 0.35;
    if (p.z < -BOUND_Z + 4) _v1.z += (-BOUND_Z + 4 - p.z) * 0.35;
    if (p.y >  SUB_MAX_Y - 2) _v1.y -= (p.y - (SUB_MAX_Y - 2)) * 0.4;
    if (p.y <  SUB_MIN_Y + 2) _v1.y += (SUB_MIN_Y + 2 - p.y) * 0.4;
    if (_v1.lengthSq() > 1) _v1.normalize();

    // steering
    _v2.copy(_v1).multiplyScalar(this.speed * speedMul);
    this.vel.lerp(_v2, 1 - Math.exp(-2.2 * dt));
    p.addScaledVector(this.vel, dt);
    p.x = clamp(p.x, -BOUND - 1, BOUND + 1);
    p.z = clamp(p.z, -BOUND_Z - 1, BOUND_Z + 1);
    p.y = clamp(p.y, SUB_MIN_Y - 1, SUB_MAX_Y + 1);

    // orientation: face velocity, bank into turns
    const spd = this.vel.length();
    if (spd > 0.05) {
      _v2.copy(this.vel).divideScalar(spd);
      if (Math.abs(_v2.y) > 0.995) _v2.x += 0.01;
      _m1.lookAt(_v2, ORIGIN, UP);
      _q1.setFromRotationMatrix(_m1);
      const ang = this.group.quaternion.angleTo(_q1);
      const st = ang > 1e-4 ? Math.min(1, (MAX_TURN * dt) / ang) : 1;
      this.group.quaternion.slerp(_q1, st);
      _v3.set(0, 0, 1).applyQuaternion(this.group.quaternion);
      if (this.prevFwd) {
        const cy = this.prevFwd.z * _v3.x - this.prevFwd.x * _v3.z;
        const signed = Math.atan2(cy, this.prevFwd.dot(_v3)) / Math.max(dt, 1e-3);
        const rollTarget = clamp(-signed * 0.15, -0.28, 0.28);
        this.roll += (rollTarget - this.roll) * (1 - Math.exp(-5 * dt));
      }
      _q2.setFromAxisAngle(FWD, this.roll);
      this.group.quaternion.multiply(_q2);
      if (!this.prevFwd) this.prevFwd = new THREE.Vector3();
      this.prevFwd.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    }

    // visual bob
    this.model.position.y = Math.sin(t * 1.4 + this.bobPhase) * 0.07;
    this.model.rotation.z = Math.sin(t * 0.9 + this.bobPhase) * 0.03;
    this.model.rotation.x = Math.sin(t * 1.15 + this.bobPhase * 0.7) * 0.02;

    // propeller + exhaust bubbles
    this.prop.rotation.z += (5 + spd * 2.2) * dt;
    this.bubbleT -= dt;
    if (this.bubbleT <= 0) {
      this.bubbleT = rand(0.6, 1.8);
      particles.spawn(
        p.x + rand(-0.2, 0.2), p.y + this.type.r * 2.3, p.z + rand(-0.2, 0.2),
        rand(-0.2, 0.2), rand(0.6, 1.4), rand(-0.2, 0.2),
        0.62, 0.85, 1.0, rand(0.9, 1.5), 2.8, 1.2);
    }

    // damage flash
    this.hullMat.emissiveIntensity = 0.06 + this.hitFlash * 1.6;
    this.hullMat.emissive.setHex(this.hitFlash > 0.05 ? 0xff3322 : TEAMS[this.team].color);

    // spawn-protection blink
    if (this.guard > 0) {
      this.hullMat.transparent = true;
      this.hullMat.opacity = 0.4 + 0.25 * Math.sin(t * 18);
    } else if (this.hullMat.transparent) {
      this.hullMat.transparent = false;
      this.hullMat.opacity = 1;
    }

    // selection ring pulse
    if (this.selRing.visible) {
      const s = 1 + Math.sin(t * 5) * 0.07;
      this.selRing.scale.set(s, 1, s);
      this.selRing.material.opacity = 0.55 + Math.sin(t * 5) * 0.2;
    }

    this.updateBar();
  }
}

// ------------------------------------------------------------- Crane class --
// a delivery crane on each side of the tank: it hooks a fresh randomized sub,
// lowers it in through the open top, releases it, and rewinds. Keeps each
// team topped up to TEAM_CAP while the battle chews through subs.
const TEAM_CAP = 5;
const CRANE_TOP_Y = 28;
const CRANE_DROP_Y = 7.6;

class Crane {
  constructor(team) {
    this.team = team;
    this.x = (team === 0 ? -1 : 1) * (BOUND + 6);
    this.dir = team === 0 ? 1 : -1;   // jib reaches toward the tank centre
    this.phase = 'idle';
    this.timer = rand(1.5, 4);
    this.hookY = CRANE_TOP_Y;
    this.holdT = 0;
    this.z = 0;
    this.sub = null;
    this.build();
  }

  build() {
    const T = TEAMS[this.team];
    const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5, metalness: 0.7 });
    const accent = new THREE.MeshStandardMaterial({
      color: T.color, emissive: T.color, emissiveIntensity: 0.5, roughness: 0.4,
    });
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 36, 1.2), steel);
    tower.position.set(this.x, 11, 0);
    tower.castShadow = true;
    g.add(tower);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.8, 1.35), accent);
    band.position.set(this.x, 20, 0);
    g.add(band);
    const jib = new THREE.Mesh(new THREE.BoxGeometry(13, 0.6, 0.6), steel);
    jib.position.set(this.x + this.dir * 6, 28.6, 0);
    g.add(jib);
    const cjib = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, 0.6), steel);
    cjib.position.set(this.x - this.dir * 2, 28.6, 0);
    g.add(cjib);
    const weight = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), steel);
    weight.position.set(this.x - this.dir * 3.6, 27.4, 0);
    g.add(weight);
    this.trolleyX = this.x + this.dir * 10;
    this.trolley = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 1), accent);
    this.trolley.position.set(this.trolleyX, 28.2, 0);
    g.add(this.trolley);
    const cableGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 5);
    cableGeo.translate(0, -0.5, 0);   // hang from the trolley
    this.cable = new THREE.Mesh(cableGeo, steel);
    this.cable.position.set(this.trolleyX, 28.2, 0);
    g.add(this.cable);
    this.hook = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), steel);
    this.hook.position.set(this.trolleyX, this.hookY, 0);
    g.add(this.hook);
    scene.add(g);
  }

  update(dt) {
    let alive = 0;
    for (const s of subs) if (s.team === this.team && s.alive) alive++;
    if (this.phase === 'idle') {
      this.timer -= dt;
      if (this.timer <= 0 && alive < TEAM_CAP) this.begin();
    } else if (this.phase === 'lower') {
      this.hookY -= 7 * dt;
      if (this.hookY <= CRANE_DROP_Y) {
        this.hookY = CRANE_DROP_Y;
        this.phase = 'hold';
        this.holdT = 0.45;
      }
    } else if (this.phase === 'hold') {
      this.holdT -= dt;
      if (this.holdT <= 0) {
        this.phase = 'raise';
        if (this.sub) {
          this.sub.carry = false;
          this.sub.vel.set(rand(-0.6, 0.6), -1.2, rand(-0.6, 0.6));
          this.sub = null;
        }
      }
    } else if (this.phase === 'raise') {
      this.hookY += 10 * dt;
      if (this.hookY >= CRANE_TOP_Y) {
        this.hookY = CRANE_TOP_Y;
        this.phase = 'idle';
        this.timer = rand(3, 6);
      }
    }
    // pose cable + hook + carried sub
    this.trolley.position.set(this.trolleyX, 28.2, this.z);
    this.cable.position.set(this.trolleyX, 28.2, this.z);
    this.cable.scale.y = Math.max(0.1, 28.2 - this.hookY);
    this.hook.position.set(this.trolleyX, this.hookY, this.z);
    if (this.sub) {
      this.sub.group.position.set(
        this.trolleyX, this.hookY - this.sub.type.len * 0.62, this.z);
    }
  }

  begin() {
    const typeIdx = (Math.random() * SUB_TYPES.length) | 0;
    this.z = 0;                                        // stay on the jib beam
    this.trolleyX = this.x + this.dir * rand(8, 11.5); // slide along the jib
    this.hookY = CRANE_TOP_Y;
    const s = new Sub(typeIdx, this.team,
      new THREE.Vector3(this.trolleyX, CRANE_TOP_Y, this.z));
    s.carry = true;
    s.guard = SPAWN_GUARD;
    // hang nose-down from the hook
    s.group.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    subs.push(s);
    this.sub = s;
    this.phase = 'lower';
    const ab = s.ability;
    feedLine('<b class="' + (this.team === 0 ? 'r' : 't') + '">' + TEAMS[this.team].name + '</b> ' +
      s.type.name +
      (ab ? ' <span class="x">[' + ab.key + ']</span>' : '') +
      ' <span class="x">launched by crane</span>');
  }
}