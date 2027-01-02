import os, zlib, struct

def icon():
    N = 48
    px = [[(0, 0, 0)] * N for _ in range(N)]
    def r(x, y, w, h, c):
        c = tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
        for j in range(max(0, y), min(N, y + h)):
            for i in range(max(0, x), min(N, x + w)): px[j][i] = c
    for y in range(36): r(0, y, N, 1, '%02x%02xf0' % (40 + y * 3, 120 + y * 2 + y // 2))
    for x, y, w in ((3, 6, 10), (31, 4, 12), (36, 13, 8)): r(x, y, w, 2, 'ffffff'); r(x + 2, y - 1, w - 5, 1, 'ffffff')
    r(0, 36, N, 12, 'e8eef6'); r(0, 43, N, 5, 'cfd9e8')
    r(16, 19, 21, 2, '7a1420'); r(15, 21, 23, 7, '9c1c2a'); r(17, 21, 9, 6, '9fd4f0'); r(27, 21, 9, 6, '9fd4f0'); r(26, 21, 1, 7, '7a1420')
    r(3, 28, 43, 9, 'b92434'); r(3, 28, 43, 1, 'e0606c'); r(3, 33, 43, 1, '7a1420'); r(22, 30, 4, 1, 'e8e8e8'); r(34, 30, 4, 1, 'e8e8e8')
    r(2, 34, 45, 3, 'b8bec6'); r(4, 30, 3, 3, 'fff2a8'); r(43, 30, 3, 3, 'ff8a2a')
    for x in (8, 34):
        r(x, 34, 9, 7, '14161a'); r(x + 1, 33, 7, 9, '14161a'); r(x + 2, 35, 5, 5, 'aab2bc'); r(x + 4, 37, 1, 1, '333a42')
    r(18, 40, 5, 3, '17181c'); r(25, 40, 5, 3, '17181c')
    r(19, 33, 4, 8, '24365c'); r(25, 33, 4, 8, '24365c'); r(19, 31, 10, 3, '2d4370')
    r(17, 21, 14, 11, '1f7a4a'); r(23, 21, 2, 11, 'e8e8e8'); r(14, 22, 3, 10, '18603a'); r(31, 22, 3, 10, '18603a')
    r(14, 32, 3, 3, 'e0a880'); r(31, 32, 3, 3, 'e0a880')
    r(22, 19, 4, 3, 'c88e68'); r(19, 10, 10, 10, 'e0a880'); r(18, 13, 1, 3, 'c88e68'); r(29, 13, 1, 3, 'c88e68')
    r(19, 7, 10, 3, '2c2e33'); r(18, 9, 12, 2, '2c2e33'); r(29, 10, 3, 1, '2c2e33')
    r(21, 13, 2, 2, '1a1a1a'); r(26, 13, 2, 2, '1a1a1a'); r(23, 15, 2, 2, 'c88e68'); r(21, 18, 6, 1, '6a3020'); r(20, 17, 8, 1, '8a5a40')
    S = 4
    raw = b''.join(b'\x00' + b''.join(bytes(px[y // S][x // S]) for x in range(N * S)) for y in range(N * S))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', N * S, N * S, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    os.makedirs('app/src/main/res/mipmap-xxxhdpi', exist_ok=True)
    open('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', 'wb').write(png)

icon()