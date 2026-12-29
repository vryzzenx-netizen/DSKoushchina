import xml.etree.ElementTree as E, json, math, os
r = E.parse('map_osm.xml').getroot()
b = r.find('bounds').attrib
la = (float(b['minlat']) + float(b['maxlat'])) / 2
lo = (float(b['minlon']) + float(b['maxlon'])) / 2
k = math.cos(math.radians(la))
N, out = {}, {'b': [], 'r': [], 't': [], 'f': []}
tags = lambda e: {x.get('k'): x.get('v') for x in e.findall('tag')}
for n in r.findall('node'):
    p = (round((float(n.get('lon'))-lo)*111320*k, 1), round(-(float(n.get('lat'))-la)*111320, 1))
    N[n.get('id')] = p
    if tags(n).get('natural') == 'tree': out['t'].append(p)
W = {w.get('id'): [N[x.get('ref')] for x in w.findall('nd') if x.get('ref') in N] for w in r.findall('way')}

def height(t):
    try:
        if 'height' in t: return float(t['height'])
        return float(t.get('building:levels', 2)) * 3
    except ValueError: return 6

def area(t, p):
    if len(p) < 4 or p[0] != p[-1]: return
    if 'building' in t: out['b'].append([height(t), p[:-1]])
    elif t.get('natural') == 'wood' or t.get('landuse') == 'forest': out['f'].append(p[:-1])

for w in r.findall('way'):
    t, p = tags(w), W[w.get('id')]
    if len(p) < 2: continue
    if 'highway' in t:
        foot = t['highway'] in ('footway', 'path', 'steps', 'track', 'cycleway')
        out['r'].append([2 if foot else 7, p])
    elif t.get('natural') == 'tree_row':
        for a, c in zip(p, p[1:]):
            m = max(1, int(math.dist(a, c) // 6))
            out['t'] += [(a[0]+(c[0]-a[0])*i/m, a[1]+(c[1]-a[1])*i/m) for i in range(m)]
    else: area(t, p)

for rel in r.findall('relation'):
    t = tags(rel)
    if t.get('type') != 'multipolygon': continue
    parts = [W[m.get('ref')][:] for m in rel.findall('member')
             if m.get('type') == 'way' and m.get('role') != 'inner' and m.get('ref') in W]
    parts = [p for p in parts if len(p) > 1]
    while parts:
        ring = parts.pop()
        while ring[0] != ring[-1]:
            for i, q in enumerate(parts):
                if q[0] == ring[-1]: ring += parts.pop(i)[1:]; break
                if q[-1] == ring[-1]: ring += parts.pop(i)[::-1][1:]; break
            else: break
        area(t, ring)

os.makedirs('app/src/main/assets', exist_ok=True)
open('app/src/main/assets/map.js', 'w').write('window.MAP=' + json.dumps(out))