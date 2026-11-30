import * as THREE from 'three';
import { merge, mat4, vcMat, clamp, damp, dampAngle } from './util.js';
import { CENTER, BOUNDS } from './world.js';

const MAX_FWD = 20, MAX_BOOST = 31, MAX_REV = 9;
const ACCEL = 15, BOOST_ACCEL = 24, BRAKE = 38, COAST = 5;
const MAX_STEER = 0.62, WHEELBASE = 2.9, MAX_YAW = 2.5;
const STEP = 1 / 120;
const PIVOT = 1.6;                     // rad/s of turn-in-place assist when stuck
const BODY_R = 0.92;                   // two circles this size...
const BODY = [0.74, -0.74];            // ...this far ahead of and behind the centre
const WHEEL_R = 0.4;

export class Car {
  constructor() {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);

    const red = '#E4553A', cream = '#FFF1D6', glass = '#2C3A4A', chrome = '#E9E3D7', dark = '#2A2A2E';
    const body = new THREE.Mesh(merge([
      [new THREE.BoxGeometry(1.74, 0.58, 3.12), red, mat4(0, 0.71, 0)],
      [new THREE.BoxGeometry(1.78, 0.16, 3.16), '#B9402A', mat4(0, 0.44, 0)],
      [new THREE.BoxGeometry(1.5, 0.48, 1.62), glass, mat4(0, 1.24, -0.22)],
      [new THREE.BoxGeometry(1.58, 0.14, 1.76), red, mat4(0, 1.52, -0.22)],
      [new THREE.BoxGeometry(0.38, 0.02, 1.76), cream, mat4(0, 1.6, -0.22)],
      [new THREE.BoxGeometry(0.38, 0.02, 1.0), cream, mat4(0, 1.01, 1.0)],
      [new THREE.BoxGeometry(0.38, 0.02, 0.5), cream, mat4(0, 1.01, -1.3)],
      [new THREE.BoxGeometry(1.82, 0.2, 0.22), chrome, mat4(0, 0.5, 1.6)],
      [new THREE.BoxGeometry(1.82, 0.2, 0.22), chrome, mat4(0, 0.5, -1.6)],
      [new THREE.BoxGeometry(0.8, 0.2, 0.05), dark, mat4(0, 0.74, 1.57)],
      [new THREE.BoxGeometry(0.2, 0.13, 0.14), red, mat4(0.93, 1.07, 0.5)],
      [new THREE.BoxGeometry(0.2, 0.13, 0.14), red, mat4(-0.93, 1.07, 0.5)],
      [new THREE.CylinderGeometry(0.018, 0.018, 1.1, 4), dark, mat4(-0.62, 1.55, -1.25)],
    ]), vcMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.body.add(body);

    const lights = new THREE.Mesh(merge([
      [new THREE.BoxGeometry(0.36, 0.18, 0.06), '#FFF6D0', mat4(0.56, 0.78, 1.57)],
      [new THREE.BoxGeometry(0.36, 0.18, 0.06), '#FFF6D0', mat4(-0.56, 0.78, 1.57)],
      [new THREE.BoxGeometry(0.3, 0.14, 0.06), '#FF3B30', mat4(0.6, 0.8, -1.57)],
      [new THREE.BoxGeometry(0.3, 0.14, 0.06), '#FF3B30', mat4(-0.6, 0.8, -1.57)],
    ]), new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.body.add(lights);

    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0); flagShape.lineTo(-0.5, -0.12); flagShape.lineTo(0, -0.26); flagShape.lineTo(0, 0);
    this.flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), new THREE.MeshBasicMaterial({ color: '#FFC83D', side: THREE.DoubleSide }));
    this.flag.position.set(-0.62, 2.1, -1.25);
    this.flag.rotation.y = Math.PI / 2;
    this.body.add(this.flag);

    const wheelGeo = merge([
      [new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.34, 14), '#26262A', mat4(0, 0, 0, 0, 0, Math.PI / 2)],
      [new THREE.CylinderGeometry(0.2, 0.2, 0.36, 8), '#DAD5CA', mat4(0, 0, 0, 0, 0, Math.PI / 2)],
    ]);
    this.wheels = [];
    this.pivots = [];
    for (const [x, z] of [[0.86, 1.02], [-0.86, 1.02], [0.86, -1.02], [-0.86, -1.02]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, WHEEL_R, z);
      const w = new THREE.Mesh(wheelGeo, vcMat);
      w.castShadow = true;
      pivot.add(w);
      this.group.add(pivot);
      this.wheels.push(w);
      if (z > 0) this.pivots.push(pivot);
    }

    this.pos = this.group.position;
    this.heading = Math.PI;
    this.speed = 0;
    this.steerAngle = 0;
    this.spin = 0;
    this.roll = 0;
    this.pitch = 0;
    this.bump = 0;
    this.prevSpeed = 0;
    this.odometer = 0;
  }

  place(x, z, heading) {
    this.pos.set(x, 0, z);
    this.heading = heading;
    this.speed = 0;
    this.steerAngle = 0;
    this.group.rotation.y = heading;
  }

  get forwardX() { return Math.sin(this.heading); }
  get forwardZ() { return Math.cos(this.heading); }

  // Each frame is split into small equal steps (at most 1/120 s), so a fast car on a slow
  // device can't skip into a wall, and high-refresh screens still move every frame.
  update(dt, input, colliders) {
    const n = Math.max(1, Math.ceil(dt / STEP));
    for (let i = 0; i < n; i++) this.step(dt / n, input, colliders);
    this.present(dt);
  }

  step(dt, input, colliders) {
    const { throttle = 0, steer = 0, boost = false, handbrake = false } = input;
    const max = boost ? MAX_BOOST : MAX_FWD;

    if (throttle > 0.05) {
      if (this.speed < -0.5) this.speed += BRAKE * throttle * dt;
      else if (this.speed < max) this.speed = Math.min(max, this.speed + (boost ? BOOST_ACCEL : ACCEL) * throttle * dt);
    } else if (throttle < -0.05) {
      if (this.speed > 0.5) this.speed += BRAKE * throttle * dt;
      else this.speed = Math.max(-MAX_REV, this.speed + ACCEL * 0.75 * throttle * dt);
    } else {
      const c = COAST * dt;
      this.speed = Math.abs(this.speed) <= c ? 0 : this.speed - Math.sign(this.speed) * c;
    }
    if (this.speed > max) this.speed = damp(this.speed, max, 1.5, dt);
    if (handbrake) this.speed = damp(this.speed, 0, 2.5, dt);

    const steerTarget = clamp(steer, -1, 1) * MAX_STEER * (1 - 0.5 * clamp(Math.abs(this.speed) / MAX_BOOST, 0, 1));
    this.steerAngle = damp(this.steerAngle, steerTarget, 9, dt);
    let yaw = clamp((this.speed / WHEELBASE) * Math.tan(this.steerAngle), -MAX_YAW, MAX_YAW);
    // Arcade assist: when pressed against something at a crawl, throttle plus steering still
    // turns the car, so it can always drive away instead of sitting stuck.
    const crawl = 1 - clamp(Math.abs(this.speed) / 3, 0, 1);
    if (crawl > 0 && Math.abs(throttle) > 0.05) yaw += clamp(steer, -1, 1) * PIVOT * crawl * Math.sign(throttle);
    this.heading += yaw * dt;

    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    this.pos.x += fx * this.speed * dt;
    this.pos.z += fz * this.speed * dt;
    this.odometer += Math.abs(this.speed) * dt;

    this.collide(colliders, dt);
  }

  present(dt) {
    this.group.rotation.y = this.heading;
    this.spin += (this.speed / WHEEL_R) * dt;
    for (const w of this.wheels) w.rotation.x = this.spin;
    for (const p of this.pivots) p.rotation.y = this.steerAngle;
    const accel = (this.speed - this.prevSpeed) / Math.max(dt, 1e-4);
    this.prevSpeed = this.speed;
    this.roll = damp(this.roll, clamp(this.steerAngle * this.speed * 0.012, -0.09, 0.09), 6, dt);
    this.pitch = damp(this.pitch, clamp(-accel * 0.004, -0.06, 0.06), 5, dt);
    this.bump = damp(this.bump, 0, 6, dt);
    this.body.rotation.z = this.roll;
    this.body.rotation.x = this.pitch + Math.sin(this.spin * 3) * 0.004 * Math.min(1, Math.abs(this.speed) / 10);
    this.body.position.y = this.bump * 0.18;
    this.flag.rotation.y = Math.PI / 2 + Math.sin(performance.now() * 0.012) * 0.25 * Math.min(1, Math.abs(this.speed) / 8);
  }

  // Response to touching something with outward normal (nx, nz).
  hit(nx, nz, dt) {
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const vx = fx * this.speed, vz = fz * this.speed;
    const vn = vx * nx + vz * nz;
    if (vn >= 0) return;                                    // already moving away
    const sp = Math.abs(this.speed);
    this.bump = Math.max(this.bump, Math.min(1, -vn / 14));
    const tx = vx - nx * vn, tz = vz - nz * vn;              // what's left along the obstacle
    const tl = Math.hypot(tx, tz);
    if (-vn / sp > 0.9 || tl < 0.6) {
      // straight into it: stop with a small bounce back
      this.speed = -Math.sign(this.speed) * Math.min(2, -vn * 0.2);
      return;
    }
    // glancing: swing round to run along it and keep most of the speed
    const dir = this.speed >= 0 ? 1 : -1;
    this.heading = dampAngle(this.heading, Math.atan2(tx * dir, tz * dir), 12, dt);
    this.speed = dir * tl * (1 - 0.6 * dt);
  }

  // The body is two circles, front and rear, which hug the car's real outline.
  collide(colliders, dt) {
    const p = this.pos;
    for (const o of BODY) {
      for (const c of colliders) {
        const hx = p.x + Math.sin(this.heading) * o, hz = p.z + Math.cos(this.heading) * o;
        const dx = hx - c.x, dz = hz - c.z;
        const reach = c.br + BODY_R;
        if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
        let nx, nz, push;
        if (c.t === 0) {
          const d2 = dx * dx + dz * dz, rr = c.r + BODY_R;
          if (d2 >= rr * rr || d2 < 1e-8) continue;
          const d = Math.sqrt(d2);
          nx = dx / d; nz = dz / d; push = rr - d;
        } else {
          const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;     // into the box's frame
          const cx = clamp(lx, -c.hw, c.hw), cz = clamp(lz, -c.hd, c.hd);
          let ex = lx - cx, ez = lz - cz;
          const d2 = ex * ex + ez * ez;
          if (d2 > 1e-8) {
            if (d2 >= BODY_R * BODY_R) continue;
            const d = Math.sqrt(d2);
            ex /= d; ez /= d; push = BODY_R - d;
          } else {
            const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
            if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; push = px + BODY_R; } else { ex = 0; ez = Math.sign(lz) || 1; push = pz + BODY_R; }
          }
          nx = ex * c.c + ez * c.s; nz = -ex * c.s + ez * c.c;
        }
        p.x += nx * push;
        p.z += nz * push;
        this.hit(nx, nz, dt);
      }
      // the stone wall round the valley
      const hx = p.x + Math.sin(this.heading) * o, hz = p.z + Math.cos(this.heading) * o;
      const dx = hx - CENTER.x, dz = hz - CENTER.z, r = Math.hypot(dx, dz);
      if (r > BOUNDS) {
        const nx = -dx / r, nz = -dz / r;
        p.x += nx * (r - BOUNDS);
        p.z += nz * (r - BOUNDS);
        this.hit(nx, nz, dt);
      }
    }
  }

  // Outline of the collision shape, for the ?colliders debug view.
  debugShape() {
    const pts = [];
    for (const o of BODY) {
      for (let i = 0; i < 24; i++) {
        const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
        pts.push(Math.cos(a0) * BODY_R, 0.3, o + Math.sin(a0) * BODY_R, Math.cos(a1) * BODY_R, 0.3, o + Math.sin(a1) * BODY_R);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#00E5FF', depthTest: false }));
    l.renderOrder = 10;
    return l;
  }
}

// Little puffs of dust behind the wheels.
export class Dust {
  constructor(scene, max = 90) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshLambertMaterial({ color: '#EFE6D2' }), max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
    this.p = Array.from({ length: max }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
    this.next = 0;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.sv = new THREE.Vector3();
    this.acc = 0;
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }
  emit(x, y, z, vx, vy, vz, s = 1, life = 0.9) {
    const q = this.p[this.next];
    this.next = (this.next + 1) % this.p.length;
    Object.assign(q, { x, y, z, vx, vy, vz, s, life, max: life });
  }
  trail(car, dt) {
    const sp = Math.abs(car.speed);
    const turning = Math.abs(car.steerAngle) * sp > 6;
    const rate = sp > 17 || turning ? 28 : sp > 6 ? 7 : 0;
    this.acc += rate * dt;
    const fx = car.forwardX, fz = car.forwardZ;
    while (this.acc >= 1) {
      this.acc -= 1;
      const side = Math.random() < 0.5 ? -1 : 1;
      const bx = car.pos.x - fx * 1.25 + fz * side * 0.8, bz = car.pos.z - fz * 1.25 - fx * side * 0.8;
      this.emit(bx, 0.25, bz, -fx * 1.5 + (Math.random() - 0.5), 0.9 + Math.random() * 0.6, -fz * 1.5 + (Math.random() - 0.5), 0.6 + Math.random() * 0.5);
    }
  }
  burst(x, z, n = 26, radius = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = radius * (0.6 + Math.random() * 0.5);
      this.emit(x + Math.cos(a) * r, 0.3, z + Math.sin(a) * r, Math.cos(a) * 2.5, 1.2 + Math.random(), Math.sin(a) * 2.5, 1.2 + Math.random() * 1.4, 1.2);
    }
  }
  update(dt) {
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i];
      if (q.life <= 0) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue; }
      q.life -= dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      q.vx *= 1 - 2 * dt; q.vz *= 1 - 2 * dt; q.vy *= 1 - 1.5 * dt;
      const k = Math.max(0, q.life / q.max);
      const s = q.s * Math.sin(Math.PI * Math.min(1, (1 - k) * 1.4 + 0.15)) * k ** 0.3;
      this.v.set(q.x, q.y, q.z);
      this.sv.set(s, s, s);
      this.m.compose(this.v, this.q, this.sv);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
