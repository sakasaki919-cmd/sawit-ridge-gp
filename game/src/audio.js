// Sound, synthesised live with WebAudio — no audio files, no network. An engine
// hum that follows the speed, a skid hiss while sliding, and beeps for the
// countdown, laps and the finish. Everything is guarded: with no audio device
// the game simply stays quiet.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function buildNoise() {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.8;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    source.connect(filter).connect(skidGain).connect(ctx.destination);
    source.start();
  }

  return {
    /** Call from a key or click: browsers only let sound start after a gesture. */
    unlock() {
      try {
        if (!ctx) {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          if (!AudioContext) return;
          ctx = new AudioContext();
          engineOsc = ctx.createOscillator();
          engineOsc.type = 'sawtooth';
          engineOsc2 = ctx.createOscillator();
          engineOsc2.type = 'square';
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 900;
          engineGain = ctx.createGain();
          engineGain.gain.value = 0;
          engineOsc.connect(filter);
          engineOsc2.connect(filter);
          filter.connect(engineGain).connect(ctx.destination);
          engineOsc.start();
          engineOsc2.start();
          buildNoise();
        }
        if (ctx.state === 'suspended') void ctx.resume();
      } catch {
        ctx = null;
      }
    },
    /** Engine pitch follows speed (0..1); the skid hiss follows sliding. */
    setEngine(ratio, drifting, racing) {
      if (!ctx || muted) return;
      try {
        const freq = 55 + ratio * 175;
        engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
        engineOsc2.frequency.setTargetAtTime(freq * 1.5, ctx.currentTime, 0.05);
        engineGain.gain.setTargetAtTime(racing ? 0.045 + ratio * 0.035 : 0, ctx.currentTime, 0.1);
        skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, ctx.currentTime, 0.08);
      } catch {
        // A closed or busy context: stay quiet.
      }
    },
    beep(freq, seconds, type = 'sine') {
      if (!ctx || muted) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + seconds);
      } catch {
        // Stay quiet.
      }
    },
    lapChime() {
      this.beep(660, 0.12);
      setTimeout(() => this.beep(880, 0.18), 110);
    },
    fanfare() {
      this.beep(523, 0.14);
      setTimeout(() => this.beep(659, 0.14), 130);
      setTimeout(() => this.beep(784, 0.3), 260);
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return muted;
    },
  };
}
