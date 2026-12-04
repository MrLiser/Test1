import * as THREE from 'three';

const _in = new THREE.Vector3();
const _attempt = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _n0 = new THREE.Vector3();
const _axis = new THREE.Vector3();

export function waveHeight(x, z, t) {
  return Math.sin(x * 0.42 + t * 0.85) * 0.85 + Math.sin(z * 0.5 - t * 0.55) * 0.55;
}

export function createSurface(spec = {}) {
  const type = spec.type || 'arena';
  return {
    type,
    time: 0,
    hx: spec.hx ?? 14.5,
    hz: spec.hz ?? 9.5,
    R: spec.R ?? 8.5,
    r: spec.r ?? 2.7,
    H: spec.H ?? 16,
    rx: spec.rx ?? 11,
    ry: spec.ry ?? 7.2,
    rz: spec.rz ?? 9.5,
    sx: spec.sx ?? 7.2,
    sy: spec.sy ?? 5.2,
    sz: spec.sz ?? 7.2,
    cameraDistance: spec.camera ?? defaultCamera(type),
    grid: spec.grid ?? defaultGrid(type),
    result: {
      bounced: false,
      block: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
    },
  };
}

function defaultCamera(type) {
  switch (type) {
    case 'sphere': return 12.5;
    case 'ellipsoid': return 14;
    case 'cylinder': return 13.5;
    case 'capsule': return 14;
    case 'torus': return 16;
    case 'cube': return 15;
    case 'wave': return 22;
    default: return 22;
  }
}

function defaultGrid(type) {
  switch (type) {
    case 'sphere':
    case 'ellipsoid': return [16, 10];
    case 'cylinder': return [18, 10];
    case 'capsule': return [18, 14];
    case 'torus': return [22, 8];
    case 'cube': return [6, 6];
    default: return [29, 19];
  }
}

export function projectPoint(surface, pos, target = _attempt) {
  const res = surface.result;
  res.bounced = false;
  res.block.set(0, 0, 0);
  switch (surface.type) {
    case 'arena':
    case 'wave':
      projectArena(surface, pos, target);
      break;
    case 'sphere':
      projectSphere(surface, pos, target);
      break;
    case 'ellipsoid':
      projectEllipsoid(surface, pos, target);
      break;
    case 'cylinder':
      projectCylinder(surface, pos, target);
      break;
    case 'capsule':
      projectCapsule(surface, pos, target);
      break;
    case 'torus':
      projectTorus(surface, pos, target);
      break;
    case 'cube':
      projectCube(surface, pos, target);
      break;
    default:
      target.copy(pos);
      res.normal.set(0, 1, 0);
  }
  return res;
}

function projectArena(s, pos, target) {
  const p = _in.copy(pos);
  const res = s.result;
  let x = p.x;
  let z = p.z;
  if (x < -s.hx) {
    res.bounced = true;
    res.block.x -= 1;
    x = -s.hx;
  } else if (x > s.hx) {
    res.bounced = true;
    res.block.x += 1;
    x = s.hx;
  }
  if (z < -s.hz) {
    res.bounced = true;
    res.block.z -= 1;
    z = -s.hz;
  } else if (z > s.hz) {
    res.bounced = true;
    res.block.z += 1;
    z = s.hz;
  }
  if (res.bounced && res.block.lengthSq() > 0) res.block.normalize();
  const y = s.type === 'wave' ? waveHeight(x, z, s.time) : 0;
  target.set(x, y, z);
  if (s.type === 'wave') waveNormal(x, z, s.time, res.normal);
  else res.normal.set(0, 1, 0);
}

function waveNormal(x, z, t, out) {
  const e = 0.08;
  const hx = waveHeight(x + e, z, t) - waveHeight(x - e, z, t);
  const hz = waveHeight(x, z + e, t) - waveHeight(x, z - e, t);
  out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
}

function projectSphere(s, pos, target) {
  const p = _in.copy(pos);
  if (p.lengthSq() < 1e-8) p.set(s.R, 0, 0);
  target.copy(p).setLength(s.R);
  s.result.normal.copy(target).multiplyScalar(1 / s.R);
}

function projectEllipsoid(s, pos, target) {
  const p = _in.copy(pos);
  if (p.lengthSq() < 1e-8) p.set(s.rx, 0, 0);
  const k = Math.hypot(p.x / s.rx, p.y / s.ry, p.z / s.rz) || 1;
  target.set(p.x / k, p.y / k, p.z / k);
  s.result.normal.set(
    target.x / (s.rx * s.rx),
    target.y / (s.ry * s.ry),
    target.z / (s.rz * s.rz),
  ).normalize();
}

function projectCylinder(s, pos, target) {
  const p = _in.copy(pos);
  const res = s.result;
  let x = p.x;
  let y = p.y;
  let z = p.z;
  const rad = Math.hypot(x, z);
  if (rad < 1e-6) {
    x = s.R;
    z = 0;
  } else {
    const k = s.R / rad;
    x *= k;
    z *= k;
  }
  const half = s.H / 2;
  if (y > half) {
    y = half;
    res.bounced = true;
    res.block.set(0, 1, 0);
  } else if (y < -half) {
    y = -half;
    res.bounced = true;
    res.block.set(0, -1, 0);
  }
  target.set(x, y, z);
  res.normal.set(x / s.R, 0, z / s.R);
}

function projectCapsule(s, pos, target) {
  const p = _in.copy(pos);
  const half = s.H / 2;
  const cy = Math.max(-half, Math.min(half, p.y));
  let dx = p.x;
  let dy = p.y - cy;
  let dz = p.z;
  let len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) {
    dx = 1;
    dy = 0;
    dz = 0;
    len = 1;
  }
  dx /= len;
  dy /= len;
  dz /= len;
  target.set(dx * s.R, cy + dy * s.R, dz * s.R);
  s.result.normal.set(dx, dy, dz);
}

function projectTorus(s, pos, target) {
  const p = _in.copy(pos);
  const u = Math.atan2(p.z, p.x);
  const cx = Math.cos(u);
  const cz = Math.sin(u);
  const vx = p.x - s.R * cx;
  const vy = p.y;
  const vz = p.z - s.R * cz;
  let pr = vx * cx + vz * cz;
  let py = vy;
  let plen = Math.hypot(pr, py);
  if (plen < 1e-6) {
    pr = 1;
    py = 0;
    plen = 1;
  }
  pr /= plen;
  py /= plen;
  target.set((s.R + s.r * pr) * cx, s.r * py, (s.R + s.r * pr) * cz);
  s.result.normal.set(pr * cx, py, pr * cz).normalize();
}

function projectCube(s, pos, target) {
  target.copy(pos);
  const halves = [s.sx, s.sy, s.sz];
  const comps = ['x', 'y', 'z'];
  for (let iter = 0; iter < 8; iter += 1) {
    const overs = [
      Math.abs(target.x) - s.sx,
      Math.abs(target.y) - s.sy,
      Math.abs(target.z) - s.sz,
    ];
    let axis = 0;
    if (overs[1] > overs[axis]) axis = 1;
    if (overs[2] > overs[axis]) axis = 2;
    if (overs[axis] <= 1e-4) break;
    const excess = overs[axis];
    const sign = Math.sign(target[comps[axis]]) || 1;
    target[comps[axis]] = sign * halves[axis];
    const others = axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1];
    const sat = (i) => Math.abs(target[comps[i]]) / halves[i];
    const pick = sat(others[0]) >= sat(others[1]) ? others[0] : others[1];
    const s2 = Math.sign(target[comps[pick]]) || 1;
    target[comps[pick]] = s2 * (Math.abs(target[comps[pick]]) - excess);
  }
  target.x = Math.min(s.sx, Math.max(-s.sx, target.x));
  target.y = Math.min(s.sy, Math.max(-s.sy, target.y));
  target.z = Math.min(s.sz, Math.max(-s.sz, target.z));
  const dx = s.sx - Math.abs(target.x);
  const dy = s.sy - Math.abs(target.y);
  const dz = s.sz - Math.abs(target.z);
  if (dx > 1e-3 && dy > 1e-3 && dz > 1e-3) {
    if (dx <= dy && dx <= dz) target.x = (Math.sign(target.x) || 1) * s.sx;
    else if (dy <= dz) target.y = (Math.sign(target.y) || 1) * s.sy;
    else target.z = (Math.sign(target.z) || 1) * s.sz;
  }
  cubeNormal(target, s.sx, s.sy, s.sz, s.result.normal);
}

function cubeNormal(p, sx, sy, sz, out) {
  const ax = Math.abs(p.x) / sx;
  const ay = Math.abs(p.y) / sy;
  const az = Math.abs(p.z) / sz;
  if (ax >= ay && ax >= az) out.set(Math.sign(p.x) || 1, 0, 0);
  else if (ay >= az) out.set(0, Math.sign(p.y) || 1, 0);
  else out.set(0, 0, Math.sign(p.z) || 1);
}

export function transportVector(fromN, toN, vec) {
  if (fromN.dot(toN) < 0.9999) {
    _q.setFromUnitVectors(fromN, toN);
    vec.applyQuaternion(_q);
  }
  vec.projectOnPlane(toN);
  if (vec.lengthSq() < 1e-10) {
    _axis.crossVectors(toN, _up);
    if (_axis.lengthSq() < 1e-8) _axis.set(1, 0, 0).cross(toN);
    vec.copy(_axis);
  }
  vec.normalize();
  return vec;
}

export function tangentBasis(normal, screenUp, rightOut) {
  rightOut.crossVectors(screenUp, normal);
  if (rightOut.lengthSq() < 1e-8) {
    _axis.set(1, 0, 0);
    if (Math.abs(normal.x) > 0.9) _axis.set(0, 0, 1);
    rightOut.crossVectors(_axis, normal);
  }
  rightOut.normalize();
  return rightOut;
}

export function initialScreenUp(normal, out) {
  out.set(0, 0, -1).projectOnPlane(normal);
  if (out.lengthSq() < 1e-6) out.set(1, 0, 0).projectOnPlane(normal);
  return out.normalize();
}

/**
 * Slide `pos` along `heading` and keep both on the surface.
 * bounce: 'reflect' | 'reverse' | 'slide'
 */
export function moveOnSurface(surface, pos, heading, speed, dt, bounce = 'reflect') {
  projectPoint(surface, pos, pos);
  _n0.copy(surface.result.normal);
  heading.projectOnPlane(_n0);
  if (heading.lengthSq() < 1e-10) {
    heading.crossVectors(_n0, _up);
    if (heading.lengthSq() < 1e-8) heading.set(1, 0, 0);
  }
  heading.normalize();
  if (!(speed > 0) || !(dt > 0)) {
    transportVector(_n0, surface.result.normal, heading);
    return false;
  }
  _attempt.copy(pos).addScaledVector(heading, speed * dt);
  projectPoint(surface, _attempt, pos);
  const bounced = surface.result.bounced;
  if (bounced) {
    const block = surface.result.block;
    if (bounce === 'reverse') heading.negate();
    else if (bounce === 'slide') {
      const d = heading.dot(block);
      if (d > 0) heading.addScaledVector(block, -d);
    } else heading.reflect(block);
  }
  transportVector(_n0, surface.result.normal, heading);
  return bounced;
}

export function randomSurfacePoint(surface, target, rng = Math.random) {
  const type = surface.type;
  if (type === 'arena' || type === 'wave') {
    target.set((rng() * 2 - 1) * surface.hx * 0.92, 0, (rng() * 2 - 1) * surface.hz * 0.92);
  } else if (type === 'cylinder') {
    const a = rng() * Math.PI * 2;
    const y = (rng() * 2 - 1) * surface.H * 0.46;
    target.set(Math.cos(a) * surface.R, y, Math.sin(a) * surface.R);
  } else if (type === 'cube') {
    const face = Math.floor(rng() * 6);
    const a = rng() * 2 - 1;
    const b = rng() * 2 - 1;
    const { sx, sy, sz } = surface;
    if (face === 0) target.set(sx, a * sy, b * sz);
    else if (face === 1) target.set(-sx, a * sy, b * sz);
    else if (face === 2) target.set(a * sx, sy, b * sz);
    else if (face === 3) target.set(a * sx, -sy, b * sz);
    else if (face === 4) target.set(a * sx, b * sy, sz);
    else target.set(a * sx, b * sy, -sz);
  } else {
    target.set(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1);
    if (target.lengthSq() < 1e-4) target.set(1, 0, 0);
  }
  projectPoint(surface, target, target);
  return target;
}

export function buildSurfaceGeometry(surface) {
  if (surface.type === 'cube') {
    const geo = new THREE.BoxGeometry(surface.sx * 2, surface.sy * 2, surface.sz * 2, 18, 14, 18);
    geo.userData.kind = 'cube';
    return geo;
  }
  const spec = parametric(surface);
  const geo = gridGeometry(spec.nu, spec.nv, spec.sample);
  if (spec.wrapU) weldSeamNormals(geo, spec.nu, spec.nv);
  geo.userData.kind = surface.type;
  geo.userData.spec = spec;
  return geo;
}

export function updateSurfaceGeometry(surface, geometry) {
  if (!geometry || geometry.userData.kind === 'cube') return;
  if (surface.type !== 'arena' && surface.type !== 'wave') return;
  const pos = geometry.attributes.position;
  const spec = geometry.userData.spec;
  const tmp = _in;
  for (let i = 0; i < pos.count; i += 1) {
    const u = geometry.attributes.uv.getX(i);
    const v = geometry.attributes.uv.getY(i);
    spec.sample(u, v, tmp);
    pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function parametric(surface) {
  const tmp = new THREE.Vector3();
  switch (surface.type) {
    case 'arena':
    case 'wave':
      return {
        nu: 72,
        nv: 48,
        sample(u, v, out) {
          const x = (u * 2 - 1) * surface.hx;
          const z = (v * 2 - 1) * surface.hz;
          const y = surface.type === 'wave' ? waveHeight(x, z, surface.time) : 0;
          out.set(x, y, z);
        },
      };
    case 'sphere':
      return {
        nu: 48,
        nv: 32,
        wrapU: true,
        sample(u, v, out) {
          const theta = u * Math.PI * 2;
          const phi = v * Math.PI;
          const sp = Math.sin(phi);
          out.set(
            surface.R * sp * Math.cos(theta),
            surface.R * Math.cos(phi),
            surface.R * sp * Math.sin(theta),
          );
        },
      };
    case 'ellipsoid':
      return {
        nu: 48,
        nv: 32,
        wrapU: true,
        sample(u, v, out) {
          const theta = u * Math.PI * 2;
          const phi = v * Math.PI;
          const sp = Math.sin(phi);
          out.set(
            surface.rx * sp * Math.cos(theta),
            surface.ry * Math.cos(phi),
            surface.rz * sp * Math.sin(theta),
          );
        },
      };
    case 'cylinder':
      return {
        nu: 48,
        nv: 24,
        wrapU: true,
        sample(u, v, out) {
          const theta = u * Math.PI * 2;
          const y = (v * 2 - 1) * (surface.H / 2);
          out.set(Math.cos(theta) * surface.R, y, Math.sin(theta) * surface.R);
        },
      };
    case 'capsule':
      return {
        nu: 40,
        nv: 32,
        wrapU: true,
        sample(u, v, out) {
          const theta = u * Math.PI * 2;
          const half = surface.H / 2;
          const arc = Math.PI * surface.R / 2;
          const total = surface.H + arc * 2;
          const s = v * total;
          let y = 0;
          let rad = surface.R;
          if (s < arc) {
            const phi = s / surface.R;
            y = -half - Math.sin(phi) * surface.R;
            rad = Math.cos(phi) * surface.R;
          } else if (s > arc + surface.H) {
            const phi = (s - arc - surface.H) / surface.R;
            y = half + Math.sin(phi) * surface.R;
            rad = Math.cos(phi) * surface.R;
          } else {
            y = -half + (s - arc);
            rad = surface.R;
          }
          out.set(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
        },
      };
    case 'torus':
      return {
        nu: 56,
        nv: 24,
        wrapU: true,
        sample(u, v, out) {
          const a = u * Math.PI * 2;
          const b = v * Math.PI * 2;
          const rad = surface.R + surface.r * Math.cos(b);
          out.set(rad * Math.cos(a), surface.r * Math.sin(b), rad * Math.sin(a));
        },
      };
    default:
      return {
        nu: 2,
        nv: 2,
        sample(_u, _v, out) { out.copy(tmp.set(0, 0, 0)); },
      };
  }
}

function gridGeometry(nu, nv, sample) {
  const positions = new Float32Array((nu + 1) * (nv + 1) * 3);
  const uvs = new Float32Array((nu + 1) * (nv + 1) * 2);
  const indices = [];
  const tmp = new THREE.Vector3();
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const u = i / nu;
      const v = j / nv;
      sample(u, v, tmp);
      const idx = j * (nu + 1) + i;
      positions[idx * 3] = tmp.x;
      positions[idx * 3 + 1] = tmp.y;
      positions[idx * 3 + 2] = tmp.z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = j * (nu + 1) + i;
      const b = a + 1;
      const c = a + (nu + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function weldSeamNormals(geo, nu, nv) {
  const n = geo.attributes.normal;
  for (let j = 0; j <= nv; j += 1) {
    const a = j * (nu + 1);
    const b = a + nu;
    const nx = (n.getX(a) + n.getX(b)) * 0.5;
    const ny = (n.getY(a) + n.getY(b)) * 0.5;
    const nz = (n.getZ(a) + n.getZ(b)) * 0.5;
    n.setXYZ(a, nx, ny, nz);
    n.setXYZ(b, nx, ny, nz);
  }
  n.needsUpdate = true;
}

export const SURFACE_LABELS = {
  arena: '平面',
  wave: '波动',
  sphere: '球面',
  ellipsoid: '椭球',
  cylinder: '圆柱',
  capsule: '胶囊',
  torus: '环面',
  cube: '立方',
};
