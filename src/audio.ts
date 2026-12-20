// Tiny sound engine: synthesized sfx + a soft generative loop + browser speech.
// Everything is generated at runtime, so there are no audio files to ship.
import { settings, saveSettings } from './settings';
import { rankVoices } from './voice';

// Stop the music if nobody has touched the screen for this long (tablet left on, screen still lit).
const IDLE_MS = 5 * 60 * 1000;

class AudioSys {
  private idleTimer?: number;
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicTimer?: number;
  private step = 0;
  private voice: SpeechSynthesisVoice | null = null;

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = settings.muted ? 0 : 0.8;
      this.master.connect(this.ctx.destination);
      this.pickVoice();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = () => this.pickVoice();
      }
      this.startMusic();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.sleep();
      });
      window.addEventListener('pagehide', () => this.sleep());
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.touchIdle();
  }

  /** Silence everything (screen off, app backgrounded, or nobody has touched it for a while). */
  private sleep(): void {
    window.clearTimeout(this.idleTimer);
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  /** Called on every touch: restart the idle countdown. Any touch also resumes the audio (see unlock). */
  private touchIdle(): void {
    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.sleep(), IDLE_MS);
  }

  get muted(): boolean {
    return settings.muted;
  }

  setMuted(m: boolean): void {
    settings.muted = m;
    saveSettings();
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
    if (m && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  private candidates(): SpeechSynthesisVoice[] {
    if (!('speechSynthesis' in window)) return [];
    return rankVoices(window.speechSynthesis.getVoices());
  }

  private pickVoice(): void {
    const list = this.candidates();
    this.voice = list.find((v) => v.name === settings.voice) ?? list[0] ?? null;
  }

  /** Parent shortcut: switch to the next good voice and say hello in it. */
  nextVoice(): string | null {
    const list = this.candidates().slice(0, 8);
    if (!list.length) return null;
    const i = list.findIndex((v) => v === this.voice);
    this.voice = list[(i + 1) % list.length];
    settings.voice = this.voice.name;
    saveSettings();
    const who = this.voice.name.replace(/\(.*?\)|microsoft|google|online|natural/gi, '').trim() || 'your helper';
    this.speak(`Hi! I'm ${who}. Let's go diving!`);
    return this.voice.name;
  }

  speak(text: string): void {
    if (settings.muted || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (this.voice) u.voice = this.voice;
      u.lang = this.voice?.lang ?? 'en-US';
      u.rate = 0.9; // slow enough for little ears, not slowed-down robot
      u.pitch = 1.05; // near natural; the old high pitch sounded synthetic
      window.speechSynthesis.speak(u);
    } catch {
      /* speech is a nice-to-have */
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, vol: number, f0: number, f1: number, type: BiquadFilterType = 'bandpass'): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
  }

  pop(): void {
    this.noise(0.09, 0.5, 2400, 900, 'highpass');
    this.tone(700, 0.08, 'sine', 0.18, 0, 320);
  }
  /** The toy ball getting bumped: a soft, low thud, much gentler than pop(). */
  bump(): void {
    this.tone(300, 0.1, 'sine', 0.05, 0, 200);
  }
  tap(): void {
    this.tone(520, 0.06, 'triangle', 0.14);
  }
  wrong(): void {
    this.tone(330, 0.2, 'sine', 0.16, 0, 230);
  }
  tick(i: number): void {
    this.tone(392 * Math.pow(1.122, i), 0.12, 'triangle', 0.16);
  }
  good(): void {
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.18, i * 0.07));
  }
  coin(): void {
    this.tone(988, 0.07, 'square', 0.08);
    this.tone(1319, 0.2, 'square', 0.08, 0.07);
  }
  whoosh(): void {
    this.noise(0.7, 0.35, 300, 2200);
  }
  slurp(): void {
    this.noise(0.6, 0.3, 1800, 350);
    this.tone(500, 0.5, 'sine', 0.1, 0, 140);
  }
  eat(): void {
    this.tone(440, 0.05, 'sine', 0.12);
    this.tone(660, 0.06, 'sine', 0.1, 0.05);
  }
  /** Something big swims past: a low rumble. */
  rumble(): void {
    this.noise(1.4, 0.45, 220, 60, 'lowpass');
    this.tone(70, 1.2, 'sine', 0.14, 0, 45);
  }
  plop(): void {
    this.tone(260, 0.22, 'sine', 0.2, 0, 90);
    this.noise(0.12, 0.25, 900, 300, 'lowpass');
  }
  horn(): void {
    this.tone(196, 0.45, 'sawtooth', 0.07);
    this.tone(147, 0.6, 'sawtooth', 0.07, 0.35);
  }
  fanfare(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'square', 0.07, i * 0.1));
    this.tone(1047, 0.5, 'triangle', 0.12, 0.4);
  }

  private startMusic(): void {
    if (this.musicTimer || !this.ctx) return;
    const penta = [262, 294, 330, 392, 440, 523, 587];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || settings.muted) return;
      this.step++;
      if (this.step % 8 === 0) this.tone(131, 1.6, 'triangle', 0.05);
      if (Math.random() < 0.7) {
        const f = penta[Math.floor(Math.random() * penta.length)];
        this.tone(f, 1.1, 'triangle', 0.035);
      }
    }, 520);
  }
}

export const audio = new AudioSys();
