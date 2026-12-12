// Lantern Depths — synthesized sound. No audio files: every footstep tick,
// key chime, trap flare and exit fanfare is a few WebAudio oscillators shaped
// by short envelopes. The context is created on the first user gesture (the
// browser autoplay rule) and M mutes everything.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let stepFlip = false;

  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, { type = 'sine', seconds = 0.15, volume = 0.2, delay = 0, slideTo = null } = {}) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noiseBurst({ seconds = 0.12, volume = 0.15, delay = 0, lowpass = 900 } = {}) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  return {
    unlock() { ensureContext(); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted: () => muted,
    click() { tone(660, { type: 'triangle', seconds: 0.07, volume: 0.12 }); },
    step() {
      stepFlip = !stepFlip;
      tone(stepFlip ? 190 : 165, { type: 'triangle', seconds: 0.055, volume: 0.055 });
      noiseBurst({ seconds: 0.04, volume: 0.03, lowpass: 700 });
    },
    bump() { tone(95, { type: 'sine', seconds: 0.13, volume: 0.22, slideTo: 60 }); noiseBurst({ seconds: 0.07, volume: 0.08, lowpass: 500 }); },
    echo() { tone(520, { seconds: 0.3, volume: 0.07 }); tone(520, { seconds: 0.34, volume: 0.045, delay: 0.16 }); },
    gem() { [880, 1174, 1568].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.16, volume: 0.14, delay: i * 0.06 })); },
    key() { tone(740, { type: 'square', seconds: 0.08, volume: 0.06 }); tone(1108, { type: 'triangle', seconds: 0.2, volume: 0.14, delay: 0.07 }); },
    unlock() { noiseBurst({ seconds: 0.16, volume: 0.12, lowpass: 1600 }); tone(392, { type: 'triangle', seconds: 0.24, volume: 0.15, delay: 0.08 }); tone(587, { type: 'triangle', seconds: 0.3, volume: 0.15, delay: 0.18 }); },
    oil() { tone(440, { seconds: 0.25, volume: 0.12, slideTo: 880 }); },
    compass() { [587, 880].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.22, volume: 0.13, delay: i * 0.1 })); },
    heart() { tone(523, { seconds: 0.18, volume: 0.14 }); tone(784, { seconds: 0.26, volume: 0.14, delay: 0.1 }); },
    trap() { noiseBurst({ seconds: 0.28, volume: 0.2, lowpass: 2400 }); tone(220, { type: 'sawtooth', seconds: 0.3, volume: 0.12, slideTo: 70 }); },
    hurt() { tone(330, { type: 'sawtooth', seconds: 0.22, volume: 0.13, slideTo: 140 }); },
    crumble() { noiseBurst({ seconds: 0.34, volume: 0.16, lowpass: 420 }); },
    teleport() { tone(300, { seconds: 0.34, volume: 0.14, slideTo: 1400 }); tone(1500, { seconds: 0.3, volume: 0.08, delay: 0.12, slideTo: 500 }); },
    sentryWarn() { tone(1180, { type: 'sine', seconds: 0.14, volume: 0.06 }); },
    fanfare() {
      [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
        tone(f, { type: 'triangle', seconds: 0.34, volume: 0.17, delay: i * 0.13 }));
      noiseBurst({ seconds: 0.5, volume: 0.05, delay: 0.5, lowpass: 5000 });
    },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.4, volume: 0.15, delay: i * 0.2 })); },
  };
}
