// On-screen touch controls for phones and tablets. Buttons hold the same key
// codes as the keyboard (touchKeys), so the physics path is identical.
import { touchKeys, pressed, fireFirst } from './input.js';

export const isTouchDevice = window.matchMedia('(pointer: coarse)').matches
  || 'ontouchstart' in window;

const HOLD = [
  // [id, label, key code, css class]
  ['tLeft', '◀', 'KeyA', 'steer left'],
  ['tRight', '▶', 'KeyD', 'steer right'],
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
#touch .steer { width: 92px; height: 92px; bottom: 30px; font-size: 30px; }
#touch .left { left: 22px; }
#touch .right { left: 128px; }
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
body.touch #speedo { right: auto; left: 50%; bottom: auto; top: 56px; transform: translateX(-50%); text-align: center; }
body.touch #speedVal { font-size: 46px; }
body.touch #speedUnit { font-size: 12px; }
body.touch #nitroWrap { right: auto; left: 50%; bottom: auto; top: 124px; width: 150px; height: 8px; transform: translateX(-50%) skewX(-18deg); }
body.touch #nitroLabel { display: none; }
body.touch #minimap { width: 118px; height: 118px; top: 14px; right: 14px; }
body.touch #raceInfo { left: 14px; top: 14px; }
body.touch #timer { font-size: 26px; }
body.touch #lapLine { font-size: 12px; }
body.touch #bestLine { font-size: 11px; }
body.touch #centerMsg { font-size: 56px; }
body.touch #centerSub { font-size: 13px; letter-spacing: 2px; }
body.touch #driftBox { top: 62%; }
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

  // a long-press on the canvas must not open the iOS callout / context menu
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  return true;
}
