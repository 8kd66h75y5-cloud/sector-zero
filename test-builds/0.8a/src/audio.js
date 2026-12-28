export function createAudio(profile) {
  let audio = null;
  return function beep(freq = 450, dur = 0.1) {
    if (!profile.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      let o = audio.createOscillator(),
        g = audio.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, audio.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.6), audio.currentTime + dur);
      g.gain.setValueAtTime(0.035, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.connect(g);
      g.connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + dur);
    } catch (_) {}
  };
}
