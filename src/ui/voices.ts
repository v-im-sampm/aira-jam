/** Stand-in T-8 sounds made in the browser. A sketch to write with, not a copy of the hardware. */
import type { T8Sound } from '../core/t8-play.ts';

export class Voices {
  readonly ctx: AudioContext;
  #noise: AudioBuffer;
  #out?: GainNode;
  #bass?: { osc: OscillatorNode; filter: BiquadFilterNode; amp: GainNode };
  #openHat?: GainNode;
  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.#noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate); const d = this.#noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  /** Builds a fresh set of sounds, so stopping can drop everything already queued. */
  begin(): void {
    this.end(); const c = this.ctx, out = c.createGain(), squash = c.createDynamicsCompressor(); out.gain.value = 0.55; squash.threshold.value = -14; squash.ratio.value = 4; out.connect(squash).connect(c.destination); this.#out = out;
    const osc = c.createOscillator(), filter = c.createBiquadFilter(), amp = c.createGain(); osc.type = 'sawtooth'; filter.type = 'lowpass'; filter.Q.value = 9; filter.frequency.value = 300; amp.gain.value = 0; osc.connect(filter).connect(amp).connect(out); osc.start(); this.#bass = { osc, filter, amp };
  }
  end(): void {
    const out = this.#out, b = this.#bass; if (!out || !b) return; const t = this.ctx.currentTime; out.gain.setTargetAtTime(0, t, 0.008); b.osc.stop(t + 0.1); setTimeout(() => out.disconnect(), 150); this.#out = this.#bass = this.#openHat = undefined;
  }
  /** `t` is on the audio clock, `step` is seconds a step lasts. */
  play(e: T8Sound, t: number, step: number): void {
    if (!this.#out) this.begin(); t = Math.max(t, this.ctx.currentTime + 0.002); const v = (e.velocity / 127) ** 1.5;
    if (e.kind === 'bass') return this.#note(e, t, step, v);
    if (e.drum === 'BD') { this.#tone(t, 150, 46, 0.06, 0.42, v * 1.15); this.#burst(t, 'highpass', 2500, 0.006, v * 0.25); }
    else if (e.drum === 'SD') { this.#tone(t, 260, 180, 0.03, 0.13, v * 0.5); this.#burst(t, 'bandpass', 2400, 0.17, v * 0.75, 0.6); }
    else if (e.drum === 'LT') this.#tone(t, 190, 95, 0.09, 0.32, v * 0.85);
    else if (e.drum === 'HT') for (const [k, d] of [[0, 0.012], [0.011, 0.012], [0.022, 0.13]] as const) this.#burst(t + k, 'bandpass', 1300, d, v * 0.8, 1.4);
    else { const open = e.drum === 'OH', g = this.#burst(t, 'highpass', 7800, open ? 0.34 : 0.045, v * 0.42); this.#openHat?.gain.cancelScheduledValues(t); this.#openHat?.gain.setTargetAtTime(0, t, 0.006); this.#openHat = open ? g : undefined; }
  }
  #shape(t: number, long: number, v: number): GainNode { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, v), t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.001 + long); g.connect(this.#out!); return g; }
  #tone(t: number, from: number, to: number, bend: number, long: number, v: number): void { const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + bend); o.connect(this.#shape(t, long, v)); o.start(t); o.stop(t + long + 0.05); }
  #burst(t: number, type: BiquadFilterType, hz: number, long: number, v: number, q = 0.7): GainNode { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.#shape(t, long, v); s.buffer = this.#noise; f.type = type; f.frequency.value = hz; f.Q.value = q; s.connect(f).connect(g); s.start(t, Math.random() * 0.5); s.stop(t + long + 0.05); return g; }
  #glide = false;
  #note(e: Extract<T8Sound, { kind: 'bass' }>, t: number, step: number, v: number): void {
    const { osc, filter, amp } = this.#bass!, hz = 440 * 2 ** ((e.note - 69) / 12), end = t + e.length * step, loud = 0.28 + v * 0.14;
    if (this.#glide) osc.frequency.setTargetAtTime(hz, t, 0.022); else osc.frequency.setValueAtTime(hz, t);
    amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(loud, t, 0.002);
    filter.frequency.cancelScheduledValues(t); if (!this.#glide) filter.frequency.setTargetAtTime(Math.min(9000, 700 + v * 2600), t, 0.002); filter.frequency.setTargetAtTime(260, t + 0.012, 0.09);
    if (!e.slide) amp.gain.setTargetAtTime(0, end, 0.012); this.#glide = e.slide;
  }
}
