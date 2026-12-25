"""Writes the plain-bar figure 1 of the live client's lettering as tiny one-glyph fonts (our own drawing)."""
import struct
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'public' / 'fonts'


def table_sum(data):
    data += b'\0' * (-len(data) % 4)
    return sum(struct.unpack(f'>{len(data) // 4}I', data)) & 0xFFFFFFFF


def build(weight, stem):
    height, side = 700, 95
    advance = stem + 2 * side + 60
    x0 = (advance - stem) // 2
    box = (x0, 0, x0 + stem, height)
    glyph = struct.pack('>5h', 1, *box) + struct.pack('>HH', 3, 0) + bytes([1] * 4)
    glyph += struct.pack('>4h', x0, 0, stem, 0) + struct.pack('>4h', 0, height, 0, -height)
    glyph += b'\0' * (-len(glyph) % 4)
    cmap = struct.pack('>HHHHI', 0, 1, 3, 1, 12)
    cmap += struct.pack('>7H', 4, 32, 0, 4, 4, 1, 0) + struct.pack('>HHHHH', 0x31, 0xFFFF, 0, 0x31, 0xFFFF)
    cmap += struct.pack('>hhHH', 1 - 0x31, 1, 0, 0)
    family, style = 'Bar One', str(weight)
    entries = {1: family, 2: 'Regular', 3: f'{family} {style}', 4: f'{family} {style}', 6: f'BarOne-{style}'}
    text, records = b'', b''
    for key, value in entries.items():
        raw = value.encode('utf-16-be')
        records += struct.pack('>6H', 3, 1, 0x409, key, len(raw), len(text))
        text += raw
    name = struct.pack('>3H', 0, len(entries), 6 + len(records)) + records + text
    os2 = struct.pack('>HhHHH', 4, advance, weight, 5, 0) + struct.pack('>11h', *([0] * 11)) + bytes(10)
    os2 += struct.pack('>4I', 1, 0, 0, 0) + b'NONE' + struct.pack('>3H', 0x40, 0x31, 0x31)
    os2 += struct.pack('>3h2H', 965, -250, 0, 965, 250) + struct.pack('>2I', 1, 0) + struct.pack('>2h3H', 490, height, 0, 32, 1)
    head = struct.pack('>IIIIHHqq4hHHhhh', 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, 1000, 0, 0, *box, 0, 8, 2, 0, 0)
    tables = {
        b'OS/2': os2,
        b'cmap': cmap,
        b'glyf': glyph,
        b'head': head,
        b'hhea': struct.pack('>IhhhHhhhhhh4hhH', 0x10000, 965, -250, 0, advance, x0, x0, x0 + stem, 1, 0, 0, 0, 0, 0, 0, 0, 2),
        b'hmtx': struct.pack('>HhHh', advance, 0, advance, x0),
        b'loca': struct.pack('>3H', 0, 0, len(glyph) // 2),
        b'maxp': struct.pack('>IH13H', 0x10000, 2, 4, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
        b'name': name,
        b'post': struct.pack('>IIhhIIIII', 0x30000, 0, -100, 50, 0, 0, 0, 0, 0),
    }
    offset = 12 + 16 * len(tables)
    index, body = b'', b''
    for tag, data in sorted(tables.items()):
        index += tag + struct.pack('>3I', table_sum(data), offset + len(body), len(data))
        body += data + b'\0' * (-len(data) % 4)
    font = struct.pack('>I4H', 0x10000, len(tables), 128, 3, len(tables) * 16 - 128) + index + body
    at = font.index(tables[b'head']) + 8
    return font[:at] + struct.pack('>I', (0xB1B0AFBA - table_sum(font)) & 0xFFFFFFFF) + font[at + 4:]


OUT.mkdir(parents=True, exist_ok=True)
for weight, stem in ((400, 84), (500, 98), (600, 114), (700, 132)):
    (OUT / f'bar-one-{weight}.ttf').write_bytes(build(weight, stem))
