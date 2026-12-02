// Emberline GP — synthesised sound.
// One job: engine hum, brake squeal and UI beeps from WebAudio oscillators.
// No audio files, no network. Muted until the player interacts (browser
// autoplay policy) and toggled with M or the HUD button.

export function createSound() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // Engine: two detuned sawtooths through a low-pass filter.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 30;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter);
    osc2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    osc2.start();
    // Skid: looped white noise through a band-pass.
    const len = ctx.sampleRate * 0.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buf;
    skidSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(bp);
    bp.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
  }

  function beep(freq, dur, vol) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      started = true;
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    // Called every frame while racing: pitch follows speed, skid follows drift.
    update(speed, drift, handbrake) {
      if (!ctx || muted || !started) return;
      const t = ctx.currentTime;
      const ratio = Math.min(1, Math.abs(speed) / 350);
      engineOsc.frequency.setTargetAtTime(55 + ratio * 220, t, 0.06);
      engineGain.gain.setTargetAtTime(0.05 + ratio * 0.06, t, 0.08);
      const skid = drift > 0.35 || handbrake ? Math.min(0.12, (drift - 0.3) * 0.3) : 0;
      skidGain.gain.setTargetAtTime(skid, t, 0.05);
    },
    countBeep(final) {
      beep(final ? 880 : 440, final ? 0.35 : 0.15, 0.18);
    },
    finishBeep() {
      beep(660, 0.15, 0.2);
      setTimeout(() => beep(880, 0.2, 0.2), 140);
      setTimeout(() => beep(1320, 0.4, 0.2), 300);
    },
  };
}
