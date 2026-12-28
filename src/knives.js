// The knives, each built from shapes in code. All stand upright with the blade
// up, y = 0 where the blade meets the handle, the edge on the left and the flat
// facing the eye. Handles stay within what the hand closes round: about 1.1
// either side and 0.5 deep.
import * as THREE from 'three';
import { KINDS, bladeCode, live, patternOf } from './alive.js';
import { PLAIN } from './plain.js';

/** Many shapes as one mesh, so each colour costs one draw call. */
export function solid(geos, material) {
  const join = (name) => new THREE.Float32BufferAttribute(geos.flatMap((g) => [...(g.index ? g.toNonIndexed() : g).attributes[name].array]), 3);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', join('position'));
  out.setAttribute('normal', join('normal'));
  return new THREE.Mesh(out, material);
}

/**
 * Brushed metal. There is no room to reflect, so the shader makes one up: a sky,
 * a floor and two soft lights that slide over the steel as it turns. Set
 * material.kind to one of the moving skins, and needsUpdate, and it wears that.
 */
export function metal(color, { brush = 0, flat = false } = {}) {
  const material = new THREE.MeshLambertMaterial({ color, vertexColors: flat });
  material.polish = { value: 1 };
  material.accent = { value: new THREE.Color(0) }; // light of its own, faint
  material.seed = { value: patternOf(0) };
  material.kind = null;
  material.colours = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() } }; // for the still patterns
  material.mid = { value: 0 }; // where the middle of the blade is, half way up it
  material.onBeforeCompile = (shader) => {
    const code = material.kind && bladeCode(material.kind);
    Object.assign(shader.uniforms, { polish: material.polish, accent: material.accent }, code && { ...live, ...material.colours, uSeed: material.seed, uMid: material.mid });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest;${code ? 'attribute float keen;varying float vKeen;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position;${code ? 'vKeen = keen;' : ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float polish;\nuniform vec3 accent;\nvarying vec3 vRest;${code ? code.common : ''}`).replace(
      '#include <opaque_fragment>',
      `
      float grain = vRest.y * 46.0;
      float fine = 1.0 - smoothstep(0.3, 1.2, fwidth(grain));
      float scratch = (sin(grain + sin(vRest.x * 2.0)) + sin(grain * 2.7 + 1.3)) * 0.5 * fine * ${brush.toFixed(2)};
      // Real steel is never quite flat, so the light runs along it.
      vec3 n = normalize(normal + vec3(vRest.x * 0.12, scratch * 0.06 + (vRest.y - 4.0) * 0.035, 0.0));
      vec3 body = diffuseColor.rgb, lit = vec3(0.0);
      float shine = polish;
      ${code ? code.shape : ''}
      vec3 r = reflect(-normalize(vViewPosition), n);
      float room = mix(0.2, 0.62, smoothstep(-0.7, 0.5, r.y));
      room += 0.75 * smoothstep(0.2, 0.0, abs(r.x * 0.8 + r.y * 0.5 - 0.42)) + 0.5 * smoothstep(0.12, 0.0, abs(r.x * 0.9 - r.y * 0.3 + 0.55));
      vec3 warm = mix(vec3(0.86, 0.8, 1.05), vec3(1.12, 1.0, 0.86), smoothstep(-0.4, 0.8, r.y));
      float rim = pow(1.0 - saturate(dot(n, normalize(vViewPosition))), 4.0);
      ${code ? code.paint : ''}
      outgoingLight = body * (warm * (room * 1.25 + scratch * 0.05) * shine + 0.12) + lit + rim * (0.22 + accent * 1.5) + accent * (0.35 + 0.65 * body);
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `metal${brush}${flat}${material.kind}`;
  return material;
}

const mix = (a, b, t) => a + (b - a) * t;
const ease01 = (t) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/**
 * A blade, as strips running from base to point: the spine, the flats and the
 * ground bevels. Each strip is smooth along itself, with a crisp line between.
 * outline(t) gives, from 0 at the base to 1 at the point, where the spine and
 * the edge are. bevel and swedge are the shares of the width that are ground.
 */
function blade(outline, { rows = 72, thick = 0.17, bevel = 0.6, swedge = 0.26, ground = 0.08, clip = 0.58, point = 0.55 } = {}) {
  const all = Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows;
    const { spine, edge } = outline(t);
    const between = (u) => [mix(spine[0], edge[0], u), mix(spine[1], edge[1], u)];
    const open = ease01((t - ground) / 0.08);
    const top = ease01((t - clip) / 0.08);
    const thin = thick * (1 - 0.75 * Math.max(0, (t - point) / (1 - point)) ** 2);
    return { spine, edge, grind: between(1 - bevel * open), swedge: between(swedge * top), thin, top: mix(thin, 0.025, top), keen: mix(thin, 0.012, open) };
  });
  const lines = [
    (a) => [...a.spine, a.top], (a) => [...a.spine, -a.top], (a) => [...a.swedge, -a.thin], (a) => [...a.grind, -a.thin],
    (a) => [...a.edge, -a.keen], (a) => [...a.edge, a.keen], (a) => [...a.grind, a.thin], (a) => [...a.swedge, a.thin],
  ];
  return lines.map((line, k) => {
    const next = lines[(k + 1) % lines.length];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap((a) => [...line(a), ...next(a)]), 3));
    geo.setIndex(all.slice(1).flatMap((_, i) => [0, 1, 2, 2, 1, 3].map((c) => i * 2 + c)));
    geo.computeVertexNormals();
    return geo;
  });
}

/** An outline that stands straight up. spine(y) and edge(y) say how far to the side each is. */
const upright = (from, to, spine, edge) => (t) => {
  const y = mix(from, to, t);
  return { spine: [spine(y), y], edge: [edge(y), y] };
};
const bezier = (points, t) => {
  let p = points;
  while (p.length > 1) p = p.slice(1).map((b, i) => [mix(p[i][0], b[0], t), mix(p[i][1], b[1], t)]);
  return p[0];
};

const slab = (shape, depth, z, bevel) =>
  new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, z - depth / 2 + bevel);

/** One half of a butterfly knife's handle, hanging down from its pivot at the origin: two plates with room for the blade between. */
function plate(material, dark, latch) {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0.52).lineTo(0.3, 0.52).quadraticCurveTo(0.52, 0.52, 0.52, 0.3).lineTo(0.5, -0.9);
  s.bezierCurveTo(0.42, -2.6, 0.42, -4, 0.5, -5.6).bezierCurveTo(0.56, -7, 0.54, -8.4, 0.5, -9.6).quadraticCurveTo(0.44, -10.4, 0, -10.4);
  s.quadraticCurveTo(-0.44, -10.4, -0.5, -9.6).bezierCurveTo(-0.54, -8.4, -0.56, -7, -0.5, -5.6).bezierCurveTo(-0.42, -4, -0.42, -2.6, -0.5, -0.9).lineTo(-0.52, 0.3).quadraticCurveTo(-0.52, 0.52, -0.3, 0.52);
  for (let i = 0; i < 5; i++) {
    const y = -1.75 - i * 1.6;
    const [w, h] = [0.2, 0.36];
    const hole = new THREE.Path();
    hole.moveTo(w, y + h).absarc(0, y + h, w, 0, Math.PI, false).lineTo(-w, y - h).absarc(0, y - h, w, Math.PI, Math.PI * 2, false).lineTo(w, y + h);
    s.holes.push(hole);
  }
  const g = new THREE.Group();
  const spacer = new THREE.CylinderGeometry(0.3, 0.3, 0.4, 20).rotateX(Math.PI / 2).translate(0, -9.55, 0);
  const parts = [slab(s, 0.19, 0.29, 0.045), slab(s, 0.19, -0.29, 0.045), spacer];
  if (latch) {
    const bar = new THREE.Shape();
    bar.moveTo(-0.16, 0).lineTo(0.16, 0).lineTo(0.2, -1.05).quadraticCurveTo(0, -1.3, -0.2, -1.05).lineTo(-0.16, 0);
    parts.push(slab(bar, 0.22, 0, 0.05).translate(0, -10.2, 0));
  }
  // Screws: a head proud of the plate, with a dark socket in it.
  const both = (make) => [1, -1].flatMap((side) => [0, -9.55].map((y) => make(y ? 0.72 : 1).rotateX(Math.PI / 2).translate(0, y, side * 0.41)));
  parts.push(...both((k) => new THREE.CylinderGeometry(0.27 * k, 0.27 * k, 0.1, 24)));
  g.add(solid(parts, material), solid(both((k) => new THREE.CylinderGeometry(0.13 * k, 0.13 * k, 0.115, 6)), dark));
  return g;
}


/** A closed outline through points, rounded where it turns. */
function outline(points, round = 0.3) {
  const s = new THREE.Shape();
  const n = points.length;
  points.forEach((p, i) => {
    const [a, b] = [points[(i + n - 1) % n], points[(i + 1) % n]];
    const near = (q) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return mix2(p, q, Math.min(0.5, round / d));
    };
    const [from, to] = [near(a), near(b)];
    if (i === 0) s.moveTo(...from);
    else s.lineTo(...from);
    s.quadraticCurveTo(...p, ...to);
  });
  s.closePath();
  return s;
}
const mix2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

const ring = (x, y, radius, thick, turn = false) => {
  const g = new THREE.TorusGeometry(radius, thick, 12, 32);
  if (turn) g.rotateX(Math.PI / 2);
  return g.translate(x, y, 0);
};
/** A flattened band round the handle. */
const band = (y, w, d, tall, lean = 0) => new THREE.CylinderGeometry(1, 1, tall, 28).scale(w, 1, d).rotateZ(lean).translate(0, y, 0);
const screw = (y, z, r = 0.2) => [1, -1].map((side) => new THREE.CylinderGeometry(r, r, 0.12, 16).rotateX(Math.PI / 2).translate(0, y, side * z));
const straight = (x) => () => x;

// Each knife adds its parts to g and may return moving parts and ways to move.
// p: steel (the blade), grip (painted metal), dark (rubber), cord, glow.
const MAKE = {
  butterfly(g, p) {
    const flips = new THREE.Group();
    const long = 10.9;
    const past = (y, from) => Math.max(0, (y - from) / (long - from));
    const edge = solid(blade(upright(-0.75, long,
      (y) => mix(0.84, 0.42, past(y, 6.6) ** 1.6),
      (y) => (y < 0.9 ? -0.8 : mix(-0.8 - 0.14 * ease01((y - 0.9) / 0.5), 0.42, past(y, 5.6) ** 2.5))), { ground: 0.14 }), p.steel);
    flips.add(edge);
    const safe = plate(p.grip, p.dark);
    const bite = plate(p.grip, p.dark, true);
    safe.position.x = 0.62;
    bite.position.x = -0.62;
    g.add(flips, safe, bite);
    // Blade and handles grow together, so that it still folds shut.
    g.traverse((o) => o.geometry?.scale(1, 1.08, 1));
    return { edges: [edge], flips, bite, trick: 'flip', sized: true };
  },

  karambit(g, p) {
    // Traced along the handle: x and y on a side view, blade to the right and
    // back on top, turned so that the handle stands upright.
    const at = ([x, y], fat = 1) => {
      const [a, b] = [x - 440, 88 - y];
      const across = (0.923 * b - 0.386 * a) * 0.0275;
      return [across * fat, (0.923 * a + 0.386 * b) * 0.0275];
    };
    const along = (points) => {
      const path = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...at(q), 0)), false, 'centripetal');
      return (t) => path.getPoint(t).toArray().slice(0, 2);
    };
    const back = along([[446, 14], [560, 26], [660, 68], [738, 142], [778, 208], [792, 256]]);
    const belly = along([[430, 162], [500, 140], [565, 130], [650, 146], [728, 192], [792, 256]]);
    const edge = solid(blade((t) => ({ spine: back(t), edge: belly(t) }), { rows: 90, thick: 0.24, bevel: 0.62, swedge: 0.27, clip: 0.06, ground: 0.03, point: 0.4 }), p.steel);
    // Slimmer where the fingers close round it, full size at the guard.
    const slim = (points, fat) => points.map((q) => at(q, mix(fat, 1, ease01((q[0] - 370) / 50))));
    // Two layers: the core, and scales over it that leave three scoops carved
    // for the fingers.
    const top = [[466, 4], [440, -4], [424, 4], [396, 32], [345, 38], [300, 30], [215, 58], [130, 98], [92, 128], [80, 168], [120, 176], [156, 214]];
    const core = outline(slim([...top, [168, 198], [196, 188], [230, 194], [240, 164], [272, 148], [312, 160], [324, 130], [360, 116], [398, 132], [418, 178], [446, 168], [444, 90]], 0.86), 0.5);
    const scales = outline(slim([...top, [170, 190], [186, 150], [216, 146], [236, 184], [246, 158], [262, 106], [298, 108], [316, 152], [328, 124], [342, 76], [380, 80], [404, 136], [420, 170], [440, 162], [438, 90]], 0.86), 0.45);
    const panel = [1, -1].map((side) => slab(outline(slim([[428, 28], [426, 124], [386, 62]], 0.86), 0.2), 0.05, side * 0.32, 0.015));
    g.add(edge, solid([slab(core, 0.4, 0, 0.12), ...panel], p.dark), solid([slab(scales, 0.62, 0, 0.1)], p.slate));
    // The steel runs through the handle and out into the ring and its spur.
    const tang = outline(slim([[462, 8], [440, -8], [422, 0], [394, 27], [345, 33], [298, 23], [212, 51], [124, 91], [48, 150], [34, 186], [22, 226], [4, 270], [44, 284], [84, 304], [130, 294], [160, 258], [166, 214], [240, 150], [330, 110], [410, 140]], 0.86), 0.7);
    const middle = at([94, 234], 0.86);
    const hole = new THREE.Path();
    hole.absellipse(...middle, 1.34, 1.34, 0, Math.PI * 2);
    tang.holes.push(hole);
    const notches = [0, 1, 2, 3, 4].map((i) => {
      const [x, y] = at([118 - i * 15, 96 + i * 12], 0.86);
      return new THREE.CylinderGeometry(0.16, 0.16, 0.66, 10).rotateX(Math.PI / 2).translate(x, y, 0);
    });
    g.add(solid([slab(tang, 0.3, 0, 0.1), new THREE.TorusGeometry(1.45, 0.2, 10, 36).translate(...middle, 0), ...notches], p.grip));
    // The flat above the grind is darker, as on the real one.
    return { edges: [edge], tone: (strip) => (strip === 2 || strip === 6 ? 0.42 : 1), pivot: middle, trick: 'swing', sized: true };
  },

  bayonet(g, p) {
    const long = 11.4;
    const past = (y) => Math.max(0, (y - 8.4) / (long - 8.4));
    const edge = solid(blade(upright(-0.4, long, (y) => mix(0.74, 0.1, past(y) ** 1.3), (y) => mix(-0.74, 0.1, past(y) ** 1.9)), { bevel: 0.42, swedge: 0.3, clip: 0.7 }), p.steel);
    const guard = outline([[-1.55, 0.35], [2.7, 0.35], [2.7, -0.3], [-1.75, -0.3]], 0.25);
    const body = outline([[-0.85, -0.2], [0.85, -0.2], [1, -2.4], [0.9, -5], [1.02, -7.6], [-1.02, -7.6], [-0.9, -5], [-1, -2.4]], 0.5);
    const groove = [1, -1].map((side) => slab(outline([[0.02, 1.2], [0.34, 1.2], [0.3, 7.9], [0.06, 7.9]], 0.15), 0.03, side * 0.17, 0.006));
    g.add(edge, solid([slab(body, 0.94, 0, 0.26), ...groove], p.dark));
    // A ring that would go round a barrel, and a heavy pommel.
    g.add(solid([slab(guard, 0.62, 0, 0.1), ring(2.05, 0.03, 0.66, 0.17, true), band(-8.1, 0.98, 0.52, 1.1), ...screw(-1.5, 0.45), ...screw(-6.6, 0.45)], p.grip));
    g.add(solid([-2.8, -3.6, -4.4, -5.2].map((y) => band(y, 1.02, 0.5, 0.16)), p.dark));
    return { edges: [edge], trick: 'toss' };
  },

  m9(g, p) {
    const long = 11.8;
    const past = (y, from) => Math.max(0, (y - from) / (long - from));
    // Saw teeth along the back, then a scooped clip to the point.
    const back = (y) => {
      if (y > 7.6) return mix(1.02, -0.18, past(y, 7.6) ** 0.72);
      const tooth = y > 2 && y < 7 ? Math.abs((((y - 2) / 0.5) % 1) - 0.25) * 0.42 : 0;
      return 1.02 - tooth;
    };
    const edge = solid(blade(upright(-0.4, long, back, (y) => mix(-1.02, -0.18, past(y, 7.4) ** 2.2)), { rows: 132, thick: 0.22, bevel: 0.45, swedge: 0.22, clip: 0.67, ground: 0.1 }), p.steel);
    const guard = outline([[-1.9, 0.3], [-1.5, -0.35], [2.6, -0.35], [2.6, 0.35], [-1.4, 0.35]], 0.22);
    const slot = [1, -1].map((side) => slab(outline([[-0.1, 6.6], [0.36, 6.6], [0.36, 8], [-0.1, 8]], 0.22), 0.03, side * 0.215, 0.006));
    g.add(edge, solid([band(-4, 0.98, 0.5, 7.4), ...slot], p.dark));
    g.add(solid(Array.from({ length: 8 }, (_, i) => band(-1.1 - i * 0.82, 1.08, 0.56, 0.42)), p.dark));
    g.add(solid([slab(guard, 0.7, 0, 0.12), ring(2, 0, 0.7, 0.2, true), band(-8, 1.08, 0.58, 0.7), band(-8.45, 0.8, 0.44, 0.4)], p.grip));
    return { edges: [edge], trick: 'toss' };
  },

  paracord(g, p) {
    const long = 10.6;
    const past = (y, from) => Math.max(0, (y - from) / (long - from));
    const edge = solid(blade(upright(-0.6, long, (y) => mix(0.88, 0.25, past(y, 5.5) ** 1.7), (y) => (y < 0.8 ? -0.75 : mix(-0.75 - 0.33 * ease01((y - 0.8) / 0.8), 0.25, past(y, 5.8) ** 2.3))), { bevel: 0.5, swedge: 0.12, ground: 0.13 }), p.steel);
    // Bare steel with cord wound round it, crossing over on the flats.
    const tang = outline([[-0.8, 0], [0.85, 0], [0.85, -8.8], [0.4, -9.7], [-0.45, -9.7], [-0.8, -8.8]], 0.4);
    const hole = new THREE.Path();
    hole.absellipse(0, -8.85, 0.36, 0.36, 0, Math.PI * 2);
    tang.holes.push(hole);
    const wraps = Array.from({ length: 13 }, (_, i) => band(-0.55 - i * 0.6, 1.02, 0.42, 0.5, (i % 2 ? 1 : -1) * 0.13));
    const knots = Array.from({ length: 12 }, (_, i) => new THREE.SphereGeometry(1, 12, 8).scale(0.34, 0.24, 0.13).rotateZ(i % 2 ? 0.6 : -0.6).translate(0, -0.85 - i * 0.6, 0.42));
    const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -8.85, 0.3], [-0.5, -9.9, 0.3], [-0.3, -11.2, 0.1], [-0.9, -12.4, 0.2]].map((a) => new THREE.Vector3(...a))), 16, 0.17, 8);
    g.add(edge, solid([slab(tang, 0.34, 0, 0.05)], p.grip), solid([...wraps, ...knots, tail, new THREE.SphereGeometry(0.34, 14, 10).translate(-0.9, -12.4, 0.2)], p.cord));
    return { edges: [edge], trick: 'toss' };
  },

  // Original: a surfboard's fin, on a grip of striped wax and rope.
  fin(g, p) {
    const fin = (t) => ({
      spine: bezier([[1.05, 0], [1.05, 4.5], [0.2, 8.4], [-3.7, 11.2]], t),
      edge: bezier([[-2, 0.2], [-1, 2.6], [-0.9, 6.4], [-3.7, 11.2]], t),
    });
    const edge = solid(blade(fin, { thick: 0.24, bevel: 0.62, clip: 0.02, swedge: 0.2, ground: 0.02, point: 0.3 }), p.steel);
    const base = outline([[-2.1, 0.35], [1.25, 0.35], [1.25, -0.35], [-2.1, -0.35]], 0.3);
    g.add(edge, solid([slab(base, 0.66, 0, 0.12), band(-8.5, 0.9, 0.5, 0.4)], p.grip));
    const stripes = Array.from({ length: 10 }, (_, i) => band(-0.72 - i * 0.78, i % 2 ? 0.96 : 1.02, i % 2 ? 0.46 : 0.5, 0.8));
    g.add(solid(stripes.filter((_, i) => i % 2), p.cord), solid(stripes.filter((_, i) => i % 2 === 0), p.cream));
    return { edges: [edge], trick: 'toss', lean: 0.18 };
  },

  // Original: shards of light that hang in the air above the handle.
  prism(g, p) {
    const shard = (w, up, down, x, y, lean) => {
      const make = (h, at, flip) => new THREE.ConeGeometry(w, h, 6, 1, true).rotateY(0.3).rotateX(flip ? Math.PI : 0).scale(1, 1, 0.42).translate(0, at, 0);
      return [make(up, up / 2, false), make(down, -down / 2, true)].map((q) => {
        const flat = q.toNonIndexed();
        flat.computeVertexNormals();
        return flat.rotateZ(lean).translate(x, y, 0);
      });
    };
    // Each shard moves by itself. home is its middle, away how far it is thrown.
    const floats = new THREE.Group();
    const all = [
      { size: [1.15, 7.4, 3, 0, 4.4, 0], away: [0.6, 5, 0], tumble: [0.5, 3, 0.7] },
      { size: [0.45, 2.6, 1.2, -1.75, 3.5, 0.2], away: [-4.2, 1.5, 1.5], tumble: [2, 1, 4] },
      { size: [0.38, 2.1, 1, 1.65, 4.9, -0.22], away: [4, 2.4, -1], tumble: [-3, 2, -3] },
      { size: [0.26, 1.2, 0.7, -1.4, 7, 0.3], away: [-2.4, 6, 2], tumble: [4, -2, 3] },
    ];
    const shards = all.map(({ size, ...rest }) => {
      // A speck at the top of the blade, so its colours fade over all of it.
      const top = new THREE.BufferGeometry();
      top.setAttribute('position', new THREE.Float32BufferAttribute(Array(3).fill([0, 11.8, 0]).flat(), 3));
      top.setAttribute('normal', new THREE.Float32BufferAttribute(Array(3).fill([0, 1, 0]).flat(), 3));
      const part = solid([...shard(...size), top], p.steel);
      floats.add(part);
      return { part, home: [size[3] * 1.36, size[4] * 1.46, 0], ...rest };
    });
    const claw = [1, -1].map((side) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.5, -0.6], [1.3, 0.1], [1.5, 1.2], [1, 2.2]].map(([x, y]) => new THREE.Vector3(x * side, y, 0))), 20, 0.2, 10));
    g.add(floats, solid([band(-4.4, 0.92, 0.48, 7.6)], p.dark), solid([new THREE.SphereGeometry(0.5, 20, 14).translate(0, 0.1, 0), band(-2.4, 0.97, 0.52, 0.16), band(-4.4, 0.97, 0.52, 0.16), band(-6.4, 0.97, 0.52, 0.16)], p.glow));
    g.add(solid([...claw, band(-0.6, 1, 0.52, 0.5), band(-8.4, 0.98, 0.52, 0.6)], p.grip));
    return { edges: shards.map(({ part }) => part), floats, shards, trick: 'float' };
  },
};

/** The paints every knife shares, coloured by its finish. */
export function paints() {
  const lambert = (color) => new THREE.MeshLambertMaterial({ color });
  return {
    steel: metal('#ffffff', { brush: 1, flat: true }),
    grip: metal('#8b93a3', { brush: 0.4 }),
    dark: lambert('#2b2233'),
    slate: lambert('#565866'),
    cord: lambert('#6f7a4a'),
    cream: lambert('#f3e4c4'),
    glow: new THREE.MeshBasicMaterial({ color: '#35f2ff' }),
  };
}

/**
 * Makes a knife larger than life everywhere but where the fingers close on it:
 * the blade and guard in every direction, and the butt further out of the fist.
 */
function enlarge(knife, group) {
  group.traverse((o) => {
    if (!o.geometry) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const k = ease01((y + 0.9) / 1.3);
      const butt = ease01((-7.2 - y) / 0.9);
      at.setXYZ(i, x * (1 + 0.36 * k + 0.2 * butt), y > 0 ? y * 1.46 : y - 0.9 * butt, z * (1 + 0.3 * k + 0.15 * butt));
    }
    o.geometry.computeVertexNormals();
  });
}

/** Builds a knife. */
export function buildKnife(id, p) {
  const group = new THREE.Group();
  const knife = { id, group, pivot: [0, 0], ...MAKE[id](group, p) };
  if (!knife.sized) enlarge(knife, group);
  return knife;
}

/** Colours a knife. A blade fades through its colours from base to point. */
export function finish(knife, p, { blade: colours = ['#c9d3dc'], grip = '#8b93a3', shine = false, cord = '#6f7a4a', alive = null, still = null, seed = 0 } = {}) {
  p.grip.color.set(grip);
  p.cord.color.set(cord);
  p.glow.color.set(colours.at(-1)).lerp(new THREE.Color('#ffffff'), 0.25);
  p.steel.polish.value = shine === true ? 1.35 : shine || 1;
  const kind = alive ?? (PLAIN[still] ? still : null);
  if (p.steel.kind !== kind) {
    p.steel.kind = kind;
    p.steel.needsUpdate = true;
  }
  p.steel.seed.value.copy(patternOf(seed, still === 'hard' ? knife.id : null));
  // The fittings pick up a little of its light.
  p.grip.accent.value.set(alive ? KINDS[alive].cast : '#000000').multiplyScalar(alive ? 0.1 * KINDS[alive].glow : 0);
  p.cord.emissive.set(alive ? KINDS[alive].cast : '#000000').multiplyScalar(alive ? 0.16 * KINDS[alive].glow : 0);
  if (alive) p.steel.mid.value = middle(knife);
  Object.values(p.steel.colours).forEach((u, i) => u.value.set(colours[i] ?? colours.at(-1)));
  const stops = colours.map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  for (const { geometry } of knife.edges) {
    const at = geometry.attributes.position;
    geometry.computeBoundingBox();
    const long = geometry.boundingBox.max.y;
    const out = [];
    const strip = at.count / 8;
    for (let i = 0; i < at.count; i++) {
      const t = Math.max(0, Math.min(0.9999, at.getY(i) / long)) * (stops.length - 1);
      const k = Math.floor(t);
      c.copy(stops[k]).lerp(stops[Math.min(k + 1, stops.length - 1)], t - k);
      if (knife.tone) c.multiplyScalar(knife.tone(Math.floor(i / strip)));
      out.push(c.r, c.g, c.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
    if (kind) geometry.setAttribute('keen', new THREE.Float32BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => keen(knife, Math.floor(i / strip), i % 6)), 1));
  }
}

/** How far to the side the middle of a blade lies, 5 cm up. A karambit's bends well away. */
function middle(knife) {
  let [sum, n] = [0, 0];
  for (const { geometry } of knife.edges) {
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) if (Math.abs(at.getY(i) - 5) < 1.2) [sum, n] = [sum + at.getX(i), n + 1];
  }
  return n ? sum / n : 0;
}

// Of the strips blade() makes, the fourth to sixth lie along the edge. Each has
// six corners a row, of which the second, fifth and sixth are on its far line.
const keen = (knife, strip, corner) => {
  if (knife.floats) return 0.5; // shards are edges all over
  const far = corner === 1 || corner > 3;
  return strip === 4 || (strip === 3 && far) || (strip === 5 && !far) ? 1 : 0;
};
