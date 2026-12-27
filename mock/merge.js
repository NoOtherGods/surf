import * as THREE from 'three';
/** One geometry from several with the same attributes, all indexed. */
export function mergeGeometries(list) {
  const out = new THREE.BufferGeometry();
  const total = list.reduce((s, g) => s + g.attributes.position.count, 0);
  for (const name of Object.keys(list[0].attributes)) {
    const size = list[0].attributes[name].itemSize;
    const all = new Float32Array(total * size);
    let o = 0;
    for (const g of list) {
      all.set(g.attributes[name].array, o);
      o += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const index = [];
  let o = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    if (g.index) for (const i of g.index.array) index.push(i + o);
    else for (let i = 0; i < n; i++) index.push(i + o);
    o += n;
  }
  return out.setIndex(index);
}
