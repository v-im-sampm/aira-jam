import type { Dir, FileEntry } from '../src/core/drive.ts';
/** A folder in memory that behaves like the browser's directory handle. `fault` can break writes on purpose. */
export class FakeDir implements Dir {
  readonly kind = 'directory'; readonly name: string; items = new Map<string, FakeDir | FakeFile>(); fault: { failAfter?: number; corrupt?: string; count: number };
  constructor(name: string, fault: FakeDir['fault'] = { count: 0 }) { this.name = name; this.fault = fault; }
  async *entries(): AsyncIterableIterator<[string, Dir | FileEntry]> { yield* [...this.items]; }
  async getDirectoryHandle(n: string, o?: { create?: boolean }): Promise<FakeDir> { let d = this.items.get(n); if (!d && o?.create) this.items.set(n, d = new FakeDir(n, this.fault)); if (!(d instanceof FakeDir)) throw new Error('NotFound'); return d; }
  async getFileHandle(n: string, o?: { create?: boolean }): Promise<FakeFile> { let f = this.items.get(n); if (!f && o?.create) this.items.set(n, f = new FakeFile(n, this.fault)); if (!(f instanceof FakeFile)) throw new Error('NotFound'); return f; }
  async removeEntry(n: string): Promise<void> { if (!this.items.delete(n)) throw new Error('NotFound'); }
  put(path: string, b: Uint8Array): void { const parts = path.split('/'), n = parts.pop()!; let d: FakeDir = this; for (const p of parts) { let x = d.items.get(p); if (!(x instanceof FakeDir)) d.items.set(p, x = new FakeDir(p, this.fault)); d = x as FakeDir; } const f = new FakeFile(n, this.fault); f.data = b; d.items.set(n, f); }
  all(at = ''): Map<string, Uint8Array> { const o = new Map<string, Uint8Array>(); for (const [n, e] of this.items) if (e instanceof FakeDir) for (const [p, b] of e.all(`${at}${n}/`)) o.set(p, b); else o.set(at + n, e.data); return o; }
}
export class FakeFile implements FileEntry {
  readonly kind = 'file'; readonly name: string; data: Uint8Array = new Uint8Array(); fault: FakeDir['fault'];
  constructor(name: string, fault: FakeDir['fault']) { this.name = name; this.fault = fault; }
  async getFile() { const d = this.data; return { size: d.length, arrayBuffer: async () => Uint8Array.from(d).buffer as ArrayBuffer }; }
  async createWritable() { let next: Uint8Array<ArrayBuffer> = new Uint8Array(); return { write: async (b: Uint8Array<ArrayBuffer>): Promise<void> => { if (this.fault.failAfter !== undefined && this.fault.count >= this.fault.failAfter) throw new Error('The drive was unplugged'); next = new Uint8Array(b); }, close: async () => { this.fault.count++; if (this.fault.corrupt === this.name) next[0] = (next[0] ?? 0) ^ 1; this.data = next; }, abort: async () => {} }; }
}
