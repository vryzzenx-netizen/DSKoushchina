import os, base64, urllib.request
url, data = os.environ.get('CAR_URL', ''), ''
if url:
    req = urllib.request.Request(url, headers={'User-Agent': 'winter-game-build'})
    data = base64.b64encode(urllib.request.urlopen(req, timeout=120).read()).decode()
open('src/carmodel.js', 'w').write('export default "' + data + '"')
g = open('src/game.js', encoding='utf-8').read()
if os.path.exists('src/vehicles.js'):
    g += "\nimport {vehicles} from './vehicles.js'; vehicles({T, S, C, comp, me, drive: () => driving});\n"
if os.path.exists('src/war.js'):
    g += "\nimport {war} from './war.js'; war({T, S, C, comp});\n"
open('src/game.js', 'w', encoding='utf-8').write(g)