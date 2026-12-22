import * as THREE from 'three';
import { profile, timeline, projects, skills } from './data.js';
import { gfx, damp, dampAngle, clamp } from './util.js';
import { buildWorld, CENTER } from './world.js';
import { Car, Dust } from './car.js';
import { UI } from './ui.js';
import { CameraRig } from './camera.js';

const data = { profile, timeline, projects, skills };
const ui = new UI(data);
if (location.hash === '#resume') ui.open('resume');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

async function loadImage(src) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try { await img.decode(); return img; } catch { return null; }
}

async function boot() {
  if (!hasWebGL()) { ui.noWebGL(); return; }

  // Signs are drawn on canvases, so the fonts must be ready first.
  await Promise.race([
    Promise.all(['700 40px "DM Sans"', '500 40px "DM Sans"', '40px "Bowlby One"', '40px "Titan One"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  const images = {};
  await Promise.all(projects.map(async (p) => { images[p.id] = await loadImage(p.icon); }));

  const coarse = matchMedia('(pointer: coarse)').matches;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  gfx.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const horizon = new THREE.Color('#D6ECF3');
  scene.background = horizon;
  scene.fog = new THREE.Fog(horizon, 160, 560);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 2000);

  scene.add(new THREE.HemisphereLight('#E3F1FF', '#9C8B66', 1.9));
  const sun = new THREE.DirectionalLight('#FFF1DC', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1536 : 2048, coarse ? 1536 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera;
  sc.near = 1; sc.far = 260;
  const setShadowSize = (s) => { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.updateProjectionMatrix(); };
  setShadowSize(55);
  scene.add(sun, sun.target);
  const SUN_OFFSET = new THREE.Vector3(45, 80, 35);

  const world = buildWorld(scene, data, images);
  const car = new Car();
  scene.add(car.group);
  const START = world.zones.find((z) => z.id === 'welcome').spawn;
  car.place(START.x, START.z, START.h);
  const dust = new Dust(scene);

  // Add ?colliders to the URL to see every collision shape and flag wrong ones (js/debug.js).
  let debug = null;
  if (new URLSearchParams(location.search).has('colliders')) {
    const { startColliderCheck } = await import('./debug.js');
    debug = startColliderCheck({ scene, camera, canvas, car, world });
  }

  // ── camera ────────────────────────────────────────────────────────────────
  let mode = 'intro';
  let orbit = -0.6;
  const ORBIT_C = new THREE.Vector3(CENTER.x - 10, 0, CENTER.z + 5);
  const rig = new CameraRig(camera, car, canvas, {
    blocked: () => mode !== 'drive' || ui.modalOpen(),
    onView: (v) => { ui.toast(v.label); ui.setCameraLabel(v.label); },
    colliders: world.colliders,
  });

  function updateCamera(dt) {
    if (mode === 'intro') {
      if (!reduceMotion) orbit += dt * 0.05;
      const r = 120;
      camera.position.set(ORBIT_C.x + Math.cos(orbit) * r, 62, ORBIT_C.z + Math.sin(orbit) * r);
      rig.look.copy(ORBIT_C);
      camera.lookAt(ORBIT_C);
      return;
    }
    if (debug?.cameraOverride()) return;
    rig.update(dt);
  }

  // ── input ─────────────────────────────────────────────────────────────────
  const keys = new Set();
  const DRIVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']);
  addEventListener('keydown', (e) => {
    if (mode !== 'drive' || ui.modalOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select')) return;      // typing, not driving
    if (DRIVE.has(e.code)) {
      const onControl = document.activeElement && document.activeElement !== document.body && document.activeElement !== canvas;
      if (e.code === 'Space' && onControl) return;
      keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      seen();
    }
    if (e.code === 'KeyR') { teleport(world.zones.find((z) => z.id === 'welcome')); }
    if (e.code === 'KeyM') { e.preventDefault(); ui.open('places'); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  function readInput() {
    if (mode !== 'drive' || ui.modalOpen()) return { throttle: 0, steer: 0, boost: false };
    const k = (...c) => c.some((x) => keys.has(x));
    let throttle = (k('KeyW', 'KeyZ', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    let steer = (k('KeyA', 'KeyQ', 'ArrowLeft') ? 1 : 0) - (k('KeyD', 'ArrowRight') ? 1 : 0);
    let boost = k('ShiftLeft', 'ShiftRight');
    const t = ui.touchInput();
    if (t.throttle || t.steer) { throttle = t.throttle; steer = t.steer; boost = boost || t.boost; seen(); }
    else if (ui.touch.boost) { throttle = 1; boost = true; }
    return { throttle, steer, boost, handbrake: k('Space') };
  }

  let hintTimer = 0;
  function seen() { if (!hintTimer) hintTimer = performance.now(); }

  // ── teleport ──────────────────────────────────────────────────────────────
  let busy = false;
  function teleport(zone) {
    if (!zone || busy) return;
    if (mode === 'intro') start();
    busy = true;
    ui.fade(true);
    setTimeout(() => {
      const s = zone.spawn;
      car.place(s.x, s.z, s.h);
      rig.snap();
      busy = false;
      ui.fade(false);
      canvas.focus({ preventScroll: true });
    }, 260);
  }

  function start() {
    if (mode === 'drive') return;
    mode = 'drive';
    rig.enabled = true;
    ui.hideIntro();
    setShadowSize(55);
    canvas.focus({ preventScroll: true });
  }

  ui.attach(world, { start, teleport, cycleCamera: () => rig.cycle(), focusScene: () => { if (mode === 'drive') canvas.focus({ preventScroll: true }); } });
  ui.setCameraLabel(rig.current.label);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    appliedShift = -1;
  });

  // ── loop ─────────────────────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let shift = 0, appliedShift = 0;
  let time = 0;
  setShadowSize(130);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    time += dt;

    car.update(dt, readInput(), world.colliders);
    if (mode === 'drive') dust.trail(car, dt);
    dust.update(dt);

    for (const m of world.update(time, dt, { pos: car.pos, camera }, mode === 'drive')) {
      dust.burst(m.lx, m.lz, 30, 7);
    }

    updateCamera(dt);
    // On wide screens, slide the picture left while a card covers the right side.
    const card = ui.cardWidth();
    const shiftTo = card && innerWidth > 720 ? Math.round(card * 0.42) : 0;
    shift = Math.abs(shiftTo - shift) < 0.5 ? shiftTo : damp(shift, shiftTo, 5, dt);
    if (shift !== appliedShift) {
      appliedShift = shift;
      if (shift) camera.setViewOffset(innerWidth, innerHeight, shift, 0, innerWidth, innerHeight);
      else camera.clearViewOffset();
    }

    const focus = mode === 'intro' ? ORBIT_C : car.pos;
    sun.target.position.set(focus.x, 0, focus.z);
    sun.position.copy(sun.target.position).add(SUN_OFFSET);

    if (mode === 'drive') {
      const rp = world.roadProgress(car.pos.x, car.pos.z);
      const zone = world.findZone(car.pos.x, car.pos.z, rp);
      ui.setZone(zone);
      ui.setRoad(rp.dist < 10 && zone?.kind !== 'welcome', rp.f, world.milestones);
      ui.drawMinimap(car, world.milestones);
      debug?.update();
      if (hintTimer && performance.now() - hintTimer > 6000) document.body.classList.add('hint-done');
    }

    renderer.render(scene, camera);
  });

  ui.setReady();
  document.body.classList.add('ready');
  // A tiny handle for debugging and for taking the social preview screenshot.
  window.__village = { scene, camera, car, world, renderer, start, teleport, ui, setOrbit: (a) => { orbit = a; }, setZoom: (z) => { rig.zoom = z; }, rig };
}

boot().catch((err) => {
  console.error(err);
  ui.noWebGL();
});
