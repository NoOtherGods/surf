/** Four bars of light round each hole in a floor. */
export function rims(holes) {
  return holes.flatMap(({ p, yaw, half, long }) => {
    const [r, f] = [[Math.cos(yaw), 0, -Math.sin(yaw)], [-Math.sin(yaw), 0, -Math.cos(yaw)]];
    const by = (x, z) => p.map((c, i) => c + r[i] * x + f[i] * z + (i === 1 ? 30 : 0));
    return [-1, 1].flatMap((s) => [{ p: by(s * half, 0), yaw, size: [26, 22, long * 2 + 26] }, { p: by(0, s * long), yaw, size: [half * 2, 22, 26] }]);
  });
}

/**
 * Arrows along the outside of every big turn in mid-air, as on a race track: the
 * ramp to land on is out of sight until riders have turned most of the way.
 */
export function signs({ pieces, path }) {
  return pieces.flatMap(({ type, turn = 0 }, k) => {
    if (type !== 'gap' || Math.abs(turn) < 40) return [];
    const way = path.filter((s) => s.piece === k);
    const out = Math.sign(turn); // to the right on a turn to the left
    const lift = pieces[k + 1]?.round ? 950 : 380; // over the wall of a corkscrew
    const count = Math.max(3, Math.round(Math.abs(turn) / 22));
    return Array.from({ length: count }, (_, i) => {
      const s = way[Math.min(way.length - 1, Math.floor(((i + 0.5) / count) * way.length))];
      const [r, f] = [[Math.cos(s.yaw), 0, -Math.sin(s.yaw)], [-Math.sin(s.yaw), 0, -Math.cos(s.yaw)]];
      // Two bars that meet in a point, ahead.
      return [-1, 1].map((up) => ({
        p: s.p.map((c, j) => c + r[j] * out * 1050 - f[j] * 90 + (j === 1 ? lift + up * 130 : 0)),
        yaw: s.yaw, lean: up * 0.6, size: [30, 330, 60],
      }));
    }).flat();
  });
}
