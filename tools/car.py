import os, base64, urllib.request
url, data = os.environ.get('CAR_URL', ''), ''
if url:
    req = urllib.request.Request(url, headers={'User-Agent': 'winter-game-build'})
    data = base64.b64encode(urllib.request.urlopen(req, timeout=120).read()).decode()
open('src/carmodel.js', 'w').write('export default "' + data + '"')
open('src/game.js', 'a').write("\nimport {vehicles} from './vehicles.js'; vehicles({T, S, C, comp, me, drive: () => driving});\n")