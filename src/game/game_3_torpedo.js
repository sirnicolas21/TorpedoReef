// --------------------------------------------------------------- torpedoes --
const TP_GEO = {
  body: new THREE.CylinderGeometry(0.13, 0.13, 0.95, 8).rotateX(Math.PI / 2),
  nose: new THREE.ConeGeometry(0.13, 0.34, 8).rotateX(Math.PI / 2),
  stripe: new THREE.CylinderGeometry(0.145, 0.145, 0.1, 8).rotateX(Math.PI / 2),
  finV: new THREE.BoxGeometry(0.03, 0.36, 0.2),
  finH: new THREE.BoxGeometry(0.36, 0.03, 0.2),
};
const TP_MATS = TEAMS.map(T => ({
  body: new THREE.MeshStandardMaterial({ color: T.dark, roughness: 0.5, metalness: 0.5 }),
  nose: new THREE.MeshStandardMaterial({ color: T.glow, emissive: T.glow, emissiveIntensity: 0.9, roughness: 0.3 }),
  stripe: new THREE.MeshStandardMaterial({ color: T.color, emissive: T.color, emissiveIntensity: 0.35, roughness: 0.4 }),
  trail: new THREE.LineBasicMaterial({
    color: T.glow, transparent: true, opacity: 0.45,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }),
}));

const TRAIL_N = 22;

function makeTorpedoMesh(team) {
  const M = TP_MATS[team];
  const g = new THREE.Group();
  g.scale.setScalar(0.55);
  const body = new THREE.Mesh(TP_GEO.body, M.body); g.add(body);
  const nose = new THREE.Mesh(TP_GEO.nose, M.nose); nose.position.z = 0.62; g.add(nose);
  const stripe = new THREE.Mesh(TP_GEO.stripe, M.stripe); stripe.position.z = 0.12; g.add(stripe);
  const fv = new THREE.Mesh(TP_GEO.finV, M.body); fv.position.z = -0.44; g.add(fv);
  const fh = new THREE.Mesh(TP_GEO.finH, M.body); fh.position.z = -0.44; g.add(fh);
  return g;
}

class Torpedo {
  constructor(owner, pos, dir, target) {
    this.owner = owner;
    this.team = owner.team;
    this.pos = pos.clone();
    this.dir = dir.clone().normalize();
    this.target = target || null;
    this.speed = owner.tSpeed;
    this.turn = owner.tTurn;
    this.life = 6;
    this.dead = false;
    this.spin = rand(0, 6.28);
    this.bubbleT = 0;

    this.mesh = makeTorpedoMesh(this.team);
    this.mesh.position.copy(this.pos);
    scene.add(this.mesh);

    const arr = new Float32Array(TRAIL_N * 3);
    for (let i = 0; i < TRAIL_N; i++) {
      arr[i * 3] = this.pos.x; arr[i * 3 + 1] = this.pos.y; arr[i * 3 + 2] = this.pos.z;
    }
    this.trailArr = arr;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage));
    this.trail = new THREE.Line(geo, TP_MATS[this.team].trail);
    this.trail.frustumCulled = false;
    scene.add(this.trail);
  }

  update(dt) {
    // gentle homing with lead prediction
    if (this.target && this.target.alive && this.target.guard <= 0) {
      const tp = this.target.group.position;
      const dist = this.pos.distanceTo(tp);
      const lead = clamp(dist / this.speed * 0.85, 0, 1.1);
      _v1.copy(tp).addScaledVector(this.target.vel, lead).sub(this.pos);
      if (_v1.lengthSq() > 1e-6) {
        _v1.normalize();
        const ang = this.dir.angleTo(_v1);
        if (ang > 1e-3) {
          const t = Math.min(1, this.turn * dt / ang);
          this.dir.lerp(_v1, t).normalize();
        }
      }
    }
    this.pos.addScaledVector(this.dir, this.speed * dt);
    this.life -= dt;

    // mesh orientation + spin
    this.mesh.position.copy(this.pos);
    this.mesh.lookAt(_v2.copy(this.pos).add(this.dir));
    this.spin += dt * 3.5;
    this.mesh.rotateZ(this.spin);

    // trail
    const a = this.trailArr;
    a.copyWithin(0, 3);
    a[(TRAIL_N - 1) * 3] = this.pos.x;
    a[(TRAIL_N - 1) * 3 + 1] = this.pos.y;
    a[(TRAIL_N - 1) * 3 + 2] = this.pos.z;
    this.trail.geometry.attributes.position.needsUpdate = true;

    // exhaust bubbles
    this.bubbleT -= dt;
    if (this.bubbleT <= 0) {
      this.bubbleT = 0.05;
      _v3.copy(this.pos).addScaledVector(this.dir, -0.35);
      particles.spawn(_v3.x, _v3.y, _v3.z,
        rand(-0.4, 0.4), rand(0.1, 0.7), rand(-0.4, 0.4),
        0.6, 0.85, 1.0, rand(0.5, 0.9), 2.6, 1.4);
    }

    // proximity fuse — any enemy sub
    for (const s of subs) {
      if (!s.alive || s.guard > 0 || s.team === this.team || s.carry) continue;
      if (this.pos.distanceTo(s.group.position) < s.type.r + 0.55) { this.detonate(); return; }
    }
    // floor / walls / timeout
    if (this.pos.y < 0.3 || this.life <= 0 ||
        Math.abs(this.pos.x) > BOUND + 3 || Math.abs(this.pos.z) > BOUND_Z + 3) {
      this.detonate();
    }
  }

  detonate() {
    if (this.dead) return;
    this.dead = true;
    const scale = clamp(this.owner.dmg / 15, 0.7, 2.0);
    explode(this.pos, scale);
    // splash damage to enemy subs in radius
    const R = 2.2;
    for (const s of subs) {
      if (!s.alive || s.team === this.team || s.carry) continue;
      const d = this.pos.distanceTo(s.group.position);
      if (d < R) s.takeDamage(this.owner.dmg * (1 - (d / R) * 0.65), this.owner);
    }
    scene.remove(this.mesh);
    scene.remove(this.trail);
    this.trail.geometry.dispose();
  }
}