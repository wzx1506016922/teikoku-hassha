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
  linked_drunks: {
    kind: 'linked_drunks',
    label: '醉酒勾肩双人组',
    hp: T.LINKED_DRUNKS_HP,
    r: T.LINKED_DRUNKS_RADIUS,
    speed: T.LINKED_DRUNKS_SPEED,
    windupSec: T.LINKED_DRUNKS_WINDUP_SEC,
    dashSpeed: T.LINKED_DRUNKS_DASH_SPEED,
    dashSec: T.LINKED_DRUNKS_DASH_SEC,
    wallStunSec: 0.65,
    recoverySec: T.LINKED_DRUNKS_RECOVERY_SEC,
    cooldownSec: T.LINKED_DRUNKS_COOLDOWN_SEC,
    triggerDist: T.LINKED_DRUNKS_TRIGGER_DIST,
    damage: 2,
    bodyColor: '#362D42',
    accentColor: '#FF2E63',
  },
  flash_streamer: {
    kind: 'flash_streamer',
    label: '站台打卡闪光党',
    hp: T.FLASH_STREAMER_HP,
    r: T.FLASH_STREAMER_RADIUS,
    speed: T.FLASH_STREAMER_SPEED,
    windupSec: T.FLASH_WINDUP_SEC,
    dashSpeed: 0,
    dashSec: 0.14,
    wallStunSec: 0,
    recoverySec: T.FLASH_RECOVERY_SEC,
    cooldownSec: T.FLASH_COOLDOWN_SEC,
    triggerDist: T.FLASH_TRIGGER_DIST,
    bodyColor: '#1E2434',
    accentColor: '#00D1FF',
  },
  grumpy_ojisan: {
    kind: 'grumpy_ojisan',
    label: '红温怒鸣老登',
    hp: T.GRUMPY_OJISAN_HP,
    r: T.GRUMPY_OJISAN_RADIUS,
    speed: T.GRUMPY_OJISAN_SPEED,
    windupSec: T.GRUMPY_WINDUP_SEC,
    dashSpeed: T.GRUMPY_DASH_SPEED,
    dashSec: T.GRUMPY_DASH_SEC,
    wallStunSec: 0.65,
    recoverySec: T.GRUMPY_RECOVERY_SEC,
    cooldownSec: T.GRUMPY_COOLDOWN_SEC,
    triggerDist: T.GRUMPY_TRIGGER_DIST,
    bodyColor: '#4A3C32',
    accentColor: '#FF2E63',
  },
  shoulder_checker: {
    kind: 'shoulder_checker',
    label: '恶意撞肩怪人',
    hp: T.SHOULDER_CHECKER_HP,
    r: T.SHOULDER_CHECKER_RADIUS,
    speed: T.SHOULDER_CHECKER_SPEED,
    windupSec: T.SHOULDER_WINDUP_SEC,
    dashSpeed: T.SHOULDER_DASH_SPEED,
    dashSec: T.SHOULDER_DASH_SEC,
    wallStunSec: 0.9,
    recoverySec: T.SHOULDER_RECOVERY_SEC,
    cooldownSec: T.SHOULDER_COOLDOWN_SEC,
    triggerDist: T.SHOULDER_TRIGGER_DIST,
    bodyColor: '#181C26',
    accentColor: '#FFD21E',
  },
  golden_dodger: {
    kind: 'golden_dodger',
    label: '终电黄金逃票客',
    hp: T.GOLDEN_DODGER_HP,
    r: T.GOLDEN_DODGER_RADIUS,
    speed: T.GOLDEN_DODGER_SPEED,
    windupSec: 0.9,
    dashSpeed: 280,
    dashSec: 0.2,
    wallStunSec: 1.1,
    recoverySec: 0.5,
    cooldownSec: 2.5,
    triggerDist: 10,
    bodyColor: '#FFD21E',
    accentColor: '#FFFFFF',
  },
  boss_champagne_king: {
    kind: 'boss_champagne_king',
    label: '歌舞伎町 · 香槟塔夜王',
    isBoss: true,
    isChampagneBoss: true,
    hp: T.CHAMPAGNE_BOSS_HP,
    armor: T.CHAMPAGNE_BOSS_ARMOR_P1,
    r: T.CHAMPAGNE_BOSS_RADIUS,
    speed: T.CHAMPAGNE_BOSS_SPEED,
    windupSec: T.CHAMPAGNE_DRIFT_WINDUP,
    dashSpeed: T.CHAMPAGNE_DRIFT_SPEED,
    dashSec: T.CHAMPAGNE_DRIFT_SEC,
    wallStunSec: 0.7,
    recoverySec: 0.36,
    cooldownSec: 0.62,
    triggerDist: 420,
    bodyColor: '#FAF8F2',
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
  // === v1.4 HAKONE WESTBOUND ROUTE: 5 WEIRD TOURISTS + 2 DEEP BOSSES! ===
  tripod_railfan: {
    kind: 'tripod_railfan',
    label: '拍铁狂魔 (撮り鉄)',
    hp: 4,
    r: 22,
    speed: 78,
    hasShield: true,
    windupSec: 0.56,
    dashSpeed: 180,
    dashSec: 0.22,
    wallStunSec: 0.9,
    recoverySec: 0.55,
    cooldownSec: 1.55,
    triggerDist: 175,
    bodyColor: '#2A332E',
    accentColor: '#FF2E63',
  },
  yukata_curler: {
    kind: 'yukata_curler',
    label: '浴衣木屐醉客 (双态冰壶)',
    hp: 3,
    r: 19,
    speed: 108,
    windupSec: 0.44,
    dashSpeed: 740,
    dashSec: 0.48,
    wallStunSec: 0.8,
    recoverySec: 0.42,
    cooldownSec: 1.35,
    triggerDist: 265,
    bodyColor: '#D95D39',
    accentColor: '#FFD21E',
  },
  selfie_tourist: {
    kind: 'selfie_tourist',
    label: '自拍杆爆买游客',
    hp: 3,
    r: 18,
    speed: 112,
    windupSec: 0.48,
    dashSpeed: 310,
    dashSec: 0.24,
    wallStunSec: 0.85,
    recoverySec: 0.46,
    cooldownSec: 1.25,
    triggerDist: 122,
    bodyColor: '#7B3E7E',
    accentColor: '#FFD21E',
  },
  onsen_monkey: {
    kind: 'onsen_monkey',
    label: '箱根抢食野猴 (黑蛋抛投)',
    hp: 2,
    r: 16,
    speed: 146,
    windupSec: 0.54,
    dashSpeed: 190,
    dashSec: 0.18,
    wallStunSec: 0.75,
    recoverySec: 0.48,
    cooldownSec: 2.1,
    triggerDist: 360,
    bodyColor: '#7A4B2A',
    accentColor: '#FF7A00',
  },
  tour_guide: {
    kind: 'tour_guide',
    label: '导游旗观光团领队',
    hp: 4,
    r: 18,
    speed: 108,
    windupSec: 0.48,
    dashSpeed: 540,
    dashSec: 0.26,
    wallStunSec: 0.85,
    recoverySec: 0.42,
    cooldownSec: 2.4,
    triggerDist: 320,
    bodyColor: '#C8293B',
    accentColor: '#FFD21E',
  },
  ekiden_pacer: {
    kind: 'ekiden_pacer',
    label: '驿传接棒队员',
    hp: 2,
    r: 17,
    speed: 118,
    windupSec: 0.5,
    dashSpeed: 280,
    dashSec: 0.22,
    wallStunSec: 0.75,
    recoverySec: 0.4,
    cooldownSec: 1.4,
    triggerDist: 110,
    bodyColor: '#FAF8F2',
    accentColor: '#E63946',
  },
  boss_ekiden_captain: {
    kind: 'boss_ekiden_captain',
    label: '箱根中 Boss · 驿传铁脚团长',
    isBoss: true,
    isMidBoss: true,
    isEkidenBoss: true,
    hp: 58,
    armor: 0,
    r: 30,
    speed: 138,
    windupSec: 0.46,
    dashSpeed: 880,
    dashSec: 0.46,
    wallStunSec: 0.65,
    recoverySec: 0.34,
    cooldownSec: 0.54,
    triggerDist: 420,
    bodyColor: '#1E2A47',
    accentColor: '#E63946',
  },
  boss_onsen_okami: {
    kind: 'boss_onsen_okami',
    label: '箱根终极 Boss · 浮世绘番长',
    isBoss: true,
    isOkamiBoss: true,
    hp: 118,
    armor: 10,
    r: 34,
    speed: 120,
    windupSec: 0.46,
    dashSpeed: 740,
    dashSec: 0.34,
    wallStunSec: 0.65,
    recoverySec: 0.28,
    cooldownSec: 0.42,
    triggerDist: 460,
    bodyColor: '#8B1E2D',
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
  tech: { id: 'tech', label: '站务黑科技', color: '#22D98A' },
  fusion: { id: 'fusion', label: '紫金跨系特批', color: '#C45BFF' },
});

// 4 Distinct High-Impact Train Car Theme Encounters (rolled between Boss stations, zero repetition!)
export const TRAIN_CAR_EVENTS = Object.freeze([
  {
    id: 'fare_dodger',
    code: 'EVENT-A',
    name: '🎫 黄金逃票客追击战',
    color: '#FFD21E',
    sub: '12秒内将满车乱窜的「黄金逃票客」轰出右侧贯通门 → 额外白嫖 1 张免费批条 + 满气!!',
  },
  {
    id: 'drunk_party',
    code: 'EVENT-B',
    name: '🍻 忘年会酒鬼爆破车厢',
    color: '#FF2E63',
    sub: '过道塞满 6 筐啤酒 + 2 瓶灭火器 + 醉汉群 — 借急刹连环大爆炸狂刷百连击与天价账单!!',
  },
  {
    id: 'tunnel_blackout',
    code: 'EVENT-C',
    name: '🔦 隧道断电突袭车厢',
    color: '#00D1FF',
    sub: '列车冲入漆黑隧道！借闪烁隧道灯与手电追光弹反闪光主播 → 瞬间点亮全车震晕群怪!!',
  },
  {
    id: 'pinball_brake',
    code: 'EVENT-D',
    name: '⚡ 双向急刹弹珠台',
    color: '#22D98A',
    sub: '右急刹 + 左急加速双向甩人！车厢扶手柱升级为「高压弹珠柱」，撞柱 1.35× 连续折返弹射!!',
  },
  {
    id: 'hakone_slope',
    code: 'EVENT-E',
    branch: 'hakone',
    name: '🚃 登山电车滚筒大坡',
    color: '#E63946',
    sub: '箱根登山之字坡剧烈左右倾倒！顺坡把浴衣醉客与温泉木桶像滚筒一样全轰进贯通门!!',
  },
  {
    id: 'monkey_heist',
    code: 'EVENT-F',
    branch: 'hakone',
    name: '🐒 野猴劫车 · 黑蛋大乱斗',
    color: '#FF7A00',
    sub: '源源不断的箱根野猴与领头金毛猴钻进车厢乱丢黑蛋！12 秒内击退 ≥ 10 人 → 白嫖免费批条 + 满气!!',
  },
]);

export const TRAIN_CAR_EVENT_BY_ID = Object.freeze(
  Object.fromEntries(TRAIN_CAR_EVENTS.map((ev) => [ev.id, ev]))
);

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

// v1.4 4 Exclusive Hakone Westbound Anomalies (Double-Edged Risk-Reward!)
export const HAKONE_ANOMALIES = Object.freeze([
  {
    id: 'hakone_fog',
    icon: '🌫',
    name: '箱根浓雾 · 居合破雾',
    short: '🌫 箱根浓雾',
    color: '#8EA8C3',
    desc: '右半屏山雾弥漫、雾中敌兵移速 +20%，但红黄攻击闪光格外刺眼——成功弹反一掌震散全屏浓雾 4s 并暴击破防！',
  },
  {
    id: 'hydrangea_rain',
    icon: '☔',
    name: '绣球花梅雨 · 冰壶石阶',
    short: '☔ 绣球梅雨',
    color: '#9B72CF',
    desc: '梅雨湿滑全场！敌我滑行与击飞距离暴涨、极易搓出大乱斗球，但敌方滑铲流弹惯性同样凶猛！',
  },
  {
    id: 'sulfur_alert',
    icon: '🌋',
    name: '大涌谷硫磺警报',
    short: '🌋 硫磺警报',
    color: '#FF7A00',
    desc: '地面周期性裂开敌我双伤硫磺气缝（红圈高危！）——躲开红圈并把怪踢进气缝直接碎甲 + ¥15万！',
  },
  {
    id: 'maple_festival',
    icon: '🍁',
    name: '赏枫夜灯祭 · 秘汤特快',
    short: '🍁 赏枫夜灯',
    color: '#E63946',
    desc: '漫天红枫与清酒木桶空投；压哨发车最后 5 秒将敌人塞进左侧登山车享 250% 秘汤账单与双倍充能！',
  },
]);

export const ANOMALY_BY_ID = Object.freeze(
  Object.fromEntries([...STATION_ANOMALIES, ...HAKONE_ANOMALIES].map((a) => [a.id, a]))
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
    id: 'human_billiard',
    archetype: 'bulldoze',
    name: '人肉台球',
    tag: '摔投折射',
    desc: '拎起敌人移动时直接撞飞沿途小怪；甩出或揉成的人肉球撞上下/左墙时 1.15× 全速二次弹性折射！',
  },
  {
    id: 'wall_slammer',
    archetype: 'bulldoze',
    name: '霸王壁咚',
    tag: '墙边处决',
    desc: '敌人撞墙壁咚伤害翻倍，并原地爆出 125px 墙壁冲击波震飞周围敌人，贴墙即可高速清场！',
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
    id: 'just_dodge',
    archetype: 'parry',
    name: '擦身极意',
    tag: '极限闪避',
    desc: '贴着敌人红光攻势瞬间滑步触发「极限擦身」：0.55s 局部子弹时间 + 直接锁定目标触发「绝闪瞬步」+15% 发车铃！',
  },
  {
    id: 'triple_deflect',
    archetype: 'parry',
    name: '一闪三裂',
    tag: '三裂弹幕',
    desc: '弹反任何敌方弹幕（易拉罐、水刃、公文包、香槟塞）时，反击弹幕分裂成 3 发扇形穿甲弹并带微追踪！',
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
  {
    id: 'foam_rocketeer',
    archetype: 'demo',
    name: '高压灭火器',
    tag: '火箭弹射',
    desc: '进站自带 1 瓶灭火器，每清 4 怪自动空降新灭火器！灭火器延长续航、撞墙加速反弹并喷出超宽滑行泡沫道！',
  },
  {
    id: 'bill_bounty',
    archetype: 'demo',
    name: '天价索赔符',
    tag: '账单变炮',
    desc: '账单越高火力越猛！每累计 ¥50 万账单（最多 4 枚），重推与绝闪额外甩出追踪轰炸破甲的「天价账单符」！',
  },
  // 4 Wildcard Station Tech Perks (站务黑科技 — 不锁流派，谁拿谁变轨!)
  {
    id: 'barehand_catch',
    archetype: 'tech',
    name: '空手接白刃',
    tag: '黑科技·接弹',
    desc: '右键范围大幅扩展并可「空手抓碎/反甩」一切敌方弹幕（公文包/水刃/香槟塞），反砸造成 4 伤 +3 破甲重创！',
  },
  {
    id: 'door_magnet',
    archetype: 'tech',
    name: '车门强磁吸',
    tag: '黑科技·吸门',
    desc: '右车门与左侧急行门前方 168px 产生强磁涡流，击飞/晕眩落到门边停住的乘客直接被吸进门处决！',
  },
  {
    id: 'clash_dynamo',
    archetype: 'tech',
    name: '彩页永动机',
    tag: '黑科技·彩页',
    desc: '「彩页爆发」延长至 10 秒！爆发期间滑步与冲刺沿途释放霓虹电弧，持续灼伤震晕并推进贴身敌人！',
  },
  {
    id: 'last_train_gambler',
    archetype: 'tech',
    name: '终电赌徒',
    tag: '黑科技·压哨',
    desc: '发车停靠倒计时 -3 秒，但每次最后 5 秒压哨发车立刻回复 1 HP（禁疗转金身）+ 50% 发车铃 + 空降 2 只啤酒筐！',
  },
  // 3 Dual-Archetype Purple-Gold Fusion Perks (紫金跨流派融合特批 — 混搭两系即可在选牌中刷出!)
  {
    id: 'fusion_live_bomb',
    archetype: 'fusion',
    reqArches: ['bulldoze', 'demo'],
    name: '活体炸弹筐',
    tag: '紫金融合·推×拆',
    desc: '【跨系融合】甩飞的敌人与乱斗球自带「活体起爆信管」：撞到其他敌人、墙壁或啤酒筐时直接引爆 118px 强力爆破并炸向车门！',
  },
  {
    id: 'fusion_phantom_ram',
    archetype: 'fusion',
    reqArches: ['bulldoze', 'parry'],
    name: '幻影绝闪冲',
    tag: '紫金融合·推×返',
    desc: '【跨系融合】滑步前半段自带「当身弹反判定」，且每次弹反/擦身成功自动向前劈出一道 160px 破甲气浪并刷新重推蓄力！',
  },
  {
    id: 'fusion_shatter_counter',
    archetype: 'fusion',
    reqArches: ['parry', 'demo'],
    name: '破产反击风暴',
    tag: '紫金融合·返×拆',
    desc: '【跨系融合】每次弹反或绝闪成功，瞬间引爆附近残骸 + 泼洒 4 枚穿甲玻璃弹片 + 免费额外加盖 +¥15 万账单直伤冲击！',
  },
  // === v1.4 HAKONE ONSEN SPECIAL PERKS (3 exclusive/high-weight on Hakone Westbound Route!) ===
  {
    id: 'geta_glide',
    archetype: 'tech',
    hakoneBonus: true,
    name: '木屐滑行步',
    tag: '箱根特批',
    desc: '滑步距离 +28% 且留下 2.4 秒温泉水迹：敌人踩上变零摩擦冰壶、击飞距离暴涨！',
    synergy: '箱根西行线与推手流绝配，连发保龄球灌左门！',
  },
  {
    id: 'sulfur_egg_pop',
    archetype: 'tech',
    hakoneBonus: true,
    name: '大涌谷黑蛋附魔',
    tag: '箱根特批',
    desc: '打碎啤酒筐/木桶/贩卖机或甩出活人时，额外爆出 1 颗青蓝硫磺黑蛋砸向最近敌人炸碎护甲！',
    synergy: '拆迁流 × 拎摔流 × 箱根野猴双倍爆破！',
  },
  {
    id: 'steam_parry_mist',
    archetype: 'tech',
    hakoneBonus: true,
    name: '秘汤回气雾',
    tag: '箱根特批',
    desc: '完美弹反释放热汤白雾：短暂减速周围 140px 敌人 1.6s，并使下一次绝闪伤害 +2！',
    synergy: '当身绝闪流面对浮世绘番长与驿传团长的顶级对刀神卡！',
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
    req: ['human_billiard', 'wall_slammer'],
    name: '弹珠壁咚清场流',
    desc: '人肉球撞墙触发双倍壁咚爆震后还会 1.15× 全速二次弹射，一球连炸两面墙！',
  },
  {
    req: ['zero_delay', 'express_transfer'],
    name: '零延误穿甲追打',
    desc: '当身弹反瞬间刷新滑步 CD，接滑步直接触发 0.45s 穿甲破盾强推！',
  },
  {
    req: ['just_dodge', 'shunpo_chain'],
    name: '擦身连环绝闪',
    desc: '极限闪避直接拉出 0.55s 子弹时间并起手「二连绝闪」，零站桩刀光剑影！',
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
  {
    req: ['foam_rocketeer', 'bill_bounty'],
    name: '灭火天价追讨流',
    desc: '空降火箭灭火器满场拆迁拉爆账单，重推与绝闪狂甩 4 枚追踪账单符轰杀 Boss！',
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
    name: '第3站 · 藤泽换乘扶梯',
    subtitle: '双向电动扶梯上线！借上行加速带把怪和乱斗球像冰壶一样直送右侧车门！',
    hasEscalators: true,
    props: [
      { kind: 'vending', x: 375, y: 245 },
      { kind: 'crate', x: 530, y: 280 },
      { kind: 'crate', x: 665, y: 465 },
      { kind: 'glass', x: 615, y: 345 },
      { kind: 'extinguisher', x: 390, y: 475 },
    ],
    waves: [
      ['phone_walker', 'linked_drunks', 'backpack_spinner', 'door_rusher', 'flash_streamer', 'can_tosser'],
      ['door_rusher', 'grumpy_ojisan', 'backpack_spinner', 'linked_drunks', 'luggage_blocker', 'flash_streamer', 'megaphone_caller'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
  },
  {
    index: 4,
    code: 'ST-04',
    name: '第4站 · 横滨枢纽',
    subtitle: '中 Boss 2《暴走 · 末班醉酒课长》— ⚠ 左上角「新宿道岔」危险勿砸（砸爆强制改道新宿支线！）',
    hasTrackSwitch: true,
    props: [
      { kind: 'vending', x: 375, y: 225 },
      { kind: 'crate', x: 545, y: 335 },
      { kind: 'crate', x: 670, y: 470 },
      { kind: 'glass', x: 635, y: 255 },
      { kind: 'extinguisher', x: 345, y: 470 },
    ],
    waves: [
      ['luggage_blocker', 'shoulder_checker', 'grumpy_ojisan', 'door_rusher'],
      ['boss_drunk_chief', 'linked_drunks', 'shoulder_checker'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'vending' }],
  },
  {
    index: 5,
    code: 'ST-05',
    name: '第5站 · 品川双轨枢纽',
    subtitle: '岛式双面月台上线！左侧周期停靠 8s「特急快车」，塞左门享 ×2 发车进度与双倍账单！',
    hasLeftExpress: true,
    props: [
      { kind: 'vending', x: 365, y: 220 },
      { kind: 'vending', x: 365, y: 480 },
      { kind: 'crate', x: 550, y: 345 },
      { kind: 'crate', x: 685, y: 265 },
      { kind: 'glass', x: 625, y: 445 },
      { kind: 'extinguisher', x: 465, y: 235 },
    ],
    waves: [
      ['door_rusher', 'grumpy_ojisan', 'luggage_blocker', 'flash_streamer', 'shoulder_checker', 'can_tosser', 'megaphone_caller'],
      ['linked_drunks', 'backpack_spinner', 'grumpy_ojisan', 'shoulder_checker', 'flash_streamer', 'can_tosser', 'megaphone_caller'],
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
    waves: [['boss_luggage_tower', 'grumpy_ojisan', 'door_rusher', 'can_tosser']],
    restockProps: [{ kind: 'crate' }, { kind: 'vending' }, { kind: 'glass' }],
  },
]);

// Secret Shinjuku Branch (Unlocked physically by smashing the Yokohama ST-04 Track Switch!)
export const SHINJUKU_STATIONS = Object.freeze([
  {
    index: 5,
    code: 'ST-05B',
    branch: 'shinjuku',
    name: '支线第5站 · 涩谷十字换乘',
    subtitle: '【湘南新宿线改道!!】双向扶梯 × 岛式双侧特急门全开 — 新宿系奇葩大军总攻！',
    hasEscalators: true,
    hasLeftExpress: true,
    props: [
      { kind: 'vending', x: 365, y: 220 },
      { kind: 'crate', x: 520, y: 345 },
      { kind: 'crate', x: 675, y: 265 },
      { kind: 'crate', x: 645, y: 470 },
      { kind: 'glass', x: 605, y: 350 },
      { kind: 'extinguisher', x: 445, y: 455 },
    ],
    waves: [
      ['linked_drunks', 'flash_streamer', 'shoulder_checker', 'grumpy_ojisan', 'can_tosser', 'megaphone_caller'],
      ['linked_drunks', 'linked_drunks', 'grumpy_ojisan', 'shoulder_checker', 'flash_streamer', 'flash_streamer', 'megaphone_caller'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }, { kind: 'glass' }],
  },
  {
    index: 6,
    code: 'ST-06B',
    branch: 'shinjuku',
    name: '支线终站 · 新宿歌舞伎町',
    subtitle: '新宿终极 Boss《歌舞伎町 · 香槟塔夜王》— 逐层砸碎 3 层天价香槟塔，弹反瓶塞塞进双侧终电！',
    isBossStation: true,
    hasLeftExpress: true,
    props: [
      { kind: 'vending', x: 365, y: 215 },
      { kind: 'vending', x: 365, y: 485 },
      { kind: 'crate', x: 530, y: 255 },
      { kind: 'crate', x: 530, y: 445 },
      { kind: 'glass', x: 635, y: 350 },
      { kind: 'extinguisher', x: 455, y: 350 },
    ],
    waves: [['boss_champagne_king', 'linked_drunks', 'flash_streamer', 'shoulder_checker']],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }, { kind: 'vending' }],
  },
]);

// v1.4 Secret Hakone Westbound Route (5-Stage B-Side Veteran Route: Left-Door Boarding! Unlocks after 1 Clear!)
export const HAKONE_STATIONS = Object.freeze([
  {
    index: 2,
    code: 'ST-02W',
    branch: 'hakone',
    doorSide: -1,
    hasFootbath: true,
    name: '西行第2站 · 小田原城门枢纽',
    subtitle: '【箱根下行改道!!】全线改为「往左塞门 ◀」× 投币足汤滑冰带（敌我冲刺与击飞全 ×1.45）！',
    props: [
      { kind: 'crate', x: 560, y: 245 },
      { kind: 'crate', x: 430, y: 455 },
      { kind: 'vending', x: 640, y: 225 },
      { kind: 'glass', x: 350, y: 345 },
    ],
    waves: [
      ['yukata_curler', 'selfie_tourist', 'tripod_railfan', 'onsen_monkey', 'phone_walker'],
      ['yukata_curler', 'yukata_curler', 'tripod_railfan', 'selfie_tourist', 'tour_guide', 'onsen_monkey'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'crate' }, { kind: 'extinguisher' }],
  },
  {
    index: 3,
    code: 'ST-03W',
    branch: 'hakone',
    doorSide: -1,
    hasSwitchback: true,
    isBossStation: true,
    name: '西行第3站 · 箱根登山道之字坡',
    subtitle: '中 Boss《箱根驿传 · 铁脚团长》× 10 秒之字折返坡（蓝顺坡爆灌左门 ↔ 红逆坡弹反反杀）！',
    props: [
      { kind: 'crate', x: 465, y: 250 },
      { kind: 'crate', x: 465, y: 455 },
      { kind: 'extinguisher', x: 615, y: 345 },
      { kind: 'vending', x: 690, y: 225 },
    ],
    waves: [['boss_ekiden_captain', 'yukata_curler', 'selfie_tourist', 'onsen_monkey']],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
  },
  {
    index: 4,
    code: 'ST-04W',
    branch: 'hakone',
    doorSide: -1,
    hasGeysers: true,
    name: '西行第4站 · 强罗绣球花蒸汽站',
    subtitle: '大涌谷蒸汽间歇泉（白→黄→红敌我无差别爆喷!!）× 5 种箱根奇葩乘客高压混编！',
    props: [
      { kind: 'crate', x: 540, y: 245 },
      { kind: 'crate', x: 540, y: 465 },
      { kind: 'glass', x: 365, y: 345 },
      { kind: 'extinguisher', x: 650, y: 345 },
    ],
    waves: [
      ['tripod_railfan', 'yukata_curler', 'selfie_tourist', 'onsen_monkey', 'tour_guide', 'yukata_curler'],
      ['tripod_railfan', 'tripod_railfan', 'yukata_curler', 'onsen_monkey', 'onsen_monkey', 'tour_guide', 'selfie_tourist'],
    ],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }, { kind: 'glass' }],
  },
  {
    index: 5,
    code: 'ST-05W',
    branch: 'hakone',
    doorSide: -1,
    hasBoilingRim: true,
    isBossStation: true,
    name: '西行终站 · 大涌谷秘汤露天终电',
    subtitle: '箱根终极 Boss《大涌谷秘汤 · 浮世绘番长》— 反踹桧木澡盆破防，迎浪尖右键破浪弹反秘汤海啸!!',
    props: [
      { kind: 'crate', x: 455, y: 235 },
      { kind: 'crate', x: 455, y: 465 },
      { kind: 'vending', x: 645, y: 225 },
      { kind: 'hot_drink', x: 645, y: 475 },
      { kind: 'extinguisher', x: 545, y: 350 },
    ],
    waves: [['boss_onsen_okami', 'yukata_curler', 'onsen_monkey', 'selfie_tourist']],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
  },
]);

// v1.4 BOSS RUSH (6-Boss Nationwide Last-Train Tournament — High-Intensity Gauntlet!)
export const BOSS_RUSH_ROUNDS = Object.freeze([
  {
    index: 1,
    code: 'BR-01',
    name: '连战 1/6 · 茅崎暴雨 · 巨伞剑豪',
    subtitle: 'Boss Rush 第一关：绕背破伞或弹反暴雨居合！',
    isBossStation: true,
    props: [{ kind: 'crate', x: 420, y: 245 }, { kind: 'crate', x: 590, y: 455 }],
    waves: [['boss_umbrella_ronin', 'phone_walker', 'can_tosser']],
    restockProps: [{ kind: 'crate' }],
  },
  {
    index: 2,
    code: 'BR-02',
    name: '连战 2/6 · 横滨居酒屋 · 醉酒课长',
    subtitle: 'Boss Rush 第二关：弹反三连醉步与回旋公文包！',
    isBossStation: true,
    props: [{ kind: 'crate', x: 420, y: 345 }, { kind: 'extinguisher', x: 580, y: 245 }],
    waves: [['boss_drunk_chief', 'linked_drunks', 'backpack_spinner']],
    restockProps: [{ kind: 'crate' }],
  },
  {
    index: 3,
    code: 'BR-03',
    name: '连战 3/6 · 东京丸之内 · 返乡巨汉',
    subtitle: 'Boss Rush 第三关：破除强化巨箱护甲推进终电！',
    isBossStation: true,
    props: [{ kind: 'vending', x: 380, y: 235 }, { kind: 'crate', x: 540, y: 455 }, { kind: 'extinguisher', x: 480, y: 345 }],
    waves: [['boss_luggage_tower', 'can_tosser', 'luggage_blocker']],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
  },
  {
    index: 4,
    code: 'BR-04',
    branch: 'hakone',
    doorSide: -1,
    hasSwitchback: true,
    name: '连战 4/6 · 箱根登山道 · 驿传铁脚团长',
    subtitle: 'Boss Rush 第四关（往左塞门!）：弹反冲刺或拦截接棒队员！',
    isBossStation: true,
    props: [{ kind: 'crate', x: 465, y: 255 }, { kind: 'crate', x: 465, y: 455 }, { kind: 'hot_drink', x: 650, y: 345 }],
    waves: [['boss_ekiden_captain', 'yukata_curler', 'tripod_railfan']],
    restockProps: [{ kind: 'crate' }],
  },
  {
    index: 5,
    code: 'BR-05',
    branch: 'shinjuku',
    hasLeftExpress: true,
    name: '连战 5/6 · 新宿歌舞伎町 · 香槟塔夜王',
    subtitle: 'Boss Rush 第五关（底片反色夜战!）：逐层砸碎天价黄金香槟塔！',
    isBossStation: true,
    props: [{ kind: 'vending', x: 375, y: 225 }, { kind: 'crate', x: 540, y: 345 }, { kind: 'extinguisher', x: 470, y: 455 }],
    waves: [['boss_champagne_king', 'flash_streamer', 'shoulder_checker']],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
  },
  {
    index: 6,
    code: 'BR-06',
    branch: 'hakone',
    doorSide: -1,
    hasBoilingRim: true,
    name: '连战 6/6 · 大涌谷秘汤 · 浮世绘番长',
    subtitle: 'Boss Rush 最终决战（往左塞门!）：反踹温泉木桶，破浪弹反秘汤海啸!!',
    isBossStation: true,
    props: [{ kind: 'crate', x: 460, y: 245 }, { kind: 'crate', x: 460, y: 460 }, { kind: 'hot_drink', x: 645, y: 350 }],
    waves: [['boss_onsen_okami', 'onsen_monkey', 'yukata_curler']],
    restockProps: [{ kind: 'crate' }, { kind: 'extinguisher' }],
  },
]);

export function getRouteStationCount(state) {
  if (state && state.mode === 'boss_rush') return BOSS_RUSH_ROUNDS.length;
  if (state && state.route === 'hakone') return 5;
  return STATIONS.length;
}

export function getActiveStation(state, idx = null) {
  const i = idx === null ? (state ? state.stationIndex : 0) : idx;
  if (state && state.mode === 'boss_rush') {
    return BOSS_RUSH_ROUNDS[clamp(i, 0, BOSS_RUSH_ROUNDS.length - 1)];
  }
  if (state && state.route === 'hakone' && i >= 1) {
    return HAKONE_STATIONS[clamp(i - 1, 0, HAKONE_STATIONS.length - 1)];
  }
  if (state && state.route === 'shinjuku' && i >= 4) {
    return SHINJUKU_STATIONS[clamp(i - 4, 0, SHINJUKU_STATIONS.length - 1)];
  }
  return STATIONS[clamp(i, 0, STATIONS.length - 1)];
}

// v1.4 Anti-Glare Hard-Mode Boss Reward Skins ("时尚小垃圾" — crisp silhouette & restrained micro-accents!)
export const PLAYER_SKINS = Object.freeze([
  {
    id: 'default',
    name: '经典执勤白手套',
    unlockHint: '初始执勤制服',
    jacket: '#0B0E14',
    tie: '#00D1FF',
    hatBand: '#FFD21E',
    accent: '#00D1FF',
  },
  {
    id: 'umbrella_coat',
    name: '晴天 · 巨伞青衣',
    unlockHint: '高难模式击败「透明巨伞剑豪」解锁',
    jacket: '#0E2438',
    tie: '#7CF3FF',
    hatBand: '#00D1FF',
    accent: '#00D1FF',
    hasRainCollar: true,
  },
  {
    id: 'night_king',
    name: '歌舞伎 · 夜王黑金装',
    unlockHint: '高难模式击败「香槟塔夜王」解锁',
    jacket: '#FAF8F2',
    tie: '#FFD21E',
    hatBand: '#FFD21E',
    accent: '#FFD21E',
    goldTrim: true,
  },
  {
    id: 'onsen_haori',
    name: '秘汤 · 温泉羽织',
    unlockHint: '高难模式击败「大涌谷秘汤 · 浮世绘番长」解锁',
    jacket: '#7A1A26',
    tie: '#F7E7CE',
    hatBand: '#FFD21E',
    accent: '#FF7A00',
    hasHeadTowel: true,
  },
  {
    id: 'god_ex_gloves',
    name: '神罚 · 赤金特级礼服',
    unlockHint: '通关「终电神罚 EX」解锁',
    jacket: '#090A0D',
    tie: '#FF2E63',
    hatBand: '#FFD21E',
    accent: '#FF2E63',
    crimsonVisor: true,
    goldGloveTrim: true,
  },
]);

export const SKIN_BY_ID = Object.freeze(
  Object.fromEntries(PLAYER_SKINS.map((s) => [s.id, s]))
);

// Lightweight Flavorful Unlockable Station Attendant Badge Charms (zero stat bloat!)
export const BADGE_CHARMS = Object.freeze([
  {
    id: 'none',
    icon: '🪪',
    name: '标准见习工牌',
    accent: '#94A3B8',
    unlockHint: '初始自带',
    effect: '无附加机制，原汁原味纯素执勤。',
  },
  {
    id: 'onsen_wood_tag',
    icon: '♨',
    name: '桧木温泉浴牌',
    accent: '#00D1FF',
    unlockHint: '通关任意路线 1 次解锁',
    effect: '200% 彩页爆发期间移速 +15%，且所有推挤/撞击给敌人附加 2 秒温泉蒸汽减速（不加护盾，保持神罚含金量）。',
  },
  {
    id: 'white_gloves_pro',
    icon: '🧤',
    name: '特勤加厚白手套',
    accent: '#FFD21E',
    unlockHint: '累计塞门 ≥ 30 人解锁',
    effect: '抓取判定范围 +25%，拎人甩飞速度 +20%，人肉保龄球更暴力。',
  },
  {
    id: 'cracked_pocket_watch',
    icon: '⏱',
    name: '裂纹铁道怀表',
    accent: '#FF2E63',
    unlockHint: '通关「终电噩梦」或任意神罚解锁',
    effect: '弹反窗口收窄 15%，但绝闪瞬步伤害/击飞 +35% 且额外 +15% 怒气。',
  },
  {
    id: 'neon_vip_pass',
    icon: '🥂',
    name: '歌舞伎町黑卡',
    accent: '#D966FF',
    unlockHint: '进入新宿夜战线或单局账单 ≥ ¥300万 解锁',
    effect: '每站开局额外空投 1 筐啤酒，全道具爆破复旧费 ×1.35。',
  },
  {
    id: 'hakone_omamori',
    icon: '⛩',
    name: '箱根登山御守',
    accent: '#22D98A',
    unlockHint: '通关箱根秘汤线或 Boss Rush 解锁',
    effect: '滑步冷却 -15%，擦身闪避时额外获得 +12% 超载怒气。',
  },
]);

export const BADGE_BY_ID = Object.freeze(
  Object.fromEntries(BADGE_CHARMS.map((b) => [b.id, b]))
);

export const DEFAULT_SETTINGS = Object.freeze({
  shakeScale: 1,
  cleanVfx: false,
  showTimingBar: false,
  keybinds: Object.freeze({
    attack: 'KeyJ',
    parry: 'KeyK',
    dash: 'Space',
    ult: 'KeyE',
  }),
});

export const DOJO_PRESETS = Object.freeze([
  { id: 'parry', key: '1', name: '红光冲锋弹反', sub: '练右键弹反拍点 + 左键绝闪瞬步', kind: 'door_rusher' },
  { id: 'curler', key: '2', name: '红蓝浴衣冰壶', sub: '红光弹反 / 蓝光左键拍飞反杀', kind: 'yukata_curler' },
  { id: 'monkey', key: '3', name: '黑蛋反拍练习', sub: '左/右键将抛来的黑蛋拍回去炸翻野猴', kind: 'onsen_monkey' },
  { id: 'grab', key: '4', name: '拎人砸筐实战', sub: '右键拎起失衡怪或啤酒筐，砸向人群/Boss', kind: 'phone_walker' },
  { id: 'boss', key: '5', name: 'Boss 破甲模拟', sub: '无限血模拟 Boss 破甲、断招与塞门处决', kind: 'boss_drunk_chief' },
]);

export const CODEX_DOSSIERS = Object.freeze([
  { kind: 'phone_walker', route: '湘南', bio: '死盯手机步速极慢，是最顺手的人肉保龄球起手球。' },
  { kind: 'door_rusher', route: '湘南', bio: '听见关门铃就红温直冲，最适合用当身弹反送进车厢。' },
  { kind: 'backpack_spinner', route: '湘南', bio: '硬壳大双肩包原地乱甩，找准抬手红光即可弹反破招。' },
  { kind: 'luggage_blocker', route: '湘南', bio: '拖着大号行李箱死堵闸口，满蓄重推或拎人砸可正面碎盾。' },
  { kind: 'can_tosser', route: '湘南', bio: '边走边丢易拉罐的夜归醉汉，反手弹回罐子直接教他做人。' },
  { kind: 'megaphone_caller', route: '湘南', bio: '拿着高音喇叭催发车，会给全员上狂暴 Buff，优先踹进门。' },
  { kind: 'linked_drunks', route: '新宿', bio: '勾肩搭背双人醉鬼，伤害翻倍但一发击飞即可双杀塞门。' },
  { kind: 'flash_streamer', route: '新宿', bio: '深夜直播狂按闪光灯致盲，弹反闪光波或拎起砸人反震群怪。' },
  { kind: 'grumpy_ojisan', route: '新宿', bio: '脾气暴躁的末班老登，被碰一下就暴走追着人硬刚。' },
  { kind: 'shoulder_checker', route: '新宿', bio: '新宿名产「撞人族」，带突袭冲撞但弹反后极易撞成乱斗球。' },
  { kind: 'golden_dodger', route: '车厢', bio: '浑身金光的逃票惯犯，12 秒内轰出贯通门即白嫖免费批条。' },
  { kind: 'yukata_curler', route: '箱根', bio: '脚底打滑的温泉醉客：红光滑铲需弹反，蓝光失控可一掌拍飞！' },
  { kind: 'tripod_railfan', route: '箱根', bio: '架三脚架占位的铁道迷，正面防轻推且快门扇形闪光极危险。' },
  { kind: 'selfie_tourist', route: '箱根', bio: '举超长自拍杆乱扫，打断杆子后立刻老实。' },
  { kind: 'onsen_monkey', route: '箱根', bio: '爱抢温泉黑蛋的野猴，黑蛋可反拍轰炸，拎起砸地还会泼汤减速。' },
  { kind: 'tour_guide', route: '箱根', bio: '吹哨集合全团冲锋的领队，把他塞进门全团立刻迷路眩晕！' },
  { kind: 'boss_umbrella_ronin', route: 'Boss·湘南', isBoss: true, bio: 'ST-02 中 Boss。雨夜挥伞掀狂风，破掉伞盾即可送进列车。' },
  { kind: 'boss_drunk_chief', route: 'Boss·湘南', isBoss: true, bio: 'ST-04 中 Boss。醉醺醺挥舞公文包，二阶段三连冲刺压迫感十足。' },
  { kind: 'boss_luggage_tower', route: 'Boss·湘南', isBoss: true, bio: '湘南终局 Boss。堆成高塔的行李巨人，破甲后是最佳塞门窗口。' },
  { kind: 'boss_champagne_king', route: 'Boss·新宿', isBoss: true, bio: '新宿夜战 Boss。歌舞伎町香槟塔夜王，弹反香槟木塞直破金甲。' },
  { kind: 'boss_ekiden_captain', route: 'Boss·箱根', isBoss: true, bio: '箱根中 Boss。箱根驿传铁脚团长，二阶段绕场接力高速冲线。' },
  { kind: 'boss_onsen_okami', route: 'Boss·箱根', isBoss: true, bio: '箱根终局 Boss。扛着巨型桧木浴桶的大涌谷浮世绘番长！' },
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
    if (dm.pactCount >= HARD_PACTS.length && (!state.equippedBadge || state.equippedBadge === 'none')) {
      badges.push({
        id: 'pure_god_ex',
        title: '纯素神罚',
        desc: '未佩戴任何工牌挂件，纯素铁腕打穿终电神罚 EX！',
        color: '#FFD21E',
      });
    }
  }
  if (state.victory && state.route === 'shinjuku' && state.mode === 'mainline') {
    badges.push({
      id: 'shinjuku_clear',
      title: '强行改道 · 新宿制霸',
      desc: '砸爆横滨道岔改道湘南新宿线，击碎歌舞伎町香槟塔夜王！',
      color: '#FF2E63',
    });
  }
  if (state.victory && state.route === 'hakone' && state.mode === 'mainline') {
    badges.push({
      id: 'hakone_clear',
      title: '公费泡汤 · 箱根制霸',
      desc: '砸开平冢左栏改道西行箱根登山线，破浪击退大涌谷秘汤浮世绘番长！',
      color: '#FF7A00',
    });
  }
  if (state.victory && state.mode === 'boss_rush') {
    badges.push({
      id: 'boss_rush_clear',
      title: '全国终电 · 6大Boss制霸',
      desc: '在终电格斗大会中一口气连克 6 位双阶段 Boss！',
      color: '#FFD21E',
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
