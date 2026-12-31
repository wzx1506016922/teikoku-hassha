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
  megaphone_caller: {
    kind: 'megaphone_caller',
    label: '大喇叭催车党',
    hp: T.MEGAPHONE_CALLER_HP,
    r: T.MEGAPHONE_CALLER_RADIUS,
    speed: T.MEGAPHONE_CALLER_SPEED,
    windupSec: T.MEGAPHONE_WINDUP_SEC,
    dashSpeed: 0,
    dashSec: 0.14,
    wallStunSec: 0,
    recoverySec: T.MEGAPHONE_RECOVERY_SEC,
    cooldownSec: T.MEGAPHONE_COOLDOWN_SEC,
    triggerDist: T.MEGAPHONE_TRIGGER_DIST,
    bodyColor: '#2B2F3A',
    accentColor: '#FFD21E',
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
    name: '暴雨落雷 · 冰壶站台',
    short: '⛈ 暴雨落雷',
    color: '#00D1FF',
    desc: '积水滑铲距离 +28%、敌人满场冰壶反弹；每 3.8s 劈下真实落雷——把怪推进雷圈直接 3 伤破盾炸筐！',
  },
  {
    id: 'express_wind',
    icon: '🚄',
    name: '特急频过 · 强风侧吸',
    short: '🚄 特急频过',
    color: '#FFD21E',
    desc: '每 6.5s 漆黑特急呼啸过站并产生强右侧吸风——借风势顺风击飞 ×1.45 直接把整排怪吹进车门！',
  },
  {
    id: 'faulty_doors',
    icon: '🚧',
    name: '车门检修 · 台球折返',
    short: '🚧 车门检修',
    color: '#FF7A00',
    desc: '1 扇车门封条变高弹碰碰墙（撞上额外 2 伤并斜弹向旁边活门），且活门塞人充能翻倍（2 人发车）！',
  },
  {
    id: 'beer_delivery',
    icon: '🍺',
    name: '居酒屋进货 · 爆破狂欢',
    short: '🍺 居酒屋进货',
    color: '#FFD21E',
    desc: '进站猛塞 3 只额外啤酒筐且每 4.5s 持续空投，但敌人移速 +15% 更黏人——满地连锁雷区一脚清场！',
  },
  {
    id: 'blackout_surge',
    icon: '⚡',
    name: '跳闸停电 · 高压弹反',
    short: '⚡ 跳闸停电',
    color: '#FF2E63',
    desc: '站台周期性跳闸停电仅留手电光圈与刺眼红光前摇——停电中弹反 1 次瞬间通电并劈出全屏震晕电网！',
  },
  {
    id: 'overtime_rush',
    icon: '💼',
    name: '终电加班潮 · 压哨狂飙',
    short: '💼 加班压哨',
    color: '#FF2E63',
    desc: '11s 紧迫时刻表 + 全场敌兵加速 +22% 狂躁冲锋；压哨发车铃期间每次上车额外 +¥80,000 并续长彩页爆发！',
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

// Explicit cross-archetype & core mechanical synergies surfaced in the Pause Build Inspector!
export const CROSS_SYNERGIES = Object.freeze([
  {
    req: ['palm_wave', 'double_fizz'],
    name: '气浪炮筐连发',
    desc: '白手套气浪隔空扫到啤酒筐时，直接将整排筐当炮弹轰入怪堆！',
  },
  {
    req: ['iron_collar', 'restock_drop'],
    name: '单手高速手雷筐',
    desc: '铁道铁肩撞为拎起的啤酒筐提供 +25% 投掷速度，且冲撞沿途直接轰爆筐！',
  },
  {
    req: ['iron_collar', 'brawl_magnet'],
    name: '霸体滚球推土机',
    desc: '滑步铁肩撞沿途铲飞的敌人可直接起手揉成「人肉乱斗球」一发灌门！',
  },
  {
    req: ['zero_delay', 'express_transfer'],
    name: '零延误穿甲追打',
    desc: '当身弹反瞬间刷新滑步 CD，接滑步直接触发 0.45s 穿甲破盾强推！',
  },
  {
    req: ['shunpo_chain', 'parry_blast'],
    name: '雷切连环爆破',
    desc: '二连绝闪命中自动挂上反震加压爆破，对 Boss 额外追加破甲冲击波！',
  },
  {
    req: ['can_barrage', 'debris_chain'],
    name: '残骸风暴循环',
    desc: '满地残骸既可被轻3/重推/滑步卷射弹幕，又会在壁咚或拆毁时自动震爆清场！',
  },
]);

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
      { kind: 'extinguisher', x: 350, y: 445 },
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
    subtitle: '双词条爽刷验证 — 优先秒杀后排大喇叭，揉出 ×4 满员巨球灌爆车门！',
    props: [
      { kind: 'vending', x: 375, y: 245 },
      { kind: 'crate', x: 530, y: 280 },
      { kind: 'crate', x: 665, y: 465 },
      { kind: 'glass', x: 615, y: 345 },
      { kind: 'extinguisher', x: 390, y: 475 },
    ],
    waves: [
      ['phone_walker', 'phone_walker', 'backpack_spinner', 'door_rusher', 'luggage_blocker', 'can_tosser'],
      ['door_rusher', 'door_rusher', 'backpack_spinner', 'phone_walker', 'luggage_blocker', 'can_tosser', 'megaphone_caller'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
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
      { kind: 'extinguisher', x: 345, y: 470 },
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
    subtitle: '成型流派拆迁狂欢 — 全 6 兵种高压混战（过站自动补给 +2 HP！）',
    props: [
      { kind: 'vending', x: 365, y: 220 },
      { kind: 'vending', x: 365, y: 480 },
      { kind: 'crate', x: 550, y: 345 },
      { kind: 'crate', x: 685, y: 265 },
      { kind: 'glass', x: 625, y: 445 },
      { kind: 'extinguisher', x: 465, y: 235 },
    ],
    waves: [
      ['door_rusher', 'door_rusher', 'luggage_blocker', 'backpack_spinner', 'phone_walker', 'can_tosser', 'megaphone_caller'],
      ['luggage_blocker', 'backpack_spinner', 'door_rusher', 'door_rusher', 'phone_walker', 'can_tosser', 'can_tosser', 'megaphone_caller'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }, { kind: 'glass' }],
  },
  {
    index: 6,
    code: 'ST-06',
    name: '第6站 · 东京终电',
    subtitle: '终极 Boss《暴走 · 黄金周返乡巨汉》— 东京红砖终电战，破甲狠推进右侧车门！',
    isBossStation: true,
    props: [
      { kind: 'vending', x: 375, y: 220 },
      { kind: 'vending', x: 375, y: 480 },
      { kind: 'crate', x: 540, y: 255 },
      { kind: 'crate', x: 540, y: 445 },
      { kind: 'glass', x: 645, y: 350 },
      { kind: 'extinguisher', x: 460, y: 350 },
    ],
    waves: [['boss_luggage_tower', 'phone_walker', 'door_rusher', 'can_tosser']],
    restockProps: [{ kind: 'crate' }, { kind: 'vending' }, { kind: 'glass' }],
  },
]);

// Hard Mode (Base A: 终电噩梦) + 8 Optional B Pacts (4 常规加压 + 4 绝望神罚 EX!)
export const HARD_PACTS = Object.freeze([
  {
    id: 'thin_uniform',
    code: 'B-01',
    tier: 'std',
    name: '薄制服 · 零容错',
    billBonus: 0.3,
    short: '血上限 4（配双伤5）· 6门回血',
    desc: '站务员血量上限降至 4 HP（与双倍承伤同选时保底 5 HP），塞门回血门槛 5→6 人。',
  },
  {
    id: 'heavy_armor',
    code: 'B-02',
    tier: 'std',
    name: '重装通勤 · 铁壁',
    billBonus: 0.25,
    short: '全 Boss 护甲 +2',
    desc: '三大 Boss 初始及二阶段护甲 +2，强制依赖重推、灭火器与场景破防。',
  },
  {
    id: 'tight_schedule',
    code: 'B-03',
    tier: 'std',
    name: '鬼畜时刻表 · 极速发车',
    billBonus: 0.25,
    short: '停靠 -3s · 晚点刷大喇叭',
    desc: '停靠窗口缩 3.0s；每次晚点空驶立刻增援 1 名「大喇叭催车党」压场！',
  },
  {
    id: 'chaos_dispatch',
    code: 'B-04',
    tier: 'std',
    name: '全员暴走 · 大喇叭编队',
    billBonus: 0.3,
    short: '每站+大喇叭 · 怪速+15%',
    desc: '每站首波必额外空投大喇叭催车党，小怪移速 +15%、音波 Buff 延至 6s！',
  },
  {
    id: 'no_heal',
    code: 'B-05',
    tier: 'ex',
    name: '无医保执勤 · 全源禁疗',
    billBonus: 0.4,
    short: '全局禁疗 · 零延误转金身+气',
    desc: '【神罚】塞门/车厢/第6站回血全失效；「零延误反射」回血改为 1.2s 金身无敌 + 22% 大招充能！',
  },
  {
    id: 'double_dmg',
    code: 'B-06',
    tier: 'ex',
    name: '深夜重伤 · 双倍承伤',
    billBonus: 0.4,
    short: '所有受击 -2 HP（配薄制服5血）',
    desc: '【神罚】所有敌人/Boss/落雷/推车伤害翻倍（-2 HP）；配薄制服时血上限保底 5 HP（容错 2 次、留 1 血翻盘）！',
  },
  {
    id: 'narrow_window',
    code: 'B-07',
    tier: 'ex',
    name: '刀尖当身 · 极限帧',
    billBonus: 0.35,
    short: '弹反 -35% · 滑步CD +35%',
    desc: '【神罚】当身弹反判定缩减 35%、滑步无敌 -30% 且 CD +35%、绝闪窗口收紧 25%！',
  },
  {
    id: 'boss_enraged',
    code: 'B-08',
    tier: 'ex',
    name: '全员二阶段 · 暴走Boss',
    billBonus: 0.35,
    short: '3 Boss 进场即狂暴',
    desc: '【神罚】三大 Boss 进场满血直接开启二阶段狂暴招式（双波水刃 / 4连醉拳 / 窄站台3轨推车）！',
  },
]);

export const HARD_PACT_BY_ID = Object.freeze(
  Object.fromEntries(HARD_PACTS.map((p) => [p.id, p]))
);

export function getDifficultyMeta(hardMode, hardPacts) {
  if (!hardMode) {
    return {
      enabled: false,
      level: 0,
      pactCount: 0,
      totalPacts: HARD_PACTS.length,
      billMult: 1.0,
      badge: '通常班次',
      shortBadge: '通常',
      stamp: '准点',
      activeIds: [],
    };
  }
  const activeIds = [];
  let bonus = 0;
  for (let i = 0; i < HARD_PACTS.length; i++) {
    const p = HARD_PACTS[i];
    if (hardPacts && hardPacts.has(p.id)) {
      activeIds.push(p.id);
      bonus += p.billBonus;
    }
  }
  const pactCount = activeIds.length;
  const level = 1 + pactCount;
  const billMult = Number((1.35 + bonus).toFixed(2));
  const isGod = pactCount >= HARD_PACTS.length;
  const isHell = pactCount >= 4;
  return {
    enabled: true,
    level,
    pactCount,
    totalPacts: HARD_PACTS.length,
    billMult,
    badge: isGod
      ? '终电神罚 · EX'
      : isHell
      ? `终电炼狱 ★${pactCount}`
      : pactCount === 0
      ? '终电噩梦 (基础A)'
      : `终电噩梦 ★${pactCount}`,
    shortBadge: isGod
      ? '神罚EX'
      : isHell
      ? `炼狱★${pactCount}`
      : pactCount === 0
      ? '噩梦'
      : `噩梦★${pactCount}`,
    stamp: isGod ? '神罚制霸' : isHell ? '炼狱制霸' : '噩梦完封',
    activeIds,
  };
}

export function evaluateAchievements(state) {
  const badges = [];
  const totalKo = state.doorKoCount + state.floorKoCount;
  const doorRate = totalKo > 0 ? state.doorKoCount / totalKo : 0;

  if (state.victory && state.hardMode && state.mode !== 'sandbox' && state.mode !== 'tutorial') {
    const dm = getDifficultyMeta(state.hardMode, state.hardPacts);
    badges.push({
      id: 'hard_clear',
      title:
        dm.pactCount >= HARD_PACTS.length
          ? '终电神罚 EX'
          : dm.pactCount >= 4
          ? `终电炼狱 ★${dm.pactCount}`
          : `噩梦制霸 Lv.${dm.level}`,
      desc: `开启「${dm.badge}」高难协议成功准点完结！`,
      color: dm.pactCount >= HARD_PACTS.length ? '#FFD21E' : '#FF2E63',
    });
  }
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
