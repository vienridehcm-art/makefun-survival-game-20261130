// Synthesised sound only: every effect is built from oscillators and filtered noise at
// play time, so the game fetches no audio file. The context is created on the first user
// gesture (browsers forbid sound before one); before that every call is a silent no-op.
// M toggles mute.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.3;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function noise(dur, filterType, freq, vol, q) {
    if (!ensure()) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(dur);
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    if (q) filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
  }

  /** Axe hitting wood or stone. */
  function chop() { noise(0.09, 'lowpass', 700, 0.5); tone(180, 0.08, 'triangle', 0.25, 90); }
  /** Picking up berries or meat. */
  function pickup() { tone(660, 0.12, 'sine', 0.25); tone(880, 0.16, 'sine', 0.22); }
  /** Eating. */
  function eat() { tone(220, 0.1, 'square', 0.18, 140); tone(180, 0.12, 'square', 0.15, 110); }
  /** The survivor takes a bite. */
  function hurt() { tone(110, 0.22, 'sawtooth', 0.35, 55); noise(0.15, 'lowpass', 400, 0.3); }
  /** Axe swing through the air. */
  function swing() { noise(0.14, 'bandpass', 900, 0.18, 1.2); }
  /** A wolf goes down. */
  function wolfDie() { tone(320, 0.5, 'sawtooth', 0.3, 60); }
  /** A wolf growls somewhere in the dark. */
  function growl() { tone(70, 0.7, 'sawtooth', 0.22, 55); }
  /** Hammering a build into place. */
  function build() { tone(240, 0.09, 'triangle', 0.3, 160); tone(200, 0.1, 'triangle', 0.28, 130); }
  /** A campfire catches. */
  function fire() { noise(0.5, 'lowpass', 1200, 0.25); tone(90, 0.4, 'sine', 0.2, 50); }
  /** Dawn breaks: a soft two-note chime. */
  function dawn() { tone(523, 0.4, 'sine', 0.22); tone(784, 0.5, 'sine', 0.2); }
  /** Night falls: a low warning. */
  function nightfall() { tone(196, 0.8, 'sine', 0.22, 130); }

  /** Call from a user gesture so the browser lets sound start. */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.3;
    return muted;
  }

  function isMuted() { return muted; }

  return { chop, pickup, eat, hurt, swing, wolfDie, growl, build, fire, dawn, nightfall, unlock, toggleMute, isMuted };
}
