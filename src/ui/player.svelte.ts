/** Plays a T-8 pattern three ways: stand-in sounds, the T-8's sounds over MIDI, or the T-8's own sequencer following this clock. */
import { UNITS } from '../core/units.ts';
import { t8Step, type T8Pattern, type T8Sound } from '../core/t8-play.ts';
import { Voices } from './voices.ts';

export type Mode = 'app' | 'notes' | 'clock';
const AHEAD = 110, DRUM_NOTES: Record<string, number> = { BD: 36, SD: 38, HT: 50, LT: 47, CH: 42, OH: 46 };
const remembered = (k: string, d: number): number => { try { const n = Number(localStorage.getItem(k)); return n > 0 ? n : d; } catch { return d; } };

class Player {
  playing = $state(false);
  mode = $state<Mode>('app');
  bpm = $state(remembered('jam-bpm', 120));
  /** Steps since Play, or -1. */
  step = $state(-1);
  trouble = $state('');
  #voices?: Voices;
  #midi?: MIDIAccess;
  #worker?: Worker;
  #source?: () => T8Pattern;
  #next = { n: 0, at: 0, tick: 0 };
  #shown: { n: number; at: number }[] = [];
  #frame = 0;

  setBpm(n: number): void { if (!Number.isFinite(n)) return; this.bpm = Math.min(240, Math.max(40, Math.round(n))); try { localStorage.setItem('jam-bpm', String(this.bpm)); } catch { /* it just won't be remembered */ } }
  get #stepMs(): number { return 15000 / this.bpm; }
  #port(): MIDIOutput | undefined { return [...this.#midi?.outputs.values() ?? []].find((o) => o.state === 'connected' && UNITS.t8.port.test(o.name ?? '')); }

  async setMode(m: Mode): Promise<void> {
    this.stop(); this.trouble = ''; if (m === 'app') { this.mode = m; return; }
    if (!navigator.requestMIDIAccess) { this.trouble = 'This browser can’t talk to the T-8. Use Chrome or Edge.'; return; }
    try { this.#midi ??= await navigator.requestMIDIAccess(); } catch { this.trouble = 'The browser blocked MIDI. Allow it in this page’s site settings, then try again.'; return; }
    this.#midi.onstatechange = () => { if (this.mode !== 'app' && !this.#port()) { this.stop(); this.trouble = 'The T-8 was disconnected.'; } };
    if (!this.#port()) { this.trouble = 'No T-8 found. Connect it by USB and switch it on normally, not as a drive.'; return; }
    this.mode = m;
  }

  /** `slot` is the stored pattern the T-8 should switch to when its own sequencer plays. */
  async play(source: () => T8Pattern, slot: number): Promise<void> {
    if (this.playing) return this.stop(); this.#source = source; this.trouble = '';
    if (this.mode === 'app') { this.#voices ??= new Voices(); await this.#voices.ctx.resume(); this.#voices.begin(); }
    const out = this.#port(); if (this.mode !== 'app' && !out) { this.trouble = 'No T-8 found. Connect it by USB and switch it on normally, not as a drive.'; return; }
    const at = performance.now() + 80; this.#next = { n: 0, at, tick: 0 }; this.#shown = [];
    if (this.mode === 'clock') { this.#send([0xc0 | (UNITS.t8.midi.programChannel - 1), slot], at - 70); this.#send([0xfa], at - 3); }
    const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),20)'], { type: 'text/javascript' })); this.#worker = new Worker(url); URL.revokeObjectURL(url);
    this.#worker.onmessage = () => { this.#pump(); }; this.playing = true; this.#pump(); this.#follow();
  }
  stop(): void {
    if (!this.playing) return; this.playing = false; this.step = -1; this.#worker?.terminate(); cancelAnimationFrame(this.#frame); this.#voices?.end();
    const after = Math.max(this.#next.at, performance.now()) + 5;
    if (this.mode === 'clock') this.#send([0xfc], after);
    if (this.mode === 'notes') for (const ch of [2, 10]) { this.#send([0xb0 | (ch - 1), 123, 0], after); this.#send([0xb0 | (ch - 1), 120, 0], after); }
  }
  /** Plays one sound now, for hearing a change as it's made. */
  async tap(e: T8Sound): Promise<void> {
    if (this.playing || this.mode === 'clock') return;
    if (this.mode === 'app') { this.#voices ??= new Voices(); await this.#voices.ctx.resume(); this.#voices.play(e, this.#voices.ctx.currentTime + 0.005 + e.at * this.#stepMs / 1000, this.#stepMs / 1000); } else this.#notes(e, performance.now());
  }
  #send(b: number[], at: number): void { try { this.#port()?.send(b, at); } catch { this.trouble = 'The T-8 stopped answering.'; } }
  #notes(e: T8Sound, t: number): void {
    const ch = e.kind === 'bass' ? 1 : 9, note = e.kind === 'bass' ? e.note : DRUM_NOTES[e.drum]; if (note === undefined) return;
    const at = t + e.at * this.#stepMs; this.#send([0x90 | ch, note, e.velocity], at); // Short enough to end before the closest repeat, a quarter of a step later.
    this.#send([0x80 | ch, note, 0], at + (e.kind === 'bass' ? e.length * this.#stepMs : Math.min(40, this.#stepMs / 5)));
  }
  #pump(): void {
    if (!this.playing) return; const now = performance.now(), x = this.#next;
    // After a long stall, carry on from now instead of rushing to catch up.
    if (x.at < now - 250) x.at = now + 20;
    while (x.at < now + AHEAD) {
      const ms = this.#stepMs; this.#shown.push({ n: x.n, at: x.at });
      if (this.mode === 'clock') for (let k = 0; k < 6; k++) this.#send([0xf8], x.at + k * ms / 6);
      else { let sounds: T8Sound[] = []; try { sounds = t8Step(this.#source!(), x.n); } catch (e) { this.trouble = e instanceof Error ? e.message : String(e); this.stop(); return; }
        for (const e of sounds) if (this.mode === 'notes') this.#notes(e, x.at); else { const c = this.#voices!.ctx; this.#voices!.play(e, c.currentTime + (x.at - now) / 1000 + e.at * ms / 1000, ms / 1000); } }
      x.n++; x.at += ms;
    }
  }
  #follow = (): void => { if (!this.playing) return; const now = performance.now(); while (this.#shown.length > 1 && this.#shown[1]!.at <= now) this.#shown.shift(); const s = this.#shown[0]; this.step = s && s.at <= now ? s.n : -1; this.#frame = requestAnimationFrame(this.#follow); };
}
export const player = new Player();
