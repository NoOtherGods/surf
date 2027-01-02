// Sends recorded runs to the site they were played on. Runs wait in local
// storage until the server has them, so a dropped connection loses nothing.
const KEY = 'thumbsurf.v1.queue';
const MOST = 15;

// Runs are long texts, and storage holds the page up while it writes. So they are kept in memory,
// and written down only when they could not be sent or the page may be about to close.
let runs = null; // { run, text }, oldest first
let kept = null; // whether the storage holds the same
const read = () => {
  if (runs) return runs;
  runs = [];
  try {
    runs = (JSON.parse(localStorage.getItem(KEY)) ?? []).map((run) => ({ run, text: JSON.stringify(run) }));
  } catch {}
  kept = true;
  return runs;
};
const write = (queue) => {
  runs = queue;
  kept = false;
};
/** Puts the runs that wait into storage. */
export const keepQueue = () => {
  const queue = [...read()];
  if (kept) return;
  kept = true;
  while (queue.length) {
    try {
      localStorage.setItem(KEY, `[${queue.map((q) => q.text).join()}]`);
      return;
    } catch {
      queue.shift(); // full: the oldest is only in memory
    }
  }
  try {
    localStorage.removeItem(KEY);
  } catch {}
};

/** Runs shrink to about a third. Older browsers send them as they are. */
export async function squeeze(text) {
  if (typeof CompressionStream === 'undefined') return text;
  const bytes = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return 'gz:' + btoa(s);
}

export class Uploader {
  code = '';
  player = '';
  share = false;
  busy = false;
  onStatus = () => {};
  onRank = () => {};

  headers() {
    return { 'x-player': this.player, ...(this.code && { 'x-track-code': this.code }) };
  }

  /** 'ok', 'wrong' or 'offline' */
  async check(code) {
    try {
      const r = await fetch('/api/track', { headers: { 'x-track-code': code }, cache: 'no-store' });
      return r.status === 204 ? 'ok' : r.status === 401 ? 'wrong' : 'offline';
    } catch {
      return 'offline';
    }
  }

  add(run) {
    // Only runs made while sharing was on may be shared without the code.
    const whole = { ...run, shared: this.share };
    write([...read().filter((q) => q.run.id !== run.id), { run: whole, text: JSON.stringify(whole) }].slice(-MOST));
  }

  /** The runs that may be sent as things stand. */
  waiting() {
    return read().filter(({ run }) => this.code || (this.share && run.shared));
  }

  async flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (let first; (first = this.waiting()[0]); ) {
        const { text: sent } = first;
        const r = await fetch('/api/runs', { method: 'POST', headers: this.headers(), body: await squeeze(sent) });
        // 400 and 413 will never succeed, so don't let them block the rest.
        if (!r.ok && r.status !== 400 && r.status !== 413) break;
        write(read().filter((q) => q !== first)); // a longer copy may have come meanwhile
        if (r.status === 200) this.onRank(await r.json());
      }
    } catch {
      // Offline. Try again after the next run.
    }
    keepQueue(); // whatever is left, or that nothing is
    this.busy = false;
    this.onStatus(this.waiting().length);
  }

  async board(board, kind) {
    const r = await fetch(`/api/board?${new URLSearchParams({ board, kind })}`, { headers: this.headers(), cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  /** The name as the server keeps it, or null if it can't be used. */
  async rename(name) {
    const r = await fetch('/api/player', { method: 'PUT', headers: this.headers(), body: name });
    if (r.status === 400) return null;
    if (!r.ok) throw new Error(r.status);
    return (await r.json()).name;
  }

  async forget() {
    const r = await fetch('/api/player', { method: 'DELETE', headers: this.headers() });
    if (!r.ok) throw new Error(r.status);
    this.clear();
  }

  clear() {
    write([]);
    keepQueue();
  }
}
