import io, zipfile, base64, urllib.request

wanted = {'snow': ['Snow006', 'Snow004'], 'asphalt': ['Asphalt012', 'Asphalt025C'],
          'brick': ['Bricks059', 'Bricks075A'], 'bark': ['Bark012', 'Bark007'],
          'concrete': ['Concrete034', 'Concrete031'], 'plaster': ['PaintedPlaster017', 'Plaster001'],
          'wood': ['Wood051', 'Wood026'], 'siding': ['Planks012', 'WoodSiding008'],
          'metal': ['Metal032', 'Metal009'], 'fabric': ['Fabric030', 'Fabric004'],
          'leather': ['Leather026', 'Leather011']}
out = {}
for name, ids in wanted.items():
    for i in ids:
        try:
            req = urllib.request.Request(f'https://ambientcg.com/get?file={i}_1K-JPG.zip',
                                         headers={'User-Agent': 'winter-game-build'})
            z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(req, timeout=60).read()))
            maps = {}
            for key, end in (('c', '_Color.jpg'), ('n', '_NormalGL.jpg'), ('r', '_Roughness.jpg')):
                f = next(n for n in z.namelist() if n.endswith(end))
                maps[key] = 'data:image/jpeg;base64,' + base64.b64encode(z.read(f)).decode()
            out[name] = maps
            print('OK', name, i)
            break
        except Exception as e:
            print('FAIL', name, i, e)

open('src/tex.js', 'w').write('export default ' + repr(out))