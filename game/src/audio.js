// Rimba Colony — a tiny WebAudio synth for game sounds. Every sound
// is one short oscillator blip, written here, with no audio files and
// no network. The context starts only after the player's first click,
// as browsers require.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function blip(freq, dur, type, gain) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // One named sound per game event. Frequencies are the game's own.
  const sounds = {
    work: () => blip(220, 0.07, 'triangle', 0.05),
    chop: () => { blip(160, 0.09, 'square', 0.05); blip(90, 0.12, 'triangle', 0.06); },
    coin: () => { blip(880, 0.08, 'sine', 0.06); setTimeout(() => blip(1320, 0.1, 'sine', 0.05), 70); },
    place: () => { blip(330, 0.1, 'triangle', 0.07); setTimeout(() => blip(440, 0.12, 'triangle', 0.06), 90); },
    build: () => blip(520, 0.06, 'square', 0.04),
    error: () => blip(140, 0.18, 'sawtooth', 0.05),
  };

  function play(name) {
    if (sounds[name]) sounds[name]();
  }

  function setMuted(value) {
    muted = value;
  }

  return { unlock, play, setMuted };
}
