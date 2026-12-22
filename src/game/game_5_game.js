// --------------------------------------------------------- game state ------
const subs = [];
const torpedoes = [];
const scores = [0, 0];
let selected = null;
let gameTime = 0;
let paused = false;
let suppressFeed = false;

function spawnFleet() {
  // each team fields a mixed trio; together the starting fleet shows off
  // all six hull types (team 0: types 0-2, team 1: types 3-5)
  for (let team = 0; team < 2; team++) {
    const xs = team === 0 ? -BOUND + 4 : BOUND - 4;
    for (let k = 0; k < 3; k++) {
      const ti = team * 3 + k;
      const z = [-8, 0, 8][k] * (team === 0 ? 1 : -1);
      const y = 6 + k * 3 + rand(-0.5, 0.5);
      subs.push(new Sub(ti, team, new THREE.Vector3(xs + rand(-1.5, 1.5), y, z)));
    }
  }
}

// ------------------------------------------------------------------ HUD ----
const feedEl  = document.getElementById('feed');
const toastEl = document.getElementById('toast');
const selEl   = document.getElementById('selinfo');
let toastTimer = 0;
let feedCalls = 0;

function feedLine(html) {
  feedCalls++;
  if (suppressFeed) return;
  const d = document.createElement('div');
  d.innerHTML = html;
  feedEl.appendChild(d);
  while (feedEl.children.length > 5) feedEl.removeChild(feedEl.firstChild);
  setTimeout(() => d.classList.add('fade'), 4200);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 5800);
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 1700);
}

function updateScoreHud() {
  document.getElementById('score0').textContent = scores[0];
  document.getElementById('score1').textContent = scores[1];
}

let selHudT = 0;
function updateSelInfoHud(dt) {
  selHudT -= dt;
  if (selHudT > 0) return;
  selHudT = 0.15;
  if (!selected || !selected.alive) { selEl.style.display = 'none'; return; }
  selEl.style.display = 'block';
  const T = TEAMS[selected.team];
  selEl.querySelector('.nm').innerHTML =
    '<span style="color:#' + T.glow.toString(16).padStart(6, '0') + '">&#9656; ' +
    T.name + '</span> ' + selected.type.name +
    (selected.ability
      ? ' <span style="color:#' + selected.ability.color.toString(16).padStart(6, '0') +
        '">[' + selected.ability.key + ']</span>'
      : '');
  selEl.querySelector('.hp').textContent =
    'hull ' + Math.ceil(selected.hp) + '/' + selected.maxHp +
    (selected.cdTime > 0 ? '  ·  reloading ' + selected.cdTime.toFixed(1) + 's' : '  ·  tubes ready');
  selEl.querySelector('.bar i').style.width =
    (clamp(selected.hp / selected.maxHp, 0, 1) * 100) + '%';
}

function setSelected(sub) {
  if (selected && selected.selRing) selected.selRing.visible = false;
  selected = sub || null;
  if (selected) {
    selected.selRing.visible = true;
    cam.gRadius = Math.min(cam.gRadius, 18);
  }
  cam.lastInteract = gameTime;
  updateSelInfoHud(1);
}

// ----------------------------------------------------------- camera rig ----
const cam = {
  theta: 0.55, phi: 1.22, radius: 52,
  gTheta: 0.55, gPhi: 1.22, gRadius: 52,
  target: new THREE.Vector3(0, 10, 0),
  freeTarget: new THREE.Vector3(0, 10, 0),
  lastInteract: -100,
};

// keep the whole tank in frame for whatever the window aspect is
let userZoomed = false;
// the room only has two walls (back + left); keep the camera's azimuth in
// the open quadrant so it can never swing behind the slat wall / side wall
const THETA_MIN = -0.5, THETA_MAX = 1.9;
// default framing, and how long after the viewer lets go before we glide home
const CAM_DEF_THETA = 0.55, CAM_DEF_PHI = 1.22;
const CAM_DEF_TARGET = new THREE.Vector3(0, 10, 0);
const CAM_RESET_DELAY = 10;
function fitRadius() {
  const vFov = camera.fov * Math.PI / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const halfW = 32, halfH = 22;   // tank + stand + delivery cranes (diagonal reach)
  return clamp(
    Math.max(halfW / Math.tan(hFov / 2), halfH / Math.tan(vFov / 2)) * 1.08,
    30, 140);
}
cam.gRadius = cam.radius = fitRadius();
window.addEventListener('resize', () => {
  if (!userZoomed) cam.gRadius = fitRadius();
});

function updateCamera(dt) {
  // once the viewer stops touching the camera, glide back to the default
  // framing so the diorama is always presented nicely
  if (!selected && gameTime - cam.lastInteract > CAM_RESET_DELAY) {
    userZoomed = false;
    const rk = Math.min(1, 2.2 * dt);
    cam.gTheta  += (CAM_DEF_THETA - cam.gTheta) * rk;
    cam.gPhi    += (CAM_DEF_PHI - cam.gPhi) * rk;
    cam.gRadius += (fitRadius() - cam.gRadius) * rk;
    cam.freeTarget.lerp(CAM_DEF_TARGET, rk);
  }
  const k = 1 - Math.exp(-8 * dt);
  cam.theta  += (cam.gTheta  - cam.theta)  * k;
  cam.phi    += (cam.gPhi    - cam.phi)    * k;
  cam.radius += (cam.gRadius - cam.radius) * k;
  const desired = (selected && selected.alive)
    ? _v1.copy(selected.group.position).add(_v2.set(0, 1.5, 0))
    : cam.freeTarget;
  cam.target.lerp(desired, 1 - Math.exp(-4.5 * dt));
  const sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
  camera.position.set(
    cam.target.x + cam.radius * sp * Math.sin(cam.theta),
    Math.max(1.5, cam.target.y + cam.radius * cp),
    cam.target.z + cam.radius * sp * Math.cos(cam.theta));
  camera.lookAt(cam.target);
  if (fx.shake > 0) {
    camera.position.x += rand(-1, 1) * fx.shake * 0.35;
    camera.position.y += rand(-1, 1) * fx.shake * 0.35;
    camera.position.z += rand(-1, 1) * fx.shake * 0.35;
  }
}

// ---------------------------------------------------------------- input ----
const dom = renderer.domElement;
let pDown = false, pBtn = 0, pX = 0, pY = 0, pMoved = 0, pTime = 0;

dom.addEventListener('pointerdown', e => {
  pDown = true; pBtn = e.button;
  pX = e.clientX; pY = e.clientY; pMoved = 0;
  pTime = performance.now();
  cam.lastInteract = gameTime;
  try { dom.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});

dom.addEventListener('pointermove', e => {
  if (!pDown) return;
  const dx = e.clientX - pX, dy = e.clientY - pY;
  pX = e.clientX; pY = e.clientY;
  pMoved += Math.abs(dx) + Math.abs(dy);
  cam.lastInteract = gameTime;
  if (pBtn === 2 || (pBtn === 0 && e.shiftKey)) {
    // pan
    const s = cam.radius * 0.0013;
    _v1.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _v2.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _v2.y = 0;
    if (_v2.lengthSq() > 1e-6) _v2.normalize();
    cam.freeTarget.addScaledVector(_v1, -dx * s);
    cam.freeTarget.addScaledVector(_v2, dy * s);
    cam.freeTarget.x = clamp(cam.freeTarget.x, -35, 35);
    cam.freeTarget.z = clamp(cam.freeTarget.z, -35, 35);
    cam.freeTarget.y = clamp(cam.freeTarget.y, 0, 30);
  } else if (pBtn === 0) {
    // orbit
    cam.gTheta = clamp(cam.gTheta - dx * 0.005, THETA_MIN, THETA_MAX);
    cam.gPhi = clamp(cam.gPhi - dy * 0.005, 0.25, 1.5);
  }
});

dom.addEventListener('pointerup', e => {
  if (!pDown) return;
  pDown = false;
  const held = performance.now() - pTime;
  if (pBtn === 0 && pMoved < 6 && held < 500) handleClick(e.clientX, e.clientY);
});

dom.addEventListener('wheel', e => {
  e.preventDefault();
  userZoomed = true;
  cam.gRadius = clamp(cam.gRadius * Math.exp(e.deltaY * 0.001), 22, 140);
  cam.lastInteract = gameTime;
}, { passive: false });

dom.addEventListener('contextmenu', e => e.preventDefault());

// sound toggle — the game starts muted; the icon flips it and chirps to confirm
const sndBtn = document.getElementById('sndbtn');
function refreshSndBtn() {
  sndBtn.textContent = SFX.muted ? '🔇' : '🔊';
  sndBtn.title = SFX.muted ? 'sound is off — click to unmute'
                           : 'sound is on — click to mute';
}
sndBtn.addEventListener('click', () => {
  SFX.toggle();
  refreshSndBtn();
  if (!SFX.muted) SFX.blip(660);
});
refreshSndBtn();

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function handleClick(cx, cy) {
  ndc.x = (cx / window.innerWidth) * 2 - 1;
  ndc.y = -(cy / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  // 1) click on a submarine? -> select it (not the ones dangling from cranes)
  const groups = [];
  for (const s of subs) if (s.alive && !s.carry) groups.push(s.group);
  const hits = raycaster.intersectObjects(groups, true);
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.sub) o = o.parent;
    if (o && o.userData.sub && o.userData.sub.alive) {
      // clicking the sub you already command releases it (toggle)
      if (o.userData.sub === selected) {
        setSelected(null);
        showToast('CONTROL RELEASED — click any sub to retake');
        SFX.blip(440);
      } else {
        setSelected(o.userData.sub);
        SFX.blip(660);
      }
      return;
    }
  }
  // 2) otherwise: commanded shot at the clicked point
  if (selected && selected.alive) {
    let point = null;
    const planeY = selected.group.position.y;
    if (Math.abs(raycaster.ray.direction.y) > 1e-4) {
      const tt = (planeY - raycaster.ray.origin.y) / raycaster.ray.direction.y;
      if (tt > 0 && tt < 250) {
        point = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, tt);
      }
    }
    if (!point) point = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 35);
    point.x = clamp(point.x, -BOUND - 2, BOUND + 2);
    point.z = clamp(point.z, -BOUND_Z - 2, BOUND_Z + 2);
    point.y = clamp(point.y, 1, SUB_MAX_Y + 2);
    selected.fireAtPoint(point);
  } else {
    showToast('CLICK A SUBMARINE FIRST TO TAKE COMMAND');
  }
}

window.addEventListener('keydown', e => {
  cam.lastInteract = gameTime;
  if (e.code === 'Tab') {
    e.preventDefault();
    const alive = subs.filter(s => s.alive && !s.carry);
    if (!alive.length) return;
    const i = selected ? alive.indexOf(selected) : -1;
    setSelected(alive[(i + 1) % alive.length]);
    SFX.blip(660);
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (selected && selected.alive) {
      const fwd = _v1.set(0, 0, 1).applyQuaternion(selected.group.quaternion);
      const p = _v2.copy(selected.group.position).addScaledVector(fwd, 16);
      selected.fireAtPoint(p);
    } else {
      showToast('CLICK A SUBMARINE FIRST TO TAKE COMMAND');
    }
  } else if (e.code === 'KeyP') {
    paused = !paused;
    document.getElementById('pauseoverlay').style.display = paused ? 'flex' : 'none';
  } else if (e.code === 'KeyR') {
    restartBattle();
  } else if (e.code === 'Escape') {
    // release command without killing the sub or restarting the battle
    if (selected) {
      setSelected(null);
      showToast('CONTROL RELEASED — click any sub to retake');
      SFX.blip(440);
    }
  }
});

function restartBattle() {
  for (const tp of torpedoes) {
    scene.remove(tp.mesh);
    scene.remove(tp.trail);
    tp.trail.geometry.dispose();
  }
  torpedoes.length = 0;
  scores[0] = scores[1] = 0;
  updateScoreHud();
  setSelected(null);
  suppressFeed = true;
  for (const s of subs) s.dispose();
  subs.length = 0;
  for (const c of cranes) { c.sub = null; c.phase = 'idle'; c.timer = rand(0.5, 1.5); }
  spawnFleet();
  suppressFeed = false;
  feedLine('<span class="x">BATTLE RESET — all hands, stations!</span>');
  SFX.blip(520);
}

// ------------------------------------------------------------- main loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) {
    gameTime += dt;
    const t = gameTime;
    for (const s of subs) s.update(dt, t);
    for (let i = subs.length - 1; i >= 0; i--) {
      if (subs[i].gone) { subs[i].dispose(); subs.splice(i, 1); }
    }
    for (const c of cranes) c.update(dt);
    for (let i = torpedoes.length - 1; i >= 0; i--) {
      const tp = torpedoes[i];
      tp.update(dt);
      if (tp.dead) torpedoes.splice(i, 1);
    }
    particles.update(dt);
    ambientBubbles.update(dt, t);
    updateFish(dt, t);
    if (window.__lifeReady) updateLife(dt, t);   // game_6 sets this when loaded
    if (window.__fixReady) updateFix(dt, t);     // game_7: ripples, cracks, cat rig
    updateFx(dt, t);
    updateCamera(dt);
    updateSelInfoHud(dt);
  }
  renderer.render(scene, camera);
}

// ------------------------------------------------------------------ init ---
spawnFleet();
const cranes = [new Crane(0), new Crane(1)];
updateScoreHud();
feedLine('<span class="x">CRIMSON vs TEAL — torpedoes are live</span>');
animate();

// small debug handle (used by automated smoke tests; harmless in normal play)
window.__TR = { subs, torpedoes, scores, cam, camera, scene, setSelected, cranes };
window.__TR.dbg = () => ({ feedCalls, suppressFeed, feedKids: feedEl.children.length, gameTime: Math.round(gameTime * 10) / 10 });
window.__TR.feedLine = feedLine;
// NOTE: the IIFE is closed at the end of game_6_life.js so the life-forms
// module shares this scope.