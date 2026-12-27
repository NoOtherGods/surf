// Takes a player's progress along to the home screen app. On an iPhone that app
// has its own memory and only knows the address it was added from, so the
// progress travels in the address: after the #, which no server ever sees.

export const CARRIED = /^#me-([\w-]+)$/;
const SKIP = new Set(['queue', 'opening']); // runs waiting to be sent, and the crash guard

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Everything saved under a prefix, as text for an address. Ghosts stay behind: they are long. */
export async function packProgress(store, prefix) {
  const all = {};
  for (const name of Object.keys(store)) {
    const k = name.slice(prefix.length);
    if (!name.startsWith(prefix) || SKIP.has(k)) continue;
    const value = JSON.parse(store.getItem(name));
    all[k] = value?.track ? { ...value, track: '' } : value;
  }
  const bytes = await through(new TextEncoder().encode(JSON.stringify(all)), new CompressionStream('deflate-raw'));
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export async function unpackProgress(text) {
  const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw'))));
}
