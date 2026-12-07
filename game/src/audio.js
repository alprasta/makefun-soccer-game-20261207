// Every sound is synthesised with WebAudio: no audio files, no network.
// The game never needs sound to play; everything here guards a missing
// AudioContext and a muted flag.

export function createAudio() {
  let context = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + when;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.05);
    } catch {
      // A browser that refuses audio mid-game must never stop the game.
    }
  }

  /** A short filtered-noise burst, for kicks and the crowd swell. */
  function noise(seconds, gainValue, lowFreq, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowFreq;
      const gain = ctx.createGain();
      const start = ctx.currentTime + when;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(start);
      source.stop(start + seconds + 0.05);
    } catch {
      // See tone().
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopCheer();
      return muted;
    },
    /** Unlock audio on the first user gesture; browsers block it before one. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    click() {
      tone(660, 0.07, 'triangle', 0.08);
    },
    kick(power = 1) {
      noise(0.09, 0.16 * power + 0.05, 900);
      tone(150, 0.09, 'sine', 0.14 * power + 0.04);
    },
    bounce() {
      noise(0.05, 0.07, 1400);
    },
    tackle() {
      noise(0.08, 0.1, 700);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.32, 'square', 0.045, i * 0.42);
        tone(2480, 0.32, 'square', 0.03, i * 0.42);
      }
    },
    goalCheer() {
      noise(1.6, 0.22, 2400);
      noise(1.2, 0.12, 900, 0.1);
      tone(523, 0.5, 'triangle', 0.05, 0.05);
      tone(659, 0.5, 'triangle', 0.05, 0.15);
      tone(784, 0.7, 'triangle', 0.06, 0.25);
    },
    /** A low crowd bed under open play; stops itself when told. */
    startCheer() {
      const ctx = ensure();
      if (!ctx || muted || cheerNodes.length > 0) return;
      try {
        const length = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 0.6;
        const gain = ctx.createGain();
        gain.gain.value = 0.018;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start();
        cheerNodes = [source, gain];
      } catch {
        cheerNodes = [];
      }
    },
    stopCheer() {
      for (const node of cheerNodes) {
        try {
          node.stop ? node.stop() : node.gain.setTargetAtTime(0, 0, 0.1);
        } catch {
          // Already stopped.
        }
      }
      cheerNodes = [];
    },
  };
}
