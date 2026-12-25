// Best-lap ghost: records every lap, keeps the fastest per world, and replays
// it as a translucent car on the next race.
import * as THREE from 'three';

const STEP = 0.1; // seconds between samples

export class Ghost {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.key = null;
    this.saved = null;   // { cp0: [x, z], lapTime, s: [x,y,z,yaw, ...] }
    this.rec = [];
    this.recT = 0;
    this.lapT = 0;
    this.playing = false;
    this.playT = 0;
  }

  // world: 'tiles' | 'clean' | 'demo'; cp0 anchors the recording to this
  // session's world frame so a ghost from a different frame is ignored.
  load(world, cp0) {
    this.key = `nfslb_ghost_${world}`;
    this.cp0 = cp0.clone();
    this.saved = null;
    try {
      const g = JSON.parse(localStorage.getItem(this.key) || 'null');
      if (g && Array.isArray(g.s) && Math.hypot(g.cp0[0] - cp0.x, g.cp0[1] - cp0.z) < 2) this.saved = g;
    } catch { /* corrupt entry — ignore */ }
  }

  get lapTime() { return this.saved ? this.saved.lapTime : null; }

  // Translucent copy of the current car body: no lights, no shadows.
  buildMesh(carGroup) {
    if (this.mesh) this.scene.remove(this.mesh);
    const m = carGroup.clone(true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7fe8ff, transparent: true, opacity: 0.28, depthWrite: false,
    });
    const drop = [];
    m.traverse((o) => {
      if (o.isLight) drop.push(o);
      else if (o.isMesh) {
        // body panels are lit materials; light bars, flames, beam cones,
        // blur discs and the blob shadow are unlit extras — leave them out
        if (o.material && o.material.isMeshBasicMaterial) { o.visible = false; return; }
        o.material = mat;
        o.castShadow = false;
        o.layers.set(1);
      }
    });
    drop.forEach((l) => l.parent && l.parent.remove(l));
    m.visible = false;
    this.mesh = m;
    this.scene.add(m);
  }

  // Call when a lap (or the race) starts.
  startLap(carGroup) {
    this.rec = [];
    this.recT = 0;
    this.lapT = 0;
    if (this.saved) {
      if (!this.mesh) this.buildMesh(carGroup);
      this.playing = true;
      this.playT = 0;
    }
  }

  // Call when a lap completes; keeps it if it's the fastest for this world.
  finishLap(lapTime) {
    if (this.rec.length < 20) return false;
    if (this.saved && lapTime >= this.saved.lapTime) return false;
    this.saved = { cp0: [this.cp0.x, this.cp0.z], lapTime, s: this.rec.slice() };
    try { localStorage.setItem(this.key, JSON.stringify(this.saved)); } catch { /* quota */ }
    return true;
  }

  stop() {
    this.playing = false;
    if (this.mesh) this.mesh.visible = false;
  }

  update(dt, pos, yaw) {
    // record
    this.lapT += dt;
    this.recT -= dt;
    if (this.recT <= 0) {
      this.recT += STEP;
      this.rec.push(+pos.x.toFixed(2), +pos.y.toFixed(2), +pos.z.toFixed(2), +yaw.toFixed(3));
    }
    // play
    if (!this.playing || !this.saved || !this.mesh) return;
    this.playT += dt;
    const s = this.saved.s;
    const n = s.length / 4;
    const f = this.playT / STEP;
    const i = Math.floor(f);
    if (i >= n - 1) { this.stop(); return; }
    const t = f - i;
    const a = i * 4, b = a + 4;
    this.mesh.position.set(
      s[a] + (s[b] - s[a]) * t,
      s[a + 1] + (s[b + 1] - s[a + 1]) * t,
      s[a + 2] + (s[b + 2] - s[a + 2]) * t,
    );
    let dy = s[b + 3] - s[a + 3];
    dy = Math.atan2(Math.sin(dy), Math.cos(dy)); // shortest way round
    this.mesh.rotation.set(0, s[a + 3] + dy * t, 0);
    this.mesh.visible = true;
  }
}
