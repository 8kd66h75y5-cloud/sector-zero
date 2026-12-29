import { cues } from './audio/cues.js';
import { soundscape, drone, eventTracker } from './audio/events.js';

const defaults = { master: 50, music: 25, ambience: 35, sfx: 45 };
export function levels(input) {
  const volume = { ...defaults };
  for (const k of Object.keys(volume)) {
    const n = input?.[k];
    if (Number.isInteger(n) && n >= 0 && n <= 100) volume[k] = n;
  }
  return volume;
}

export function createAudio(profile) {
  let ctx,
    channels,
    run,
    track,
    status = 'menu',
    blocked = false,
    generation = 0;
  const failed = new Map(),
    clips = new Map(),
    loops = new Map(),
    voices = new Set(),
    last = new Map();
  function enabled() {
    return profile.sound && profile.volume.master > 0 && !blocked;
  }
  function load(name) {
    if ((failed.get(name) ?? 0) > Date.now()) return Promise.resolve(null);
    if (!clips.has(name)) {
      const extension = name === 'events' ? 'wav' : 'mp3';
      const url = new URL('./audio/clips/' + name + '.' + extension, import.meta.url);
      const request = fetch(url)
        .then((response) => {
          if (!response.ok) throw Error('audio unavailable');
          return response.arrayBuffer();
        })
        .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
        .catch(() => {
          if (clips.get(name) === request) {
            clips.delete(name);
            failed.set(name, Date.now() + 15000);
          }
          return null;
        });
      clips.set(name, request);
    }
    return clips.get(name);
  }
  function fade(param, value, time = 0.025) {
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, time);
  }
  function stopLoop(key) {
    const item = loops.get(key);
    if (!item) return;
    loops.delete(key);
    if (item.source) {
      fade(item.gain.gain, 0, 0.045);
      item.source.stop(ctx.currentTime + 0.25);
    }
    if (key === 'ambience') clips.delete(item.name);
  }
  function loop(key, name, volume, speed = 1) {
    const old = loops.get(key);
    if (old?.name === name && old.speed === speed) return;
    stopLoop(key);
    const item = { name, speed };
    loops.set(key, item);
    load(name)
      .then((buffer) => {
        if (loops.get(key) !== item) return;
        if (!buffer) {
          loops.delete(key);
          return;
        }
        const source = (item.source = ctx.createBufferSource()),
          gain = (item.gain = ctx.createGain());
        source.buffer = buffer;
        source.loop = true;
        source.playbackRate.value = speed;
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(channels[key === 'rotor' ? 'sfx' : key]);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        source.start();
        fade(gain.gain, volume, 0.25);
      })
      .catch(() => {
        if (loops.get(key) === item) stopLoop(key);
      });
  }
  function clearVoices() {
    generation++;
    for (const v of voices) {
      v.source.stop();
      v.release();
    }
    last.clear();
  }
  function sync() {
    if (!ctx) return;
    const active = enabled() && ['menu', 'game', 'result'].includes(status);
    for (const [key, gain] of Object.entries(channels))
      fade(gain.gain, active ? profile.volume[key] / 100 : 0);
    if (!active) {
      clearVoices();
      // A suspended context freezes loops at their playheads, including the music.
      if (status === 'menu' || status === 'result') {
        stopLoop('ambience');
        stopLoop('rotor');
      }
      ctx.suspend().catch(() => {});
      return;
    }
    if (profile.volume.sfx) load('events');
    if (status === 'game' && profile.volume.ambience)
      loop('ambience', soundscape[run.sector], run.sector === '19' ? 0.46 : 0.84);
    else stopLoop('ambience');
    if (status === 'game' && profile.volume.sfx && drone[run.droneLook?.id])
      loop('rotor', 'drone', 0.105, drone[run.droneLook.id][0]);
    else stopLoop('rotor');
    if (profile.volume.music) loop('music', 'score', 0.59);
    else stopLoop('music');
  }
  function unlock() {
    if (!enabled()) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        channels = {};
        for (const key of Object.keys(defaults)) {
          const node = (channels[key] = ctx.createGain());
          node.gain.value = 0;
          node.connect(key === 'master' ? ctx.destination : channels.master);
        }
        sync();
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
  }
  function play(name, volume = 0.42, speed = 1, pan = 0, priority = false, delay = 0) {
    if (
      !ctx ||
      !enabled() ||
      !profile.volume.sfx ||
      !cues[name] ||
      !['menu', 'game', 'result'].includes(status)
    )
      return;
    const now = ctx.currentTime;
    if (!delay && now - (last.get(name) ?? -1) < 0.075) return;
    if (!delay) last.set(name, now);
    const token = generation,
      scene = run,
      phase = status;
    load('events')
      .then((buffer) => {
        if (
          !buffer ||
          token !== generation ||
          scene !== run ||
          phase !== status ||
          !enabled() ||
          ctx.currentTime - now > 0.28
        )
          return;
        if (voices.size >= 8 || (!priority && voices.size >= 6)) return;
        const source = ctx.createBufferSource(),
          gain = ctx.createGain();
        const panner = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        source.buffer = buffer;
        source.playbackRate.value = speed;
        gain.gain.value = volume;
        source.connect(gain);
        if (panner) {
          panner.pan.value = Math.max(-1, Math.min(1, pan));
          gain.connect(panner);
          panner.connect(channels.sfx);
        } else gain.connect(channels.sfx);
        const voice = {
          source,
          release() {
            voices.delete(voice);
            source.disconnect();
            gain.disconnect();
            panner?.disconnect();
          },
        };
        source.onended = voice.release;
        source.start(ctx.currentTime + delay, ...cues[name]);
        voices.add(voice);
      })
      .catch(() => {});
  }
  function scene(next, r) {
    if (ctx && (next !== status || r !== run)) clearVoices();
    status = next;
    run = next === 'game' ? r : null;
    track = run ? eventTracker(run, play) : null;
    sync();
  }
  return {
    unlock,
    play,
    scene,
    sync,
    block(value) {
      blocked = value;
      sync();
    },
    tick() {
      if (track && ctx && enabled() && profile.volume.sfx) track();
    },
  };
}
