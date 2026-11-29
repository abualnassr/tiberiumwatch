#!/usr/bin/env python3
"""Optimize GLB files by downscaling embedded textures to game-ready 512px WebP/JPEG."""
import io
import json
import os
import struct
import sys
from PIL import Image


def pad4(b: bytes, fill: bytes = b'\x00') -> bytes:
    rem = len(b) % 4
    return b if rem == 0 else b + fill * (4 - rem)


def optimize_glb(src_path: str, dst_path: str, max_tex: int = 512, quality: int = 84):
    raw = open(src_path, 'rb').read()
    magic, ver, length = struct.unpack_from('<III', raw, 0)
    assert magic == 0x46546C67 and ver == 2, f'Not glTF 2.0 GLB: {src_path}'

    off = 12
    gltf = None
    bin_chunk = b''
    while off + 8 <= len(raw):
        clen, ctype = struct.unpack_from('<II', raw, off)
        off += 8
        cdata = raw[off:off + clen]
        off += clen
        if ctype == 0x4E4F534A:
            gltf = json.loads(cdata.decode('utf-8'))
        elif ctype == 0x004E4942:
            bin_chunk = cdata

    assert gltf is not None

    images = gltf.get('images', [])
    bvs = gltf.get('bufferViews', [])
    img_bv_set = {im['bufferView'] for im in images if 'bufferView' in im}

    # Rebuild BIN buffer: keep non-image bufferViews verbatim, replace image bufferViews with optimized bytes
    new_bin = bytearray()
    bv_remap = {}
    for idx, bv in enumerate(bvs):
        boff = bv.get('byteOffset', 0)
        blen = bv['byteLength']
        if idx in img_bv_set:
            continue
        while len(new_bin) % 4:
            new_bin.append(0)
        new_off = len(new_bin)
        new_bin.extend(bin_chunk[boff:boff + blen])
        bv_remap[idx] = (new_off, blen)

    for im in images:
        bv_idx = im.get('bufferView')
        if bv_idx is None:
            continue
        bv = bvs[bv_idx]
        boff = bv.get('byteOffset', 0)
        blen = bv['byteLength']
        img_bytes = bin_chunk[boff:boff + blen]
        pil = Image.open(io.BytesIO(img_bytes))
        if max(pil.size) > max_tex:
            pil.thumbnail((max_tex, max_tex), Image.Resampling.LANCZOS)
        has_alpha = pil.mode in ('RGBA', 'LA') and (pil.getextrema()[-1][0] < 250)
        buf = io.BytesIO()
        if has_alpha:
            pil.convert('RGBA').save(buf, format='PNG', optimize=True)
            im['mimeType'] = 'image/png'
        else:
            pil.convert('RGB').save(buf, format='JPEG', quality=quality, optimize=True)
            im['mimeType'] = 'image/jpeg'
        opt_bytes = buf.getvalue()
        while len(new_bin) % 4:
            new_bin.append(0)
        new_off = len(new_bin)
        new_bin.extend(opt_bytes)
        bv_remap[bv_idx] = (new_off, len(opt_bytes))

    for idx, (new_off, new_len) in bv_remap.items():
        bvs[idx]['byteOffset'] = new_off
        bvs[idx]['byteLength'] = new_len

    bin_out = pad4(bytes(new_bin), b'\x00')
    if gltf.get('buffers'):
        gltf['buffers'][0]['byteLength'] = len(bin_out)
    json_out = pad4(json.dumps(gltf, separators=(',', ':')).encode('utf-8'), b' ')

    total_len = 12 + 8 + len(json_out) + 8 + len(bin_out)
    os.makedirs(os.path.dirname(os.path.abspath(dst_path)), exist_ok=True)
    with open(dst_path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total_len))
        f.write(struct.pack('<II', len(json_out), 0x4E4F534A))
        f.write(json_out)
        f.write(struct.pack('<II', len(bin_out), 0x004E4942))
        f.write(bin_out)

    print(f'{os.path.basename(dst_path)}: {len(raw)//1024} KB -> {total_len//1024} KB')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print('Usage: opt_glb.py <src_dir> <dst_dir> [max_tex]')
        sys.exit(1)
    src_dir, dst_dir = sys.argv[1], sys.argv[2]
    max_tex = int(sys.argv[3]) if len(sys.argv) > 3 else 512
    for fn in sorted(os.listdir(src_dir)):
        if fn.endswith('.glb'):
            optimize_glb(os.path.join(src_dir, fn), os.path.join(dst_dir, fn), max_tex)
