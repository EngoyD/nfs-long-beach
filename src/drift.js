// NFS-style drift chains: hold a slide to build points and a multiplier,
// straighten out to bank them, hit a wall mid-chain and they're gone.
const BEST_KEY = 'nfslb_drift_best';
const BANK_DELAY = 1.4;      // seconds out of a slide before the chain banks
const MULT_STEP = 1.5;       // seconds of sliding per multiplier step
const MAX_MULT = 5;
const WIPE_IMPULSE = 6;      // m/s into a wall loses the chain

export class DriftScore {
  constructor() {
    this.total = 0;
    this.best = Number(localStorage.getItem(BEST_KEY)) || 0;
    this.reset();
  }

  reset() {
    this.chain = 0;
    this.slideTime = 0;
    this.grace = 0;
    this.mult = 1;
  }

  get active() { return this.chain > 0; }

  // Returns null | { type: 'bank', points, newBest } | { type: 'wipe', points }
  update(dt, p) {
    const sliding = p.drifting && p.grounded && p.speed > 9 && p.lateralSpeed > 3;
    if (this.chain > 0 && p.crashImpulse > WIPE_IMPULSE) {
      const lost = Math.round(this.chain);
      this.reset();
      return { type: 'wipe', points: lost };
    }
    if (sliding) {
      this.grace = 0;
      this.slideTime += dt;
      this.mult = Math.min(MAX_MULT, 1 + Math.floor(this.slideTime / MULT_STEP));
      this.chain += p.lateralSpeed * p.speed * 1.5 * this.mult * dt;
      return null;
    }
    if (this.chain > 0) {
      this.grace += dt;
      if (this.grace > BANK_DELAY) {
        const pts = Math.round(this.chain);
        this.total += pts;
        const newBest = pts > this.best;
        if (newBest) {
          this.best = pts;
          localStorage.setItem(BEST_KEY, String(pts));
        }
        this.reset();
        return { type: 'bank', points: pts, newBest };
      }
    }
    return null;
  }
}

export function fmtPts(n) { return Math.round(n).toLocaleString('en-US'); }
