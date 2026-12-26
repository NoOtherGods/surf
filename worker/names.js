// Names on the leaderboard are public, so keep them short, plain and civil.
const BAD = /n[i1]+gg|f[a4]gg?[o0]t|k[i1]ke|ch[i1]nk|sp[i1]c(?!e|y)|tr[a4]nn|r[e3]t[a4]rd|c[u]nt|f+u+c+k|sh[i1]t|b[i1]tch|wh[o0]re|sl[u]t|p[o0]rn|(?<![a-z])rape|p[e3]d[o0]|h[i1]tl[e3]r|naz[i1]|p[e3]n[i1]s|vag[i1]n|(?<!pea|han|hitch|bab)cock|d[i1]ck|c[o0]caine|k[i1]llyour|kys/;

/** A tidy version of the name, or null if it can't be used. */
export function tidyName(raw) {
  if (typeof raw !== 'string') return null;
  const name = [...raw.normalize('NFKC').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
  if (name.length < 2) return null;
  return BAD.test(name.toLowerCase().replace(/[ _-]/g, '').replace(/0/g, 'o').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[1!|]/g, 'i')) ? null : name;
}
