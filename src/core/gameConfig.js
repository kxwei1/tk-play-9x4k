// Master Configuration for 《垃圾大王》 (Unified 10-Site Big Map + Lv.1~Lv.10 Progression + Real-World Value Ladder + Wealth Titles & Achievements)
// Asset cache-buster version (kept in sync with index.html & sw.js)
export const ASSET_VER = '?v=175';
export const APP_VERSION_LABEL = 'v1.6.15';

export const CATEGORIES = {
  paper: { id: 'paper', name: '废纸', short: '纸', color: '#d89b48' },
  plastic: { id: 'plastic', name: '塑料', short: '塑', color: '#4ca6df' },
  metal: { id: 'metal', name: '金属', short: '金', color: '#8796a6' },
  elec: { id: 'elec', name: '电器', short: '电', color: '#8d6ce2' },
  ceramic: { id: 'ceramic', name: '瓷器', short: '瓷', color: '#45b5aa' },
  toy: { id: 'toy', name: '潮玩', short: '潮', color: '#e86f96' },
  wood: { id: 'wood', name: '木作', short: '木', color: '#a87246' },
};

// Canonical Polyomino Coordinate Shapes (dx, dy from top-left [0,0])
const S_1x1 = [[0, 0]];
const S_1x2 = [[0, 0], [0, 1]];
const S_1x3 = [[0, 0], [0, 1], [0, 2]];
const S_3x1 = [[0, 0], [1, 0], [2, 0]];
const S_4x1 = [[0, 0], [1, 0], [2, 0], [3, 0]];
const S_2x2 = [[0, 0], [1, 0], [0, 1], [1, 1]];
const S_3x2 = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
const S_2x3 = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]];
const S_3x3 = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]];

const S_SMALL_L_BL = [[0, 0], [0, 1], [1, 1]];           // 3-cell L (top-right empty)
const S_SMALL_L_TL = [[0, 0], [1, 0], [0, 1]];           // 3-cell L (bottom-right empty, e.g. hair dryer / spray bottle)
const S_SMALL_L_TR = [[0, 0], [1, 0], [1, 1]];           // 3-cell L (bottom-left empty, e.g. study lamp)
const S_TALL_L4    = [[0, 0], [0, 1], [0, 2], [1, 2]];   // 4-cell tall L inside 2x3
const S_BIG_L5     = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]]; // 5-cell big L inside 3x3
const S_Z4         = [[0, 0], [1, 0], [1, 1], [2, 1]];   // 4-cell Z pipe inside 3x2
const S_INV_T4     = [[1, 0], [0, 1], [1, 1], [2, 1]];   // 4-cell convex T inside 3x2
const S_P5_TOP     = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]]; // 5-cell P handle top-right
const S_P5_TALL    = [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2]]; // 5-cell tall P inside 2x3 (top-right empty)
const S_B5_BOT     = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]]; // 5-cell step top-right empty
const S_STEP_R5    = [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]; // 5-cell step top-left empty
const S_U_ARCH     = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]]; // 5-cell arch (bottom-center empty)
const S_U_TROUGH   = [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]]; // 5-cell open trough (top-center empty)
const S_S4         = [[1, 0], [2, 0], [0, 1], [1, 1]];         // 4-cell reverse S zigzag inside 3x2 (chiral mirror of S_Z4)
const S_TALL_J4    = [[1, 0], [1, 1], [0, 2], [1, 2]];         // 4-cell tall J hook inside 2x3 (chiral mirror of S_TALL_L4)
const S_PLUS5      = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]; // 5-cell + Greek cross inside 3x3
const S_W5         = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]]; // 5-cell diagonal staircase W pentomino inside 3x3
const S_HIGH_T5    = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]]; // 5-cell tall stem T pentomino inside 3x3
const S_Z5         = [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]]; // 5-cell grand Z pentomino inside 3x3
const S_Y5         = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1]]; // 5-cell perched sprout Y pentomino inside 4x2

// ============================================================================
// Lv.1 ~ Lv.10 Scavenger Level Progression Ladder
// Maps unlock 100% FREE upon reaching each level; odd/early milestones also unlock next vehicle purchase!
// ============================================================================
export const LEVEL_DEFS = [
  { level: 1, xpNeed: 0, title: '街巷新手', unlockSiteId: 'residential', unlockVehicleTier: 1 },
  { level: 2, xpNeed: 130, title: '校园熟客', unlockSiteId: 'university', unlockVehicleTier: 2 },
  { level: 3, xpNeed: 460, title: '后巷淘客', unlockSiteId: 'commercial', unlockVehicleTier: 3 },
  { level: 4, xpNeed: 960, title: '尾货猎手', unlockSiteId: 'toyfactory', unlockVehicleTier: null },
  { level: 5, xpNeed: 1650, title: '园区常客', unlockSiteId: 'techpark', unlockVehicleTier: 4 },
  { level: 6, xpNeed: 2480, title: '瓷坡拾遗人', unlockSiteId: 'kiln', unlockVehicleTier: null },
  { level: 7, xpNeed: 3450, title: '社区收货佬', unlockSiteId: 'apartment', unlockVehicleTier: 5 },
  { level: 8, xpNeed: 4550, title: '片场鉴宝师', unlockSiteId: 'filmstudio', unlockVehicleTier: null },
  { level: 9, xpNeed: 5800, title: '名木识货人', unlockSiteId: 'woodshop', unlockVehicleTier: 6 },
  { level: 10, xpNeed: 7200, title: '半山拾荒王', unlockSiteId: 'villa', unlockVehicleTier: null },
];

// ============================================================================
// Career Wealth Titles (Tracked by cumulative wealth `totalEarnedEver` so spending never demotes!)
// 12 Grounded Titles (¥0 ~ ¥100万 Final Goal: 百万垃圾大王)
// ============================================================================
export const WEALTH_TITLES = [
  {
    id: 'wt_0',
    target: 0,
    title: '白手起家',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M12 20V11" stroke="#4f7a28" stroke-width="2.2" stroke-linecap="round"/><path d="M12 13C7.5 13 5 10 5 6.5C8.8 6.5 12 8.8 12 13Z" fill="#7ed348" stroke="#3c661c" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 11.5C16.2 11.5 19 8.8 19 5.5C15.2 5.5 12 7.6 12 11.5Z" fill="#5ec234" stroke="#3c661c" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'wt_1',
    target: 100,
    title: '街巷百元户',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M8 3.5L10.5 9.5H13.5L16 3.5" stroke="#b5482a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="5.8" fill="#d98b54" stroke="#6e3c19" stroke-width="1.9"/><circle cx="12" cy="14.5" r="3" fill="#f0b07d"/></svg>`,
  },
  {
    id: 'wt_2',
    target: 1000,
    title: '街坊千元户',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M8 3.5L10.5 9.5H13.5L16 3.5" stroke="#3b78b5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="5.8" fill="#ced8e2" stroke="#536273" stroke-width="1.9"/><circle cx="12" cy="14.5" r="3" fill="#eef3f8"/></svg>`,
  },
  {
    id: 'wt_3',
    target: 5000,
    title: '小院殷实户',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M8 3.5L10.5 9.5H13.5L16 3.5" stroke="#cf3a24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="5.8" fill="#ffd24c" stroke="#7a4c0c" stroke-width="1.9"/><circle cx="12" cy="14.5" r="3" fill="#fff0a6"/></svg>`,
  },
  {
    id: 'wt_4',
    target: 10000,
    title: '光荣万元户',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M9 6.5L7.5 3.8H16.5L15 6.5" fill="#f5b83d" stroke="#6e430c" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 15.2C6 10.8 8.6 7.2 12 7.2C15.4 7.2 18 10.8 18 15.2C18 18.6 15.6 20.5 12 20.5C8.4 20.5 6 18.6 6 15.2Z" fill="#f7c548" stroke="#6e430c" stroke-width="1.9"/><path d="M10 12.5H14M10 15H14M12 11V17.2" stroke="#7a4708" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'wt_5',
    target: 30000,
    title: '废品界小老板',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10" width="15" height="10" rx="1.5" fill="#fae8c8" stroke="#6b4420" stroke-width="1.9"/><path d="M3.5 10L5.5 5H18.5L20.5 10H3.5Z" fill="#eb6b46" stroke="#6b4420" stroke-width="1.9" stroke-linejoin="round"/><rect x="10" y="13.5" width="4" height="6.5" fill="#a8703c"/></svg>`,
  },
  {
    id: 'wt_6',
    target: 60000,
    title: '街区收货能手',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="11" height="9.5" rx="1.5" fill="#5bc489" stroke="#26593d" stroke-width="1.9"/><path d="M14 10H18.2L20.8 13V16.5H14V10Z" fill="#ffd45c" stroke="#5e4012" stroke-width="1.9" stroke-linejoin="round"/><circle cx="7.2" cy="17.8" r="2.2" fill="#4f5b66" stroke="#232a30" stroke-width="1.6"/><circle cx="17.4" cy="17.8" r="2.2" fill="#4f5b66" stroke="#232a30" stroke-width="1.6"/></svg>`,
  },
  {
    id: 'wt_7',
    target: 100000,
    title: '十万收货大户',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M6.8 5H17.2L21 9.8L12 20.2L3 9.8L6.8 5Z" fill="#7ad7f7" stroke="#245c78" stroke-width="1.9" stroke-linejoin="round"/><path d="M3 9.8H21M12 20.2L8.5 9.8L10 5M12 20.2L15.5 9.8L14 5" stroke="#245c78" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'wt_8',
    target: 160000,
    title: '城南物资掌柜',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 9.5L12 4.2L20.5 9.5H3.5Z" fill="#e6b45c" stroke="#634214" stroke-width="1.9" stroke-linejoin="round"/><path d="M6.5 9.5V17.5M12 9.5V17.5M17.5 9.5V17.5" stroke="#634214" stroke-width="2.2" stroke-linecap="round"/><rect x="4" y="17.5" width="16" height="2.6" rx="1" fill="#d9a64e" stroke="#634214" stroke-width="1.7"/></svg>`,
  },
  {
    id: 'wt_9',
    target: 260000,
    title: '半山回收名家',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 12L10 6L16.5 12V19.5H3.5V12Z" fill="#f7e3bd" stroke="#66431c" stroke-width="1.9" stroke-linejoin="round"/><path d="M2.5 12.4L10 5.5L17.5 12.4" stroke="#d95b38" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="8.2" y="14" width="3.6" height="5.5" fill="#9c6735"/><circle cx="18.5" cy="14" r="2.8" fill="#68bf60" stroke="#2d6328" stroke-width="1.6"/></svg>`,
  },
  {
    id: 'wt_10',
    target: 450000,
    title: '全城回收大亨',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4" y="8.5" width="6.5" height="11.5" rx="1" fill="#8bc2e8" stroke="#2c5370" stroke-width="1.8"/><rect x="10.5" y="4.2" width="9.5" height="15.8" rx="1" fill="#ffd66b" stroke="#6b4a12" stroke-width="1.8"/><path d="M13.5 8H17M13.5 11.5H17M13.5 15H17" stroke="#6b4a12" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'wt_11',
    target: 1000000,
    title: '百万垃圾大王',
    badge: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 18L5.2 7.8L9.6 12L12 6L14.4 12L18.8 7.8L20.5 18H3.5Z" fill="#ffd03b" stroke="#6e4209" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="14.2" r="1.6" fill="#e3422b"/></svg>`,
  },
];

// ============================================================================
// 12 Zero-Brain Fun Street-Life Honor Achievements (100% Vector SVGs — zero Android emoji font gaps!)
// ============================================================================
export const ACHIEVEMENTS = [
  {
    id: 'ach_full_bag',
    title: '严丝合缝',
    desc: '单次出门把载具塞满带回',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4" y="4" width="7.5" height="7.5" rx="1.8" fill="#f58256" stroke="#6e2c14" stroke-width="1.8"/><rect x="12.5" y="4" width="7.5" height="7.5" rx="1.8" fill="#ffd257" stroke="#6e480e" stroke-width="1.8"/><rect x="4" y="12.5" width="7.5" height="7.5" rx="1.8" fill="#5dc98a" stroke="#1f5e39" stroke-width="1.8"/><rect x="12.5" y="12.5" width="7.5" height="7.5" rx="1.8" fill="#70b9f0" stroke="#224e73" stroke-width="1.8"/></svg>`,
  },
  {
    id: 'ach_mosquito',
    title: '蚊子肉也是肉',
    desc: '累计卖出 30 件街头基础废品',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><circle cx="9.5" cy="13.5" r="5.5" fill="#e8a55d" stroke="#6b3d12" stroke-width="1.8"/><circle cx="14.8" cy="10.2" r="5.5" fill="#ffd454" stroke="#6e470b" stroke-width="1.8"/><path d="M14.8 7.8V12.6M13 10.2H16.6" stroke="#6e470b" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'ach_first_1k',
    title: '喜提新家伙',
    desc: '首次换购新载具',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 5.5H6.5L8.6 15.2H18.2L20.2 8.2H7.4" fill="#82c9f4" fill-opacity="0.35" stroke="#365875" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.8" cy="18.6" r="2" fill="#53616e" stroke="#262f38" stroke-width="1.5"/><circle cx="17" cy="18.6" r="2" fill="#53616e" stroke="#262f38" stroke-width="1.5"/></svg>`,
  },
  {
    id: 'ach_plush_collector',
    title: '潮玩收集控',
    desc: '点亮 10 种潮玩厂尾货图鉴',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><circle cx="6.5" cy="7.2" r="3" fill="#e09a5c" stroke="#633a16" stroke-width="1.8"/><circle cx="17.5" cy="7.2" r="3" fill="#e09a5c" stroke="#633a16" stroke-width="1.8"/><circle cx="12" cy="13" r="7" fill="#efb075" stroke="#633a16" stroke-width="1.9"/><ellipse cx="12" cy="14.6" rx="3" ry="2.2" fill="#fff3e0"/><circle cx="9.5" cy="11.5" r="1.1" fill="#3d220a"/><circle cx="14.5" cy="11.5" r="1.1" fill="#3d220a"/><circle cx="12" cy="14" r="1" fill="#633a16"/></svg>`,
  },
  {
    id: 'ach_kiln_connoisseur',
    title: '瓷坡淘金客',
    desc: '点亮 10 种青瓷古窑图鉴',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M9.5 4.2H14.5L13.6 7.5C16.5 9 18 11.6 18 14.6C18 18 15.5 20.2 12 20.2C8.5 20.2 6 18 6 14.6C6 11.6 7.5 9 10.4 7.5L9.5 4.2Z" fill="#9ed4c9" stroke="#2c6157" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.5 13.5C11 12.3 13 12.3 14.5 13.5" stroke="#eefaf7" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'ach_fake_prop_king',
    title: '剧组防骗指南',
    desc: '累计带回 10 件影视城假道具',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4" y="9.5" width="16" height="10" rx="1.8" fill="#4f5863" stroke="#23282e" stroke-width="1.9"/><path d="M4 6.2C4 5.3 4.7 4.5 5.6 4.5H18.4C19.3 4.5 20 5.3 20 6.2V9.5H4V6.2Z" fill="#e6edf5" stroke="#23282e" stroke-width="1.9"/><path d="M8 4.6L6.2 9.4M13 4.6L11.2 9.4M18 4.6L16.2 9.4" stroke="#23282e" stroke-width="1.8"/></svg>`,
  },
  {
    id: 'ach_wood_artisan',
    title: '原木收藏家',
    desc: '点亮 10 种创意实木手作图鉴',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="6.5" y="4.2" width="11" height="7" rx="1.6" fill="#d69456" stroke="#5e3612" stroke-width="1.8"/><rect x="5" y="11.2" width="14" height="3.2" rx="1.2" fill="#e6a86c" stroke="#5e3612" stroke-width="1.8"/><path d="M7 14.5V20M17 14.5V20" stroke="#5e3612" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'ach_box_jackpot',
    title: '一刀暴富',
    desc: '拆盲盒开出稀有大奖或隐藏款',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><circle cx="7.2" cy="17.2" r="2.8" fill="#ffd254" stroke="#6e3f0b" stroke-width="1.8"/><circle cx="16.8" cy="17.2" r="2.8" fill="#ffd254" stroke="#6e3f0b" stroke-width="1.8"/><path d="M9.2 15.2L18 4.5M14.8 15.2L6 4.5" stroke="#546373" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'ach_scratch_lucky',
    title: '刮卡锦鲤',
    desc: '单张刮卡开出 ¥30 及以上惊喜',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><circle cx="9.2" cy="9.2" r="3.8" fill="#59c96a" stroke="#205e2b" stroke-width="1.7"/><circle cx="14.8" cy="9.2" r="3.8" fill="#59c96a" stroke="#205e2b" stroke-width="1.7"/><circle cx="9.2" cy="14.6" r="3.8" fill="#59c96a" stroke="#205e2b" stroke-width="1.7"/><circle cx="14.8" cy="14.6" r="3.8" fill="#59c96a" stroke="#205e2b" stroke-width="1.7"/><path d="M12 16.5C12 18.5 13 20 14.5 21" stroke="#205e2b" stroke-width="2" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'ach_big_sale',
    title: '捂货大赢家',
    desc: '同次来访靠高价多赚 ¥60 以上',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M4 19.5H20" stroke="#6b533b" stroke-width="2" stroke-linecap="round"/><path d="M4.5 15.5L9.5 10.8L13.2 13.8L19.5 6.5" stroke="#e0482d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.2 6.5H19.5V10.8" stroke="#e0482d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'ach_max_trike',
    title: '重载电三轮王',
    desc: '换上顶配【重载电三轮】',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="2.8" y="7.5" width="11.2" height="8.5" rx="1.4" fill="#4eb89d" stroke="#1d5244" stroke-width="1.9"/><path d="M5.6 7.5V16M8.5 7.5V16M11.3 7.5V16" stroke="#1d5244" stroke-width="1.3"/><path d="M14 11H18L20.5 14.5V16H14V11Z" fill="#ffb84d" stroke="#5e3a0a" stroke-width="1.9" stroke-linejoin="round"/><circle cx="7" cy="18" r="2.2" fill="#4a5561" stroke="#22282e" stroke-width="1.5"/><circle cx="18" cy="18" r="2.2" fill="#4a5561" stroke="#22282e" stroke-width="1.5"/></svg>`,
  },
  {
    id: 'ach_compendium_all',
    title: '拾荒博物学家',
    desc: '点亮全部 161 种图鉴',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M12 6.2C9.8 4.8 6.5 4.6 4 5.5V18.5C6.5 17.6 9.8 17.8 12 19.2C14.2 17.8 17.5 17.6 20 18.5V5.5C17.5 4.6 14.2 4.8 12 6.2Z" fill="#ffefc2" stroke="#6b4417" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 6.4V19" stroke="#6b4417" stroke-width="1.7"/></svg>`,
  },
];

// All 6 Full-Enclosure Playable Containers (Gated by Player Level + Gold)
export const CONTAINERS = [
  {
    id: 'vest_bag',
    tier: 1,
    reqLevel: 1,
    name: '背心塑料袋',
    cols: 5,
    rows: 4,
    cellPx: 32,
    bagTop: 468,
    groundTop: 256,
    price: 0,
    tradeIn: 0,
    sprite: `assets/container_vest_bag.png${ASSET_VER}`,
    calib: { sw: 673, sh: 504, ix: 187, iy: 128, iw: 300, ih: 240 },
    gridTheme: 'theme-vest-bag',
    playable: true,
    desc: '20格 (5×4) · 初始随身袋',
  },
  {
    id: 'woven_sack',
    tier: 2,
    reqLevel: 2,
    name: '特大蛇皮袋',
    cols: 6,
    rows: 4,
    cellPx: 29,
    bagTop: 452,
    groundTop: 252,
    price: 22,
    tradeIn: 0,
    sprite: `assets/container_woven_sack.png${ASSET_VER}`,
    calib: { sw: 613, sh: 541, ix: 141, iy: 134, iw: 330, ih: 220 },
    gridTheme: 'theme-woven-sack',
    playable: true,
    desc: '24格 (6×4) · Lv.2 可购',
  },
  {
    id: 'wire_cart',
    tier: 3,
    reqLevel: 3,
    name: '铁网手推车',
    cols: 7,
    rows: 4,
    cellPx: 30,
    bagTop: 476,
    groundTop: 256,
    price: 145,
    tradeIn: 10,
    sprite: `assets/container_wire_cart.png${ASSET_VER}`,
    calib: { sw: 663, sh: 391, ix: 186, iy: 89, iw: 387, ih: 221 },
    gridTheme: 'theme-wire-cart',
    playable: true,
    desc: '28格 (7×4) · Lv.3 可购',
  },
  {
    id: 'pedal_trike',
    tier: 4,
    reqLevel: 5,
    name: '脚蹬三轮车',
    cols: 8,
    rows: 4,
    cellPx: 29,
    bagTop: 492,
    groundTop: 256,
    price: 630,
    tradeIn: 50,
    sprite: `assets/container_pedal_trike.png${ASSET_VER}`,
    calib: { sw: 382, sh: 295, ix: 47, iy: 112, iw: 288, ih: 144 },
    gridTheme: 'theme-pedal-trike',
    playable: true,
    desc: '32格 (8×4) · Lv.5 可购',
  },
  {
    id: 'electric_trike',
    tier: 5,
    reqLevel: 7,
    name: '电动三轮车',
    cols: 8,
    rows: 5,
    cellPx: 28,
    bagTop: 478,
    groundTop: 256,
    price: 2100,
    tradeIn: 220,
    sprite: `assets/container_electric_trike.png${ASSET_VER}`,
    calib: { sw: 386, sh: 311, ix: 49, iy: 98, iw: 288, ih: 180 },
    gridTheme: 'theme-elec-trike',
    playable: true,
    desc: '40格 (8×5) · Lv.7 可购',
  },
  {
    id: 'highrail_etrike',
    tier: 6,
    reqLevel: 9,
    name: '重载电三轮',
    cols: 8,
    rows: 6,
    cellPx: 27,
    bagTop: 460,
    groundTop: 220,
    price: 4700,
    tradeIn: 800,
    sprite: `assets/container_highrail_etrike.png${ASSET_VER}`,
    calib: { sw: 440, sh: 359, ix: 92, iy: 118, iw: 256, ih: 192 },
    gridTheme: 'theme-highrail-trike',
    playable: true,
    desc: '48格 (8×6) · Lv.9 可购',
  },
];

// ============================================================================
// Unified 10-Site Main Map (`大地图`) — Strictly Ordered Lv.1 ~ Lv.10 by Real-World Value & ¥/Cell Density!
// ============================================================================
export const LOCATIONS = [
  // Lv.1 老居民楼
  {
    id: 'residential',
    name: '老居民楼',
    reqLevel: 1,
    bg: `assets/bg_residential.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-res',
    playable: true,
    events: [
      {
        id: 'ev_res_t1_corridor',
        tier: 1,
        title: '居民楼大扫除',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_res_t2_appliance',
        tier: 2,
        title: '住户换季清旧物',
        effectLabel: '小家电概率↑',
        bonusDrops: 0,
        boostWeights: { hair_dryer: 24, res_elec_kettle: 24, res_mini_cooker: 28, res_table_fan: 30 },
      },
      {
        id: 'ev_res_t3_relocate',
        tier: 3,
        title: '老楼整栋搬迁',
        effectLabel: '每次多出 2 件',
        bonusDrops: 2,
      },
    ],
    weights: {
      low_thin_flyer: 3.4,
      low_paper_core: 3.2,
      low_tissue_box: 3.2,
      low_bubble_wrap: 3.0,
      low_packing_strap: 3.0,
      low_milktea_cup: 3.2,
      low_bent_wire: 2.8,
      low_foil_tray: 3.2,
      can: 6.5,
      bottle: 6.5,
      cardboard: 6.0,
      res_newspaper: 10.5,
      res_spray_cleaner: 9.2,
      res_dustpan: 7.8,
      detergent_jug: 6.8,
      res_plastic_stool: 3.4,
      res_broken_umbrella: 3.8,
      res_iron_wok: 2.9,
      hair_dryer: 0.64,
      res_elec_kettle: 0.50,
      res_mini_cooker: 0.38,
      res_table_fan: 0.27,
      mystery_t1: 1.85,
      mystery_t2: 0.25,
      mystery_t3: 0.06,
      scratch_t1: 2.25,
    },
  },

  // Lv.2 大学城宿舍
  {
    id: 'university',
    name: '大学城宿舍',
    reqLevel: 2,
    bg: `assets/bg_university.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-uni',
    playable: true,
    events: [
      {
        id: 'ev_uni_t1_inspect',
        tier: 1,
        title: '宿舍内务整理',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_uni_t2_gadget',
        tier: 2,
        title: '宿舍大扫除',
        effectLabel: '宿舍电器概率↑',
        bonusDrops: 0,
        boostWeights: { uni_study_lamp: 22, uni_wired_keyboard: 24, uni_clip_fan: 28 },
      },
      {
        id: 'ev_uni_t3_moveout',
        tier: 3,
        title: '毕业季集中退宿',
        effectLabel: '每次多出 2 件',
        bonusDrops: 2,
      },
    ],
    weights: {
      low_thin_flyer: 2.9,
      low_paper_core: 2.8,
      low_tissue_box: 2.9,
      low_bubble_wrap: 2.7,
      low_packing_strap: 2.6,
      low_milktea_cup: 3.2,
      low_bent_wire: 2.4,
      low_foil_tray: 2.8,
      can: 5.8,
      bottle: 5.8,
      cardboard: 5.4,
      uni_test_papers: 10.6,
      uni_magazines: 9.8,
      uni_plastic_box: 9.2,
      uni_plastic_hanger: 6.4,
      scrap_books: 3.8,
      uni_metal_bookend: 2.8,
      uni_wire_hanger: 2.4,
      uni_bed_desk: 1.8,
      uni_study_lamp: 0.78,
      uni_wired_keyboard: 0.62,
      uni_clip_fan: 0.48,
      mystery_t1: 1.75,
      mystery_t2: 0.36,
      mystery_t3: 0.10,
      scratch_t1: 2.30,
    },
  },

  // Lv.3 商业街后巷
  {
    id: 'commercial',
    name: '商业街后巷',
    reqLevel: 3,
    bg: `assets/bg_commercial.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-com',
    playable: true,
    events: [
      {
        id: 'ev_com_t1_unbox',
        tier: 1,
        title: '商户到货拆箱',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_com_t2_raffle',
        tier: 2,
        title: '商圈活动撤展',
        effectLabel: '盲盒刮卡概率↑',
        bonusDrops: 0,
        boostWeights: { mystery_t1: 6.0, mystery_t2: 7.0, mystery_t3: 5.5, scratch_t2: 6.5 },
      },
      {
        id: 'ev_com_t3_kitchen',
        tier: 3,
        title: '沿街老店翻新',
        effectLabel: '电器厨具概率↑↑',
        bonusDrops: 0,
        boostWeights: { com_stock_pot: 8, com_voice_speaker: 28, com_bug_zapper: 38, com_horn_fan: 48 },
      },
    ],
    weights: {
      low_thin_flyer: 2.6,
      low_paper_core: 2.5,
      low_tissue_box: 2.6,
      low_bubble_wrap: 2.5,
      low_packing_strap: 2.5,
      low_milktea_cup: 3.0,
      low_bent_wire: 2.3,
      low_foil_tray: 2.6,
      can: 5.2,
      bottle: 5.2,
      cardboard: 4.8,
      com_kraft_bags: 8.8,
      com_wholesale_carton: 7.2,
      com_acrylic_signs: 8.0,
      com_foam_box: 7.0,
      com_syrup_jug: 2.5,
      com_plastic_crate: 2.0,
      com_steel_ladles: 2.1,
      com_poster_stand: 1.6,
      com_stock_pot: 1.45,
      com_voice_speaker: 0.58,
      com_bug_zapper: 0.48,
      com_horn_fan: 0.32,
      mystery_t1: 1.50,
      mystery_t2: 0.65,
      mystery_t3: 0.18,
      scratch_t2: 2.15,
    },
  },

  // Lv.4 潮玩厂尾货仓 (Specialty Theme Venue · 100% Pure Plush & Designer Toy Drops!)
  {
    id: 'toyfactory',
    name: '潮玩厂尾货仓',
    themeBadge: '潮玩专场',
    reqLevel: 4,
    bg: `assets/bg_toyfactory.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-toy',
    playable: true,
    events: [
      {
        id: 'ev_toy_t1_stock',
        tier: 1,
        title: '车间季度盘库',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_toy_t2_crushbox',
        tier: 2,
        title: '仓库清退压盒',
        effectLabel: '盲盒手办概率↑',
        bonusDrops: 0,
        boostWeights: {
          mystery_t1: 6.5,
          mystery_t2: 7.5,
          mystery_t3: 7.0,
          toy_moon_cat: 3.0,
          toy_mushroom_hedgehog: 3.0,
          toy_step_riser: 3.2,
          toy_lion_mecha: 3.2,
          toy_slide_bears: 3.4,
        },
      },
      {
        id: 'ev_toy_t3_showroom',
        tier: 3,
        title: '展厅换季撤展',
        effectLabel: '大件潮玩概率↑↑',
        bonusDrops: 0,
        boostWeights: { toy_astro_gingercat: 18, toy_aurora_unicorn: 22, toy_bronze_mecha: 26 },
      },
    ],
    weights: {
      // Layer 1 (63.0%): Minor-flaw tail-stock plump animal plushies & charms
      toy_misprint_lamb: 22.5,
      toy_dyed_jellybear: 21.0,
      toy_twoleft_shiba: 19.5,
      // Layer 2 (34.6%): Boutique blind-box figurines & irregular polyomino plushies
      toy_longear_bunny: 5.9,
      toy_moon_cat: 5.1,
      toy_mushroom_hedgehog: 4.9,
      toy_step_riser: 4.2,
      toy_flag_penguin: 4.5,
      toy_lion_mecha: 3.7,
      toy_cloud_dragon: 3.3,
      toy_slide_bears: 3.0,
      // Layer 3 (2.4%): Showroom oversized bears, music boxes & Tier 2 specials
      toy_astro_gingercat: 0.68,
      toy_aurora_unicorn: 0.52,
      toy_bronze_mecha: 0.40,
      mystery_t1: 1.45,
      mystery_t2: 0.85,
      mystery_t3: 0.30,
      scratch_t2: 2.35,
    },
  },

  // Lv.5 科技园写字楼
  {
    id: 'techpark',
    name: '科技园写字楼',
    reqLevel: 5,
    bg: `assets/bg_techpark.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-tec',
    playable: true,
    events: [
      {
        id: 'ev_tec_t1_storeroom',
        tier: 1,
        title: '办公区大扫除',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_tec_t2_equip',
        tier: 2,
        title: '园区工位翻新',
        effectLabel: '办公电器概率↑',
        bonusDrops: 0,
        boostWeights: { tec_toner_drum: 16, tec_office_phone: 20, tec_paper_shredder: 24 },
      },
      {
        id: 'ev_tec_t3_leaseout',
        tier: 3,
        title: '大厂整层退租',
        effectLabel: '每次多出 2 件',
        bonusDrops: 2,
      },
    ],
    weights: {
      low_thin_flyer: 2.2,
      low_paper_core: 2.2,
      low_tissue_box: 2.2,
      low_bubble_wrap: 2.2,
      low_packing_strap: 2.2,
      low_milktea_cup: 2.4,
      low_bent_wire: 2.1,
      low_foil_tray: 2.2,
      can: 4.5,
      bottle: 4.5,
      cardboard: 4.2,
      tec_brochures: 9.8,
      tec_a4_ream: 9.0,
      tec_copier_box: 7.6,
      tec_soap_jug: 8.4,
      tec_file_tray: 3.5,
      tec_foot_rest: 3.1,
      tec_lan_cables: 3.0,
      tec_alu_trim: 2.6,
      tec_arm_lamp_frame: 2.3,
      tec_toner_drum: 0.62,
      tec_office_phone: 0.50,
      tec_paper_shredder: 0.40,
      mystery_t1: 1.35,
      mystery_t2: 0.90,
      mystery_t3: 0.35,
      scratch_t2: 2.20,
    },
  },

  // Lv.6 青瓷古窑坡 (Specialty Theme Venue · Elevated to Micro-Flaw Ceramic Value!)
  {
    id: 'kiln',
    name: '青瓷古窑坡',
    themeBadge: '瓷器专场',
    reqLevel: 6,
    bg: `assets/bg_kiln.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-kiln',
    playable: true,
    events: [
      {
        id: 'ev_kiln_t1_depot',
        tier: 1,
        title: '古窑作坊清库',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_kiln_t2_glaze',
        tier: 2,
        title: '彩釉窑口开窑',
        effectLabel: '彩釉瓷器概率↑',
        bonusDrops: 0,
        boostWeights: {
          kiln_persimmon_jar: 3.4,
          kiln_sakura_bowl: 3.4,
          kiln_dopamine_mug: 3.6,
          kiln_stretch_cat: 3.8,
          kiln_capybara_holder: 4.0,
          kiln_lotus_platter: 4.0,
          kiln_cross_platter: 4.2,
        },
      },
      {
        id: 'ev_kiln_t3_master',
        tier: 3,
        title: '名师柴窑出窑',
        effectLabel: '珍品瓷器概率↑↑',
        bonusDrops: 0,
        boostWeights: { kiln_swan_vase: 16, kiln_cat_lamp: 20, kiln_galaxy_gourd: 24 },
      },
    ],
    weights: {
      // Layer 1: Intact plain white everyday porcelain dishes/cups/spoons
      kiln_white_dish: 22.5,
      kiln_white_cup: 21.0,
      kiln_white_spoon: 19.5,
      // Layer 2: Popular glazed creative ceramics & polyomino platters
      kiln_koi_spoon: 6.6,
      kiln_persimmon_jar: 5.4,
      kiln_sakura_bowl: 5.5,
      kiln_dopamine_mug: 5.2,
      kiln_stretch_cat: 4.8,
      kiln_capybara_holder: 4.1,
      kiln_lotus_platter: 3.6,
      kiln_cross_platter: 3.5,
      // Layer 3: Artistic vases, openwork incense lamps & Tier 2 specials
      kiln_swan_vase: 0.78,
      kiln_cat_lamp: 0.60,
      kiln_galaxy_gourd: 0.46,
      mystery_t1: 1.25,
      mystery_t2: 0.95,
      mystery_t3: 0.48,
      scratch_t2: 2.45,
    },
  },

  // Lv.7 花园小区投放点
  {
    id: 'apartment',
    name: '花园小区',
    reqLevel: 7,
    bg: `assets/bg_apartment.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-apt',
    playable: true,
    events: [
      {
        id: 'ev_apt_t1_declutter',
        tier: 1,
        title: '小区周末大扫除',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_apt_t2_moving',
        tier: 2,
        title: '业主搬家腾房',
        effectLabel: '多1件+大件概率↑',
        bonusDrops: 1,
        boostWeights: { apt_baby_tub: 2.2, apt_kid_scooter: 2.4, apt_drying_rack: 2.6, apt_window_frame: 2.5 },
      },
      {
        id: 'ev_apt_t3_kitchenswap',
        tier: 3,
        title: '业主整屋翻新',
        effectLabel: '大家电概率↑↑',
        bonusDrops: 0,
        boostWeights: { apt_rice_cooker: 48, apt_cordless_vac: 60, apt_microwave: 72 },
      },
    ],
    weights: {
      low_thin_flyer: 1.0,
      low_paper_core: 1.0,
      low_tissue_box: 1.0,
      low_bubble_wrap: 1.0,
      low_packing_strap: 1.0,
      low_milktea_cup: 1.1,
      low_bent_wire: 1.0,
      low_foil_tray: 1.0,
      can: 2.2,
      bottle: 2.2,
      cardboard: 2.0,
      apt_tomato_timer: 10.5,
      apt_picture_books: 10.0,
      apt_floor_cardboard: 6.4,
      apt_tv_carton: 4.4,
      apt_pvc_pipe: 8.2,
      apt_baby_tub: 4.5,
      apt_bath_rack: 4.0,
      apt_dish_rack: 5.0,
      apt_kid_scooter: 4.6,
      apt_window_frame: 4.5,
      apt_drying_rack: 3.8,
      apt_copper_coil: 0.95,
      apt_rice_cooker: 0.85,
      apt_cordless_vac: 0.68,
      apt_microwave: 0.54,
      mystery_t1: 1.25,
      mystery_t2: 1.00,
      mystery_t3: 0.68,
      scratch_t3: 2.20,
    },
  },

  // Lv.8 影视城道具库 (Specialty Theme Venue · Sharp Contrast Between Dirt-Cheap Fake Plastic Decoys & Brass/Palace Hero Props!)
  {
    id: 'filmstudio',
    name: '影视城道具库',
    themeBadge: '杀青道具',
    reqLevel: 8,
    bg: `assets/bg_filmstudio.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-film',
    playable: true,
    events: [
      {
        id: 'ev_film_t1_stageclear',
        tier: 1,
        title: '剧组转场清棚',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_film_t2_retro',
        tier: 2,
        title: '年代戏杀青清场',
        effectLabel: '复古道具概率↑',
        bonusDrops: 0,
        boostWeights: { film_gramophone: 4.2, film_neon_sign: 22 },
      },
      {
        id: 'ev_film_t3_palace',
        tier: 3,
        title: '宫廷剧杀青撤景',
        effectLabel: '稀有重器概率↑↑',
        bonusDrops: 0,
        boostWeights: { film_s_dragon: 16, film_phoenix_crown: 20, film_palace_lantern: 26 },
      },
    ],
    weights: {
      // Layer 1 (36.0%): Hilarious cheap hollow-plastic / soft-rubber extra props (¥0.6 ~ ¥1.2 decoys!)
      film_fake_jade: 12.5,
      film_rubber_dagger: 12.0,
      film_fake_ingots: 11.5,
      // Layer 2 (60.4%): Crew scripts, clapperboards, acrylic swords & solid brass props
      film_winged_scepter: 9.2,
      film_secret_manuals: 10.4,
      film_imperial_scroll: 9.6,
      film_clapperboard: 9.2,
      film_acrylic_sword: 8.2,
      film_bronze_jue: 7.4,
      film_gramophone: 6.4,
      // Layer 3 (3.6%): Close-up hero set masterpieces & Tier 3 specials
      film_neon_sign: 0.86,
      film_s_dragon: 0.72,
      film_phoenix_crown: 0.58,
      film_palace_lantern: 0.44,
      mystery_t1: 1.20,
      mystery_t2: 1.05,
      mystery_t3: 0.85,
      scratch_t3: 2.35,
    },
  },

  // Lv.9 创意实木工坊 (Specialty Theme Venue · Cheap Chipped Wood Offcuts vs High-Value Walnut & Rosewood Furniture!)
  {
    id: 'woodshop',
    name: '创意实木工坊',
    themeBadge: '木作专场',
    reqLevel: 9,
    bg: `assets/bg_woodshop.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-wood',
    playable: true,
    events: [
      {
        id: 'ev_wood_t1_sample',
        tier: 1,
        title: '木工坊清仓整理',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_wood_t2_walnut',
        tier: 2,
        title: '家具展厅换展',
        effectLabel: '精品木作概率↑',
        bonusDrops: 0,
        boostWeights: {
          wood_headphone_stand: 3.2,
          wood_cloud_tray: 3.4,
          wood_sheep_stool: 3.6,
          wood_wave_mirror: 3.8,
          wood_z_rack: 3.8,
          wood_bird_branch: 4.0,
        },
      },
      {
        id: 'ev_wood_t3_rosewood',
        tier: 3,
        title: '名木工坊清仓',
        effectLabel: '珍品木作概率↑↑',
        bonusDrops: 0,
        boostWeights: { wood_rosewood_elephant: 13, wood_river_tray: 15, wood_curio_shelf: 18 },
      },
    ],
    weights: {
      // Layer 1 (46.2%): Defective small wood offcut seconds (¥2.0 ~ ¥3.2)
      wood_cat_stand: 17.5,
      wood_coaster_set: 16.5,
      wood_luban_lock: 12.2,
      // Layer 2 (50.2%): Solid walnut & bentwood designer home pieces
      wood_mushroom_lamp: 11.5,
      wood_cactus_rack: 7.2,
      wood_headphone_stand: 6.4,
      wood_cloud_tray: 6.2,
      wood_sheep_stool: 5.4,
      wood_wave_mirror: 4.6,
      wood_z_rack: 4.8,
      wood_bird_branch: 4.1,
      // Layer 3 (3.6%): Rosewood carvings, ocean-resin river trays & mortise curio cabinets
      wood_rosewood_elephant: 0.95,
      wood_river_tray: 0.80,
      wood_curio_shelf: 0.65,
      mystery_t1: 1.32,
      mystery_t2: 1.18,
      mystery_t3: 1.02,
      scratch_t3: 2.40,
    },
  },

  // Lv.10 半山别墅区 (Endgame Luxury Peak — Enjoyed with 48-Cell High-Rail Electric Tricycle!)
  {
    id: 'villa',
    name: '半山别墅区',
    reqLevel: 10,
    bg: `assets/bg_villa.jpg${ASSET_VER}`,
    groundTheme: 'theme-ground-vil',
    playable: true,
    events: [
      {
        id: 'ev_vil_t1_cellar',
        tier: 1,
        title: '别墅保洁大扫除',
        effectLabel: '每次多出 1 件',
        bonusDrops: 1,
      },
      {
        id: 'ev_vil_t2_banquet',
        tier: 2,
        title: '晚宴撤场',
        effectLabel: '高档盲盒刮卡概率↑',
        bonusDrops: 0,
        boostWeights: { mystery_t2: 5.5, mystery_t3: 24.0, scratch_t3: 5.0 },
      },
      {
        id: 'ev_vil_t3_luxury',
        tier: 3,
        title: '半山豪宅翻新',
        effectLabel: '高价大件概率↑↑',
        bonusDrops: 0,
        boostWeights: {
          vil_bbq_grill: 11,
          vil_bladeless_fan: 12,
          vil_espresso_machine: 15,
          vil_robot_vac: 19,
          vil_allinone_pc: 22,
          vil_wine_cooler: 28,
        },
      },
    ],
    weights: {
      low_thin_flyer: 0.5,
      low_paper_core: 0.5,
      low_tissue_box: 0.5,
      low_bubble_wrap: 0.5,
      low_packing_strap: 0.5,
      low_milktea_cup: 0.5,
      low_bent_wire: 0.5,
      low_foil_tray: 0.5,
      can: 1.2,
      bottle: 1.2,
      cardboard: 1.0,
      vil_caviar_tin: 11.0,
      vil_liquor_box: 10.0,
      vil_luxury_boxes: 5.8,
      vil_art_albums: 5.8,
      vil_acrylic_organizer: 7.2,
      vil_camp_cooler: 5.8,
      vil_hard_suitcase: 4.8,
      vil_brass_faucet: 6.6,
      vil_brass_candelabra: 6.2,
      vil_tennis_rackets: 6.0,
      vil_golf_clubs: 5.8,
      vil_bbq_grill: 1.10,
      vil_bladeless_fan: 1.05,
      vil_espresso_machine: 0.92,
      vil_robot_vac: 0.76,
      vil_allinone_pc: 0.64,
      vil_wine_cooler: 0.50,
      mystery_t1: 1.45,
      mystery_t2: 1.35,
      mystery_t3: 1.25,
      scratch_t3: 2.35,
    },
  },
];

// Helper to define standard items cleanly
function defItem(id, name, category, basePrice, shape, homeStackMax, pngName, extra = {}) {
  return {
    id,
    name,
    category,
    basePrice,
    shape,
    homeStackMax,
    prealigned: true,
    sprite3d: `assets/${pngName}${ASSET_VER}`,
    spriteFlat: `assets/${pngName}${ASSET_VER}`,
    ...extra,
  };
}

export const ITEMS = {
  // --- 8 Approved Universal "蚊子肉" Ultra-Low-Value Scraps (¥0.2 · Urban Maps Only · Guaranteed Low/Mid/High separation) ---
  low_thin_flyer: defItem('low_thin_flyer', '传单', 'paper', 0.2, S_1x1, 12, 'low_thin_flyer.png', {
    universalLow: true,
  }),
  low_paper_core: defItem('low_paper_core', '卷纸筒', 'paper', 0.2, S_1x2, 10, 'low_paper_core.png', {
    universalLow: true,
  }),
  low_tissue_box: defItem('low_tissue_box', '抽纸盒', 'paper', 0.2, S_1x2, 8, 'low_tissue_box.png', {
    universalLow: true,
  }),
  low_bubble_wrap: defItem('low_bubble_wrap', '气泡膜', 'plastic', 0.2, S_2x2, 6, 'low_bubble_wrap.png', {
    universalLow: true,
  }),
  low_packing_strap: defItem('low_packing_strap', '打包带', 'plastic', 0.2, S_TALL_L4, 8, 'low_packing_strap.png', {
    universalLow: true,
  }),
  low_milktea_cup: defItem('low_milktea_cup', '奶茶杯', 'plastic', 0.2, S_SMALL_L_TL, 8, 'low_milktea_cup.png', {
    universalLow: true,
  }),
  low_bent_wire: defItem('low_bent_wire', '铁丝', 'metal', 0.2, S_SMALL_L_BL, 8, 'low_bent_wire.png', {
    universalLow: true,
  }),
  low_foil_tray: defItem('low_foil_tray', '锡纸盒', 'metal', 0.2, S_1x1, 12, 'low_foil_tray.png', {
    universalLow: true,
  }),

  // --- 3 Classic Universal Street Basics (¥0.4 ~ ¥0.6 · Urban Maps Only!) ---
  can: defItem('can', '易拉罐', 'metal', 0.4, S_1x1, 8, 'item_can_3d.png', { prealigned: false, universalBasic: true }),
  bottle: defItem('bottle', '矿泉水瓶', 'plastic', 0.4, S_1x2, 8, 'item_bottle_3d.png', { prealigned: false, universalBasic: true }),
  cardboard: defItem('cardboard', '快递箱', 'paper', 0.6, S_2x2, 8, 'item_cardboard_3d.png', { prealigned: false, universalBasic: true }),

  // --- 3 Tiered Nostalgic Street "撕撕乐" Direct-Reveal Scratch Cards (Zero RMB patterns · Styles A, B, C) ---
  scratch_t1: defItem('scratch_t1', '好运刮刮刮', 'paper', 0, S_1x1, 5, 'sisile_t1.png', {
    prealigned: false,
    isScratchCard: true,
    scratchTier: 1,
    sellable: false,
  }),
  scratch_t2: defItem('scratch_t2', '幸运三连号', 'paper', 0, S_1x1, 5, 'sisile_t2.png', {
    prealigned: false,
    isScratchCard: true,
    scratchTier: 2,
    sellable: false,
  }),
  scratch_t3: defItem('scratch_t3', '开心六格刮', 'paper', 0, S_1x1, 5, 'sisile_t3.png', {
    prealigned: false,
    isScratchCard: true,
    scratchTier: 3,
    sellable: false,
  }),

  // --- 3 Tiered Mystery Boxes (#02 Cute Sticker Parcel -> #05 Dopamine Cat-Ear Box -> #08 Pearlescent Holographic Box) ---
  mystery_t1: defItem('mystery_t1', '初级盲盒', 'paper', 9.0, S_2x2, 1, 'mystery_box_v2_t1.png', {
    prealigned: false,
    isMysteryBox: true,
    mysteryTier: 1,
    fixedSellPrice: 9.0,
  }),
  mystery_t2: defItem('mystery_t2', '中级盲盒', 'paper', 24.0, S_2x2, 1, 'mystery_box_v2_t2.png', {
    prealigned: false,
    isMysteryBox: true,
    mysteryTier: 2,
    fixedSellPrice: 24.0,
  }),
  mystery_t3: defItem('mystery_t3', '高级盲盒', 'paper', 60.0, S_2x2, 1, 'mystery_box_v2_t3.png', {
    prealigned: false,
    isMysteryBox: true,
    mysteryTier: 3,
    fixedSellPrice: 60.0,
  }),

  // --- 18 Blind-Box Exclusive Items (2 Funny Prank Duds + 16 Kawaii Pun/Meme Collectibles = 4×4 Compendium Grid!) ---
  foam_dud: defItem('foam_dud', '海绵假红砖', 'plastic', 0.8, S_1x2, 6, 'bb_foam_brick.png'),
  bb_nested_box: defItem('bb_nested_box', '套娃空纸盒', 'paper', 0.6, S_2x2, 6, 'bb_nested_box.png'),
  bb_shrug_garlic: defItem('bb_shrug_garlic', '蒜了蒜了', 'toy', 11.5, S_1x1, 4, 'bb_shrug_garlic.png', {
    blindBoxExclusive: true,
  }),
  bb_chill_banana: defItem('bb_chill_banana', '禁止蕉绿', 'toy', 12.5, S_1x2, 4, 'bb_chill_banana.png', {
    blindBoxExclusive: true,
  }),
  bb_sleep_cabbage: defItem('bb_sleep_cabbage', '卷不动了', 'toy', 13.5, S_2x2, 4, 'bb_sleep_cabbage.png', {
    blindBoxExclusive: true,
  }),
  bb_pinkbow_roach: defItem('bb_pinkbow_roach', '小强', 'toy', 15.0, S_2x2, 4, 'bb_pinkbow_roach.png', {
    blindBoxExclusive: true,
  }),
  bb_pine_pillow: defItem('bb_pine_pillow', '放青松', 'toy', 17.5, S_2x2, 3, 'bb_pine_pillow.png', {
    blindBoxExclusive: true,
  }),
  bb_pork_trotter: defItem('bb_pork_trotter', '大猪蹄子', 'toy', 19.5, S_1x2, 3, 'bb_pork_trotter.png', {
    blindBoxExclusive: true,
  }),
  bb_sax_cactus: defItem('bb_sax_cactus', '萨克斯仙人掌', 'toy', 22.0, S_2x2, 3, 'bb_sax_cactus.png', {
    blindBoxExclusive: true,
  }),
  bb_flip_fish: defItem('bb_flip_fish', '咸鱼翻身', 'toy', 58.0, S_3x1, 3, 'bb_flip_fish.png', {
    blindBoxExclusive: true,
  }),
  bb_enter_pillow: defItem('bb_enter_pillow', '挨揍回车枕', 'elec', 32.0, S_2x2, 3, 'bb_enter_pillow.png', {
    blindBoxExclusive: true,
  }),
  bb_sweat_pear: defItem('bb_sweat_pear', '鸭梨山大', 'ceramic', 35.0, S_1x2, 3, 'bb_sweat_pear.png', {
    blindBoxExclusive: true,
  }),
  bb_cry_mug: defItem('bb_cry_mug', '丑萌杯', 'ceramic', 38.0, S_1x1, 3, 'bb_cry_mug.png', {
    blindBoxExclusive: true,
  }),
  bb_giant_spoon: defItem('bb_giant_spoon', '只吃亿勺', 'metal', 42.0, S_3x1, 2, 'bb_giant_spoon.png', {
    blindBoxExclusive: true,
  }),
  bb_giant_nail: defItem('bb_giant_nail', '铁定行', 'metal', 62.0, S_1x2, 2, 'bb_giant_nail.png', {
    blindBoxExclusive: true,
  }),
  bb_ox_horse: defItem('bb_ox_horse', '牛马', 'wood', 72.0, S_2x2, 2, 'bb_ox_horse.png', {
    blindBoxExclusive: true,
  }),
  bb_gold_crab: defItem('bb_gold_crab', '有钳任性', 'metal', 280.0, S_3x2, 2, 'bb_gold_crab.png', {
    blindBoxExclusive: true,
  }),
  bb_golden_poop: defItem('bb_golden_poop', '黄金粑粑', 'metal', 1380.0, S_2x2, 1, 'bb_golden_poop.png', {
    blindBoxExclusive: true,
  }),

  // --- Lv.1 老居民楼 (11 Exclusives · Base ¥0.7 ~ ¥4.5) ---
  res_newspaper: defItem('res_newspaper', '旧报纸', 'paper', 0.7, S_2x2, 6, 'res_newspaper_flyer.png', { siteId: 'residential' }),
  res_spray_cleaner: defItem('res_spray_cleaner', '清洁剂瓶', 'plastic', 0.9, S_SMALL_L_TL, 4, 'res_spray_cleaner.png', { siteId: 'residential' }),
  res_dustpan: defItem('res_dustpan', '簸箕', 'plastic', 1.2, S_INV_T4, 3, 'res_plastic_dustpan.png', { siteId: 'residential' }),
  detergent_jug: defItem('detergent_jug', '洗衣液桶', 'plastic', 1.4, S_2x2, 3, 'item_detergent_jug.png', { prealigned: false, siteId: 'residential' }),
  res_plastic_stool: defItem('res_plastic_stool', '塑料矮凳', 'plastic', 1.8, S_U_ARCH, 2, 'res_plastic_stool.png', { siteId: 'residential' }),
  res_broken_umbrella: defItem('res_broken_umbrella', '旧雨伞', 'metal', 1.5, S_3x1, 4, 'res_broken_umbrella.png', { siteId: 'residential' }),
  res_iron_wok: defItem('res_iron_wok', '铁锅', 'metal', 2.6, S_P5_TOP, 2, 'res_iron_wok.png', { siteId: 'residential' }),
  hair_dryer: defItem('hair_dryer', '电吹风', 'elec', 2.8, S_SMALL_L_TL, 3, 'item_hair_dryer.png', { prealigned: false, siteId: 'residential' }),
  res_elec_kettle: defItem('res_elec_kettle', '电热水壶', 'elec', 3.4, S_2x2, 2, 'res_elec_kettle.png', { siteId: 'residential' }),
  res_mini_cooker: defItem('res_mini_cooker', '电煮锅', 'elec', 3.8, S_P5_TOP, 2, 'res_mini_cooker.png', { siteId: 'residential' }),
  res_table_fan: defItem('res_table_fan', '台式风扇', 'elec', 4.5, S_2x3, 1, 'res_table_fan.png', { siteId: 'residential' }),

  // --- Lv.2 大学城宿舍 (11 Exclusives · Base ¥1.2 ~ ¥6.8) ---
  uni_test_papers: defItem('uni_test_papers', '废试卷', 'paper', 1.3, S_2x2, 6, 'uni_test_papers.png', { siteId: 'university' }),
  uni_magazines: defItem('uni_magazines', '旧杂志', 'paper', 1.2, S_1x2, 6, 'uni_magazines.png', { siteId: 'university' }),
  scrap_books: defItem('scrap_books', '旧教材', 'paper', 2.2, S_2x2, 4, 'item_scrap_books.png', { prealigned: false, siteId: 'university' }),
  uni_plastic_box: defItem('uni_plastic_box', '外卖餐盒', 'plastic', 1.3, S_1x2, 6, 'uni_plastic_box.png', { siteId: 'university' }),
  uni_plastic_hanger: defItem('uni_plastic_hanger', '塑料衣架', 'plastic', 2.0, S_INV_T4, 3, 'uni_plastic_hanger.png', { siteId: 'university' }),
  uni_metal_bookend: defItem('uni_metal_bookend', '铁皮书立', 'metal', 2.6, S_SMALL_L_BL, 3, 'uni_metal_bookend.png', { siteId: 'university' }),
  uni_wire_hanger: defItem('uni_wire_hanger', '铁丝衣架', 'metal', 3.0, S_INV_T4, 3, 'uni_wire_hanger.png', { siteId: 'university' }),
  uni_bed_desk: defItem('uni_bed_desk', '折叠小桌', 'metal', 4.2, S_U_ARCH, 2, 'uni_bed_desk.png', { siteId: 'university' }),
  uni_study_lamp: defItem('uni_study_lamp', '折叠台灯', 'elec', 4.6, S_SMALL_L_TR, 3, 'uni_study_lamp.png', { siteId: 'university' }),
  uni_wired_keyboard: defItem('uni_wired_keyboard', '旧键盘', 'elec', 5.4, S_3x1, 3, 'uni_wired_keyboard.png', { siteId: 'university' }),
  uni_clip_fan: defItem('uni_clip_fan', '小夹扇', 'elec', 6.8, S_2x2, 2, 'uni_clip_fan.png', { siteId: 'university' }),

  // --- Lv.3 商业街后巷 (12 Exclusives · Base ¥1.8 ~ ¥12.5) ---
  com_kraft_bags: defItem('com_kraft_bags', '牛皮纸袋', 'paper', 1.8, S_1x2, 6, 'com_kraft_bags.png', { siteId: 'commercial' }),
  com_wholesale_carton: defItem('com_wholesale_carton', '大瓦楞箱', 'paper', 3.4, S_3x2, 2, 'com_wholesale_carton.png', { siteId: 'commercial' }),
  com_acrylic_signs: defItem('com_acrylic_signs', '扫码桌牌', 'plastic', 2.6, S_SMALL_L_BL, 4, 'com_acrylic_signs.png', { siteId: 'commercial' }),
  com_foam_box: defItem('com_foam_box', '泡沫箱', 'plastic', 3.2, S_2x2, 3, 'com_foam_box.png', { siteId: 'commercial' }),
  com_syrup_jug: defItem('com_syrup_jug', '食用油桶', 'plastic', 3.8, S_2x2, 3, 'com_syrup_jug.png', { siteId: 'commercial' }),
  com_plastic_crate: defItem('com_plastic_crate', '周转菜筐', 'plastic', 4.8, S_U_TROUGH, 2, 'com_plastic_crate.png', { siteId: 'commercial' }),
  com_steel_ladles: defItem('com_steel_ladles', '大漏勺', 'metal', 4.6, S_3x1, 3, 'com_steel_ladles.png', { siteId: 'commercial' }),
  com_poster_stand: defItem('com_poster_stand', '海报架', 'metal', 6.5, S_BIG_L5, 2, 'com_poster_stand.png', { siteId: 'commercial' }),
  com_stock_pot: defItem('com_stock_pot', '大汤锅', 'metal', 7.8, S_P5_TOP, 2, 'com_stock_pot.png', { siteId: 'commercial' }),
  com_voice_speaker: defItem('com_voice_speaker', '收款音箱', 'elec', 6.8, S_1x2, 3, 'com_voice_speaker.png', { siteId: 'commercial' }),
  com_bug_zapper: defItem('com_bug_zapper', '灭蚊灯', 'elec', 9.5, S_2x2, 2, 'com_bug_zapper.png', { siteId: 'commercial' }),
  com_horn_fan: defItem('com_horn_fan', '牛角扇', 'elec', 12.5, S_B5_BOT, 1, 'com_horn_fan.png', { siteId: 'commercial' }),

  // --- Lv.4 潮玩厂尾货仓 (14 Exclusives · Base ¥0.9 ~ ¥22.5 · Plump Plushies & Boutique Blind-Box) ---
  toy_misprint_lamb: defItem('toy_misprint_lamb', '卷毛小羊', 'toy', 1.6, S_2x2, 6, 'toy_misprint_lamb.png', { siteId: 'toyfactory' }),
  toy_dyed_jellybear: defItem('toy_dyed_jellybear', '水豚玩偶', 'toy', 1.5, S_1x2, 6, 'toy_dyed_jellybear.png', { siteId: 'toyfactory' }),
  toy_twoleft_shiba: defItem('toy_twoleft_shiba', '小黄鸭挂件', 'toy', 0.9, S_1x1, 8, 'toy_twoleft_shiba.png', { siteId: 'toyfactory' }),
  toy_longear_bunny: defItem('toy_longear_bunny', '毛线帽企鹅', 'toy', 4.5, S_2x2, 4, 'toy_longear_bunny.png', { siteId: 'toyfactory' }),
  toy_moon_cat: defItem('toy_moon_cat', '弯月精灵', 'toy', 5.6, S_U_TROUGH, 3, 'toy_moon_cat.png', { siteId: 'toyfactory' }),
  toy_mushroom_hedgehog: defItem('toy_mushroom_hedgehog', '花仙子手办', 'toy', 5.2, S_INV_T4, 3, 'toy_mushroom_hedgehog.png', { siteId: 'toyfactory' }),
  toy_step_riser: defItem('toy_step_riser', '甜品车小兔', 'toy', 6.6, S_STEP_R5, 3, 'toy_step_riser.png', { siteId: 'toyfactory' }),
  toy_flag_penguin: defItem('toy_flag_penguin', '毛绒长颈鹿', 'toy', 6.4, S_TALL_J4, 3, 'toy_flag_penguin.png', { siteId: 'toyfactory' }),
  toy_lion_mecha: defItem('toy_lion_mecha', '猫耳手办', 'toy', 7.0, S_2x2, 3, 'toy_lion_mecha.png', { siteId: 'toyfactory' }),
  toy_cloud_dragon: defItem('toy_cloud_dragon', '趴趴长条猫', 'toy', 6.2, S_3x1, 3, 'toy_cloud_dragon.png', { siteId: 'toyfactory' }),
  toy_slide_bears: defItem('toy_slide_bears', '彩虹滑梯熊', 'toy', 9.8, S_W5, 2, 'toy_slide_bears.png', { siteId: 'toyfactory' }),
  toy_astro_gingercat: defItem('toy_astro_gingercat', '大号抱抱熊', 'toy', 15.5, S_2x3, 2, 'toy_astro_gingercat.png', { siteId: 'toyfactory', rareSpecialty: true }),
  toy_aurora_unicorn: defItem('toy_aurora_unicorn', '天鹅八音盒', 'toy', 18.5, S_P5_TALL, 2, 'toy_aurora_unicorn.png', { siteId: 'toyfactory', rareSpecialty: true }),
  toy_bronze_mecha: defItem('toy_bronze_mecha', '睡帽趴趴狗', 'toy', 22.5, S_3x2, 1, 'toy_bronze_mecha.png', { siteId: 'toyfactory', rareSpecialty: true }),

  // --- Lv.5 科技园写字楼 (12 Exclusives · Base ¥3.2 ~ ¥24.0) ---
  tec_brochures: defItem('tec_brochures', '宣传画册', 'paper', 3.2, S_1x2, 6, 'tec_brochures.png', { siteId: 'techpark' }),
  tec_a4_ream: defItem('tec_a4_ream', '废A4纸', 'paper', 5.2, S_2x2, 4, 'tec_a4_ream.png', { siteId: 'techpark' }),
  tec_copier_box: defItem('tec_copier_box', '复印纸箱', 'paper', 6.5, S_3x2, 2, 'tec_copier_box.png', { siteId: 'techpark' }),
  tec_soap_jug: defItem('tec_soap_jug', '洗手液桶', 'plastic', 5.4, S_SMALL_L_BL, 3, 'tec_soap_jug.png', { siteId: 'techpark' }),
  tec_file_tray: defItem('tec_file_tray', '文件框', 'plastic', 7.6, S_U_TROUGH, 2, 'tec_file_tray.png', { siteId: 'techpark' }),
  tec_foot_rest: defItem('tec_foot_rest', '脚踏架', 'plastic', 8.5, S_BIG_L5, 2, 'tec_foot_rest.png', { siteId: 'techpark' }),
  tec_lan_cables: defItem('tec_lan_cables', '网线', 'metal', 9.5, S_SMALL_L_BL, 3, 'tec_lan_cables.png', { siteId: 'techpark' }),
  tec_alu_trim: defItem('tec_alu_trim', '铝合金条', 'metal', 11.8, S_4x1, 3, 'tec_alu_trim.png', { siteId: 'techpark' }),
  tec_arm_lamp_frame: defItem('tec_arm_lamp_frame', '长臂灯架', 'metal', 13.8, S_BIG_L5, 2, 'tec_arm_lamp_frame.png', { siteId: 'techpark' }),
  tec_toner_drum: defItem('tec_toner_drum', '硒鼓', 'elec', 14.5, S_3x1, 3, 'tec_toner_drum.png', { siteId: 'techpark' }),
  tec_office_phone: defItem('tec_office_phone', '办公座机', 'elec', 18.5, S_B5_BOT, 2, 'tec_office_phone.png', { siteId: 'techpark' }),
  tec_paper_shredder: defItem('tec_paper_shredder', '碎纸机', 'elec', 24.0, S_2x3, 1, 'tec_paper_shredder.png', { siteId: 'techpark' }),

  // --- Lv.6 青瓷古窑坡 (14 Exclusives · Base ¥1.0 ~ ¥38.0 · Authentic Glazed & Kiln Masterpiece Values!) ---
  kiln_white_dish: defItem('kiln_white_dish', '白瓷味碟', 'ceramic', 1.0, S_1x1, 8, 'kiln_white_dish.png', { siteId: 'kiln' }),
  kiln_white_cup: defItem('kiln_white_cup', '冰裂茶盅', 'ceramic', 1.8, S_1x2, 6, 'kiln_white_cup.png', { siteId: 'kiln' }),
  kiln_white_spoon: defItem('kiln_white_spoon', '白瓷勺', 'ceramic', 2.0, S_1x2, 8, 'kiln_white_spoon.png', { siteId: 'kiln' }),
  kiln_koi_spoon: defItem('kiln_koi_spoon', '锦鲤瓷勺', 'ceramic', 6.5, S_SMALL_L_BL, 5, 'kiln_koi_spoon.png', { siteId: 'kiln' }),
  kiln_persimmon_jar: defItem('kiln_persimmon_jar', '柿子茶叶罐', 'ceramic', 8.5, S_1x2, 4, 'kiln_persimmon_jar.png', { siteId: 'kiln' }),
  kiln_sakura_bowl: defItem('kiln_sakura_bowl', '樱花甜品碗', 'ceramic', 9.8, S_2x2, 4, 'kiln_sakura_bowl.png', { siteId: 'kiln' }),
  kiln_dopamine_mug: defItem('kiln_dopamine_mug', '彩釉杯', 'ceramic', 10.5, S_2x2, 4, 'kiln_dopamine_mug.png', { siteId: 'kiln' }),
  kiln_stretch_cat: defItem('kiln_stretch_cat', '胖橘笔搁', 'ceramic', 12.0, S_B5_BOT, 4, 'kiln_stretch_cat.png', { siteId: 'kiln' }),
  kiln_capybara_holder: defItem('kiln_capybara_holder', '水豚香插', 'ceramic', 13.2, S_INV_T4, 3, 'kiln_capybara_holder.png', { siteId: 'kiln' }),
  kiln_lotus_platter: defItem('kiln_lotus_platter', '荷叶果盘', 'ceramic', 13.5, S_3x1, 3, 'kiln_lotus_platter.png', { siteId: 'kiln' }),
  kiln_cross_platter: defItem('kiln_cross_platter', '青花拼盘', 'ceramic', 16.8, S_PLUS5, 3, 'kiln_cross_platter.png', { siteId: 'kiln' }),
  kiln_swan_vase: defItem('kiln_swan_vase', '天鹅花瓶', 'ceramic', 24.0, S_P5_TALL, 2, 'kiln_swan_vase.png', { siteId: 'kiln', rareSpecialty: true }),
  kiln_cat_lamp: defItem('kiln_cat_lamp', '胖猫夜灯', 'ceramic', 30.0, S_2x2, 2, 'kiln_cat_lamp.png', { siteId: 'kiln', rareSpecialty: true }),
  kiln_galaxy_gourd: defItem('kiln_galaxy_gourd', '葫芦宝瓶', 'ceramic', 38.0, S_2x3, 1, 'kiln_galaxy_gourd.png', { siteId: 'kiln', rareSpecialty: true }),

  // --- Lv.7 花园小区投放点 (15 Exclusives · Base ¥2.8 ~ ¥42.0 · Realistic Household & Appliance Pricing) ---
  apt_tomato_timer: defItem('apt_tomato_timer', '番茄定时器', 'plastic', 2.8, S_1x1, 8, 'apt_tomato_timer.png', { siteId: 'apartment' }),
  apt_picture_books: defItem('apt_picture_books', '儿童绘本', 'paper', 4.5, S_1x2, 5, 'apt_picture_books.png', { siteId: 'apartment' }),
  apt_floor_cardboard: defItem('apt_floor_cardboard', '护角纸板', 'paper', 4.8, S_3x1, 4, 'apt_floor_cardboard.png', { siteId: 'apartment' }),
  apt_tv_carton: defItem('apt_tv_carton', '家电纸箱', 'paper', 5.8, S_3x2, 2, 'apt_tv_carton.png', { siteId: 'apartment' }),
  apt_pvc_pipe: defItem('apt_pvc_pipe', '排水弯管', 'plastic', 8.2, S_Z4, 3, 'apt_pvc_pipe.png', { siteId: 'apartment' }),
  apt_baby_tub: defItem('apt_baby_tub', '折叠浴盆', 'plastic', 11.5, S_3x2, 1, 'apt_baby_tub.png', { siteId: 'apartment' }),
  apt_bath_rack: defItem('apt_bath_rack', '置物架', 'plastic', 12.8, S_U_ARCH, 2, 'apt_bath_rack.png', { siteId: 'apartment' }),
  apt_dish_rack: defItem('apt_dish_rack', '沥水架', 'metal', 15.5, S_STEP_R5, 2, 'apt_dish_rack.png', { siteId: 'apartment' }),
  apt_kid_scooter: defItem('apt_kid_scooter', '滑板车', 'metal', 18.0, S_BIG_L5, 2, 'apt_kid_scooter.png', { siteId: 'apartment' }),
  apt_window_frame: defItem('apt_window_frame', '断桥铝框', 'metal', 20.5, S_TALL_L4, 2, 'apt_window_frame.png', { siteId: 'apartment' }),
  apt_drying_rack: defItem('apt_drying_rack', '落地晾衣架', 'metal', 24.5, S_U_ARCH, 1, 'apt_drying_rack.png', { siteId: 'apartment' }),
  apt_copper_coil: defItem('apt_copper_coil', '废铜线', 'metal', 26.0, S_2x2, 2, 'apt_copper_coil.png', { siteId: 'apartment', rareMetal: true }),
  apt_rice_cooker: defItem('apt_rice_cooker', '电饭煲', 'elec', 27.0, S_2x2, 2, 'apt_rice_cooker.png', { siteId: 'apartment' }),
  apt_cordless_vac: defItem('apt_cordless_vac', '吸尘器', 'elec', 34.0, S_P5_TOP, 2, 'apt_cordless_vac.png', { siteId: 'apartment' }),
  apt_microwave: defItem('apt_microwave', '微波炉', 'elec', 42.0, S_3x2, 1, 'apt_microwave.png', { siteId: 'apartment' }),

  // --- Lv.8 影视城道具库 (14 Exclusives · Base ¥0.6 Fake Plastic Decoys vs ¥64.0 Brass/Palace Hero Props!) ---
  film_fake_jade: defItem('film_fake_jade', '假玉镯', 'plastic', 0.6, S_1x2, 6, 'film_fake_jade.png', { siteId: 'filmstudio', fakeProp: true }),
  film_rubber_dagger: defItem('film_rubber_dagger', '软胶匕首', 'plastic', 0.8, S_1x2, 6, 'film_rubber_dagger.png', { siteId: 'filmstudio', fakeProp: true }),
  film_fake_ingots: defItem('film_fake_ingots', '假金元宝', 'plastic', 1.0, S_1x1, 8, 'film_fake_ingots.png', { siteId: 'filmstudio', fakeProp: true }),
  film_winged_scepter: defItem('film_winged_scepter', '展翼权杖', 'plastic', 6.5, S_HIGH_T5, 2, 'film_winged_scepter.png', { siteId: 'filmstudio', fakeProp: true }),
  film_secret_manuals: defItem('film_secret_manuals', '武侠秘籍', 'paper', 10.8, S_2x2, 5, 'film_secret_manuals.png', { siteId: 'filmstudio' }),
  film_imperial_scroll: defItem('film_imperial_scroll', '空白圣旨', 'paper', 11.8, S_3x1, 5, 'film_imperial_scroll.png', { siteId: 'filmstudio' }),
  film_clapperboard: defItem('film_clapperboard', '场记板', 'wood', 15.8, S_2x2, 4, 'film_clapperboard.png', { siteId: 'filmstudio' }),
  film_acrylic_sword: defItem('film_acrylic_sword', '道具长剑', 'plastic', 17.5, S_4x1, 3, 'film_acrylic_sword.png', { siteId: 'filmstudio' }),
  film_bronze_jue: defItem('film_bronze_jue', '青铜酒爵', 'metal', 22.5, S_INV_T4, 3, 'film_bronze_jue.png', { siteId: 'filmstudio' }),
  film_gramophone: defItem('film_gramophone', '留声机', 'metal', 28.5, S_TALL_L4, 2, 'film_gramophone.png', { siteId: 'filmstudio' }),
  film_neon_sign: defItem('film_neon_sign', '霓虹灯牌', 'elec', 38.0, S_2x2, 2, 'film_neon_sign.png', { siteId: 'filmstudio', rareSpecialty: true }),
  film_s_dragon: defItem('film_s_dragon', '鎏金游龙', 'metal', 46.0, S_Z5, 1, 'film_s_dragon.png', { siteId: 'filmstudio', rareSpecialty: true }),
  film_phoenix_crown: defItem('film_phoenix_crown', '点翠凤冠', 'metal', 54.0, S_U_ARCH, 1, 'film_phoenix_crown.png', { siteId: 'filmstudio', rareSpecialty: true }),
  film_palace_lantern: defItem('film_palace_lantern', '六角宫灯', 'wood', 64.0, S_2x3, 1, 'film_palace_lantern.png', { siteId: 'filmstudio', rareSpecialty: true }),

  // --- Lv.9 创意实木工坊 (14 Exclusives · Base ¥2.0 Chipped Offcuts vs ¥88.0 Walnut/Rosewood Masterpieces!) ---
  wood_cat_stand: defItem('wood_cat_stand', '小猫手机架', 'wood', 2.0, S_SMALL_L_BL, 5, 'wood_cat_stand.png', { siteId: 'woodshop' }),
  wood_coaster_set: defItem('wood_coaster_set', '实木杯垫', 'wood', 2.2, S_1x1, 8, 'wood_coaster_set.png', { siteId: 'woodshop' }),
  wood_luban_lock: defItem('wood_luban_lock', '鲁班锁', 'wood', 3.2, S_INV_T4, 4, 'wood_luban_lock.png', { siteId: 'woodshop' }),
  wood_mushroom_lamp: defItem('wood_mushroom_lamp', '木雕蘑菇', 'wood', 14.0, S_1x2, 4, 'wood_mushroom_lamp.png', { siteId: 'woodshop' }),
  wood_cactus_rack: defItem('wood_cactus_rack', '仙人掌挂架', 'wood', 20.5, S_TALL_L4, 3, 'wood_cactus_rack.png', { siteId: 'woodshop' }),
  wood_headphone_stand: defItem('wood_headphone_stand', '耳机架', 'wood', 23.5, S_TALL_J4, 3, 'wood_headphone_stand.png', { siteId: 'woodshop' }),
  wood_cloud_tray: defItem('wood_cloud_tray', '云朵茶盘', 'wood', 24.5, S_3x1, 3, 'wood_cloud_tray.png', { siteId: 'woodshop' }),
  wood_sheep_stool: defItem('wood_sheep_stool', '绵羊换鞋凳', 'wood', 30.0, S_3x2, 2, 'wood_sheep_stool.png', { siteId: 'woodshop' }),
  wood_wave_mirror: defItem('wood_wave_mirror', '波浪化妆镜', 'wood', 34.0, S_2x3, 2, 'wood_wave_mirror.png', { siteId: 'woodshop' }),
  wood_z_rack: defItem('wood_z_rack', '弯木边几', 'wood', 36.0, S_S4, 2, 'wood_z_rack.png', { siteId: 'woodshop' }),
  wood_bird_branch: defItem('wood_bird_branch', '枯枝香插', 'wood', 42.0, S_Y5, 2, 'wood_bird_branch.png', { siteId: 'woodshop' }),
  wood_rosewood_elephant: defItem('wood_rosewood_elephant', '花梨木小象', 'wood', 58.0, S_1x2, 2, 'wood_rosewood_elephant.png', { siteId: 'woodshop', rareSpecialty: true }),
  wood_river_tray: defItem('wood_river_tray', '河流茶盘', 'wood', 74.0, S_3x2, 1, 'wood_river_tray.png', { siteId: 'woodshop', rareSpecialty: true }),
  wood_curio_shelf: defItem('wood_curio_shelf', '博古架', 'wood', 118.0, S_3x3, 1, 'wood_curio_shelf.png', { siteId: 'woodshop', rareSpecialty: true }),

  // --- Lv.10 半山别墅区 (17 Exclusives · Base ¥4.8 Gourmet Tins/Gift Boxes vs ¥165.0 Luxury Appliances!) ---
  vil_caviar_tin: defItem('vil_caviar_tin', '鱼子酱罐头', 'metal', 4.8, S_1x1, 8, 'vil_caviar_tin.png', { siteId: 'villa' }),
  vil_liquor_box: defItem('vil_liquor_box', '名酒礼盒', 'paper', 4.8, S_1x2, 5, 'vil_liquor_box.png', { siteId: 'villa' }),
  vil_luxury_boxes: defItem('vil_luxury_boxes', '奢侈品礼盒', 'paper', 6.5, S_2x2, 4, 'vil_luxury_boxes.png', { siteId: 'villa' }),
  vil_art_albums: defItem('vil_art_albums', '艺术画册', 'paper', 9.5, S_2x2, 3, 'vil_art_albums.png', { siteId: 'villa' }),
  vil_acrylic_organizer: defItem('vil_acrylic_organizer', '首饰柜', 'plastic', 19.5, S_U_TROUGH, 2, 'vil_acrylic_organizer.png', { siteId: 'villa' }),
  vil_camp_cooler: defItem('vil_camp_cooler', '露营冰桶', 'plastic', 22.5, S_2x2, 2, 'vil_camp_cooler.png', { siteId: 'villa' }),
  vil_hard_suitcase: defItem('vil_hard_suitcase', '登机箱', 'plastic', 29.0, S_2x3, 1, 'vil_hard_suitcase.png', { siteId: 'villa' }),
  vil_brass_faucet: defItem('vil_brass_faucet', '黄铜花洒', 'metal', 32.0, S_SMALL_L_BL, 3, 'vil_brass_faucet.png', { siteId: 'villa' }),
  vil_brass_candelabra: defItem('vil_brass_candelabra', '黄铜烛台', 'metal', 37.0, S_INV_T4, 2, 'vil_brass_candelabra.png', { siteId: 'villa' }),
  vil_tennis_rackets: defItem('vil_tennis_rackets', '网球拍', 'metal', 42.0, S_P5_TOP, 2, 'vil_tennis_rackets.png', { siteId: 'villa' }),
  vil_golf_clubs: defItem('vil_golf_clubs', '高尔夫球杆', 'metal', 48.0, S_TALL_L4, 2, 'vil_golf_clubs.png', { siteId: 'villa' }),
  vil_bbq_grill: defItem('vil_bbq_grill', '铸铁烤炉', 'metal', 64.0, S_U_ARCH, 1, 'vil_bbq_grill.png', { siteId: 'villa', rareMetal: true }),
  vil_bladeless_fan: defItem('vil_bladeless_fan', '无叶风扇', 'elec', 56.0, S_1x3, 2, 'vil_bladeless_fan.png', { siteId: 'villa' }),
  vil_espresso_machine: defItem('vil_espresso_machine', '咖啡机', 'elec', 72.0, S_2x2, 2, 'vil_espresso_machine.png', { siteId: 'villa' }),
  vil_robot_vac: defItem('vil_robot_vac', '扫拖机器人', 'elec', 86.0, S_2x2, 1, 'vil_robot_vac.png', { siteId: 'villa' }),
  vil_allinone_pc: defItem('vil_allinone_pc', '一体机电脑', 'elec', 96.0, S_3x2, 1, 'vil_allinone_pc.png', { siteId: 'villa' }),
  vil_wine_cooler: defItem('vil_wine_cooler', '红酒柜', 'elec', 165.0, S_3x3, 1, 'vil_wine_cooler.png', { siteId: 'villa' }),
};

// 12 Collection Compendium Sets — Ordered Strictly by Lv.1 ~ Lv.10 Big Map Progression (161 Total Items!)
export const COMPENDIUM_SETS = [
  {
    id: 'set_universal',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M12 4.2L15.4 9.6H8.6L12 4.2Z" fill="#46b874" stroke="#1d5935" stroke-width="1.7" stroke-linejoin="round"/><path d="M5.2 17.5L8.5 12H12.2L9.8 18.5H5.2Z" fill="#59c987" stroke="#1d5935" stroke-width="1.7" stroke-linejoin="round"/><path d="M18.8 17.5L15.5 12H11.8L14.2 18.5H18.8Z" fill="#3aa666" stroke="#1d5935" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
    shortTitle: '街头基础废品',
    reqLevel: 1,
    title: '街头通用微利破烂图鉴',
    reward: 15,
    itemIds: Object.values(ITEMS).filter((i) => i.universalLow || i.universalBasic).map((i) => i.id),
  },
  {
    id: 'set_residential',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M4.5 11.2L12 5L19.5 11.2V19.5H4.5V11.2Z" fill="#fae5c3" stroke="#66411c" stroke-width="1.9" stroke-linejoin="round"/><path d="M3.2 11.8L12 4.5L20.8 11.8" stroke="#d95b38" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="10" y="13.8" width="4" height="5.7" fill="#9c6735"/></svg>`,
    shortTitle: 'Lv.1 老居民楼',
    reqLevel: 1,
    title: 'Lv.1 老居民楼烟火图鉴',
    reward: 22,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'residential').map((i) => i.id),
  },
  {
    id: 'set_university',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M2.8 9.5L12 5L21.2 9.5L12 14L2.8 9.5Z" fill="#4f6378" stroke="#232e38" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.8 11.8V16.2C6.8 17.8 9.1 19 12 19C14.9 19 17.2 17.8 17.2 16.2V11.8" fill="#687f96" stroke="#232e38" stroke-width="1.8"/><path d="M19.8 10.2V15.8" stroke="#e6a832" stroke-width="2" stroke-linecap="round"/></svg>`,
    shortTitle: 'Lv.2 大学城宿舍',
    reqLevel: 2,
    title: 'Lv.2 大学城青春图鉴',
    reward: 45,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'university').map((i) => i.id),
  },
  {
    id: 'set_commercial',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10" width="15" height="9.8" rx="1.5" fill="#fae8c8" stroke="#6b4420" stroke-width="1.9"/><path d="M3.5 10L5.5 5H18.5L20.5 10H3.5Z" fill="#eb6b46" stroke="#6b4420" stroke-width="1.9" stroke-linejoin="round"/><rect x="10" y="13.5" width="4" height="6.3" fill="#a8703c"/></svg>`,
    shortTitle: 'Lv.3 商业街后巷',
    reqLevel: 3,
    title: 'Lv.3 商业街后巷图鉴',
    reward: 85,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'commercial').map((i) => i.id),
  },
  {
    id: 'set_toyfactory',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><circle cx="6.5" cy="7.2" r="3" fill="#e09a5c" stroke="#633a16" stroke-width="1.8"/><circle cx="17.5" cy="7.2" r="3" fill="#e09a5c" stroke="#633a16" stroke-width="1.8"/><circle cx="12" cy="13" r="7" fill="#efb075" stroke="#633a16" stroke-width="1.9"/><ellipse cx="12" cy="14.6" rx="3" ry="2.2" fill="#fff3e0"/><circle cx="9.5" cy="11.5" r="1.1" fill="#3d220a"/><circle cx="14.5" cy="11.5" r="1.1" fill="#3d220a"/><circle cx="12" cy="14" r="1" fill="#633a16"/></svg>`,
    shortTitle: 'Lv.4 潮玩厂尾货仓',
    reqLevel: 4,
    title: 'Lv.4 原创潮玩尾货图鉴',
    reward: 120,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'toyfactory').map((i) => i.id),
  },
  {
    id: 'set_techpark',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="6" y="4.2" width="12" height="15.8" rx="1.5" fill="#89c4eb" stroke="#295270" stroke-width="1.9"/><path d="M9.5 8H11M13 8H14.5M9.5 11.5H11M13 11.5H14.5M9.5 15H11M13 15H14.5" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    shortTitle: 'Lv.5 科技园写字楼',
    reqLevel: 5,
    title: 'Lv.5 科技园办公图鉴',
    reward: 165,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'techpark').map((i) => i.id),
  },
  {
    id: 'set_kiln',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M9.5 4.2H14.5L13.6 7.5C16.5 9 18 11.6 18 14.6C18 18 15.5 20.2 12 20.2C8.5 20.2 6 18 6 14.6C6 11.6 7.5 9 10.4 7.5L9.5 4.2Z" fill="#9ed4c9" stroke="#2c6157" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.5 13.5C11 12.3 13 12.3 14.5 13.5" stroke="#eefaf7" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    shortTitle: 'Lv.6 青瓷古窑坡',
    reqLevel: 6,
    title: 'Lv.6 青瓷古窑微瑕图鉴',
    reward: 220,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'kiln').map((i) => i.id),
  },
  {
    id: 'set_apartment',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M12 20V10" stroke="#3c7322" stroke-width="2.1" stroke-linecap="round"/><path d="M12 14C7.5 14 4.8 11 4.8 6.8C9 6.8 12 9.4 12 14Z" fill="#6bcf48" stroke="#2e5e19" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12C16.5 12 19.2 9 19.2 5C15 5 12 7.6 12 12Z" fill="#52b835" stroke="#2e5e19" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    shortTitle: 'Lv.7 花园小区',
    reqLevel: 7,
    title: 'Lv.7 花园小区家装图鉴',
    reward: 300,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'apartment').map((i) => i.id),
  },
  {
    id: 'set_filmstudio',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4" y="9.5" width="16" height="10" rx="1.8" fill="#4f5863" stroke="#23282e" stroke-width="1.9"/><path d="M4 6.2C4 5.3 4.7 4.5 5.6 4.5H18.4C19.3 4.5 20 5.3 20 6.2V9.5H4V6.2Z" fill="#e6edf5" stroke="#23282e" stroke-width="1.9"/><path d="M8 4.6L6.2 9.4M13 4.6L11.2 9.4M18 4.6L16.2 9.4" stroke="#23282e" stroke-width="1.8"/></svg>`,
    shortTitle: 'Lv.8 影视城道具库',
    reqLevel: 8,
    title: 'Lv.8 影视城杀青道具图鉴',
    reward: 390,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'filmstudio').map((i) => i.id),
  },
  {
    id: 'set_woodshop',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="6.5" y="4.2" width="11" height="7" rx="1.6" fill="#d69456" stroke="#5e3612" stroke-width="1.8"/><rect x="5" y="11.2" width="14" height="3.2" rx="1.2" fill="#e6a86c" stroke="#5e3612" stroke-width="1.8"/><path d="M7 14.5V20M17 14.5V20" stroke="#5e3612" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    shortTitle: 'Lv.9 创意实木工坊',
    reqLevel: 9,
    title: 'Lv.9 创意实木手作图鉴',
    reward: 520,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'woodshop').map((i) => i.id),
  },
  {
    id: 'set_villa',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 11.8L12 4.8L20.5 11.8V19.5H3.5V11.8Z" fill="#fff1d0" stroke="#6b461a" stroke-width="1.9" stroke-linejoin="round"/><path d="M2.5 12.2L12 4.4L21.5 12.2" stroke="#c94b2c" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="10" y="13.8" width="4" height="5.7" fill="#a66f38"/></svg>`,
    shortTitle: 'Lv.10 半山别墅区',
    reqLevel: 10,
    title: 'Lv.10 半山别墅名品图鉴',
    reward: 680,
    itemIds: Object.values(ITEMS).filter((i) => i.siteId === 'villa').map((i) => i.id),
  },
  {
    id: 'set_blindbox',
    icon: `<svg class="emblem-svg" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10" width="15" height="9.8" rx="1.8" fill="#ffb86b" stroke="#6e3810" stroke-width="1.9"/><rect x="3.5" y="7" width="17" height="3.4" rx="1.2" fill="#ff944d" stroke="#6e3810" stroke-width="1.8"/><path d="M12 7V19.8" stroke="#e03a2b" stroke-width="2.4"/><path d="M12 7C10.2 4.2 7.5 4.4 7.8 6.4C8 7.2 10 7 12 7ZM12 7C13.8 4.2 16.5 4.4 16.2 6.4C16 7.2 14 7 12 7Z" fill="#f04b3a" stroke="#6e2014" stroke-width="1.5"/></svg>`,
    shortTitle: '盲盒奇遇珍藏',
    reqLevel: 1,
    title: '盲盒奇遇隐藏图鉴',
    reward: 1280,
    itemIds: Object.values(ITEMS).filter((i) => i.blindBoxExclusive).map((i) => i.id),
  },
];

// 6-Level Courtyard Warehouse Expansion (15 -> 20 -> 30 -> 40 -> 50 -> 60)
export const WAREHOUSE_TIERS = [
  { level: 1, slots: 15, cost: 0 },
  { level: 2, slots: 20, cost: 25 },
  { level: 3, slots: 30, cost: 155 },
  { level: 4, slots: 40, cost: 520 },
  { level: 5, slots: 50, cost: 1380 },
  { level: 6, slots: 60, cost: 2800 },
];

// 6-Level Personal Abilities (Smoothed Lv.5~Lv.6 cost staircase eliminating mid-late cash vacuum!)
export const PASSIVE_UPGRADES = {
  digs: {
    id: 'digs',
    name: '翻找体力',
    maxLevel: 6,
    costs: [0, 32, 200, 720, 1980, 4600],
    values: [5, 6, 7, 8, 10, 12],
  },
  luck: {
    id: 'luck',
    name: '淘货眼力',
    maxLevel: 6,
    costs: [0, 52, 225, 800, 2100, 4200],
    values: [0, 65, 150, 260, 400, 580],
  },
  rapport: {
    id: 'rapport',
    name: '熟客交情',
    maxLevel: 6,
    costs: [0, 58, 250, 880, 2200, 4800],
    values: [0, 8, 16, 25, 35, 45],
  },
};

export const GROUND_COLS = 11;
export const GROUND_ROWS = 4;
