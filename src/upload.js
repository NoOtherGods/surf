// Sends recorded runs to the site they were played on. Runs wait in local
// storage until the server has them, so a dropped connection loses nothing.
const KEY = 'thumbsurf.v1.queue';
const MOST = 15;
const UNSENT = 8; // without a code nothing is sent, so keep less

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
};
const write = (queue) => {
  while (queue.length) {
    try {
      localStorage.setItem(KEY, JSON.stringify(queue));
      return;
    } catch {
      queue.shift(); // full: drop the oldest
    }
  }
  try {
    localStorage.removeItem(KEY);
  } catch {}
};

export class Uploader {
  code = '';
  busy = false;
  onStatus = () => {};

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
    write([...read().filter((r) => r.id !== run.id), run].slice(this.code ? -MOST : -UNSENT));
  }

  async flush() {
    if (this.busy || !this.code) return;
    this.busy = true;
    try {
      for (let run; (run = read()[0]); ) {
        const sent = JSON.stringify(run);
        const r = await fetch('/api/runs', { method: 'POST', headers: { 'x-track-code': this.code }, body: sent });
        // 400 and 413 will never succeed, so don't let them block the rest.
        if (!r.ok && r.status !== 400 && r.status !== 413) break;
        write(read().filter((q) => q.id !== run.id || JSON.stringify(q) !== sent));
      }
    } catch {
      // Offline. Try again after the next run.
    }
    this.busy = false;
    this.onStatus(read().length);
  }

  clear() {
    write([]);
  }
}
