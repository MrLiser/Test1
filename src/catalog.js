/** Content data for the fan remake. Numbers follow the public enemy guide. */

export const STATS = {
  wanderer: { hp: 1, speed: 3, radius: 0.42, score: 5, geoms: 2, sep: true, color: 0xb14bff, hurts: true },
  duck: { hp: 1, speed: 1, radius: 0.46, score: 5, geoms: 2, sep: true, color: 0xff4f9a, hurts: true },
  rocket: { hp: 1, speed: 10, radius: 0.38, score: 15, geoms: 4, sep: false, color: 0xff8a1e, hurts: true },
  neutron: { hp: 1, speed: 8, radius: 0.4, score: 10, geoms: 2, sep: true, color: 0x4dfff2, hurts: true },
  gear: { hp: 1, speed: 2.2, radius: 0.5, score: 10, geoms: 1, sep: true, color: 0xffd23a, hurts: true },
  grunt: { hp: 1, speed: 4, radius: 0.46, score: 10, geoms: 2, sep: true, color: 0x3d7dff, hurts: true },
  mayfly: { hp: 1, speed: 3.5, radius: 0.28, score: 5, geoms: 2, sep: true, color: 0xff5b7a, hurts: true },
  weaver: { hp: 1, speed: 7.6, radius: 0.44, score: 25, geoms: 2, sep: true, color: 0x3dff8a, hurts: true },
  spinner: { hp: 1, speed: 9.2, radius: 0.5, score: 25, geoms: 2, sep: true, color: 0xff3d8a, hurts: true },
  snake: { hp: 1, speed: 6.4, radius: 0.4, score: 35, geoms: 7, sep: false, color: 0x2f6bff, hurts: true },
  repulsor: { hp: 1, speed: 8, radius: 0.55, score: 425, geoms: 8, sep: false, color: 0xff6a00, hurts: true },
  proton: { hp: 1, speed: 20, radius: 0.34, score: 10, geoms: 1, sep: true, color: 0xd56bff, hurts: true },
  ufo: { hp: 1, speed: 32, radius: 0.72, score: 2800, geoms: 20, sep: false, color: 0xf4f7ff, hurts: true },
  nufo: { hp: 1, speed: 16, radius: 0.4, score: 300, geoms: 0, sep: false, color: 0xff3355, hurts: true },
  gate: { hp: 999, speed: 1.5, radius: 0.3, score: 50, geoms: 6, sep: false, color: 0xff9a1a, hurts: false },
  goldgate: { hp: 999, speed: 1.7, radius: 0.3, score: 500, geoms: 20, sep: false, color: 0xffe14a, hurts: false },
  well: { hp: 10, speed: 1.55, radius: 0.95, score: 500, geoms: 4, sep: false, color: 0xff7a18, hurts: true },
  miner: { hp: 1, speed: 2, radius: 0.46, score: 0, geoms: 0, sep: true, color: 0xd5d0c0, hurts: true },
  mine: { hp: 1, speed: 0, radius: 0.42, score: 0, geoms: 0, sep: false, color: 0xff4455, hurts: false },
  painter: { hp: 1, speed: 3.6, radius: 0.42, score: 30, geoms: 2, sep: true, color: 0xff4ad8, hurts: true },
  relic: { hp: 1, speed: 1.2, radius: 0.3, score: 0, geoms: 0, sep: false, color: 0xf2fbff, hurts: false },
  turret: { hp: 99, speed: 0, radius: 0.2, score: 0, geoms: 0, sep: false, color: 0x9fffff, hurts: false },
  bossGate: { hp: 70, speed: 2.3, radius: 1.28, score: 6000, geoms: 22, sep: false, color: 0xff5a1f, hurts: true, boss: true },
  bossGravity: { hp: 80, speed: 0.8, radius: 1.5, score: 9000, geoms: 26, sep: false, color: 0xff8a2a, hurts: true, boss: true },
  bossRhino: { hp: 36, speed: 4, radius: 1.15, score: 8000, geoms: 22, sep: false, color: 0xff4d00, hurts: true, boss: true },
  bossSpinner: { hp: 90, speed: 5.4, radius: 1.32, score: 9000, geoms: 26, sep: false, color: 0xff2d78, hurts: true, boss: true },
  bossCore: { hp: 210, speed: 3.4, radius: 1.55, score: 22000, geoms: 36, sep: false, color: 0xfff1c2, hurts: true, boss: true },
};

export const CODEX = [
  ['wanderer', '漫游扇', '不追人。大约每秒换一个小角度，碰到边界就反弹。'],
  ['duck', '纸鸭', '很慢，但会一格一格地朝你翻过来。'],
  ['rocket', '火箭', '比飞船更快的直线冲刺，撞墙后短暂停顿再掉头。'],
  ['neutron', '中子', '高速直线，完美反弹。不要追着它跑。'],
  ['gear', '金齿轮', '专吃地上的几何块。吃够就会自毁，倍率会被它偷走。'],
  ['grunt', '蓝菱', '直线追踪。活得越久越快，两分钟后能跑赢你。'],
  ['mayfly', '蜉蝣', '成群的小三角，用来把倍率堆起来。'],
  ['weaver', '织网者', '带惯性，还会侧向躲开弹幕。把它们逼到边界上再扫射。'],
  ['spinner', '旋分', '死后裂成三只小的。先清掉孩子，否则场地会被填满。'],
  ['snake', '蛇', '只有蓝色的头能被打掉，身体会吃掉子弹。'],
  ['repulsor', '犀冲', '锁定后超高速冲锋。正面吃子弹，蓝色尾部才是弱点。'],
  ['proton', '质子', '重力井吐出来的高速追踪体。'],
  ['ufo', '飞碟', '极快地直冲过来，一发即毁，分数极高。错过就离开。'],
  ['nufo', '编队飞碟', '成排横穿战场，分数高，不掉几何块。'],
  ['gate', '闸门', '从中间穿过去会引爆两端并炸毁周围敌人。子弹打在门上会反弹，反弹击杀有 4.5 倍分数。碰到橙色端点则是你死。'],
  ['well', '重力井', '先打一发激活。它会吸走敌人和子弹。要贴得很近才能打碎核心，吸得越多，爆开的分数越高。'],
  ['miner', '布雷者', '走过的地方留下地雷。踩到会致命，打掉则只炸敌人。'],
  ['painter', '涂装', '把网格涂成洋红。涂满就失败。'],
];

export const DRONES = [
  { id: 'attack', name: '攻击', unlock: 0, desc: '跟着你的瞄准方向额外开火。等级越高，弹道越多、射速越接近机体本身。' },
  { id: 'collect', name: '收集', unlock: 4, desc: '自己在网格上追几何块。升级后速度和拾取半径都会上去。' },
  { id: 'ram', name: '冲撞', unlock: 10, desc: '看见敌人就撞上去撞碎。升级提高索敌距离和冲刺速度。' },
  { id: 'snipe', name: '狙击', unlock: 16, desc: '间歇射出精确射线，直接摧毁单个目标。满级约每 0.5 秒三发。' },
  { id: 'defend', name: '防御', unlock: 24, desc: '贴在舰尾，朝你瞄准的反方向射击。升级会把弹幕散开。' },
  { id: 'sweep', name: '清扫', unlock: 32, desc: '绕着机体旋转，碰到的敌人和几何块都会被卷走。' },
];

export const SUPERS = [
  { id: 'bomb', name: '冲击波', unlock: 0, desc: '震开周围一大圈，范围内的敌人直接粉碎。' },
  { id: 'shield', name: '护盾', unlock: 6, desc: '短时间无敌，撞上的敌人会被护盾撕碎。' },
  { id: 'turret', name: '炮台', unlock: 12, desc: '在脚下留下一座自动炮台，持续追着最近的敌人打。' },
  { id: 'missiles', name: '导弹', unlock: 18, desc: '撒出一簇会拐弯的导弹。' },
];

export const CHAPTERS = [
  { id: 1, name: '原点', sub: '平面网格' },
  { id: 2, name: '曲面', sub: '球与椭球' },
  { id: 3, name: '柱面', sub: '绕着筒壁' },
  { id: 4, name: '胶囊', sub: '两端闭合' },
  { id: 5, name: '折面', sub: '环、立方与王域' },
  { id: 6, name: '终局', sub: '维度核心' },
];

const arena = { type: 'arena' };
const wave = { type: 'wave' };
const sphere = { type: 'sphere', R: 8.6, camera: 12.2 };
const ellipsoid = { type: 'ellipsoid', rx: 11, ry: 7.2, rz: 9.2, camera: 14 };
const cylinder = { type: 'cylinder', R: 6.2, H: 18, camera: 13 };
const capsule = { type: 'capsule', R: 4.4, H: 11, camera: 13.5 };
const torus = { type: 'torus', R: 8.2, r: 2.75, camera: 15.5 };
const cube = { type: 'cube', sx: 7.4, sy: 5.4, sz: 7.4, camera: 16 };

function sp(...rows) {
  return rows.map(([t, type, every, cap, until]) => ({
    t, type, every, cap, until: until ?? 9999,
  }));
}

export const LEVELS = [
  {
    id: 'c1', chapter: 1, name: '初航', surface: arena, time: 75,
    blurb: '紫色的漫游扇不会追你。先学会走位、收集几何块，把倍率抬起来。',
    stars: [4000, 12000, 24000],
    objective: { kind: 'score', text: '把分数打到阈值以上' },
    spawns: sp([0, 'wanderer', 0.75, 16]),
  },
  {
    id: 'c2', chapter: 1, name: '纸页', surface: arena, time: 75,
    blurb: '粉方块翻得很慢，但它们会逐渐把你往角落里挤。',
    stars: [6000, 16000, 32000],
    objective: { kind: 'score' },
    spawns: sp([0, 'duck', 0.85, 18], [8, 'wanderer', 1.3, 10]),
  },
  {
    id: 'c3', chapter: 1, name: '蓝菱', surface: arena, time: 80,
    blurb: '蓝菱会追着你跑，而且越活越快。别留活口。',
    stars: [8000, 20000, 42000],
    objective: { kind: 'score' },
    spawns: sp([0, 'grunt', 1.15, 14], [0, 'wanderer', 1.4, 8]),
  },
  {
    id: 'c4', chapter: 1, name: '蜉蝣', surface: arena, time: 75,
    blurb: '小三角成群结队。这是专门拿来刷倍率的一关。',
    stars: [10000, 28000, 56000],
    objective: { kind: 'score' },
    spawns: sp([0, 'mayfly', 0.42, 28], [10, 'grunt', 2.4, 8]),
  },
  {
    id: 'c5', chapter: 1, name: '闸门守卫', surface: arena, time: 0, starMode: 'boss', starScore: 18000,
    blurb: '第一个首领。它会撒火箭和闸门。从闸门中间穿过去能清掉一片。',
    stars: [0, 0, 0],
    objective: { kind: 'boss', text: '击破闸门守卫' },
    spawns: [
      { t: 0.4, type: 'bossGate', every: 1, cap: 1, until: 1.2, once: true },
      ...sp([2, 'rocket', 3.2, 5], [6, 'wanderer', 1.6, 8]),
    ],
  },
  {
    id: 'c6', chapter: 2, name: '地平线', surface: sphere, time: 80,
    blurb: '战场包在球面上。敌人会从你看不见的那一侧翻过来。',
    stars: [8000, 22000, 46000],
    objective: { kind: 'score' },
    spawns: sp([0, 'wanderer', 0.9, 14], [6, 'grunt', 1.5, 12], [14, 'duck', 1.6, 10]),
  },
  {
    id: 'c7', chapter: 2, name: '火箭弧', surface: sphere, time: 80,
    blurb: '火箭贴着球面走，比你快。记住它们出现的方向。',
    stars: [10000, 26000, 52000],
    objective: { kind: 'score' },
    spawns: sp([0, 'rocket', 1.7, 8], [0, 'wanderer', 1.2, 10]),
  },
  {
    id: 'c8', chapter: 2, name: '中子屋', surface: sphere, time: 75,
    blurb: '中子只走直线、只做反弹。在球面上，直线会绕回来。',
    stars: [9000, 24000, 48000],
    objective: { kind: 'score' },
    spawns: sp([0, 'neutron', 1.35, 12], [8, 'mayfly', 0.8, 16]),
  },
  {
    id: 'c9', chapter: 2, name: '织网', surface: ellipsoid, time: 85,
    blurb: '椭球上的织网者会躲子弹。停火、贴脸、再点射。',
    stars: [12000, 32000, 64000],
    objective: { kind: 'score' },
    spawns: sp([0, 'weaver', 1.7, 10], [0, 'grunt', 1.8, 10], [20, 'neutron', 2.5, 6]),
  },
  {
    id: 'c10', chapter: 2, name: '重力泰坦', surface: sphere, time: 0, starMode: 'boss', starScore: 24000,
    blurb: '先开枪激活重力井。核心只会在你靠得很近时受伤，吸进去的敌人会变成结算分数。',
    stars: [0, 0, 0],
    objective: { kind: 'boss', text: '打碎重力泰坦' },
    spawns: [
      { t: 0.5, type: 'bossGravity', every: 1, cap: 1, until: 1.3, once: true },
      ...sp([3, 'grunt', 2.2, 8], [8, 'mayfly', 1.1, 14]),
    ],
  },
  {
    id: 'c11', chapter: 3, name: '筒壁', surface: cylinder, time: 80,
    blurb: '圆柱可以绕着走，上下两端是墙。火箭会在筒壁上掉头。',
    stars: [10000, 28000, 56000],
    objective: { kind: 'score' },
    spawns: sp([0, 'grunt', 1.3, 12], [4, 'rocket', 2, 7], [12, 'wanderer', 1.2, 8]),
  },
  {
    id: 'c12', chapter: 3, name: '旋分', surface: cylinder, time: 80,
    blurb: '粉红旋分死后会裂成三只。不把孩子清掉，筒壁很快就没地方站。',
    stars: [14000, 36000, 72000],
    objective: { kind: 'score' },
    spawns: sp([0, 'spinner', 2.4, 7], [0, 'mayfly', 0.9, 12]),
  },
  {
    id: 'c13', chapter: 3, name: '长蛇', surface: cylinder, time: 85,
    blurb: '打头。身体会挡住流弹，让后面的敌人活下来。',
    stars: [12000, 30000, 64000],
    objective: { kind: 'score' },
    spawns: sp([0, 'snake', 4.5, 4], [0, 'mayfly', 0.7, 16], [15, 'grunt', 2.2, 8]),
  },
  {
    id: 'c14', chapter: 3, name: '犀王', surface: cylinder, time: 0, starMode: 'boss', starScore: 28000,
    blurb: '冲锋时只打蓝色的尾。正面开枪只会让它慢下来。',
    stars: [0, 0, 0],
    objective: { kind: 'boss', text: '击破犀王' },
    spawns: [
      { t: 0.4, type: 'bossRhino', every: 1, cap: 1, until: 1.2, once: true },
      ...sp([4, 'repulsor', 8, 2], [2, 'rocket', 3, 4]),
    ],
  },
  {
    id: 'c15', chapter: 4, name: '混战', surface: capsule, time: 85,
    blurb: '胶囊的两端是半球。绕到背面之前，先听节奏。',
    stars: [14000, 36000, 70000],
    objective: { kind: 'score' },
    spawns: sp([0, 'grunt', 1.4, 10], [6, 'weaver', 2.1, 8], [10, 'rocket', 2.4, 6], [16, 'neutron', 2.8, 5]),
  },
  {
    id: 'c16', chapter: 4, name: '噬分', surface: wave, time: 80,
    blurb: '网格自己在起伏。金齿轮会把几何块吃掉，看见就先处理。',
    stars: [12000, 34000, 68000],
    objective: { kind: 'score' },
    spawns: sp([0, 'gear', 2.2, 7], [0, 'mayfly', 0.55, 20], [8, 'duck', 1.4, 10]),
  },
  {
    id: 'c17', chapter: 4, name: '和平试炼', surface: arena, time: 100, pacifism: true,
    blurb: '这一关不能开枪。从闸门的蓝白色缝隙穿过去，两端的爆炸会替你清场。',
    stars: [6000, 18000, 40000],
    objective: { kind: 'gates', count: 8, text: '穿过 8 座闸门' },
    spawns: sp([0, 'gate', 2.4, 3], [0, 'wanderer', 0.9, 12], [8, 'duck', 1.2, 10], [18, 'grunt', 2.6, 8]),
  },
  {
    id: 'c18', chapter: 4, name: '母旋', surface: capsule, time: 0, starMode: 'boss', starScore: 30000,
    blurb: '巨大的旋分会在掉血时把小的吐出来。先处理分裂体。',
    stars: [0, 0, 0],
    objective: { kind: 'boss', text: '击破母旋' },
    spawns: [
      { t: 0.4, type: 'bossSpinner', every: 1, cap: 1, until: 1.2, once: true },
      ...sp([2, 'mayfly', 1, 12]),
    ],
  },
  {
    id: 'c19', chapter: 5, name: '环面', surface: torus, time: 85,
    blurb: '甜甜圈。你和敌人都可以从管壁的里侧绕到外侧。',
    stars: [14000, 38000, 76000],
    objective: { kind: 'score' },
    spawns: sp([0, 'weaver', 1.8, 8], [0, 'snake', 5.5, 3], [6, 'neutron', 2.2, 7], [12, 'spinner', 3.4, 5]),
  },
  {
    id: 'c20', chapter: 5, name: '立方', surface: cube, time: 85,
    blurb: '六个面。冲出一条边的时候，你会折到相邻的面上。',
    stars: [14000, 36000, 72000],
    objective: { kind: 'score' },
    spawns: sp([0, 'grunt', 1.2, 14], [8, 'weaver', 2, 8], [14, 'rocket', 2.5, 6]),
  },
  {
    id: 'c21', chapter: 5, name: '王域', surface: sphere, time: 80, king: true,
    blurb: '只有站在移动的金色圆域里才能开枪。圆域外可以走，但不能射击。',
    stars: [8000, 22000, 48000],
    objective: { kind: 'score', text: '在王域内取得分数' },
    spawns: sp([0, 'wanderer', 0.8, 14], [4, 'grunt', 1.6, 10], [12, 'mayfly', 0.7, 16]),
  },
  {
    id: 'c22', chapter: 5, name: '三头蛇', surface: torus, time: 0, starMode: 'boss', starScore: 26000,
    blurb: '三条蛇同时出现。三颗头都打掉，这一关才算结束。',
    stars: [0, 0, 0],
    objective: { kind: 'boss', text: '砍掉三颗蛇头' },
    spawns: [
      { t: 0.3, type: 'snake', every: 1, cap: 1, until: 0.8, once: true, boss: true, hp: 1, segments: 12, score: 2500 },
      { t: 1.1, type: 'snake', every: 1, cap: 2, until: 1.6, once: true, boss: true, hp: 1, segments: 12, score: 2500 },
      { t: 1.9, type: 'snake', every: 1, cap: 3, until: 2.4, once: true, boss: true, hp: 1, segments: 12, score: 2500 },
      ...sp([3, 'mayfly', 1.1, 12]),
    ],
  },
  {
    id: 'c23', chapter: 6, name: '幽闭', surface: arena, time: 60, shrink: true,
    blurb: '边界一直在收缩。活过一分钟，并且尽量把分数打高。',
    stars: [8000, 24000, 50000],
    objective: { kind: 'survive', text: '在收缩的网格上存活' },
    spawns: sp([0, 'grunt', 1.1, 12], [0, 'rocket', 2.2, 6], [15, 'weaver', 2.4, 7], [25, 'spinner', 3.5, 4]),
  },
  {
    id: 'c24', chapter: 6, name: '维度核心', surface: sphere, time: 0, starMode: 'boss', starScore: 40000,
    blurb: '核心会变相：先追击，再变成重力井，最后全速扑过来。',
    stars: [0, 0, 0],
    objective: { kind: 'boss', text: '摧毁维度核心' },
    spawns: [
      { t: 0.6, type: 'bossCore', every: 1, cap: 1, until: 1.4, once: true },
    ],
  },
];

export const CLASSIC = [
  {
    id: 'x-deadline', name: '限时', mode: '经典', surface: arena, time: 90, alwaysScore: true,
    stars: [25000, 80000, 160000], script: 'deadline', lives: 3,
    blurb: '90 秒。敌潮会越来越密，死了也按分数结算。',
    objective: { kind: 'score', text: '限时冲分' },
  },
  {
    id: 'x-evolved', name: '进化', mode: '经典', surface: arena, time: 0, alwaysScore: true,
    stars: [15000, 60000, 140000], script: 'deadline', lives: 1, ramp: 1.25,
    blurb: '一条命，没有时钟。能走多远走多远。',
    objective: { kind: 'endless', text: '一条命' },
  },
  {
    id: 'x-king', name: '国王', mode: '经典', surface: arena, time: 75, king: true,
    stars: [12000, 40000, 90000], script: 'deadline', lives: 3, ramp: 0.85,
    blurb: '只能在移动的王域里开火。',
    objective: { kind: 'score', text: '王域内射击' },
  },
  {
    id: 'x-pacifism', name: '和平', mode: '经典', surface: arena, time: 70, pacifism: true,
    stars: [8000, 25000, 60000], script: 'pacifism', lives: 3,
    blurb: '没有武器。闸门是你唯一的杀伤手段。',
    objective: { kind: 'survive', text: '只靠闸门活下来' },
  },
  {
    id: 'x-claustro', name: '幽闭', mode: '经典', surface: arena, time: 60, shrink: true,
    stars: [10000, 35000, 80000], script: 'deadline', lives: 3, ramp: 0.9,
    blurb: '场地持续缩小。',
    objective: { kind: 'survive', text: '在收缩边界中存活' },
  },
  {
    id: 'x-waves', name: '波次', mode: '经典', surface: sphere, time: 0,
    stars: [20000, 50000, 100000], script: 'waves', lives: 3,
    blurb: '清空一波才会来下一波，一共八波。球面。',
    objective: { kind: 'waves', text: '清空八波敌人' },
  },
  {
    id: 'x-stock', name: '库存', mode: '进化', surface: arena, time: 75, ammo: 36,
    stars: [8000, 28000, 70000], script: 'deadline', lives: 3, ramp: 0.8,
    blurb: '弹药有限。消灭敌人有概率掉落弹匣。',
    objective: { kind: 'score', text: '用有限弹药冲分' },
  },
  {
    id: 'x-scorpion', name: '蝎尾', mode: '进化', surface: cylinder, time: 70, scorpion: true,
    stars: [8000, 26000, 64000], script: 'deadline', lives: 3, ramp: 0.75,
    blurb: '不能射击。机尾拖出的光迹会杀死碰到的敌人。',
    objective: { kind: 'score', text: '用尾迹杀敌' },
  },
  {
    id: 'x-rainbow', name: '彩虹', mode: '进化', surface: arena, time: 70, rainbow: true,
    stars: [8000, 24000, 56000], script: 'rainbow', lives: 3,
    blurb: '涂装敌人会把地面涂满。涂装超过八成即失败。',
    objective: { kind: 'paint', text: '在涂装淹没你之前活下来' },
  },
  {
    id: 'x-sniper', name: '狙击', mode: '进化', surface: torus, time: 70, weapon: 'sniper',
    stars: [12000, 36000, 80000], script: 'deadline', lives: 3, ramp: 0.7,
    blurb: '射击很慢，但每一发又远又宽。环面上预瞄。',
    objective: { kind: 'score', text: '用慢枪清场' },
  },
  {
    id: 'x-hardcore', name: '硬核限时', mode: '硬核', surface: sphere, time: 90, alwaysScore: true, hardcore: true,
    stars: [20000, 70000, 150000], script: 'deadline', lives: 3,
    blurb: '没有无人机，没有超级状态，排行单独记。球面，90 秒。',
    objective: { kind: 'score', text: '硬核冲分' },
  },
];

export function findLevel(id) {
  return LEVELS.find((l) => l.id === id) || CLASSIC.find((l) => l.id === id) || null;
}

export function starCostToNext(rank) {
  return rank + 1;
}
