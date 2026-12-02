// Synthesised sound only: no audio files. A low engine hum whose pitch follows
// speed, a filtered-noise skid when the car drifts, and short beeps for the
// countdown and the lap line. Everything is created lazily on the first user
// gesture and guarded, so a headless run without sound never breaks the game.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let enabled = true;

  /** Build the audio graph. Called from a user gesture; safe to call twice. */
  function unlock() {
    if (context || !enabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        enabled = false;
        return;
      }
      context = new AudioContext();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 620;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();

      // Skid: a loop of white noise through a band-pass filter.
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = context.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = context.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 950;
      skidGain = context.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(context.destination);
      skidSource.start();
    } catch {
      enabled = false;
      context = null;
    }
  }

  /** A short beep: `high` for the GO and the lap line, low for 3-2-1. */
  function beep(high) {
    if (!context) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = high ? 880 : 440;
      gain.gain.setValueAtTime(0.12, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + (high ? 0.35 : 0.16));
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + 0.4);
    } catch {
      // A beep is decoration; never let it break the frame.
    }
  }

  /**
   * Called every frame while racing: engine pitch from speed, skid level
   * from how hard the car is drifting.
   */
  function update(speed, topSpeed, slip, racing) {
    if (!context || !engineGain || !skidGain) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const ratio = Math.max(0, Math.min(1, Math.abs(speed) / topSpeed));
      const target = racing ? 0.045 + ratio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(52 + ratio * 165, context.currentTime, 0.08);
      skidGain.gain.setTargetAtTime(racing && Math.abs(slip) > 0.08 ? 0.05 : 0, context.currentTime, 0.05);
    } catch {
      // Sound must never break the frame.
    }
  }

  function silence() {
    if (!context || !engineGain || !skidGain) return;
    try {
      engineGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      skidGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
    } catch {
      // Ignore.
    }
  }

  return { unlock, beep, update, silence };
}
