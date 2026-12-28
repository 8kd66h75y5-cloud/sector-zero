import { $ } from './ui/dom.js';

export function createControls({ getStatus, look, rotate, magnify, pause, resume }) {
  let input,
    keys,
    joyId,
    lookId,
    dragX = 0,
    dragY = 0;
  const pulsePointers = new Map();
  let pendingPulse = false,
    inputFrame = 0;
  function resetInput() {
    fingers.clear();
    pulsePointers.clear();
    pendingPulse = false;
    input = { x: 0, z: 0, fire: false, jump: false, boost: false };
    keys = {};
    joyId = lookId = null;
    $('knob').style.transform = 'none';
    $('pulse').classList.remove('active');
  }
  function capture(el, id) {
    try {
      el.setPointerCapture(id);
    } catch (_) {}
  }
  function stick(e) {
    let el = $('joystick'),
      b = el.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2,
      m = Math.hypot(x, y),
      max = b.width * 0.32;
    input.x = x / Math.max(max, m);
    input.z = y / Math.max(max, m);
    $('knob').style.transform = 'translate(' + input.x * max + 'px,' + input.z * max + 'px)';
  }
  $('joystick').addEventListener('pointerdown', (e) => {
    if (getStatus() !== 'game' || joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    capture($('joystick'), joyId);
    stick(e);
  });
  $('joystick').addEventListener('pointermove', (e) => {
    if (e.pointerId === joyId) stick(e);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    $('joystick').addEventListener(name, (e) => {
      if (e.pointerId === joyId) {
        joyId = null;
        input.x = input.z = 0;
        $('knob').style.transform = 'none';
      }
    });
  $('look').addEventListener('pointerdown', (e) => {
    if (lookId !== null || getStatus() !== 'game') return;
    e.preventDefault();
    lookId = e.pointerId;
    dragX = e.clientX;
    dragY = e.clientY;
    capture($('look'), lookId);
  });
  $('look').addEventListener('pointermove', (e) => {
    if (e.pointerId === lookId && getStatus() === 'game') {
      look((e.clientX - dragX) * 0.006, (e.clientY - dragY) * 0.008);
      dragX = e.clientX;
      dragY = e.clientY;
    }
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    $('look').addEventListener(name, (e) => {
      if (e.pointerId === lookId) lookId = null;
    });
  $('pulse').addEventListener('pointerdown', (e) => {
    if (getStatus() !== 'game') return;
    e.preventDefault();
    capture($('pulse'), e.pointerId);
    pulsePointers.set(e.pointerId, inputFrame);
    input.fire = true;
    $('pulse').classList.add('active');
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    $('pulse').addEventListener(name, (e) => {
      // Preserve a completed tap independently of cancellation of any other finger.
      if (name === 'pointerup' && pulsePointers.get(e.pointerId) === inputFrame) pendingPulse = true;
      if (!pulsePointers.delete(e.pointerId)) return;
      input.fire = pulsePointers.size > 0;
      $('pulse').classList.toggle('active', input.fire);
    });
  }
  for (const action of ['jump', 'boost', 'ability']) {
    $(action)?.addEventListener('pointerdown', (e) => {
      if (getStatus() !== 'game') return;
      e.preventDefault();
      input[action] = true;
    });
  }
  window.addEventListener('blur', pause);
  window.addEventListener('orientationchange', resetInput);
  const fingers = new Map();
  function span() {
    const [a, b] = fingers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  document.addEventListener('pointerdown', (e) => {
    if (getStatus() !== 'menu' || e.target.closest('button,.panel,.top,select,.rail,.personal')) return;
    const stage = e.target.closest('.turntable');
    if (fingers.size >= 2 || (fingers.size && !stage)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (stage) capture(stage, e.pointerId);
  });
  document.addEventListener('pointermove', (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger || getStatus() !== 'menu') return;
    const distance = fingers.size === 2 ? span() : null;
    if (distance === null) rotate((e.clientX - finger.x) * 0.012);
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (distance > 1) magnify(span() / distance);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    document.addEventListener(event, (e) => fingers.delete(e.pointerId));
  window.addEventListener('keydown', (e) => {
    if (getStatus() === 'lost') return;
    if (e.code === 'Escape' && !e.repeat) {
      if (getStatus() === 'game') pause();
      else if (getStatus() === 'pause') {
        resume();
      }
      return;
    }
    if (getStatus() !== 'game') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'KeyF') pendingPulse = true;
    if (e.code === 'KeyE' && !e.repeat) input.ability = true;
    if (e.code === 'Space') input.jump = true;
    if (e.code.startsWith('Shift')) input.boost = true;
  });
  window.addEventListener('keyup', (e) => (keys[e.code] = false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  // Read on simulation ticks only: a render-only frame must not discard a tap.
  function consume() {
    const command = {
      x: input.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
      z: input.z + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0),
      fire: pendingPulse || input.fire || keys.KeyF,
      jump: input.jump,
      boost: input.boost,
      ability: !!input.ability,
    };
    inputFrame++;
    pendingPulse = input.jump = input.boost = input.ability = false;

    return command;
  }
  resetInput();
  return {
    consume,
    reset: resetInput,
    get state() {
      return input;
    },
    get joyId() {
      return joyId;
    },
    get lookId() {
      return lookId;
    },
  };
}
