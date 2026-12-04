import { Game } from './game.js';
import { LEVELS, CLASSIC, CHAPTERS, DRONES, SUPERS, CODEX, findLevel, starCostToNext } from './catalog.js';
import { SURFACE_LABELS } from './surface.js';

const canvas = document.getElementById('view');
const ui = document.getElementById('ui');
const flash = document.getElementById('flash');
const game = new Game(canvas);
window.__GAME__ = game;

const SAVE_KEY = 'dimensions-repro-v1';
const save = loadSave();
applySave();

let screen = 'boot';
const params = new URLSearchParams(location.search);
const touchCapable = window.matchMedia('(pointer: coarse)').matches;
if (touchCapable) document.body.classList.add('touch');

game.onEnd = (result) => {
  if (result.id && result.id !== 'attract') {
    save.best[result.id] = Math.max(save.best[result.id] || 0, result.score);
    save.stars[result.id] = Math.max(save.stars[result.id] || 0, result.stars);
    writeSave();
  }
  show('result', result);
};
game.onPauseChange = (paused) => {
  document.getElementById('pause')?.classList.toggle('show', paused);
};

if (params.get('level')) {
  const level = findLevel(params.get('level'));
  if (level) begin(level, { bot: params.get('bot') === '1', god: params.get('god') !== '0' && params.get('bot') === '1' });
  else bootMenu();
} else bootMenu();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  if (screen === 'play') paintHud();
  flash.style.opacity = String(Math.min(0.55, game.hitFlash * 0.5));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function bootMenu() {
  game.startAttract();
  show('menu');
}

function show(name, extra) {
  screen = name;
  if (name === 'menu') ui.innerHTML = menuHtml();
  else if (name === 'map') ui.innerHTML = mapHtml();
  else if (name === 'classic') ui.innerHTML = classicHtml();
  else if (name === 'hangar') ui.innerHTML = hangarHtml();
  else if (name === 'help') ui.innerHTML = helpHtml();
  else if (name === 'play') ui.innerHTML = hudHtml();
  else if (name === 'result') ui.innerHTML = resultHtml(extra);
  bind(name, extra);
}

function bind(name, extra) {
  ui.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.sfx.ensure();
      game.sfx.ui();
      const dest = btn.dataset.go;
      if (['menu', 'map', 'classic', 'hangar', 'help'].includes(dest) && game.mode !== 'attract') game.startAttract();
      show(dest);
    });
  });
  ui.querySelectorAll('[data-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.sfx.ensure();
      const level = findLevel(btn.dataset.level);
      if (level) begin(level);
    });
  });
  ui.querySelectorAll('[data-drone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.drone = btn.dataset.drone;
      writeSave();
      show('hangar');
    });
  });
  ui.querySelectorAll('[data-super]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.super = btn.dataset.super;
      writeSave();
      show('hangar');
    });
  });
  ui.querySelector('[data-upgrade]')?.addEventListener('click', () => {
    const id = save.drone;
    const rank = save.ranks[id] || 1;
    const cost = starCostToNext(rank);
    if (rank < 4 && freeStars() >= cost) {
      save.ranks[id] = rank + 1;
      save.spent += cost;
      writeSave();
      show('hangar');
    }
  });
  const two = ui.querySelector('#two');
  const hard = ui.querySelector('#hard');
  const mute = ui.querySelector('#mute');
  two?.addEventListener('change', () => { save.twoPlayer = two.checked; writeSave(); });
  hard?.addEventListener('change', () => { save.hardcore = hard.checked; writeSave(); });
  mute?.addEventListener('change', () => {
    save.mute = mute.checked;
    applySave();
    writeSave();
  });
  ui.querySelector('[data-resume]')?.addEventListener('click', () => game.togglePause());
  ui.querySelector('[data-quit]')?.addEventListener('click', () => {
    game.paused = false;
    bootMenu();
  });
  ui.querySelector('[data-retry]')?.addEventListener('click', () => {
    const level = findLevel(extra?.id);
    if (level) begin(level);
  });
  ui.querySelector('[data-next]')?.addEventListener('click', () => {
    const idx = LEVELS.findIndex((l) => l.id === extra?.id);
    if (idx >= 0 && LEVELS[idx + 1]) begin(LEVELS[idx + 1]);
  });
  ui.querySelector('#touchsuper')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    game.superQueued.add('Space');
  });
}

function begin(level, extra = {}) {
  const drone = droneById(save.drone);
  const superId = superById(save.super);
  const lockedDrone = drone && totalStars() < drone.unlock;
  const lockedSuper = superId && totalStars() < superId.unlock;
  game.sfx.ensure();
  game.start(level, {
    drone: lockedDrone ? 'attack' : save.drone,
    rank: save.ranks[lockedDrone ? 'attack' : save.drone] || 1,
    super: lockedSuper ? 'bomb' : save.super,
    hardcore: save.hardcore || level.hardcore,
    twoPlayer: save.twoPlayer && !extra.bot,
    bot: !!extra.bot,
    god: !!extra.god,
    attract: false,
  });
  show('play');
}

function menuHtml() {
  return `<section class="card">
    <p class="kicker">FAN REMAKE · 非官方</p>
    <h1>几何战争<span>维度 · 三维网格上的双摇杆射击</span></h1>
    <p class="lead">在平面、球面、圆柱、胶囊、环面和立方体上移动、射击、收集几何块。无人机、超级状态、闸门、重力井和首领都在。</p>
    <p class="meta">已获得星星 ${totalStars()} · 每关的最佳分数会记在这台浏览器里</p>
    <div class="row">
      <button class="primary" data-go="map">冒险</button>
      <button data-go="classic">经典 / 进化</button>
      <button data-go="hangar">机库</button>
      <button data-go="help">操作</button>
    </div>
    <p class="lead">WASD 移动，鼠标瞄准并按住左键射击。空格释放超级状态。Esc 暂停。</p>
  </section>`;
}

function mapHtml() {
  const groups = CHAPTERS.map((ch) => {
    const levels = LEVELS.filter((l) => l.chapter === ch.id).map((level, indexInChapter) => {
      const globalIndex = LEVELS.findIndex((l) => l.id === level.id);
      const open = globalIndex === 0 || (save.stars[LEVELS[globalIndex - 1].id] || 0) > 0;
      const stars = save.stars[level.id] || 0;
      const best = save.best[level.id] || 0;
      return `<button class="level ${open ? '' : 'lock'}" data-level="${open ? level.id : ''}" ${open ? '' : 'disabled'}>
        <b>${level.name}</b><span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
        <small>${SURFACE_LABELS[level.surface.type]} · ${level.blurb}${best ? ` · 最佳 ${best.toLocaleString('en-US')}` : ''}</small>
      </button>`;
    }).join('');
    return `<div class="chapter">${ch.name} · ${ch.sub}</div>${levels}`;
  }).join('');
  return `<section class="card">
    <p class="kicker">ADVENTURE</p>
    <h1>冒险<span>${totalStars()} / ${LEVELS.length * 3} 星</span></h1>
    ${optionsHtml()}
    <div class="list">${groups}</div>
    <div class="row"><button data-go="menu">返回</button></div>
  </section>`;
}

function classicHtml() {
  const items = CLASSIC.map((level) => {
    const stars = save.stars[level.id] || 0;
    const best = save.best[level.id] || 0;
    return `<button class="level" data-level="${level.id}">
      <b>${level.name}</b><span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
      <small>${level.mode} · ${SURFACE_LABELS[level.surface.type]} · ${level.blurb}${best ? ` · 最佳 ${best.toLocaleString('en-US')}` : ''}</small>
    </button>`;
  }).join('');
  return `<section class="card">
    <p class="kicker">CLASSIC</p>
    <h1>经典与进化<span>限时、一条命、国王、和平、幽闭、波次、库存、蝎尾、彩虹、狙击、硬核</span></h1>
    ${optionsHtml()}
    <div class="list">${items}</div>
    <div class="row"><button data-go="menu">返回</button></div>
  </section>`;
}

function hangarHtml() {
  const drone = droneById(save.drone) || DRONES[0];
  const rank = save.ranks[drone.id] || 1;
  const cost = starCostToNext(rank);
  const drones = DRONES.map((d) => {
    const open = totalStars() >= d.unlock;
    const on = save.drone === d.id;
    return `<button class="pick ${open ? '' : 'lock'}" data-drone="${open ? d.id : ''}" ${open ? '' : 'disabled'}>
      <b>${on ? '● ' : ''}${d.name}</b><span>${open ? `Lv ${save.ranks[d.id] || 1}` : `${d.unlock} 星`}</span>
      <small>${d.desc}</small>
    </button>`;
  }).join('');
  const supers = SUPERS.map((s) => {
    const open = totalStars() >= s.unlock;
    const on = save.super === s.id;
    return `<button class="pick ${open ? '' : 'lock'}" data-super="${open ? s.id : ''}" ${open ? '' : 'disabled'}>
      <b>${on ? '● ' : ''}${s.name}</b><span>${open ? '可用' : `${s.unlock} 星`}</span>
      <small>${s.desc}</small>
    </button>`;
  }).join('');
  const codex = CODEX.map(([id, name, text]) => `<p><strong>${name}</strong>　${text}</p>`).join('');
  return `<section class="card help">
    <p class="kicker">HANGAR</p>
    <h1>机库<span>可用星星 ${freeStars()}</span></h1>
    <p>当前无人机：${drone.name}　等级 ${rank}/4</p>
    <div class="row">
      <button data-upgrade ${rank >= 4 || freeStars() < cost ? 'disabled' : ''}>${rank >= 4 ? '已满级' : `升级（${cost} 星）`}</button>
    </div>
    <div class="chapter">无人机</div>
    <div class="list">${drones}</div>
    <div class="chapter">超级状态</div>
    <div class="list">${supers}</div>
    <div class="chapter">敌人</div>
    ${codex}
    <div class="row"><button data-go="menu">返回</button></div>
  </section>`;
}

function helpHtml() {
  return `<section class="card help">
    <p class="kicker">CONTROLS</p>
    <h1>怎么打</h1>
    <p><strong>移动</strong>　WASD。手柄左摇杆。触屏左半屏。</p>
    <p><strong>瞄准 / 射击</strong>　鼠标指向并按住左键。单人时也可以用方向键。手柄右摇杆。触屏右半屏。J 或左 Ctrl 也会开火。</p>
    <p><strong>超级状态</strong>　空格，或触屏上的按钮。收集几何块积满能量。硬核模式下不可用。</p>
    <p><strong>双人</strong>　在关卡列表里打开。玩家二用方向键移动，IJKL 瞄准射击，U 放超级状态。</p>
    <p><strong>几何块</strong>　绿色八面体。捡起来提高倍率，死亡后倍率回到 1。金齿轮会偷吃它们。</p>
    <p><strong>闸门</strong>　从中间穿过去。橙色两端是致命的。子弹打在门上会反弹，反弹击杀分数 ×4.5。</p>
    <p><strong>重力井</strong>　先打一发激活，再贴到近处打碎核心。</p>
    <p><strong>结算</strong>　分数关可以按 Enter 在达到一星后提前结束。三星会自动结算。</p>
    <div class="row"><button data-go="menu">返回</button></div>
  </section>`;
}

function optionsHtml() {
  return `<div class="row">
    <label class="meta"><input id="two" type="checkbox" ${save.twoPlayer ? 'checked' : ''}/> 双人同屏</label>
    <label class="meta"><input id="hard" type="checkbox" ${save.hardcore ? 'checked' : ''}/> 硬核改装</label>
    <label class="meta"><input id="mute" type="checkbox" ${save.mute ? 'checked' : ''}/> 静音</label>
  </div>`;
}

function hudHtml() {
  return `<div class="hud">
    <div class="top">
      <div><div class="score" id="score">0</div><div class="mult" id="mult">x1</div></div>
      <div class="obj"><b id="obj-title"></b><span id="obj-sub"></span></div>
      <div>
        <div class="lives" id="lives"></div>
        <div class="timer" id="timer"></div>
        <div class="meter" title="超级状态"><i id="meter"></i></div>
        <div class="tag" id="ammo"></div>
      </div>
    </div>
    <div class="bottom">
      <div>
        <div class="tag" id="loadout"></div>
        <div class="warn" id="warn"></div>
      </div>
      <div class="boss" id="boss"></div>
      <div class="tag" id="surf"></div>
    </div>
    <div id="floaters"></div>
    <div class="sticks"><div class="stick l"><i id="knobL"></i></div><div class="stick r"><i id="knobR"></i></div></div>
    <button id="touchsuper" type="button">超级</button>
    <div id="pause">
      <p class="kicker">PAUSED</p>
      <h1>暂停</h1>
      <div class="row">
        <button class="primary" data-resume type="button">继续</button>
        <button data-quit type="button">回到标题</button>
      </div>
    </div>
  </div>`;
}

function paintHud() {
  const v = game.view || {};
  const score = document.getElementById('score');
  if (!score) return;
  score.textContent = (v.score || 0).toLocaleString('en-US');
  document.getElementById('mult').textContent = `x${v.multiplier || 1}`;
  const title = game.level?.name || '';
  document.getElementById('obj-title').textContent = title;
  document.getElementById('obj-sub').textContent = v.objective || '';
  const lives = (v.lives || []).map((n) => (n > 0 ? '●'.repeat(Math.max(0, n)) : '×')).join('  ');
  document.getElementById('lives').textContent = lives;
  const timer = document.getElementById('timer');
  if (v.timeLimit > 0) {
    const left = Math.max(0, v.timeLimit - v.time);
    timer.textContent = left.toFixed(1);
  } else timer.textContent = v.time ? v.time.toFixed(0) : '';
  document.getElementById('meter').style.width = `${Math.max(0, Math.min(100, v.super || 0))}%`;
  document.getElementById('ammo').textContent = v.ammo == null ? '' : `弹药 ${v.ammo}`;
  const droneName = DRONES.find((d) => d.id === v.drone);
  document.getElementById('loadout').textContent = v.hardcore
    ? '硬核 · 无无人机 · 无超级状态'
    : `${droneName ? droneName.name : '无机'} Lv${v.rank || 1} · ${superById(game.loadout?.super)?.name || ''}`;
  const warn = v.kingOutside ? '离开王域，无法射击' : v.pacifism ? '本关不能开枪，穿过闸门' : v.scorpion ? '尾迹可以杀敌' : '';
  document.getElementById('warn').textContent = warn;
  document.getElementById('surf').textContent = v.surface || '';
  const boss = document.getElementById('boss');
  boss.innerHTML = (v.bosses || []).map((b) => {
    const pct = Math.max(0, Math.min(100, (b.hp / b.max) * 100));
    return `<div>${b.name}<div class="bar"><i style="width:${pct}%"></i></div></div>`;
  }).join('');
  const box = document.getElementById('floaters');
  box.innerHTML = (game.floaters || []).filter((f) => f.visible && f.life > 0).map((f) => (
    `<span style="left:${f.sx}px;top:${f.sy}px;color:${f.color};opacity:${Math.max(0, f.life / f.max)}">${f.text}</span>`
  )).join('');
  const kl = document.getElementById('knobL');
  const kr = document.getElementById('knobR');
  if (kl) kl.style.transform = `translate(${game.sticks.lx * 28}px, ${-game.sticks.ly * 28}px)`;
  if (kr) kr.style.transform = `translate(${game.sticks.rx * 28}px, ${-game.sticks.ry * 28}px)`;
}

function resultHtml(result) {
  const stars = result?.stars || 0;
  const next = LEVELS.findIndex((l) => l.id === result?.id);
  const hasNext = next >= 0 && LEVELS[next + 1] && stars > 0;
  return `<section class="card">
    <p class="kicker">${result?.cleared ? 'CLEAR' : 'FAILED'}</p>
    <h1>${result?.name || '结算'}<span>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span></h1>
    <p class="lead">分数 ${(result?.score || 0).toLocaleString('en-US')} · 阵亡 ${result?.deaths || 0} · 用时 ${(result?.time || 0).toFixed(1)} 秒</p>
    <p class="lead">${result?.cleared ? '星星已记入这台浏览器。' : '还没达到过关线。倍率越高，后面的击杀越值钱。'}</p>
    <div class="row">
      <button class="primary" data-retry type="button">再来一次</button>
      ${hasNext ? '<button data-next type="button">下一关</button>' : ''}
      <button data-go="map" type="button">关卡</button>
      <button data-go="menu" type="button">标题</button>
    </div>
  </section>`;
}

function totalStars() {
  return Object.values(save.stars).reduce((sum, n) => sum + (n || 0), 0);
}
function freeStars() {
  return totalStars() - (save.spent || 0);
}
function droneById(id) { return DRONES.find((d) => d.id === id); }
function superById(id) { return SUPERS.find((s) => s.id === id); }

function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      stars: raw.stars || {},
      best: raw.best || {},
      drone: raw.drone || 'attack',
      ranks: { attack: 1, collect: 1, ram: 1, snipe: 1, defend: 1, sweep: 1, ...(raw.ranks || {}) },
      spent: raw.spent || 0,
      super: raw.super || 'bomb',
      mute: !!raw.mute,
      twoPlayer: !!raw.twoPlayer,
      hardcore: !!raw.hardcore,
    };
  } catch {
    return { stars: {}, best: {}, drone: 'attack', ranks: { attack: 1, collect: 1, ram: 1, snipe: 1, defend: 1, sweep: 1 }, spent: 0, super: 'bomb', mute: false, twoPlayer: false, hardcore: false };
  }
}
function writeSave() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}
function applySave() {
  game.sfx.muted = !!save.mute;
  if (save.hardcore) { /* applied per run */ }
}
