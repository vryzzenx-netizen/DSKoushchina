import ICONS from './icons.js';

export function hud() {
  const map = {'Машина': 'car', 'Время': 'sun-moon', 'Планшет': 'tablet', 'Рация': 'radio', '⚙ Графика': 'settings',
    'Техника': 'truck', 'Война': 'swords', 'Сесть': 'log-in', 'Выход': 'log-out', 'Покинуть': 'log-out',
    'Прыжок': 'chevrons-up', 'Полёт': 'feather', '▲': 'arrow-up', '▼': 'arrow-down', 'ОГОНЬ': 'crosshair',
    'Кувалда': 'hammer', 'Дробовик': 'target', 'Ракетница': 'rocket', 'Динамит': 'bomb', 'Вид 1 / 3': 'eye',
    'Ночное зрение': 'moon', 'Убрать': 'x', 'Закрыть': 'x', 'Отмена': 'x', 'СБРОС': 'bomb', 'АТАКА': 'target',
    'ВЗРЫВ': 'flame', 'УДАР': 'siren', 'Боевой режим': 'shield', 'Телепорт': 'map-pin', 'Где я': 'locate-fixed',
    'Камера вниз': 'arrow-down-to-line', 'Тепловизор': 'thermometer'};
  let css = `button{border:1px solid #d9b36c66!important;box-shadow:0 4px 14px #0009,inset 0 1px 0 #fff3;
      text-shadow:0 1px 2px #000;letter-spacing:.3px;transition:transform .08s,filter .08s}
    button:not([style*="background"]){background:linear-gradient(160deg,#2b3446e6,#0b0f18e6)!important}
    button:active{transform:scale(.9)!important;filter:brightness(1.7);box-shadow:0 0 16px #e8c278}
    button[data-i]{font-size:0!important;min-width:44px;min-height:38px;color:#f3e6c8}
    button[data-i]::before{content:'';display:inline-block;width:23px;height:23px;vertical-align:middle;background:currentColor;
      -webkit-mask:center/contain no-repeat;mask:center/contain no-repeat}
    #joy{border:2px solid #d9b36c88!important;background:radial-gradient(#0000 35%,#0b0f18aa)!important;box-shadow:0 0 18px #0008}
    #knob{background:radial-gradient(circle at 35% 30%,#fff,#b9975a)!important;box-shadow:0 4px 10px #000a}
    #info{font-weight:600;background:#0b0f18aa;border-left:3px solid #d9b36c;border-radius:6px;padding:3px 10px}`;
  for (const [name, svg] of Object.entries(ICONS)) {
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/<!--[\s\S]*?-->/, ''))}")`;
    css += `button[data-i="${name}"]::before{-webkit-mask-image:${url};mask-image:${url}}`;
  }
  document.head.appendChild(document.createElement('style')).textContent = css;
  // текст кнопок не меняется, чтобы остальной код их находил
  setInterval(() => {
    for (const b of document.querySelectorAll('button')) {
      const name = map[b.textContent];
      if (name && ICONS[name]) { b.dataset.i = name; b.title = b.textContent; }
      else delete b.dataset.i;
    }
  }, 300);
}