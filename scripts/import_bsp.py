#!/usr/bin/env python3
"""Converts a Source map (.bsp, version 19 to 21, uncompressed) for the game.

    python3 scripts/import_bsp.py map.bsp out.bin [--above Z]

Writes solid brushes, trigger volumes and lit, flat-coloured faces. No textures
are copied. The output is a derivative of the map: check its license, and do not
commit or publish it without the author's permission.
"""
import json, re, struct, sys
import numpy as np

SOLID = 0x1 | 0x2 | 0x8 | 0x10000  # solid, window, grate, player clip
NODRAW = 0x4 | 0x2 | 0x80 | 0x40 | 0x200  # sky, 2D sky, nodraw, trigger, skip

src, out = sys.argv[1:3]
above = float(sys.argv[sys.argv.index('--above') + 1]) if '--above' in sys.argv else -1e9
data = open(src, 'rb').read()
magic, version = struct.unpack_from('<4si', data)
assert magic == b'VBSP' and 19 <= version <= 21, f'unsupported map {magic} {version}'
lumps = [struct.unpack_from('<ii', data, 8 + 16 * i) for i in range(64)]


def lump(i, dtype):
    o, l = lumps[i]
    return np.frombuffer(data[o:o + l], dtype=np.dtype(dtype))


text = data[lumps[0][0]:sum(lumps[0])].decode('latin1')
ents = [dict(re.findall(r'"([^"]*)" "([^"]*)"', e)) for e in re.findall(r'\{(.*?)\}', text, re.S)]
planes = lump(1, [('n', '<3f4'), ('d', '<f4'), ('type', '<i4')])
verts = lump(3, '<f4').reshape(-1, 3)
nodes = lump(5, [('plane', '<i4'), ('kids', '<2i4'), ('mn', '<3i2'), ('mx', '<3i2'), ('face', '<u2'), ('faces', '<u2'), ('area', '<i2'), ('pad', '<i2')])
texinfo = lump(6, [('tex', '<8f4'), ('light', '<8f4'), ('flags', '<i4'), ('data', '<i4')])
texdata = lump(2, [('colour', '<3f4'), ('name', '<i4'), ('size', '<4i4')])
faces = lump(7, [('plane', '<u2'), ('side', 'u1'), ('on', 'u1'), ('edge', '<i4'), ('edges', '<i2'), ('info', '<i2'), ('disp', '<i2'),
                 ('fog', '<i2'), ('styles', '4u1'), ('light', '<i4'), ('area', '<f4'), ('mins', '<2i4'), ('size', '<2i4'),
                 ('orig', '<i4'), ('prims', '<u2'), ('prim', '<u2'), ('smooth', '<u4')])
light = lump(8, [('rgb', '3u1'), ('e', 'i1')])
leafs = lump(10, [('contents', '<i4'), ('cluster', '<i2'), ('area', '<i2'), ('mn', '<3i2'), ('mx', '<3i2'), ('lface', '<u2'), ('lfaces', '<u2'),
                  ('lbrush', '<u2'), ('lbrushes', '<u2'), ('water', '<i2'), ('pad', '<i2')])
edges = lump(12, '<u2').reshape(-1, 2)
surfedges = lump(13, '<i4')
models = lump(14, [('mn', '<3f4'), ('mx', '<3f4'), ('origin', '<3f4'), ('head', '<i4'), ('face', '<i4'), ('faces', '<i4')])
leafbrushes = lump(17, '<u2')
brushes = lump(18, [('side', '<i4'), ('sides', '<i4'), ('contents', '<i4')])
sides = lump(19, [('plane', '<u2'), ('info', '<i2'), ('disp', '<i2'), ('bevel', '<i2')])


def model_brushes(m):
    found, stack = set(), [int(models[m]['head'])]
    while stack:
        n = stack.pop()
        if n < 0:
            leaf = leafs[-1 - n]
            found.update(leafbrushes[leaf['lbrush']:leaf['lbrush'] + leaf['lbrushes']].tolist())
        else:
            stack.extend(nodes[n]['kids'].tolist())
    return sorted(found)


def origin(e):
    return np.array([float(x) for x in e.get('origin', '0 0 0').split()])


def turn(v):
    """Source is Z up with +X forward; the game is Y up with -Z forward."""
    x, y, z = v[..., 0], v[..., 1], v[..., 2]
    return np.stack([-y, z, -x], -1)


plane_ids, plane_list = {}, []


def brush_planes(b, at):
    ids = []
    for s in sides[brushes[b]['side']:brushes[b]['side'] + brushes[b]['sides']]:
        p = planes[s['plane']]
        n = turn(np.array(p['n'], float))
        key = (*np.round(n, 6).tolist(), round(float(p['d'] + np.dot(p['n'], at)), 3))
        if key not in plane_ids:
            plane_ids[key] = len(plane_list)
            plane_list.append(key)
        ids.append(plane_ids[key])
    return ids


def bounds(ids):
    lo, hi = [-1e9] * 3, [1e9] * 3
    for i in ids:
        n = plane_list[i][:3]
        for a in range(3):
            if n[a] > 0.9999:
                hi[a] = plane_list[i][3]
            if n[a] < -0.9999:
                lo[a] = -plane_list[i][3]
    return lo, hi


solid = []
visible = [(0, np.zeros(3))]
triggers = []
for b in model_brushes(0):
    if brushes[b]['contents'] & SOLID and not brushes[b]['contents'] & 0x20:
        ids = brush_planes(b, np.zeros(3))
        if bounds(ids)[1][1] > above:
            solid.append(ids)
for e in ents:
    m = e.get('model', '')
    if not m.startswith('*'):
        continue
    m, at, cls = int(m[1:]), origin(e), e['classname']
    if at[2] + models[m]['mx'][2] < above and at[2] < above:
        continue
    if cls == 'func_brush':
        solid += [brush_planes(b, at) for b in model_brushes(m)]
    unseen = e.get('rendermode', '0') != '0' and e.get('renderamt') == '0'
    if cls in ('func_brush', 'func_illusionary') and not unseen:
        visible.append((m, at))
    if cls in ('trigger_teleport', 'trigger_push'):
        for b in model_brushes(m):
            ids = brush_planes(b, at)
            lo, hi = bounds(ids)
            triggers.append({'class': cls, 'name': e.get('targetname', ''), 'target': e.get('target', ''), 'planes': ids, 'lo': lo, 'hi': hi,
                             'speed': e.get('speed'), 'dir': e.get('pushdir')})

names = data[lumps[43][0]:sum(lumps[43])]
table = lump(44, '<i4')
CELL = 4096
chunks = {}
for m, at in visible:
    for f in faces[models[m]['face']:models[m]['face'] + models[m]['faces']]:
        info = texinfo[f['info']]
        if info['flags'] & NODRAW:
            continue
        name = names[table[texdata[info['data']]['name']]:].split(b'\0')[0].decode().lower()
        if name.startswith('tools/') and 'black' not in name:
            continue
        e = surfedges[f['edge']:f['edge'] + f['edges']]
        q = verts[np.where(e >= 0, edges[np.abs(e), 0], edges[np.abs(e), 1])].astype(float)
        if (q + at)[:, 2].max() < above:
            continue
        kind = 2 if 'water' in name else 1 if 'glass' in name else 3 if name.startswith(('grids/', 'neons/', 'custom/rainbow')) else 0
        colour = np.array(texdata[info['data']]['colour'], float)
        if f['light'] >= 0 and not kind:
            w, h = f['size'] + 1
            lm = light[f['light'] // 4:f['light'] // 4 + w * h]
            lv = info['light'].reshape(2, 4)
            uv = q @ lv[:, :3].T + lv[:, 3] - f['mins']
            u = np.clip(np.round(uv[:, 0]).astype(int), 0, w - 1)
            v = np.clip(np.round(uv[:, 1]).astype(int), 0, h - 1)
            s = lm[v * w + u]
            lit = s['rgb'] * (2.0 ** s['e'].astype(float))[:, None] / 255
        else:
            lit = np.ones((len(q), 3)) * (1 if not kind else 1)
        rgb = np.clip(colour * lit * 2.0, 0, 1) ** (1 / 2.2)
        if kind == 3:
            # Black tiles with a bright edge, or all edge. The dark average colour is that of the edge.
            rgb = np.zeros((len(q), 3)) if 'rainbow' in name else np.clip(colour / max(colour.max(), 1e-6) * (0.56 if 'white' in name else 1), 0, 1) * np.ones((len(q), 1))
        n = planes[f['plane']]['n'] * (-1 if f['side'] else 1)
        p = turn(q + at)
        c = tuple(np.floor(p.mean(0) / CELL).astype(int).tolist()) + (kind,)
        chunk = chunks.setdefault(c, {'pos': [], 'rgb': [], 'nrm': [], 'idx': [], 'uv': []})
        base = len(chunk['pos'])
        chunk['pos'] += np.round(p).astype(int).tolist()
        chunk['rgb'] += np.round(rgb * 255).astype(int).tolist()
        chunk['nrm'] += [np.round(turn(np.array(n, float)) * 127).astype(int).tolist()] * len(q)
        if kind == 3:
            tv = info['tex'].reshape(2, 4)
            tile = (q @ tv[:, :3].T + tv[:, 3]) / texdata[info['data']]['size'][:2]
            tile -= np.floor(tile.min(0))
            chunk['uv'] += (tile * (not name.startswith('neons/'))).round(4).tolist()
        # Source winds clockwise.
        for i in range(1, len(q) - 1):
            chunk['idx'] += [base, base + i + 1, base + i]

blobs, parts = bytearray(), {}


def put(name, array):
    while len(blobs) % 4:
        blobs.append(0)
    parts[name] = [len(blobs), len(array)]
    blobs.extend(array.tobytes())


put('planes', np.array(plane_list, '<f4').ravel())
put('counts', np.array([len(s) for s in solid], 'u1'))
put('sides', np.array([i for s in solid for i in s], '<u4'))
meshes = []
for i, (key, c) in enumerate(sorted(chunks.items())):
    put(f'p{i}', np.array(c['pos'], '<i2').ravel())
    put(f'c{i}', np.array(c['rgb'], 'u1').ravel())
    put(f'n{i}', np.array(c['nrm'], 'i1').ravel())
    put(f'i{i}', np.array(c['idx'], '<u4'))
    if key[3] == 3:
        put(f'u{i}', np.array(c['uv'], '<f4').ravel())
    meshes.append(key[3])
spots = [{'class': e['classname'], 'name': e.get('targetname', ''), 'pos': turn(origin(e)).tolist(), 'angle': float(e.get('angles', '0 0 0').split()[1])}
         for e in ents if e.get('classname') in ('info_teleport_destination', 'info_player_teamspawn', 'info_player_terrorist')]
head = json.dumps({'version': 1, 'parts': parts, 'meshes': meshes, 'triggers': triggers, 'spots': spots}, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
open(out, 'wb').write(b'SURF' + struct.pack('<I', len(head)) + head + bytes(blobs))
print(f'{len(solid)} solid brushes, {len(triggers)} triggers, {len(meshes)} meshes, '
      f'{sum(len(c["idx"]) // 3 for c in chunks.values())} triangles, {(8 + len(head) + len(blobs)) / 1e6:.2f} MB')
