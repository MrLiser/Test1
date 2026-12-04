import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSurface, moveOnSurface, projectPoint, buildSurfaceGeometry } from './surface.js';

function onSurfaceError(surface, pos) {
  const copy = pos.clone();
  projectPoint(surface, copy, copy);
  return pos.distanceTo(copy);
}

function walk(spec, seconds = 6) {
  const surface = createSurface(spec);
  const pos = new THREE.Vector3();
  const heading = new THREE.Vector3();
  surface.randomPoint = undefined;
  const { randomSurfacePoint } = awaitImport();
  randomSurfacePoint(surface, pos);
  projectPoint(surface, pos, pos);
  heading.crossVectors(surface.result.normal, new THREE.Vector3(0, 1, 0.2)).normalize();
  if (heading.lengthSq() < 1e-6) heading.set(1, 0, 0);
  let yaw = 0.7;
  for (let i = 0; i < seconds * 60; i += 1) {
    yaw += Math.sin(i * 0.05) * 0.02;
    const n = surface.result.normal;
    const q = new THREE.Quaternion().setFromAxisAngle(n, yaw * (1 / 60));
    heading.applyQuaternion(q);
    moveOnSurface(surface, pos, heading, 7.5, 1 / 60);
    const err = onSurfaceError(surface, pos);
    assert.ok(err < 2e-3, `${spec.type} left the surface by ${err}`);
    const nd = Math.abs(heading.dot(surface.result.normal));
    assert.ok(nd < 2e-3, `${spec.type} heading not tangent ${nd}`);
    assert.ok(Number.isFinite(pos.x + pos.y + pos.z), `${spec.type} non-finite position`);
  }
  return pos;
}

function awaitImport() {
  return { randomSurfacePoint: null };
}

const { randomSurfacePoint } = await import('./surface.js');

function walkReal(spec, seconds = 5) {
  const surface = createSurface(spec);
  const pos = new THREE.Vector3();
  const heading = new THREE.Vector3();
  randomSurfacePoint(surface, pos);
  heading.crossVectors(surface.result.normal, new THREE.Vector3(0.2, 1, 0.1));
  if (heading.lengthSq() < 1e-6) heading.set(1, 0, 0);
  heading.normalize();
  for (let i = 0; i < seconds * 60; i += 1) {
    const n = surface.result.normal.clone();
    heading.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(n, Math.sin(i * 0.07) * 0.04));
    moveOnSurface(surface, pos, heading, 8, 1 / 60, 'reflect');
    const err = onSurfaceError(surface, pos);
    assert.ok(err < 2e-3, `${spec.type} left the surface by ${err}`);
    assert.ok(Math.abs(heading.dot(surface.result.normal)) < 3e-3, `${spec.type} heading drifted`);
    assert.ok(pos.lengthSq() > 1e-6, `${spec.type} collapsed to origin`);
  }
  const geo = buildSurfaceGeometry(surface);
  const attr = geo.attributes.position;
  const sample = new THREE.Vector3();
  for (let i = 0; i < attr.count; i += 40) {
    sample.fromBufferAttribute(attr, i);
    const err = onSurfaceError(surface, sample);
    assert.ok(err < 0.08, `${spec.type} mesh vertex off surface ${err}`);
  }
  geo.dispose();
}

const specs = [
  { type: 'arena' },
  { type: 'wave' },
  { type: 'sphere', R: 8.5 },
  { type: 'ellipsoid' },
  { type: 'cylinder', R: 6, H: 16 },
  { type: 'capsule', R: 4.2, H: 10 },
  { type: 'torus', R: 8, r: 2.7 },
  { type: 'cube', sx: 7, sy: 5, sz: 7 },
];

for (const spec of specs) walkReal(spec);

{
  const surface = createSurface({ type: 'cube', sx: 4, sy: 4, sz: 4 });
  const pos = new THREE.Vector3(0, 4, 0);
  const heading = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < 180; i += 1) moveOnSurface(surface, pos, heading, 4, 1 / 60);
  assert.ok(Math.abs(Math.abs(pos.x) - 4) < 0.2, `expected to reach +X face, got ${pos.toArray()}`);
  assert.ok(pos.y < 3.2, `expected to fold down the side, y=${pos.y}`);
  assert.ok(surface.result.normal.x > 0.5, `normal should face +X, ${surface.result.normal.toArray()}`);
}

{
  const surface = createSurface({ type: 'sphere', R: 9 });
  const pos = new THREE.Vector3(9, 0, 0);
  const heading = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 300; i += 1) moveOnSurface(surface, pos, heading, 9, 1 / 60);
  assert.ok(Math.abs(pos.length() - 9) < 1e-3, `sphere radius ${pos.length()}`);
}

{
  const surface = createSurface({ type: 'arena', hx: 5, hz: 4 });
  const pos = new THREE.Vector3(4.9, 0, 0);
  const heading = new THREE.Vector3(1, 0, 0);
  moveOnSurface(surface, pos, heading, 6, 0.05, 'reflect');
  assert.ok(Math.abs(pos.x) <= 5.001, `arena escaped ${pos.x}`);
  assert.ok(heading.x < 0, `arena should have bounced heading back, x=${heading.x}`);
}

console.log('surface tests passed');
