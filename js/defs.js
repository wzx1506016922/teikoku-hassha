import { T } from './tuning.js';

export const COLORS = Object.freeze({
  indigo: '#141B2D',
  indigoLight: '#232F4D',
  tileGray: '#D9DDE4',
  tileLine: '#B9C0CD',
  tileDark: '#AEB6C5',
  yellow: '#FFD21E',
  yellowDark: '#D9A700',
  magenta: '#FF2E63',
  magentaDark: '#B8133E',
  cyan: '#00D1FF',
  cyanDark: '#008EB8',
  black: '#0B0E14',
  white: '#FFFFFF',
  foam: '#FFF5B8',
  crateBody: '#F4A300',
  trainSilver: '#C7CFD9',
  trainStripe: '#29B65E',
});

export const ENEMY_DEFS = Object.freeze({
  phone_walker: {
    kind: 'phone_walker',
    label: '低头刷手机党',
    hp: T.PHONE_WALKER_HP,
    r: T.PHONE_WALKER_RADIUS,
    speed: T.PHONE_WALKER_SPEED,
    windupSec: T.PHONE_WALKER_WINDUP_SEC,
    dashSpeed: T.PHONE_WALKER_DASH_SPEED,
    dashSec: T.PHONE_WALKER_DASH_SEC,
    wallStunSec: 0,
    recoverySec: T.PHONE_WALKER_RECOVERY_SEC,
    cooldownSec: T.PHONE_WALKER_COOLDOWN_SEC,
    triggerDist: T.PHONE_WALKER_TRIGGER_DIST,
    bodyColor: '#36456A',
    accentColor: '#00D1FF',
  },
  door_rusher: {
    kind: 'door_rusher',
    label: '压线冲门党',
    hp: T.DOOR_RUSHER_HP,
    r: T.DOOR_RUSHER_RADIUS,
    speed: T.DOOR_RUSHER_SPEED,
    windupSec: T.DOOR_RUSHER_WINDUP_SEC,
    dashSpeed: T.DOOR_RUSHER_DASH_SPEED,
    dashSec: T.DOOR_RUSHER_DASH_SEC,
    wallStunSec: T.DOOR_RUSHER_WALL_STUN_SEC,
    recoverySec: T.DOOR_RUSHER_RECOVERY_SEC,
    cooldownSec: T.DOOR_RUSHER_COOLDOWN_SEC,
    triggerDist: T.DOOR_RUSHER_TRIGGER_DIST,
    bodyColor: '#4A243C',
    accentColor: '#FF2E63',
  },
  backpack_spinner: {
    kind: 'backpack_spinner',
    label: '双肩包不摘党',
    hp: T.BACKPACK_SPINNER_HP,
    r: T.BACKPACK_SPINNER_RADIUS,
    speed: T.BACKPACK_SPINNER_SPEED,
    windupSec: T.BACKPACK_SPINNER_WINDUP_SEC,
    dashSpeed: T.BACKPACK_SPINNER_DRIFT_SPEED,
    dashSec: T.BACKPACK_SPINNER_SPIN_SEC,
    spinRadius: T.BACKPACK_SPINNER_SPIN_RADIUS,
    wallStunSec: 0,
    recoverySec: T.BACKPACK_SPINNER_RECOVERY_SEC,
    cooldownSec: T.BACKPACK_SPINNER_COOLDOWN_SEC,
    triggerDist: T.BACKPACK_SPINNER_TRIGGER_DIST,
    bodyColor: '#2B4B49',
    accentColor: '#FFD21E',
  },
  luggage_blocker: {
    kind: 'luggage_blocker',
    label: '大件行李占道客',
    hp: T.LUGGAGE_BLOCKER_HP,
    r: T.LUGGAGE_BLOCKER_RADIUS,
    speed: T.LUGGAGE_BLOCKER_SPEED,
    turnSpeed: T.LUGGAGE_BLOCKER_TURN_SPEED,
    windupSec: T.LUGGAGE_BLOCKER_WINDUP_SEC,
    dashSpeed: T.LUGGAGE_BLOCKER_DASH_SPEED,
    dashSec: T.LUGGAGE_BLOCKER_DASH_SEC,
    wallStunSec: 0,
    recoverySec: T.LUGGAGE_BLOCKER_RECOVERY_SEC,
    cooldownSec: T.LUGGAGE_BLOCKER_COOLDOWN_SEC,
    triggerDist: T.LUGGAGE_BLOCKER_TRIGGER_DIST,
    bodyColor: '#3B3654',
    accentColor: '#00D1FF',
  },
  can_tosser: {
    kind: 'can_tosser',
    label: '醉醺醺扔罐党',
    hp: T.CAN_TOSSER_HP,
    r: T.CAN_TOSSER_RADIUS,
    speed: T.CAN_TOSSER_SPEED,
    windupSec: T.CAN_TOSSER_WINDUP_SEC,
    dashSpeed: 0,
    dashSec: 0.14,
    wallStunSec: 0,
    recoverySec: T.CAN_TOSSER_RECOVERY_SEC,
    cooldownSec: T.CAN_TOSSER_COOLDOWN_SEC,
    triggerDist: T.CAN_TOSSER_TRIGGER_DIST,
    bodyColor: '#3D273B',
    accentColor: '#FF2E63',
  },
  boss_umbrella_ronin: {
    kind: 'boss_umbrella_ronin',
    label: '暴雨 · 透明巨伞剑豪',
    isBoss: true,
    isMidBoss: true,
    isUmbrellaBoss: true,
    hp: T.UMBRELLA_BOSS_HP,
    armor: 0,
    r: T.UMBRELLA_BOSS_RADIUS,
    speed: T.UMBRELLA_BOSS_SPEED,
    windupSec: T.UMBRELLA_IAIDO_WINDUP,
    dashSpeed: T.UMBRELLA_IAIDO_SPEED,
    dashSec: T.UMBRELLA_IAIDO_SEC,
    wallStunSec: 0.6,
    recoverySec: 0.34,
    cooldownSec: 0.55,
    triggerDist: 390,
    bodyColor: '#141720',
    accentColor: '#00D1FF',
  },
  boss_drunk_chief: {
    kind: 'boss_drunk_chief',
    label: '暴走 · 末班醉酒课长',
    isBoss: true,
    isMidBoss: true,
    hp: T.MIDBOSS_HP,
    armor: 0,
    r: T.MIDBOSS_RADIUS,
    speed: T.MIDBOSS_SPEED,
    windupSec: T.MIDBOSS_ZIGZAG_WINDUP,
    dashSpeed: T.MIDBOSS_ZIGZAG_SPEED,
    dashSec: T.MIDBOSS_ZIGZAG_SEC,
    wallStunSec: 0.55,
    recoverySec: 0.32,
    cooldownSec: 0.52,
    triggerDist: 360,
    bodyColor: '#26304A',
    accentColor: '#FF2E63',
  },
  boss_luggage_tower: {
    kind: 'boss_luggage_tower',
    label: '暴走 · 黄金周返乡巨汉',
    isBoss: true,
    hp: T.BOSS_HP,
    armor: T.BOSS_ARMOR,
    r: T.BOSS_RADIUS,
    speed: T.BOSS_SPEED,
    windupSec: T.BOSS_CHARGE_WINDUP_P1,
    dashSpeed: T.BOSS_CHARGE_SPEED_P1,
    dashSec: T.BOSS_CHARGE_SEC,
    wallStunSec: 0.75,
    recoverySec: 0.42,
    cooldownSec: 0.85,
    triggerDist: 440,
    bodyColor: '#2B223B',
    accentColor: '#FFD21E',
  },
});

export const COMBO_RANKS = Object.freeze([
  { min: 0, label: 'D', color: '#9DA7B8' },
  { min: 3, label: 'C', color: '#00D1FF' },
  { min: 6, label: 'B', color: '#FFD21E' },
  { min: 10, label: 'A', color: '#FF7A00' },
  { min: 15, label: 'S', color: '#FF2E63' },
  { min: 22, label: '准点!', color: '#FFD21E' },
]);

export function getComboRank(combo) {
  let rank = COMBO_RANKS[0];
  for (let i = 0; i < COMBO_RANKS.length; i++) {
    if (combo >= COMBO_RANKS[i].min) {
      rank = COMBO_RANKS[i];
    }
  }
  return rank;
}

export const ARCHETYPES = Object.freeze({
  bulldoze: { id: 'bulldoze', label: '铁道推手流', color: '#FFD21E' },
  parry: { id: 'parry', label: '执勤当身流', color: '#00D1FF' },
  demo: { id: 'demo', label: '拆迁账单流', color: '#FF2E63' },
});

// 6 Symmetric Japanese Railway Platform Anomalies (Risk + Reward mutators rolled per station & previewed in Draft!)
export const STATION_ANOMALIES = Object.freeze([
  {
    id: 'rain_slick',
    icon: '⛈',
    name: '暴雨湿滑 · 冰壶站台',
    short: '⛈ 暴雨湿滑',
    color: '#00D1FF',
    desc: '积水使击飞摩擦减半，敌人与啤酒筐满场冰壶滑行反弹；敌人冲刺惯性更长，间歇闪雷！',
  },
  {
    id: 'express_wind',
    icon: '🚄',
    name: '特急频过 · 强风气压',
    short: '🚄 特急频过',
    color: '#FFD21E',
    desc: '每 12 秒漆黑特急列车贴轨疾驰，强侧风拉扯全场敌我——顺风重推打出超远贯通！',
  },
  {
    id: 'faulty_doors',
    icon: '🚧',
    name: '车门检修 · 活门轮换',
    short: '🚧 车门检修',
    color: '#FF7A00',
    desc: '随机 1 扇车门贴封条变高弹壁咚墙（每次发车轮换），但活门塞人充能翻倍（2人即 200% 发车）！',
  },
  {
    id: 'beer_delivery',
    icon: '🍺',
    name: '居酒屋进货 · 爆破狂欢',
    short: '🍺 居酒屋进货',
    color: '#FFD21E',
    desc: '站台啤酒筐数量与空投翻倍，但敌人移速 +15% 更黏人——满地连锁雷区，一脚清场！',
  },
  {
    id: 'blackout_surge',
    icon: '⚡',
    name: '深夜电压波动 · 高压弹反',
    short: '⚡ 电压波动',
    color: '#FF2E63',
    desc: '敌人前摇加快 15%，但弹反判定窗加宽、每次弹反与瞬步额外 +25% 大招与 2.2s 彩页爆发！',
  },
  {
    id: 'overtime_rush',
    icon: '💼',
    name: '终电加班潮 · 压哨狂飙',
    short: '💼 加班压哨',
    color: '#FF2E63',
    desc: '停站倒计时缩至 14 秒、压哨铃声更早响起；最后 5 秒压哨发车彩页爆发拉长至 9 秒且 +¥120,000！',
  },
]);

export const ANOMALY_BY_ID = Object.freeze(
  Object.fromEntries(STATION_ANOMALIES.map((a) => [a.id, a]))
);

// 15 pure-mechanic roguelite perks (3 archetypes x 5 -> full 6-station pure-archetype builds!)
export const PERKS = Object.freeze([
  {
    id: 'express_transfer',
    archetype: 'bulldoze',
    name: '特急换乘',
    tag: '滑步连推',
    desc: '滑步 CD -35%；滑步后 0.45s 内首次轻推自带穿甲破盾与强力击退。',
  },
  {
    id: 'palm_wave',
    archetype: 'bulldoze',
    name: '白手套气浪',
    tag: '重击穿透',
    desc: '轻推第 3 段和蓄力重推向前喷出 145px 穿透气浪，将一排乘客一起拍飞震晕。',
  },
  {
    id: 'rapid_charge',
    archetype: 'bulldoze',
    name: '急速蓄力',
    tag: '快蓄贯通',
    desc: '蓄力重推时间减半（0.12s即发），重推轰飞的敌人自带 100% 无衰减保龄球贯通。',
  },
  {
    id: 'iron_collar',
    archetype: 'bulldoze',
    name: '铁道铁肩撞',
    tag: '霸体冲撞',
    desc: '滑步化身霸体铁肩撞：直接破盾铲飞沿途敌人，并顺手轰爆啤酒筐；拎筐投速 +25%！',
  },
  {
    id: 'brawl_magnet',
    archetype: 'bulldoze',
    name: '连环滚球手',
    tag: '乱斗球强化',
    desc: '轻推第 3 段、白手套气浪与铁肩撞均可起手揉「乱斗球」；乱斗球滑行减速减半，灌门额外 +1 回血进度。',
  },
  {
    id: 'zero_delay',
    archetype: 'parry',
    name: '零延误反射',
    tag: '弹反续航',
    desc: '弹反成功立刻刷新滑步 CD，并回复 1 HP（每站最多回 2 次）。',
  },
  {
    id: 'white_gloves',
    archetype: 'parry',
    name: '铁道白手套',
    tag: '弹反控场',
    desc: '弹反判定范围加大，弹反护身震波扩至 140px 并震晕周围所有近身敌人。',
  },
  {
    id: 'parry_blast',
    archetype: 'parry',
    name: '反震加压',
    tag: '弹反爆破',
    desc: '弹反反震速度 +20%，飞出的敌人撞人或撞墙时引爆气浪；对 Boss 打出「绝闪」直接引爆追加破甲气浪！',
  },
  {
    id: 'emergency_bell',
    archetype: 'parry',
    name: '紧急发车铃',
    tag: '大招循环',
    desc: '弹反与「塞门处决」的大招充能 +50%；释放大招后立刻返还 25% 能量。',
  },
  {
    id: 'shunpo_chain',
    archetype: 'parry',
    name: '连环绝闪',
    tag: '二连绝闪',
    desc: '「绝闪瞬步」拍点窗口大幅拓宽；绝闪劈出引爆啤酒筐的穿透雷波，命中后自动锁定附近晕眩目标触发「二连绝闪」！',
  },
  {
    id: 'restock_drop',
    archetype: 'demo',
    name: '随手拎筐',
    tag: '右键手雷',
    desc: '靠近啤酒筐右键拎起当手雷砸出即爆；进站额配 1 筐，每击退/塞门 2 怪自动空降 1 只新筐！',
  },
  {
    id: 'double_fizz',
    archetype: 'demo',
    name: '重炮推筐',
    tag: '左键炮弹',
    desc: '左键轻重推将啤酒筐 840 速轰入怪堆即爆（炸偏向右车门 + 5% 发车铃 + 0.24s 二次爆）。',
  },
  {
    id: 'can_barrage',
    archetype: 'demo',
    name: '飞罐风暴',
    tag: '卷起残骸',
    desc: '砸贩卖机/塞门喷 4 颗飞罐；轻推 3 段、重推或滑步经过残骸区时，宽范围卷射 3 颗弹幕！',
  },
  {
    id: 'debris_chain',
    archetype: 'demo',
    name: '连环索赔',
    tag: '残骸震爆',
    desc: '敌人壁咚、塞门或拆毁设施时，自动引爆 155px 内最多 2 处残骸区震飞清场（单区 2.4s 冷却）！',
  },
  {
    id: 'shard_charge',
    archetype: 'demo',
    name: '拆迁过载',
    tag: '2发爆破掌',
    desc: '主动拆毁设施溅射 4 枚弹片并涨 6% 发车铃，同时为白手套装填 2 发爆破附魔（上限 3 发，重推/轻3引爆）！',
  },
]);

export const PERK_BY_ID = Object.freeze(
  Object.fromEntries(PERKS.map((pk) => [pk.id, pk]))
);

// 6-station balanced rapid-express mainline (Breather -> Boss 1 -> Breather -> Boss 2 -> Breather -> Finale Boss 3!)
export const STATIONS = Object.freeze([
  {
    index: 1,
    code: 'ST-01',
    name: '第1站 · 平冢始发',
    subtitle: '热身整备 — 体验轻重推、乱斗球串烧与右侧 200% 发车',
    props: [
      { kind: 'crate', x: 560, y: 270 },
      { kind: 'crate', x: 640, y: 455 },
      { kind: 'glass', x: 615, y: 345 },
    ],
    waves: [
      ['phone_walker', 'phone_walker', 'phone_walker', 'door_rusher', 'door_rusher'],
      ['phone_walker', 'phone_walker', 'door_rusher', 'door_rusher', 'backpack_spinner', 'can_tosser'],
    ],
    restockProps: [{ kind: 'crate' }],
  },
  {
    index: 2,
    code: 'ST-02',
    name: '第2站 · 茅崎暴雨',
    subtitle: '中 Boss 1《暴雨 · 透明巨伞剑豪》— 绕背破伞盾 / 弹反居合突刺与水刃！',
    props: [
      { kind: 'crate', x: 515, y: 235 },
      { kind: 'crate', x: 675, y: 485 },
      { kind: 'glass', x: 590, y: 335 },
    ],
    waves: [
      ['phone_walker', 'backpack_spinner', 'can_tosser', 'door_rusher'],
      ['boss_umbrella_ronin', 'phone_walker', 'can_tosser'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'glass' }],
  },
  {
    index: 3,
    code: 'ST-03',
    name: '第3站 · 藤泽高峰',
    subtitle: '双词条爽刷验证 — 聚怪揉出 ×4 满员巨球一口气灌爆车门！',
    props: [
      { kind: 'vending', x: 375, y: 245 },
      { kind: 'crate', x: 530, y: 280 },
      { kind: 'crate', x: 665, y: 465 },
      { kind: 'glass', x: 615, y: 345 },
    ],
    waves: [
      ['phone_walker', 'phone_walker', 'backpack_spinner', 'door_rusher', 'luggage_blocker', 'can_tosser'],
      ['door_rusher', 'door_rusher', 'backpack_spinner', 'phone_walker', 'phone_walker', 'luggage_blocker', 'can_tosser'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'crate' }],
  },
  {
    index: 4,
    code: 'ST-04',
    name: '第4站 · 横滨醉客',
    subtitle: '中 Boss 2《暴走 · 末班醉酒课长》— 弹反三连醉步与回旋公文包！',
    props: [
      { kind: 'vending', x: 375, y: 225 },
      { kind: 'crate', x: 545, y: 335 },
      { kind: 'crate', x: 670, y: 470 },
      { kind: 'glass', x: 635, y: 255 },
    ],
    waves: [
      ['luggage_blocker', 'phone_walker', 'can_tosser', 'door_rusher'],
      ['boss_drunk_chief', 'phone_walker', 'door_rusher'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'vending' }],
  },
  {
    index: 5,
    code: 'ST-05',
    name: '第5站 · 品川前哨',
    subtitle: '成型流派拆迁狂欢 — 全兵种高压混战（过站自动补给 +2 HP！）',
    props: [
      { kind: 'vending', x: 365, y: 220 },
      { kind: 'vending', x: 365, y: 480 },
      { kind: 'crate', x: 550, y: 345 },
      { kind: 'crate', x: 685, y: 265 },
      { kind: 'glass', x: 625, y: 445 },
    ],
    waves: [
      ['door_rusher', 'door_rusher', 'luggage_blocker', 'backpack_spinner', 'phone_walker', 'phone_walker', 'can_tosser'],
      ['luggage_blocker', 'backpack_spinner', 'door_rusher', 'door_rusher', 'phone_walker', 'phone_walker', 'can_tosser', 'can_tosser'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'crate' }, { kind: 'glass' }],
  },
  {
    index: 6,
    code: 'ST-06',
    name: '第6站 · 东京终电',
    subtitle: '终极 Boss《失控 · 黄金周重装行李巨兽》— 破甲后狠推进右侧车门夹击！',
    isBossStation: true,
    props: [
      { kind: 'vending', x: 375, y: 220 },
      { kind: 'vending', x: 375, y: 480 },
      { kind: 'crate', x: 540, y: 255 },
      { kind: 'crate', x: 540, y: 445 },
      { kind: 'glass', x: 645, y: 350 },
    ],
    waves: [['boss_luggage_tower', 'phone_walker', 'door_rusher', 'can_tosser']],
    restockProps: [{ kind: 'crate' }, { kind: 'vending' }, { kind: 'glass' }],
  },
]);

export function evaluateAchievements(state) {
  const badges = [];
  const totalKo = state.doorKoCount + state.floorKoCount;
  const doorRate = totalKo > 0 ? state.doorKoCount / totalKo : 0;

  if (state.victory && totalKo > 0 && state.floorKoCount === 0) {
    badges.push({ id: 'all_door', title: '全员塞门', desc: '100% 敌人全部塞进电车门通关！', color: '#00D1FF' });
  }
  if (state.victory && state.mode === 'mainline' && state.damageTakenCount === 0) {
    badges.push({ id: 'no_hit', title: '无伤执勤', desc: '主线 6 站零受击完美执勤！', color: '#FFD21E' });
  }
  if (state.maxCombo >= 22 || (totalKo >= 8 && doorRate >= 0.7)) {
    badges.push({ id: 'teikoku', title: '准点之鬼', desc: '达成「准点!」高阶连击或 70%+ 塞门率', color: '#FFD21E' });
  }
  if (state.parryCount >= 5) {
    badges.push({ id: 'parry_master', title: '弹反大师', desc: '单局成功弹反 5 次以上', color: '#00D1FF' });
  }
  if (state.repairBillYen >= 450000) {
    badges.push({ id: 'demolisher', title: '拆迁大户', desc: '单局推定赔偿费突破 ¥450,000', color: '#FF2E63' });
  }
  if (state.mode === 'blitz' && state.doorKoCount >= 12) {
    badges.push({ id: 'blitz_ace', title: '疾风推手', desc: '60 秒晚点危机塞门 12 人以上', color: '#FFD21E' });
  }
  return badges;
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function hypot2(x, y) {
  return Math.hypot(x, y);
}

export function normalize(x, y, fallbackX = 1, fallbackY = 0) {
  const l = Math.hypot(x, y);
  if (l > 1e-6) {
    return { x: x / l, y: y / l, len: l };
  }
  return { x: fallbackX, y: fallbackY, len: 0 };
}

export function distSq(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}
