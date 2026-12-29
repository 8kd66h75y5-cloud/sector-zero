import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile } from '../src/profile.js';
import { createAudio, levels } from '../src/audio.js';
import { soundscape, signature, drone, surface } from '../src/audio/events.js';
import { variants } from '../src/game/data.js';
import { cues } from '../src/audio/cues.js';
import { readFileSync } from 'node:fs';

test('legacy mute, volume limits and isolated preview', () => {
  const data = new Map([['sector-zero-reborn', JSON.stringify({ sound: false })]]);
  const store = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const p = readProfile(store, '095audio');
  assert.equal(p.sound, false);
  assert.deepEqual(p.volume, { master: 50, music: 25, ambience: 35, sfx: 45 });
  p.volume.music = 0;
  p.volume.ambience = 81;
  assert.ok(saveProfile(p, store));
  assert.deepEqual(readProfile(store, '095audio').volume, p.volume);
  assert.equal(readProfile(store).volume.music, 25);
  assert.equal(levels({ master: 999, music: 'on' }).master, 50);
});
test('all profiles have clips and each sample fits the bank', () => {
  assert.equal(new Set(Object.values(soundscape)).size, 5);
  for (const name of [...Object.values(soundscape), 'score', 'drone'])
    assert.ok(readFileSync(new URL('../src/audio/clips/' + name + '.mp3', import.meta.url)).length > 10000);
  const bytes = readFileSync(new URL('../src/audio/clips/events.wav', import.meta.url));
  for (const [offset, duration] of Object.values(cues))
    assert.ok(offset >= 0 && duration > 0 && (offset + duration) * 48000 < bytes.length);
  for (const kind of Object.keys(variants)) assert.ok(cues[signature[kind][0]]);
  assert.equal(Object.keys(drone).length, 4);
  assert.notEqual(surface({ sector: '19' }), surface({ sector: '03' }));
});
test('unavailable audio does not stop session', () => {
  const a = createAudio({ sound: true, volume: levels() });
  a.unlock();
  a.scene('game', { sector: '12' });
  a.play('pulse');
  a.scene('pause');
});

test('audio failures, muted starts, pending map changes and voice budget', async (t) => {
  const starts = [],
    requests = [],
    gains = [];
  let contexts = 0;
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  const node = () => ({ connect() {}, disconnect() {} });
  class Context {
    constructor() {
      contexts++;
      this.currentTime = 1;
      this.state = 'running';
    }
    createGain() {
      const g = {
        ...node(),
        gain: {
          cancelScheduledValues() {},
          setTargetAtTime(v) {
            this.value = v;
          },
        },
      };
      gains.push(g);
      return g;
    }
    createBufferSource() {
      return {
        ...node(),
        playbackRate: {},
        start() {
          starts.push(this);
        },
        stop() {
          this.stopped = true;
        },
      };
    }
    decodeAudioData(data, ok, fail) {
      if (data === 'bad') fail(Error('corrupt'));
      else ok(data);
    }
    async resume() {
      this.state = 'running';
    }
    async suspend() {
      this.state = 'suspended';
    }
  }
  const originalWindow = globalThis.window;
  t.after(() => {
    if (originalWindow) globalThis.window = originalWindow;
    else delete globalThis.window;
  });
  globalThis.window = { AudioContext: Context };
  let release;
  t.mock.method(globalThis, 'fetch', async (url) => {
    const name = url.pathname.split('/').pop();
    requests.push(name);
    if (name === 'tunnel.mp3') throw Error('offline');
    if (name === 'yard.mp3') await new Promise((r) => (release = r));
    return { ok: true, arrayBuffer: () => (name === 'core.mp3' ? 'bad' : name) };
  });
  const p = { sound: false, volume: levels() },
    a = createAudio(p);
  const run = (sector) => ({ sector, droneLook: { id: 'medic' }, enemies: [] });
  a.unlock();
  a.scene('game', run('07'));
  assert.equal(contexts, 0);
  p.sound = true;
  a.unlock();
  a.unlock();
  a.scene('game', run('19'));
  release();
  await flush();
  assert.equal(contexts, 1);
  assert.deepEqual(starts.map((s) => s.buffer).sort(), ['drone.mp3', 'score.mp3', 'woods.mp3']);
  assert.deepEqual(
    gains.slice(0, 4).map((n) => n.gain.value),
    [0.5, 0.25, 0.35, 0.45],
  );
  for (const k of Object.keys(cues)) a.play(k);
  a.play('echo', 0.1, 1, 0, true);
  await flush();
  assert.ok(starts.filter((s) => !s.loop).length <= 8);
  a.scene('game', run('12'));
  await flush();
  a.sync();
  await flush();
  assert.equal(requests.filter((k) => k === 'tunnel.mp3').length, 1);
  a.scene('game', run('00'));
  await flush();
  assert.ok(!starts.some((s) => s.buffer === 'bad'));
  a.scene('menu');
  assert.ok(starts.filter((s) => s.buffer !== 'score.mp3').every((s) => s.stopped));
  a.block(true);
  assert.equal(gains[0].gain.value, 0);
});
