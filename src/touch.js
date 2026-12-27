// On-screen touch controls for phones and tablets. Buttons hold the same key
// codes as the keyboard (touchKeys), so the physics path is identical.
import { touchKeys, touchSteer, pressed, fireFirst } from './input.js';

// phones/tablets only — touchscreen laptops report hover + a fine pointer
export const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

const HOLD = [
  // [id, label, key code, css class]
  ['tGas', 'GAS', 'KeyW', 'pedal gas'],
  ['tBrake', 'BRAKE', 'KeyS', 'pedal brake'],
  ['tNos', 'NOS', 'ShiftLeft', 'aux nos'],
  ['tDrift', 'DRIFT', 'Space', 'aux drift'],
];
const TAP = [
  ['tPause', 'II', 'Escape'],
  ['tCam', 'CAM', 'KeyC'],
  ['tReset', 'RESET', 'KeyR'],
];

const CSS = `
#touch { position: absolute; inset: 0; pointer-events: none; touch-action: none; }
#touch .tb {
  position: absolute; pointer-events: auto; touch-action: none; user-select: none;
  -webkit-user-select: none; -webkit-touch-callout: none;
  display: flex; align-items: center; justify-content: center;
  font-style: italic; letter-spacing: 1px; color: #fff;
  background: rgba(10,14,26,.42); border: 2px solid rgba(46,230,255,.5);
  box-shadow: 0 0 14px rgba(46,230,255,.25); border-radius: 50%;
  transition: background .06s, transform .06s;
}
#touch .tb.on { background: rgba(46,230,255,.42); transform: scale(.94); }
/* analog steering pad: slide the thumb left/right, further = sharper */
#touch .pad {
  position: absolute; left: 18px; bottom: 30px; width: 210px; height: 92px;
  pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none;
  -webkit-touch-callout: none; border-radius: 46px;
  background: rgba(10,14,26,.42); border: 2px solid rgba(46,230,255,.5);
  box-shadow: 0 0 14px rgba(46,230,255,.25);
}
#touch .pad::before, #touch .pad::after {
  position: absolute; top: 50%; transform: translateY(-50%);
  color: rgba(255,255,255,.45); font-size: 22px;
}
#touch .pad::before { content: '◀'; left: 16px; }
#touch .pad::after { content: '▶'; right: 16px; }
#touch .knob {
  position: absolute; top: 50%; left: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px;
  border-radius: 50%; background: rgba(46,230,255,.28); border: 2px solid rgba(46,230,255,.85);
  box-shadow: 0 0 16px rgba(46,230,255,.4); pointer-events: none;
}
#touch .pad.on .knob { background: rgba(46,230,255,.5); }
#touch .pedal { width: 96px; height: 96px; bottom: 30px; font-size: 16px; }
#touch .gas { right: 22px; border-color: rgba(46,255,160,.6); }
#touch .brake { right: 132px; width: 80px; height: 80px; border-color: rgba(255,80,80,.6); }
#touch .aux { width: 64px; height: 64px; font-size: 12px; }
#touch .nos { right: 38px; bottom: 140px; border-color: rgba(46,123,255,.8); }
#touch .drift { right: 140px; bottom: 124px; border-color: rgba(255,46,166,.7); }
#touch .tap { width: 54px; height: 34px; border-radius: 6px; top: 14px; font-size: 11px; }
#touch #tPause { left: 50%; transform: translateX(-90px); }
#touch #tCam { left: 50%; transform: translateX(-27px); }
#touch #tReset { left: 50%; transform: translateX(36px); }
body.touch #hint { display: none; }
/* landscape: speedo + nitro sit bottom-center between the two thumb clusters */
body.touch #speedo { right: auto; left: 50%; bottom: 40px; transform: translateX(-50%); text-align: center; }
body.touch #speedVal { font-size: 46px; }
body.touch #speedUnit { font-size: 12px; }
body.touch #nitroWrap { right: auto; left: 50%; bottom: 26px; width: 150px; height: 8px; transform: translateX(-50%) skewX(-18deg); }
body.touch #nitroLabel { display: none; }
body.touch #minimap { width: 118px; height: 118px; top: 14px; right: 14px; }
body.touch #raceInfo { left: 14px; top: 14px; }
body.touch #timer { font-size: 26px; }
body.touch #lapLine { font-size: 12px; }
body.touch #bestLine { font-size: 11px; }
body.touch #centerMsg { font-size: 56px; }
body.touch #centerSub { font-size: 13px; letter-spacing: 2px; }
body.touch #driftBox { top: 25%; } /* above the car, under the top buttons */
body.touch #scoreLine { font-size: 10px; letter-spacing: 1px; }
/* portrait phones: smaller steer pads, pedals stacked so nothing overlaps */
@media (orientation: portrait) {
  #touch .pad { left: 12px; width: 176px; height: 84px; }
  #touch .knob { width: 58px; height: 58px; margin: -29px 0 0 -29px; }
  #touch .gas { right: 14px; }
  #touch .brake { right: 22px; bottom: 138px; }
  #touch .drift { right: 112px; bottom: 46px; }
  #touch .nos { right: 112px; bottom: 132px; }
  body.touch #speedo { bottom: auto; top: 56px; }
  body.touch #nitroWrap { bottom: auto; top: 124px; }
  body.touch #wrongWay { top: 27%; }
  body.touch #driftBox { top: 40.5%; }
  /* the top edge is taken by lap info + minimap: buttons sit under the speedo */
  #touch .tap { top: 146px; }
}
`;

export function initTouchControls(hudEl) {
  if (!isTouchDevice) return false;
  document.body.classList.add('touch');
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'touch';
  hudEl.appendChild(root);

  for (const [id, label, code, cls] of HOLD) {
    const el = document.createElement('div');
    el.id = id;
    el.className = `tb ${cls}`;
    el.textContent = label;
    root.appendChild(el);
    const ptrs = new Set();
    const release = (e) => {
      ptrs.delete(e.pointerId);
      if (!ptrs.size) { touchKeys.delete(code); el.classList.remove('on'); }
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fireFirst();
      ptrs.add(e.pointerId);
      el.setPointerCapture(e.pointerId);
      touchKeys.add(code);
      el.classList.add('on');
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }

  buildSteerPad(root);

  for (const [id, label, code] of TAP) {
    const el = document.createElement('div');
    el.id = id;
    el.className = 'tb tap';
    el.textContent = label;
    root.appendChild(el);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fireFirst();
      pressed.add(code);
    });
  }

  // a long-press while driving must not open the callout / context menu
  // (kept off the key screen so long-press paste still works there)
  for (const el of [document.getElementById('app'), hudEl]) {
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  return true;
}

// Analog steering: the knob follows the thumb across the pad. The pad's centre
// is straight ahead; the outer 20% on each side is full lock. A small dead zone
// and a gentle curve keep small corrections small.
function buildSteerPad(root) {
  const pad = document.createElement('div');
  pad.className = 'pad';
  pad.id = 'tSteer';
  const knob = document.createElement('div');
  knob.className = 'knob';
  pad.appendChild(knob);
  root.appendChild(pad);

  let active = null; // pointerId steering right now
  const setFrom = (e) => {
    const r = pad.getBoundingClientRect();
    const half = r.width / 2;
    const dx = Math.max(-half, Math.min(half, e.clientX - (r.left + half)));
    knob.style.transform = `translateX(${dx}px)`;
    let v = dx / (half * 0.8);
    v = Math.max(-1, Math.min(1, v));
    const mag = Math.abs(v) < 0.08 ? 0 : (Math.abs(v) - 0.08) / 0.92;
    touchSteer.value = -Math.sign(v) * Math.pow(mag, 1.3); // + = left
  };
  const release = (e) => {
    if (e.pointerId !== active) return;
    active = null;
    touchSteer.value = null;
    knob.style.transform = '';
    pad.classList.remove('on');
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fireFirst();
    if (active !== null) return;
    active = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    pad.classList.add('on');
    setFrom(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === active) setFrom(e); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('lostpointercapture', release);
}
