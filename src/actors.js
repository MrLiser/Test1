import * as THREE from 'three';

const _to = new THREE.Vector3();
const _avoid = new THREE.Vector3();
const _side = new THREE.Vector3();

export function updateEnemy(game, e, dt) {
  e.age += dt;
  if (e.hit > 0) e.hit -= dt;
  const kind = e.type;
  if (kind === 'wanderer' || kind === 'painter' || kind === 'relic') wander(game, e, dt);
  else if (kind === 'duck') duck(game, e, dt);
  else if (kind === 'rocket') rocket(game, e, dt);
  else if (kind === 'neutron') game.move(e, dt, 'reflect');
  else if (kind === 'gear') gear(game, e, dt);
  else if (kind === 'grunt') grunt(game, e, dt);
  else if (kind === 'mayfly' || kind === 'proton') skidSeek(game, e, dt, kind === 'proton' ? 2.1 : 2.4);
  else if (kind === 'weaver') weaver(game, e, dt);
  else if (kind === 'spinner') spinner(game, e, dt);
  else if (kind === 'snake') snake(game, e, dt);
  else if (kind === 'repulsor' || kind === 'bossRhino') charger(game, e, dt);
  else if (kind === 'ufo' || kind === 'nufo') streaker(game, e, dt);
  else if (kind === 'gate' || kind === 'goldgate') gate(game, e, dt);
  else if (kind === 'well' || kind === 'bossGravity') well(game, e, dt);
  else if (kind === 'miner') miner(game, e, dt);
  else if (kind === 'mine') mine(game, e, dt);
  else if (kind === 'turret') turret(game, e, dt);
  else if (kind === 'bossGate') bossGate(game, e, dt);
  else if (kind === 'bossSpinner') bossSpinner(game, e, dt);
  else if (kind === 'bossCore') bossCore(game, e, dt);
  else game.move(e, dt, 'reflect');

  if (kind === 'painter' && e.alive && e.age - (e.mark || 0) > 0.32) {
    e.mark = e.age;
    game.paintAt(e.pos, 1);
  }
  if (kind === 'gear') e.mesh && (e.mesh.userData.spin = 2 + e.fed * 3);
}

function playerPos(game, e) {
  const p = game.nearestPlayer(e.pos);
  return p ? p.pos : e.pos;
}

function wander(game, e, dt) {
  e.cd -= dt;
  if (e.cd <= 0) {
    e.cd = 0.75 + Math.random() * 0.45;
    game.yaw(e, (Math.random() - 0.5) * 1.2);
  }
  game.move(e, dt, 'reflect');
}

function duck(game, e, dt) {
  e.cd -= dt;
  if (e.cd <= 0) {
    e.cd = 1;
    game.cardinalToward(e, playerPos(game, e));
    if (Math.random() < 0.28) game.yaw(e, Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
  }
  const keep = e.speed;
  e.speed = 1;
  game.move(e, dt, 'reflect');
  e.speed = keep;
}

function rocket(game, e, dt) {
  const keep = e.speed;
  if (e.stun > 0) {
    e.stun -= dt;
    e.speed = 0;
    game.move(e, dt, 'reverse');
    e.speed = keep;
    return;
  }
  const bounced = game.move(e, dt, 'reverse');
  if (bounced) e.stun = 0.26;
  if (game.time - (e.trailT || 0) > 0.045) {
    e.trailT = game.time;
    game.burst(e.pos, 0xff8a1e, 1, 0.4);
  }
}

function gear(game, e, dt) {
  const g = game.nearestGeom(e.pos, 26);
  if (g) game.seek(e, g.pos, 4, dt);
  else {
    e.cd -= dt;
    if (e.cd <= 0) {
      e.cd = 0.8;
      game.yaw(e, (Math.random() - 0.5) * 1.4);
    }
  }
  e.speed = Math.min(8.5, 2.15 + e.fed * 0.8);
  game.move(e, dt, 'reflect');
}

function grunt(game, e, dt) {
  e.speed = Math.min(20, 4 + e.age * 0.133);
  game.seek(e, playerPos(game, e), 7, dt);
  game.move(e, dt, 'reflect');
}

function skidSeek(game, e, dt, turn) {
  game.seek(e, playerPos(game, e), turn, dt);
  game.yaw(e, Math.sin(e.age * 5 + e.phase) * dt * 1.4);
  game.move(e, dt, 'reflect');
}

function bulletAvoid(game, e, radius) {
  _avoid.set(0, 0, 0);
  const r2 = radius * radius;
  for (let i = 0; i < game.bullets.length; i += 1) {
    const b = game.bullets[i];
    if (!b.alive || !b.friendly) continue;
    const dx = e.pos.x - b.pos.x;
    const dy = e.pos.y - b.pos.y;
    const dz = e.pos.z - b.pos.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2 || d2 < 1e-6) continue;
    const d = Math.sqrt(d2);
    const w = (1 - d / radius) / d;
    _avoid.x += dx * w;
    _avoid.y += dy * w;
    _avoid.z += dz * w;
  }
  _avoid.projectOnPlane(e.normal);
  return _avoid;
}

function weaver(game, e, dt) {
  const avoid = bulletAvoid(game, e, 2.5);
  _to.copy(playerPos(game, e)).sub(e.pos).projectOnPlane(e.normal);
  if (_to.lengthSq() > 1e-6) _to.normalize();
  _to.addScaledVector(avoid, 1.6);
  if (_to.lengthSq() > 1e-6) {
    _to.normalize();
    e.heading.lerp(_to, 1 - Math.exp(-2.6 * dt));
    e.heading.projectOnPlane(e.normal).normalize();
  }
  const straight = Math.max(0, e.heading.dot(_to));
  e.speed = 6.2 + straight * 3.6;
  game.move(e, dt, 'reflect');
}

function spinner(game, e, dt) {
  game.seek(e, playerPos(game, e), e.child ? 3.2 : 2.5, dt);
  e.speed = e.child ? 8 : Math.min(11, 8.2 + e.age * 0.08);
  game.move(e, dt, 'reflect');
}

function snake(game, e, dt) {
  _to.copy(playerPos(game, e)).sub(e.pos).projectOnPlane(e.normal);
  if (_to.lengthSq() > 1e-6) _to.normalize();
  _side.crossVectors(e.normal, _to);
  _to.addScaledVector(_side, Math.sin(e.age * 3.1 + e.phase) * 0.85);
  if (_to.lengthSq() > 1e-6) {
    _to.normalize();
    e.heading.lerp(_to, 1 - Math.exp(-2.2 * dt));
    e.heading.projectOnPlane(e.normal).normalize();
  }
  if (e.coil > 0) e.coil -= dt;
  const keep = e.speed;
  e.speed = keep * (e.coil > 0 ? 0.35 : 1);
  const bounced = game.move(e, dt, 'slide');
  e.speed = keep;
  if (bounced) e.coil = 0.45;
  followSnake(game, e);
}

function followSnake(game, e) {
  const n = e.segCount || 0;
  if (!n) return;
  const spacing = 0.56;
  e.segments[0].pos.copy(e.pos);
  e.segments[0].normal.copy(e.normal);
  for (let i = 1; i < n; i += 1) {
    const prev = e.segments[i - 1];
    const cur = e.segments[i];
    _to.copy(cur.pos).sub(prev.pos);
    const len = _to.length();
    if (len < 1e-4) _to.copy(e.heading).multiplyScalar(-1);
    else _to.multiplyScalar(1 / len);
    cur.pos.copy(prev.pos).addScaledVector(_to, spacing);
    game.project(cur.pos, cur.pos);
    cur.normal.copy(game.surface.result.normal);
  }
}

function charger(game, e, dt) {
  const boss = e.type === 'bossRhino';
  if (!e.mode) e.mode = 'aim';
  e.cd -= dt;
  if (e.slowT > 0) e.slowT -= dt;
  if (e.mode === 'aim') {
    e.speed = 0;
    game.seek(e, playerPos(game, e), 10, dt);
    game.move(e, dt, 'reflect');
    if (e.cd <= 0) {
      e.mode = 'charge';
      e.cd = boss ? 0.5 : 0.4;
    }
  } else if (e.mode === 'charge') {
    e.speed = (boss ? 24 : 34) * (e.slowT > 0 ? 0.35 : 1);
    const bounced = game.move(e, dt, 'reflect');
    if (e.cd <= 0 || bounced) {
      e.mode = 'glide';
      e.cd = boss ? 1.15 : 1.25;
    }
  } else {
    e.speed = 2.4;
    game.move(e, dt, 'reflect');
    if (e.cd <= 0) {
      e.mode = 'aim';
      e.cd = 0.32;
    }
  }
  if (boss && e.age - (e.mark || 0) > 7) {
    e.mark = e.age;
    game.trySpawn('repulsor', { cap: 3, minDist: 3 });
  }
}

function streaker(game, e, dt) {
  if (!e.locked) {
    _to.copy(playerPos(game, e)).sub(e.pos).projectOnPlane(e.normal);
    if (_to.lengthSq() > 1e-6) e.heading.copy(_to.normalize());
    e.locked = true;
  }
  const bounced = game.move(e, dt, 'slide');
  const limit = e.type === 'ufo' ? 2.6 : 3.4;
  if (bounced || e.age > limit) game.killEnemy(e, { silent: true });
}

function gate(game, e, dt) {
  game.yaw(e, dt * (e.type === 'goldgate' ? 0.9 : 0.55));
  game.move(e, dt, 'slide');
  if (e.type === 'goldgate' && e.age > 7) game.killEnemy(e, { silent: true });
}

function well(game, e, dt) {
  if (e.type === 'bossGravity') e.active = true;
  if (!e.active) {
    game.seek(e, playerPos(game, e), 2, dt);
    game.move(e, dt, 'slide');
  } else {
    e.speed = 0.45;
    game.yaw(e, Math.sin(e.age) * dt);
    game.move(e, dt, 'slide');
  }
  if (e.type === 'bossGravity' && e.age - (e.mark || 0) > 2.6) {
    e.mark = e.age;
    game.trySpawn('proton', { cap: 10, minDist: 2 });
    if (Math.random() < 0.5) game.trySpawn('proton', { cap: 10, minDist: 2 });
  }
}

function miner(game, e, dt) {
  e.cd -= dt;
  if (e.cd <= 0) {
    e.cd = 0.9;
    game.yaw(e, (Math.random() - 0.5) * 1.8);
  }
  game.move(e, dt, 'reflect');
  if (e.age - (e.mark || 0) > 2.15) {
    e.mark = e.age;
    const mine = game.trySpawn('mine', { pos: e.pos.clone(), cap: 18, minDist: 0 });
    if (mine) mine.arm = 0.45;
  }
}

function mine(game, e, dt) {
  if (e.arm > 0) e.arm -= dt;
  game.project(e.pos, e.pos);
  e.normal.copy(game.surface.result.normal);
}

function turret(game, e, dt) {
  e.duration -= dt;
  if (e.duration <= 0) {
    game.killEnemy(e, { silent: true });
    return;
  }
  game.project(e.pos, e.pos);
  e.normal.copy(game.surface.result.normal);
  e.cd -= dt;
  const target = game.nearestEnemy(e.pos, (o) => o.hurts && o !== e);
  if (!target) return;
  game.seek(e, target.pos, 8, dt);
  if (e.cd <= 0) {
    e.cd = 0.16;
    game.spawnBullet({
      pos: e.pos,
      normal: e.normal,
      heading: e.heading,
      speed: 30,
      life: 0.7,
      radius: 0.16,
      damage: 1,
      color: 0xbff7ff,
      friendly: true,
      owner: e.owner,
    });
  }
}

function bossGate(game, e, dt) {
  game.seek(e, playerPos(game, e), 1.6, dt);
  e.speed = 2.3;
  game.move(e, dt, 'reflect');
  if (e.age - (e.mark || 0) > 3.1) {
    e.mark = e.age;
    game.radial(e.pos, e.normal, 11, 8, 0xff8a1e);
  }
  if (e.age - (e.mark2 || 0) > 5.4) {
    e.mark2 = e.age;
    game.trySpawn('gate', { cap: 3, minDist: 2 });
  }
}

function bossSpinner(game, e, dt) {
  game.seek(e, playerPos(game, e), 2.2, dt);
  e.speed = 5.2;
  game.move(e, dt, 'reflect');
  const stage = e.hp < e.maxHp * 0.33 ? 2 : e.hp < e.maxHp * 0.66 ? 1 : 0;
  if (stage > (e.splitStage || 0)) {
    e.splitStage = stage;
    for (let i = 0; i < 2; i += 1) game.trySpawn('spinner', { cap: 12, minDist: 1 });
  }
}

function bossCore(game, e, dt) {
  const phase = e.hp < 70 ? 3 : e.hp < 140 ? 2 : 1;
  e.phase = phase;
  e.active = phase === 2;
  if (phase === 1) {
    game.seek(e, playerPos(game, e), 2, dt);
    e.speed = 3.5;
    game.move(e, dt, 'reflect');
    if (e.age - (e.mark || 0) > 2.8) {
      e.mark = e.age;
      game.radial(e.pos, e.normal, 12, 9, 0xfff1c2);
    }
    if (e.age - (e.mark2 || 0) > 3.6) {
      e.mark2 = e.age;
      game.trySpawn('weaver', { cap: 8, minDist: 3 });
    }
  } else if (phase === 2) {
    e.speed = 0.7;
    game.yaw(e, dt * 0.4);
    game.move(e, dt, 'slide');
    if (e.age - (e.mark || 0) > 2.2) {
      e.mark = e.age;
      game.trySpawn('proton', { cap: 12, minDist: 2 });
    }
  } else {
    game.seek(e, playerPos(game, e), 3.4, dt);
    e.speed = 7.1;
    game.move(e, dt, 'reflect');
    if (e.age - (e.mark || 0) > 2) {
      e.mark = e.age;
      game.radial(e.pos, e.normal, 8, 12, 0xff5a6a);
    }
    if (e.age - (e.mark2 || 0) > 5) {
      e.mark2 = e.age;
      game.trySpawn('ufo', { cap: 2, minDist: 4 });
    }
  }
  if (e.mesh?.userData?.ring) {
    const color = phase === 2 ? 0xff7a18 : phase === 3 ? 0xff3355 : 0x49f0ff;
    e.mesh.children[0].material.color.setHex(phase === 3 ? 0xff8d8d : 0xfff1c2);
    e.mesh.userData.ring.material.color.setHex(color);
  }
}

export function runScript(game, name, dt) {
  if (name === 'deadline') deadline(game, dt);
  else if (name === 'waves') waves(game, dt);
  else if (name === 'pacifism') pacifism(game, dt);
  else if (name === 'rainbow') rainbow(game, dt);
}

function deadline(game, dt) {
  const ramp = game.level.ramp || 1;
  game.spawnAcc += dt * ramp;
  const t = game.time * ramp;
  const every = Math.max(0.3, 0.92 - t * 0.009);
  if (game.spawnAcc < every) return;
  game.spawnAcc = 0;
  const table = tableFor(t);
  const type = table[(Math.random() * table.length) | 0];
  game.trySpawn(type, { cap: 46, minDist: 5.2 });
  if (t > 22 && Math.random() < 0.4) {
    game.trySpawn(table[(Math.random() * table.length) | 0], { cap: 46, minDist: 5.2 });
  }
}

function tableFor(t) {
  if (t < 12) return ['wanderer', 'duck', 'mayfly'];
  if (t < 24) return ['grunt', 'mayfly', 'wanderer', 'rocket'];
  if (t < 40) return ['grunt', 'weaver', 'neutron', 'rocket', 'gear'];
  if (t < 58) return ['weaver', 'spinner', 'snake', 'neutron', 'repulsor'];
  return ['spinner', 'repulsor', 'proton', 'snake', 'ufo'];
}

function waves(game) {
  const st = game.scriptState;
  if (!st.ready) {
    st.ready = true;
    st.wave = 1;
    st.pause = 0;
    burstWave(game, 1);
  }
  const alive = game.enemies.some((e) => e.alive && e.hurts && e.type !== 'mine');
  if (!alive) {
    st.pause += game.lastDt;
    if (st.pause > 1.1) {
      st.wave += 1;
      st.pause = 0;
      if (st.wave > 8) game.endRun('win');
      else burstWave(game, st.wave);
    }
  } else st.pause = 0;
  game.waveLabel = Math.min(8, st.wave || 1);
}

function burstWave(game, n) {
  const types = ['wanderer', 'grunt', 'mayfly', 'rocket', 'weaver', 'spinner', 'snake', 'neutron'];
  const type = types[Math.min(types.length - 1, n - 1)];
  const count = 7 + n * 2;
  for (let i = 0; i < count; i += 1) {
    const pick = i % 6 === 0 && n > 2 ? 'rocket' : type;
    game.trySpawn(pick, { cap: 70, minDist: 4.2 });
  }
}

function pacifism(game, dt) {
  game.spawnAcc += dt;
  if (game.spawnAcc < 2.1) return;
  game.spawnAcc = 0;
  game.trySpawn(Math.random() < 0.18 ? 'goldgate' : 'gate', { cap: 4, minDist: 3 });
  game.trySpawn(Math.random() < 0.5 ? 'wanderer' : 'duck', { cap: 14, minDist: 4 });
  if (game.time > 16) game.trySpawn('grunt', { cap: 8, minDist: 4 });
  if (game.time > 32) game.trySpawn('mayfly', { cap: 16, minDist: 3 });
}

function rainbow(game, dt) {
  game.spawnAcc += dt;
  if (game.spawnAcc >= 1.25) {
    game.spawnAcc = 0;
    game.trySpawn('painter', { cap: 9, minDist: 4 });
    if (Math.random() < 0.55) game.trySpawn('grunt', { cap: 8, minDist: 4 });
  }
  if (game.paintRatio() >= 0.82) game.endRun('lose');
}
