/**
 * Roland AIRA Compact pattern files (.PRM): plain text, one `KEY<TAB>= value` per line.
 *
 * A file is kept as its original lines. Reading looks values up; writing replaces only the characters of the value that
 * changed. Anything this app doesn't understand is therefore written back exactly as the unit wrote it.
 */
export class Prm {
  #lines: string[];
  #index = new Map<string, number>();

  private constructor(lines: string[]) {
    this.#lines = lines;
    lines.forEach((line, i) => {
      const eq = line.indexOf('=');
      if (eq < 0) return;
      const key = line.slice(0, eq).trim();
      if (this.#index.has(key)) throw new Error(`"${key}" appears twice, so this isn't a file the app can edit safely.`);
      this.#index.set(key, i);
    });
    if (!this.#index.size) throw new Error('This file has no settings in it.');
  }

  static parse(data: Uint8Array | string): Prm {
    const text = typeof data === 'string' ? data : latin1(data);
    if (text.length > 1_000_000) throw new Error('This file is far too large to be a pattern.');
    if (text.includes('\0')) throw new Error('This file is damaged or is not a pattern.');
    return new Prm(text.split('\n'));
  }

  get keys(): string[] { return [...this.#index.keys()]; }
  has(key: string): boolean { return this.#index.has(key); }

  /** The value as text, without the line ending. */
  raw(key: string): string {
    const line = this.#line(key);
    return line.slice(valueStart(line)).replace(/\s+$/, '');
  }

  int(key: string): number { return toInt(this.raw(key), key); }

  /** One `NAME=number` entry of a step line, such as NOTE1 of `BAR 3`. */
  field(key: string, name: string): number {
    const m = fieldPattern(name).exec(this.#line(key).slice(valueStart(this.#line(key))));
    if (!m) throw new Error(`"${key}" has no ${name}.`);
    return toInt(m[2]!, `${key} ${name}`);
  }

  set(key: string, value: number | string): void {
    const line = this.#line(key), at = valueStart(line), old = line.slice(at).replace(/\s+$/, '');
    const text = checked(value);
    if (text !== old) this.#lines[this.#index.get(key)!] = line.slice(0, at) + text + line.slice(at + old.length);
  }

  setField(key: string, name: string, value: number): void {
    if (this.field(key, name) === value) return;
    const line = this.#line(key), at = valueStart(line);
    this.#lines[this.#index.get(key)!] = line.slice(0, at) + line.slice(at).replace(fieldPattern(name), (_, before: string) => `${before}${name}=${checked(value)}`);
  }

  clone(): Prm { return new Prm([...this.#lines]); }
  toString(): string { return this.#lines.join('\n'); }
  toBytes(): Uint8Array { const s = this.toString(), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }

  #line(key: string): string {
    const i = this.#index.get(key);
    if (i === undefined) throw new Error(`This pattern has no "${key}".`);
    return this.#lines[i]!;
  }
}

const latin1 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
const valueStart = (line: string): number => { let i = line.indexOf('=') + 1; while (line[i] === ' ') i++; return i; };
const fieldPattern = (name: string): RegExp => new RegExp(`(^|\\s)${name}=(-?\\d+)(?=\\s|$)`);
const toInt = (text: string, what: string): number => { if (!/^-?\d+$/.test(text)) throw new Error(`${what} is "${text}", not a whole number.`); return Number(text); };
const checked = (v: number | string): string => {
  if (typeof v === 'number' && !Number.isSafeInteger(v)) throw new Error(`${v} can't be stored; patterns hold whole numbers.`);
  const s = String(v);
  if (!s || /[\r\n\0]/.test(s) || /[^\x20-\x7e]/.test(s)) throw new Error('That value can’t be stored in a pattern.');
  return s;
};
