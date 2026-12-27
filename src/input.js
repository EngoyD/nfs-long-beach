// Keyboard + gamepad + touch → normalized input axes.
const keys = new Set();
// Codes held by on-screen touch buttons (same codes as the keyboard).
export const touchKeys = new Set();
// Analog steer from the on-screen steering pad (-1..1, + = left), null when untouched.
export const touchSteer = { value: null };

export const input = {
  throttle: 0,    // 0..1 (analog on a gamepad trigger)
  brake: 0,       // 0..1
  steer: 0,       // -1..1, positive = left
  handbrake: false,
  nitro: false,
};

// One-shot key events consumed by the game loop.
export const pressed = new Set();

const TRACKED = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight', 'KeyR', 'KeyC', 'KeyM', 'KeyN', 'Escape',
]);

let firstInteractionCbs = [];
export function onFirstInteraction(cb) { firstInteractionCbs.push(cb); }

export function fireFirst() {
  if (firstInteractionCbs.length) {
    const cbs = firstInteractionCbs;
    firstInteractionCbs = [];
    cbs.forEach((cb) => cb());
  }
}

window.addEventListener('keydown', (e) => {
  fireFirst();
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (!TRACKED.has(e.code)) return;
  if (e.code === 'Space') e.preventDefault();
  if (!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => { keys.clear(); touchKeys.clear(); touchSteer.value = null; });
window.addEventListener('pointerdown', fireFirst);

// ---- Gamepad (standard mapping: Xbox / PlayStation layouts) ----
// RT gas, LT brake, left stick / d-pad steer, A/Cross handbrake,
// X/Square or RB nitro, Y/Triangle camera, View/Share reset, Start/Options pause.
const PAD_ONESHOT = { 3: 'KeyC', 8: 'KeyR', 9: 'Escape' };
const padPrev = {};
const STICK_DEADZONE = 0.12;

// standard mapping only: odd HID devices (laptop accelerometers etc.) report
// as gamepads with axes resting off-center and would steer on their own
function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected && p.mapping === 'standard') return p;
  return null;
}

function btn(p, i) {
  const b = p.buttons[i];
  if (!b) return 0;
  return b.value || (b.pressed ? 1 : 0);
}

// ---- Steering smoothing ----
// Digital inputs (keys, touch buttons) ramp toward full lock instead of
// snapping there: a binary key used to flick the car's yaw rate instantly at
// speed, which read as twitchy. Letting go re-centers faster than turning in.
const STEER_IN = 5.5;    // full lock in ~0.18 s
const STEER_OUT = 9;     // re-centers in ~0.11 s
let steerDigital = 0;
let lastT = performance.now();

function approach(v, target, rate, dt) {
  const d = target - v;
  return v + Math.sign(d) * Math.min(Math.abs(d), rate * dt);
}

export function updateInput() {
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;

  const held = (c) => keys.has(c) || touchKeys.has(c);
  let throttle = held('KeyW') || held('ArrowUp') ? 1 : 0;
  let brake = held('KeyS') || held('ArrowDown') ? 1 : 0;
  const left = held('KeyA') || held('ArrowLeft') ? 1 : 0;
  const right = held('KeyD') || held('ArrowRight') ? 1 : 0;
  let handbrake = held('Space');
  let nitro = held('ShiftLeft') || held('ShiftRight');

  const target = left - right;
  // turning in ramps; centering or reversing direction uses the faster rate
  const turningIn = target !== 0 && (steerDigital === 0 || Math.sign(target) === Math.sign(steerDigital));
  steerDigital = approach(steerDigital, target, turningIn ? STEER_IN : STEER_OUT, dt);
  let steer = steerDigital;
  if (touchSteer.value !== null && target === 0) steer = touchSteer.value;

  const pad = readPad();
  if (pad) {
    const rt = btn(pad, 7);
    const lt = btn(pad, 6);
    let sx = pad.axes[0] || 0;
    sx = Math.abs(sx) < STICK_DEADZONE ? 0 : (sx - Math.sign(sx) * STICK_DEADZONE) / (1 - STICK_DEADZONE);
    // response curve: fine control near center, full lock at the edge
    const stick = -Math.sign(sx) * Math.pow(Math.abs(sx), 1.5);
    const dpad = btn(pad, 14) - btn(pad, 15);
    if (rt > 0.02) throttle = Math.max(throttle, rt);
    if (lt > 0.02) brake = Math.max(brake, lt);
    if (target === 0) {
      if (stick !== 0) steer = stick;
      else if (dpad !== 0) steer = dpad;
    }
    if (btn(pad, 0) > 0.5) handbrake = true;
    if (btn(pad, 2) > 0.5 || btn(pad, 5) > 0.5) nitro = true;
    for (const [i, code] of Object.entries(PAD_ONESHOT)) {
      const down = btn(pad, Number(i)) > 0.5;
      if (down && !padPrev[i]) pressed.add(code);
      padPrev[i] = down;
    }
  }

  input.throttle = throttle;
  input.brake = brake;
  input.steer = Math.max(-1, Math.min(1, steer));
  input.handbrake = handbrake;
  input.nitro = nitro;
}
