import * as THREE from 'three';

const geos = {
  box: new THREE.BoxGeometry(0.46, 0.16, 0.46),
  thin: new THREE.BoxGeometry(0.42, 0.07, 0.12),
  octa: new THREE.OctahedronGeometry(0.42, 0),
  octaS: new THREE.OctahedronGeometry(0.26, 0),
  tetra: new THREE.TetrahedronGeometry(0.28, 0),
  cone: new THREE.ConeGeometry(0.22, 0.62, 5),
  sphere: new THREE.SphereGeometry(0.36, 10, 8),
  sphereS: new THREE.SphereGeometry(0.22, 8, 6),
  torus: new THREE.TorusGeometry(0.34, 0.07, 6, 14),
  cyl: new THREE.CylinderGeometry(0.08, 0.08, 1, 6),
  disc: new THREE.CylinderGeometry(0.46, 0.46, 0.12, 12),
  gear: new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10),
};

function mat(color) {
  return new THREE.MeshBasicMaterial({ color });
}

function spin(group, speed) {
  group.userData.spin = speed;
  return group;
}

export function makeShip() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.62);
  shape.lineTo(0.42, -0.28);
  shape.lineTo(0.16, -0.1);
  shape.lineTo(0.24, -0.48);
  shape.lineTo(-0.24, -0.48);
  shape.lineTo(-0.16, -0.1);
  shape.lineTo(-0.42, -0.28);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.05, 0);
  const body = new THREE.Mesh(geo, mat(0xd9ffff));
  g.add(body);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mat(0x49f0ff));
  core.position.z = 0.05;
  g.add(core);
  g.userData.spin = 0;
  g.scale.setScalar(1.25);
  return g;
}

export function makeDroneMesh(kind) {
  const color = {
    attack: 0xff5a6a,
    collect: 0x49ff86,
    ram: 0xffb03a,
    snipe: 0xc8e4ff,
    defend: 0x8d7dff,
    sweep: 0xff7ad9,
  }[kind] || 0xffffff;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mat(color));
  g.add(body);
  g.userData.spin = kind === 'sweep' ? 0 : 2;
  return g;
}

export function makeUnit(type) {
  const g = new THREE.Group();
  const add = (mesh) => {
    g.add(mesh);
    return mesh;
  };
  switch (type) {
    case 'wanderer': {
      const m = mat(0xb14bff);
      for (let i = 0; i < 3; i += 1) {
        const blade = add(new THREE.Mesh(geos.thin, m));
        blade.rotation.y = (i / 3) * Math.PI * 2;
      }
      return spin(g, 5);
    }
    case 'duck':
      add(new THREE.Mesh(geos.box, mat(0xff4f9a)));
      return g;
    case 'rocket': {
      const c = add(new THREE.Mesh(geos.cone, mat(0xff8a1e)));
      c.rotation.x = Math.PI / 2;
      return g;
    }
    case 'neutron': {
      add(new THREE.Mesh(geos.octa, mat(0x4dfff2)));
      const ring = add(new THREE.Mesh(geos.torus, mat(0x9ffff2)));
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(0.7);
      return spin(g, 3);
    }
    case 'gear': {
      add(new THREE.Mesh(geos.gear, mat(0xffd23a))).rotation.x = Math.PI / 2;
      const m = mat(0xffe98a);
      for (let i = 0; i < 6; i += 1) {
        const peg = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.16), m));
        const a = (i / 6) * Math.PI * 2;
        peg.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
      }
      return spin(g, 2);
    }
    case 'grunt':
      add(new THREE.Mesh(geos.octa, mat(0x3d7dff)));
      return g;
    case 'mayfly':
      add(new THREE.Mesh(geos.tetra, mat(0xff5b7a))).scale.setScalar(0.75);
      return spin(g, 6);
    case 'weaver':
      add(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.48), mat(0x3dff8a)));
      return g;
    case 'spinner':
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), mat(0xff3d8a)));
      return spin(g, 3.5);
    case 'snake': {
      g.userData.kind = 'snake';
      g.userData.segments = [];
      for (let i = 0; i < 14; i += 1) {
        const mesh = new THREE.Mesh(i === 0 ? geos.octa : geos.sphereS, mat(i === 0 ? 0x3d7dff : 0x49e0ff));
        mesh.visible = false;
        g.add(mesh);
        g.userData.segments.push(mesh);
      }
      return g;
    }
    case 'repulsor':
    case 'bossRhino': {
      const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 6), mat(type === 'bossRhino' ? 0xff4d00 : 0xff6a00)));
      cone.rotation.x = Math.PI / 2;
      const tail = add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat(0x3d7dff)));
      tail.position.z = -0.48;
      if (type === 'bossRhino') g.scale.setScalar(1.7);
      return g;
    }
    case 'proton':
      add(new THREE.Mesh(geos.tetra, mat(0xd56bff)));
      return spin(g, 8);
    case 'ufo': {
      add(new THREE.Mesh(geos.disc, mat(0xf4f7ff)));
      const dome = add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xff4ad8)));
      dome.position.y = 0.02;
      return g;
    }
    case 'nufo':
      add(new THREE.Mesh(geos.disc, mat(0xff3355))).scale.setScalar(0.7);
      return g;
    case 'gate':
    case 'goldgate': {
      g.userData.kind = 'gate';
      const color = type === 'goldgate' ? 0xffe14a : 0xff9a1a;
      const left = add(new THREE.Mesh(geos.sphereS, mat(color)));
      const right = add(new THREE.Mesh(geos.sphereS, mat(color)));
      const beam = add(new THREE.Mesh(geos.cyl, mat(0xbfefff)));
      left.name = 'left';
      right.name = 'right';
      beam.name = 'beam';
      g.userData.parts = { left, right, beam };
      return g;
    }
    case 'well':
    case 'bossGravity': {
      add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), mat(0x07010a)));
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 6, 24), mat(0xff7a18)));
      ring.rotation.x = Math.PI / 2;
      g.userData.ring = ring;
      if (type === 'bossGravity') g.scale.setScalar(1.45);
      return spin(g, 1.4);
    }
    case 'miner':
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.36), mat(0xd5d0c0)));
      return g;
    case 'mine':
      add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(0xff4455)));
      return spin(g, 4);
    case 'painter':
      add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), mat(0xff4ad8)));
      return spin(g, 2);
    case 'relic':
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mat(0xf2fbff)));
      return spin(g, 4);
    case 'turret': {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.28, 6), mat(0x9fffff)));
      const barrel = add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), mat(0xe8ffff)));
      barrel.position.z = 0.2;
      return g;
    }
    case 'bossGate': {
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), mat(0xff5a1f)));
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 6, 24), mat(0xffd23a)));
      ring.rotation.x = Math.PI / 2;
      return spin(g, 0.8);
    }
    case 'bossSpinner':
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mat(0xff2d78)));
      return spin(g, 1.6);
    case 'bossCore': {
      add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), mat(0xfff1c2)));
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.04, 6, 28), mat(0x49f0ff)));
      g.userData.ring = ring;
      return spin(g, 0.6);
    }
    default:
      add(new THREE.Mesh(geos.octa, mat(0xffffff)));
      return g;
  }
}

export const BULLET_GEO = new THREE.BoxGeometry(0.07, 0.07, 0.32);
export const GEOM_GEO = new THREE.OctahedronGeometry(0.16, 0);
export const PARTICLE_GEO = new THREE.SphereGeometry(0.1, 5, 4);
export const TRAIL_GEO = new THREE.SphereGeometry(0.12, 5, 4);
