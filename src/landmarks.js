// Hand-built Long Beach landmarks for the clean city: the things that make the
// skyline read as Long Beach at a glance. Placed by real WGS84 coordinates.
import * as THREE from 'three';
import { geoToWorldFlat } from './tiles.js';

function windowTexture(cols, rows, litChance, seed) {
  let s = seed;
  const rand = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 64);
  const cw = 256 / cols, rh = 64 / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      if (rand() > litChance) continue;
      ctx.fillStyle = rand() < 0.8 ? '#ffd9a0' : '#fff2d8';
      ctx.fillRect(k * cw + cw * 0.3, r * rh + rh * 0.35, cw * 0.4, rh * 0.3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// RMS Queen Mary (1936): black hull, white superstructure, three raked
// Cunard-red funnels with black tops. 310 m long.
function queenMary() {
  const ship = new THREE.Group();
  const L = 310, B = 36;
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x121317, roughness: 0.55, metalness: 0.2 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x8e2119, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1efe8, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0,
    emissiveMap: windowTexture(40, 3, 0.55, 7),
  });
  // extrude UVs are in meters: 40 windows per 80 m (2 m apart), 3 rows per 5 m deck
  whiteMat.emissiveMap.repeat.set(1 / 80, 1 / 5);
  const deckTopMat = new THREE.MeshStandardMaterial({ color: 0xe8e5dc, roughness: 0.7 });
  const funnelMat = new THREE.MeshStandardMaterial({ color: 0xcf4a22, roughness: 0.55 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6 });

  // hull plan: square-ish stern, long parallel body, fine bow; +X = bow
  const plan = (len, beam) => {
    const h = len / 2, w = beam / 2;
    const sh = new THREE.Shape();
    sh.moveTo(-h, -w * 0.82);
    sh.quadraticCurveTo(-h - w * 0.35, 0, -h, w * 0.82);
    sh.quadraticCurveTo(-h + 4, w, -h + 14, w);
    sh.lineTo(h * 0.45, w);
    sh.quadraticCurveTo(h * 0.88, w * 0.82, h, 0);
    sh.quadraticCurveTo(h * 0.88, -w * 0.82, h * 0.45, -w);
    sh.lineTo(-h + 14, -w);
    sh.quadraticCurveTo(-h + 4, -w, -h, -w * 0.82);
    return sh;
  };
  const slab = (len, beam, y0, y1, mat, capMat = mat) => {
    const g = new THREE.ExtrudeGeometry(plan(len, beam), { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(-Math.PI / 2); // extrude depth → +Y
    const m = new THREE.Mesh(g, [capMat, mat]); // group 0 = caps, 1 = sides
    m.position.y = y0;
    return m;
  };
  ship.add(slab(L, B, -3, 1.2, bootMat));     // red boot-topping at the waterline
  ship.add(slab(L, B, 1.2, 16, hullMat));     // black hull
  // white superstructure decks, stepping in and up
  const decks = [[236, 33, 16, 21.5, 8], [206, 30, 21.5, 26.5, 14], [150, 26, 26.5, 31, 26], [70, 22, 31, 35, 62]];
  for (const [len, beam, y0, y1, x] of decks) {
    const d = slab(len, beam, y0, y1, whiteMat, deckTopMat);
    d.position.x = x;
    ship.add(d);
  }
  // three raked oval funnels
  const fGeo = new THREE.CylinderGeometry(1, 1, 1, 24);
  for (const fx of [58, 16, -26]) {
    const f = new THREE.Group();
    const body = new THREE.Mesh(fGeo, funnelMat);
    body.scale.set(9.5, 21, 6.2);
    body.position.y = 10.5;
    const top = new THREE.Mesh(fGeo, blackMat);
    top.scale.set(9.6, 5, 6.3);
    top.position.y = 23.5;
    for (const by of [15.5, 17.2]) {
      const band = new THREE.Mesh(fGeo, blackMat);
      band.scale.set(9.58, 0.6, 6.28);
      band.position.y = by;
      f.add(band);
    }
    f.add(body, top);
    f.position.set(fx, 31, 0);
    f.rotation.z = 0.07; // raked aft
    ship.add(f);
  }
  // masts
  const mGeo = new THREE.CylinderGeometry(0.5, 0.8, 1, 8);
  for (const [mx, mh] of [[118, 44], [-98, 38]]) {
    const m = new THREE.Mesh(mGeo, blackMat);
    m.scale.y = mh;
    m.position.set(mx, 18 + mh / 2, 0);
    ship.add(m);
  }
  return { ship, whiteMat };
}

// Aquarium of the Pacific: the blue roof of breaking waves over Rainbow Harbor.
function aquariumRoof() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2f7fd0, roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide,
  });
  // three wave crests side by side: thin shells over the top of a cylinder,
  // low on one side and curling over on the other (theta 0.55π..1.15π)
  for (const [x, r, len] of [[-24, 13, 125], [0, 16, 155], [24, 12, 115]]) {
    const geo = new THREE.CylinderGeometry(r, r, len, 28, 1, true, Math.PI * 0.55, Math.PI * 0.6);
    geo.rotateX(Math.PI / 2); // axis along Z; arc now spans over the top (+Y)
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, -r * 0.156, 0); // the low edge rests on the roof
    g.add(m);
  }
  return g;
}

// Lions Lighthouse at Shoreline Aquatic Park (20 m focal height).
function lighthouse() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.8, 18, 8), white);
  tower.position.y = 9;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 8), dark);
  gallery.position.y = 18.2;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 8), lampMat);
  lamp.position.y = 19.5;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2, 1.8, 8), dark);
  roof.position.y = 21.5;
  g.add(tower, gallery, lamp, roof);
  return { g, lampMat };
}

export function buildLandmarks(parent) {
  const v = new THREE.Vector3();
  const at = (lat, lon) => geoToWorldFlat(lat, lon, v).clone();

  // Queen Mary: centered in her slip off Pier J (the map's water strip there),
  // long axis ~18° off east-west
  const qm = queenMary();
  qm.ship.position.copy(at(33.752988, -118.189641));
  const bow = new THREE.Vector2(-338, -110).normalize(); // bow toward the WNW
  qm.ship.rotation.y = Math.atan2(-bow.y, bow.x);
  parent.add(qm.ship);

  const roof = aquariumRoof();
  roof.position.copy(at(33.76216, -118.19692)).setY(18.3); // on the 18 m building
  roof.rotation.y = -0.24; // building's long axis is ~14° off north-south
  parent.add(roof);

  const lh = lighthouse();
  lh.g.position.copy(at(33.76024, -118.19411));
  parent.add(lh.g);

  return {
    setNight(on) {
      qm.whiteMat.emissiveIntensity = on ? 1.4 : 0;
      lh.lampMat.color.setHex(0xfff1c8).multiplyScalar(on ? 6 : 1);
    },
  };
}
