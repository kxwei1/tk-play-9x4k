import {
  ASSET_VER,
  APP_VERSION_LABEL,
  CATEGORIES,
  CONTAINERS,
  LEVEL_DEFS,
  WEALTH_TITLES,
  ACHIEVEMENTS,
  LOCATIONS,
  ITEMS,
  COMPENDIUM_SETS,
  WAREHOUSE_TIERS,
  PASSIVE_UPGRADES,
  GROUND_COLS,
  GROUND_ROWS,
} from './core/gameConfig.js?v=178';
import {
  CAT_FEED_COST,
  CAT_MAX_AFFINITY,
  CAT_WARM_GIFTS,
  WARM_GIFT_BY_ID,
  CAT_ROSTER,
  CAT_BY_ID,
  HOME_PERCHES,
  SITE_PERCHES,
  getCatAffinityTone,
  getCatsForSite,
  resolvePerchLayout,
  ensureCatState,
  ensureSiteCatsForToday,
  ensureCourtyardCats,
  isCatMet,
  getCatAffinity,
  petCatInState,
  canFeedCatToday,
  feedCatInState,
  claimCourtyardCatGift,
  getCatDiarySummary,
  getAllCatAssetUrls,
} from './core/catSystem.js?v=178';
import {
  prewarmCatAnimator,
  mountLivingCatCanvas,
  triggerCatLivingReaction,
  clearAllCatAnimReactions,
} from './core/catAnimator.js?v=178';
import { CAT_RIG_DATA } from './core/catRigData.js?v=178';
import {
  createDefaultStats,
  nextUid,
  syncUidCounterFromState,
  roundToTenth,
  isCompendiumCollectible,
  getLevelProgress,
  getWealthTitleProgress,
  awardXp,
  evaluateHonors,
  recordSaleMetrics,
  migrateLegacyStateProgression,
  rotateShape90,
  getShapeBounds,
  getPriceRange,
  getTodayUnitPrice,
  createInitialState,
  isBuyerPresentNow,
  getEffectiveDailyDigMax,
  beginOutingToSite,
  canSwitchToOutingSite,
  hasAnyOtherSwitchableOutingSite,
  switchOutingSite,
  getCurrentContainer,
  getWarehouseCapacity,
  getRapportPct,
  checkGridPlacement,
  findGroundPlacementAutoPage,
  trimEmptyTrailingGroundPages,
  getSiteHighValueDropRate,
  executeDig,
  pushUnitToHomeStorage,
  analyzeOutingReturnCheck,
  settleReturnHome,
  compactStorageStacks,
  drainOverflowIntoWarehouse,
  hasWarehouseSpaceForOverflow,
  moveOverflowSlotToWarehouse,
  MYSTERY_BOX_POOLS,
  getLuckBlindBoxMult,
  rollMysteryBoxOutcome,
  rollScratchCardTicketForState,
  commitScratchCardOutcomeToState,
  rollDailyMarket,
  advanceToNextDay,
} from './core/gameEngine.js?v=178';
import { playSfx, playMaterialPlaceSfx, setSfxMuted, isSfxMuted } from './sfx.js?v=178';

const URL_PARAMS =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
const DEV_HOST_WHITELIST = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '']);
const DEV_TESTER_KEY = 'tk_owner_2026';
const IS_WHITELISTED_HOST =
  typeof location !== 'undefined' &&
  (location.protocol === 'file:' || DEV_HOST_WHITELIST.has(location.hostname));
const HAS_TESTER_TOKEN = URL_PARAMS.get('tester') === DEV_TESTER_KEY;
const CAN_USE_DEV = IS_WHITELISTED_HOST || HAS_TESTER_TOKEN;
const IS_QA_SANDBOX = CAN_USE_DEV && URL_PARAMS.has('qa');
const IS_DEV_MODE = CAN_USE_DEV && (URL_PARAMS.has('qa') || URL_PARAMS.has('dev') || HAS_TESTER_TOKEN);
if (typeof document !== 'undefined' && IS_DEV_MODE) {
  document.body?.classList.add('dev-mode');
}

const SAVE_KEY = IS_QA_SANDBOX ? 'trash_king_save_qa_sandbox' : 'trash_king_save_v13';
const SAVE_BAK_KEY = `${SAVE_KEY}_bak`;
const SFX_MUTE_KEY = 'trash_king_sfx_muted';
try {
  if (typeof localStorage !== 'undefined') setSfxMuted(localStorage.getItem(SFX_MUTE_KEY) === '1');
} catch (_) {}
let bootSaveNotice = '';
let lastSaveErrTs = 0;

function parseAndSanitizeRawSave(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || typeof parsed.day !== 'number') return null;
  if (typeof parsed.saveVersion === 'number' && parsed.saveVersion < 10) return null;

  const validList = (arr) => (Array.isArray(arr) ? arr.filter((x) => x && ITEMS[x.itemId]) : []);
  const normalizeOutingUnits = (arr) =>
    validList(arr).map((it) => ({
      ...it,
      count: Number.isFinite(Number(it.count)) ? Math.max(1, Math.min(99, Math.floor(Number(it.count)))) : 1,
    }));
  parsed.warehouse = validList(parsed.warehouse);
  parsed.overflowQueue = validList(parsed.overflowQueue);
  parsed.trashBin = validList(parsed.trashBin);
  parsed.groundItems = normalizeOutingUnits(parsed.groundItems);
  parsed.bagItems = normalizeOutingUnits(parsed.bagItems);
  if (parsed.siteGrounds && typeof parsed.siteGrounds === 'object') {
    for (const [sId, sg] of Object.entries(parsed.siteGrounds)) {
      if (sg && typeof sg === 'object') {
        sg.items = normalizeOutingUnits(sg.items);
      } else {
        delete parsed.siteGrounds[sId];
      }
    }
  } else {
    parsed.siteGrounds = {};
  }

  const shapeMismatch = (it) => !Array.isArray(it.shape) || it.shape.length !== ITEMS[it.itemId].shape.length;
  if (parsed.groundItems.some(shapeMismatch) || parsed.bagItems.some(shapeMismatch)) {
    const keepBag = parsed.bagItems.filter((it) => !shapeMismatch(it));
    const movedFromBag = parsed.bagItems.filter(shapeMismatch);
    const allGround = [...parsed.groundItems, ...movedFromBag];
    parsed.bagItems = keepBag;
    parsed.groundItems = [];
    parsed.groundPageCount = 1;
    parsed.groundPage = 0;
    for (const it of allGround) {
      const def = ITEMS[it.itemId];
      const spot = findGroundPlacementAutoPage(parsed, def, 0);
      parsed.groundItems.push({
        ...it,
        page: spot.page,
        x: spot.x,
        y: spot.y,
        shape: spot.shape,
        rotation: spot.rotation,
      });
    }
  }

  for (const sg of Object.values(parsed.siteGrounds)) {
    if (Array.isArray(sg.items) && sg.items.some(shapeMismatch)) {
      const tmp = { groundItems: [], groundPageCount: 1, groundPage: 0 };
      for (const it of sg.items) {
        const spot = findGroundPlacementAutoPage(tmp, ITEMS[it.itemId], 0);
        tmp.groundItems.push({ ...it, page: spot.page, x: spot.x, y: spot.y, shape: spot.shape, rotation: spot.rotation });
      }
      sg.items = tmp.groundItems;
      sg.page = 0;
      sg.pageCount = tmp.groundPageCount;
    }
  }

  const clampInt = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  };
  parsed.day = clampInt(parsed.day, 1, 99999, 1);
  parsed.warehouseTier = clampInt(parsed.warehouseTier, 1, WAREHOUSE_TIERS.length, 1);
  parsed.containerTier = clampInt(parsed.containerTier, 1, CONTAINERS.length, 1);
  parsed.money = Math.max(0, roundToTenth(Number.isFinite(parsed.money) ? parsed.money : 0));
  parsed.totalEarnedEver = Math.max(
    parsed.money,
    roundToTenth(Number.isFinite(parsed.totalEarnedEver) ? parsed.totalEarnedEver : parsed.money)
  );
  if (!['morning', 'outing', 'evening'].includes(parsed.phase)) parsed.phase = 'morning';
  parsed.digsLeft = clampInt(parsed.digsLeft, 0, 99, 0);
  if (!parsed.upgrades || typeof parsed.upgrades !== 'object') parsed.upgrades = { digs: 1, luck: 1, rapport: 1 };
  for (const k of ['digs', 'luck', 'rapport']) {
    parsed.upgrades[k] = clampInt(parsed.upgrades[k], 1, PASSIVE_UPGRADES[k].maxLevel, 1);
  }
  if (!parsed.market) parsed.market = {};
  if (!parsed.pity) parsed.pity = {};
  for (const catKey of Object.keys(CATEGORIES)) {
    if (!parsed.market[catKey]) parsed.market[catKey] = { mult: 1.0, trend: 'flat' };
    if (typeof parsed.pity[catKey] !== 'number') parsed.pity[catKey] = 0;
  }
  delete parsed.upcomingMarket;
  delete parsed.upcomingPity;
  syncUidCounterFromState(parsed);

  const cap = (WAREHOUSE_TIERS.find((w) => w.level === parsed.warehouseTier) || WAREHOUSE_TIERS[0]).slots;
  const sanitizeSlotTicket = (sl) => {
    const def = ITEMS[sl.itemId];
    if (!sl.activeTicket) {
      delete sl.revealedZones;
      delete sl.scratchStrokes;
      return sl;
    }
    const t = sl.activeTicket;
    const validTicket =
      def?.isScratchCard &&
      typeof t === 'object' &&
      t.tier === (def.scratchTier || 1) &&
      typeof t.totalPrize === 'number' &&
      Number.isFinite(t.totalPrize) &&
      ((t.style === 'single_stamp' && t.zoneCount === 1 && t.stamp && Number.isFinite(t.stamp.winAmount)) ||
        (t.style === 'triple_numbers' && t.zoneCount === 3 && Array.isArray(t.rows) && t.rows.length === 3) ||
        (t.style === 'six_grid' && t.zoneCount === 6 && Array.isArray(t.cells) && t.cells.length === 6));
    if (!validTicket) {
      delete sl.activeTicket;
      delete sl.revealedZones;
      delete sl.scratchStrokes;
    } else {
      sl.revealedZones =
        Array.isArray(sl.revealedZones) && sl.revealedZones.length === t.zoneCount
          ? sl.revealedZones.map(Boolean)
          : Array(t.zoneCount).fill(false);
      sl.scratchStrokes = Array.isArray(sl.scratchStrokes) ? sl.scratchStrokes : [];
    }
    return sl;
  };
  const normalizedWh = [];
  const extraOverflow = [];
  for (const sl of parsed.warehouse) {
    sanitizeSlotTicket(sl);
    const def = ITEMS[sl.itemId];
    const maxS = Math.max(1, def?.homeStackMax || 1);
    let rem = clampInt(sl.count, 1, 99, 1);
    let first = true;
    while (rem > 0) {
      const chunk = Math.min(rem, maxS);
      rem -= chunk;
      const entry = first ? { ...sl, count: chunk } : { uid: nextUid(), itemId: sl.itemId, count: chunk };
      first = false;
      if (normalizedWh.length < cap) normalizedWh.push(entry);
      else extraOverflow.push(entry);
    }
  }
  parsed.warehouse = normalizedWh;
  parsed.overflowQueue = [...extraOverflow, ...parsed.overflowQueue].map((sl) => {
    sanitizeSlotTicket(sl);
    return { ...sl, count: clampInt(sl.count, 1, 99, 1) };
  });
  parsed.trashBin = parsed.trashBin.map((sl) => {
    sanitizeSlotTicket(sl);
    return { ...sl, count: clampInt(sl.count, 1, 999, 1) };
  });
  if (!parsed.compendiumUnlocked || typeof parsed.compendiumUnlocked !== 'object' || Array.isArray(parsed.compendiumUnlocked)) {
    parsed.compendiumUnlocked = {};
  }
  if (!parsed.compendiumClaimed || typeof parsed.compendiumClaimed !== 'object' || Array.isArray(parsed.compendiumClaimed)) {
    parsed.compendiumClaimed = {};
  }
  const loadedCont = CONTAINERS.find((c) => c.tier === parsed.containerTier) || CONTAINERS[0];
  if (parsed.bagItems.length > 0 && loadedCont) {
    const validBag = [];
    const relocatedToGround = [];
    for (const it of parsed.bagItems) {
      const gx = clampInt(it.x, -99, 99, -1);
      const gy = clampInt(it.y, -99, 99, -1);
      const chk = checkGridPlacement(validBag, loadedCont.cols, loadedCont.rows, it, gx, gy, it.shape);
      if (chk.valid) {
        validBag.push({ ...it, x: gx, y: gy, page: 0 });
      } else {
        relocatedToGround.push(it);
      }
    }
    if (relocatedToGround.length > 0) {
      parsed.bagItems = validBag;
      for (const it of relocatedToGround) {
        const spot = findGroundPlacementAutoPage(parsed, ITEMS[it.itemId], 0);
        parsed.groundItems.push({
          ...it,
          page: spot.page,
          x: spot.x,
          y: spot.y,
          shape: spot.shape,
          rotation: spot.rotation,
        });
      }
    }
  }
  if (parsed.groundItems.length > 0) {
    const validGround = [];
    const badGround = [];
    const byPage = new Map();
    for (const it of parsed.groundItems) {
      const p = clampInt(it.page, 0, 99, 0);
      const gx = clampInt(it.x, -99, 99, -1);
      const gy = clampInt(it.y, -99, 99, -1);
      const pageList = byPage.get(p) || [];
      const chk = checkGridPlacement(pageList, GROUND_COLS, GROUND_ROWS, it, gx, gy, it.shape);
      if (chk.valid) {
        const cleanIt = { ...it, page: p, x: gx, y: gy };
        pageList.push(cleanIt);
        byPage.set(p, pageList);
        validGround.push(cleanIt);
      } else {
        badGround.push(it);
      }
    }
    if (badGround.length > 0) {
      parsed.groundItems = validGround;
      trimEmptyTrailingGroundPages(parsed);
      for (const it of badGround) {
        const spot = findGroundPlacementAutoPage(parsed, ITEMS[it.itemId], 0);
        parsed.groundItems.push({
          ...it,
          page: spot.page,
          x: spot.x,
          y: spot.y,
          shape: spot.shape,
          rotation: spot.rotation,
        });
      }
    }
    trimEmptyTrailingGroundPages(parsed);
  }
  const seenUids = new Set();
  const dedupeUids = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const it of arr) {
      if (!it || typeof it !== 'object') continue;
      if (typeof it.uid !== 'string' || !it.uid || seenUids.has(it.uid)) {
        it.uid = nextUid();
      }
      seenUids.add(it.uid);
    }
  };
  dedupeUids(parsed.warehouse);
  dedupeUids(parsed.overflowQueue);
  dedupeUids(parsed.trashBin);
  dedupeUids(parsed.bagItems);
  dedupeUids(parsed.groundItems);
  for (const sg of Object.values(parsed.siteGrounds)) {
    dedupeUids(sg?.items);
  }
  migrateLegacyStateProgression(parsed);
  if (!['home', 'map', 'junkyard', 'sell'].includes(parsed.screen)) parsed.screen = 'home';
  if (parsed.screen === 'sell' && !isBuyerPresentNow(parsed)) parsed.screen = 'home';
  if (parsed.screen === 'junkyard' && parsed.phase !== 'outing') parsed.screen = 'home';
  if (parsed.currentSiteId && !LOCATIONS.some((l) => l.playable && l.id === parsed.currentSiteId)) {
    parsed.currentSiteId = LOCATIONS[0].id;
  }
  parsed.saveVersion = 14;
  return parsed;
}

function loadSavedState() {
  if (typeof localStorage === 'undefined') return createInitialState();
  let primaryRaw = null;
  try {
    primaryRaw = localStorage.getItem(SAVE_KEY);
    if (primaryRaw) {
      const okPrimary = parseAndSanitizeRawSave(primaryRaw);
      if (okPrimary) return okPrimary;
    }
  } catch (_) {}

  // Primary missing or corrupted: attempt automatic recovery from backup slot before ever resetting!
  try {
    const bakRaw = localStorage.getItem(SAVE_BAK_KEY);
    if (bakRaw) {
      const okBak = parseAndSanitizeRawSave(bakRaw);
      if (okBak) {
        bootSaveNotice = '存档异常，已从备份恢复进度';
        return okBak;
      }
    }
  } catch (_) {}

  // Quarantine unreadable primary payload so render() never silently destroys raw user data without trace
  if (primaryRaw) {
    try {
      localStorage.setItem(`${SAVE_KEY}_quarantine`, primaryRaw);
      bootSaveNotice = '旧存档已损坏，已备份并开启新档';
    } catch (_) {}
  }
  return createInitialState();
}

function saveState() {
  try {
    if (typeof localStorage === 'undefined' || !state) return;
    const serialized = JSON.stringify(state);
    const prevValid = localStorage.getItem(SAVE_KEY);
    if (prevValid && prevValid !== serialized && prevValid.startsWith('{')) {
      try {
        localStorage.setItem(SAVE_BAK_KEY, prevValid);
      } catch (_) {}
    }
    localStorage.setItem(SAVE_KEY, serialized);
  } catch (_) {
    const now = Date.now();
    if (now - lastSaveErrTs > 15000 && typeof toastContainer !== 'undefined' && toastContainer) {
      lastSaveErrTs = now;
      showToast('存储空间不足，进度暂未保存');
    }
  }
}

let state = loadSavedState();

const FILTER_TAB_DEFS = [
  { id: 'all', label: '全部' },
  { id: 'paper', label: '废纸' },
  { id: 'plastic', label: '塑料' },
  { id: 'metal', label: '金属' },
  { id: 'elec', label: '电器' },
  { id: 'ceramic', label: '瓷器' },
  { id: 'toy', label: '潮玩' },
  { id: 'wood', label: '木作' },
  { id: 'special', label: '其他' },
  { id: 'box', label: '其他' },
];

function getHomeFilterKey(def) {
  if (!def) return 'paper';
  if (def.isMysteryBox || def.isScratchCard) return 'special';
  return def.category;
}

function getSellFilterKey(def) {
  if (!def) return 'paper';
  if (def.isMysteryBox) return 'box';
  return def.category;
}

const ui = {
  homeFilter: 'all',
  homeInspectUid: null,
  sellFilter: 'all',
  sellSelectedUids: new Set(),
  sellInspectUid: null,
  selectedPolyUid: null,
  selectedOverflowUid: null,
  modal: null, // { type: 'upgrade' | 'handbook' | 'confirmReturn' | 'confirmBuyerLeave' | 'scratch' | 'mysteryReveal' | 'trashBin' | 'newVehicle' | 'villaMilestone', data?: any }
  handbookTab: 'compendium', // 'compendium' | 'honors' | 'settings'
  vehiclesExpanded: false,
  upgFocusTarget: null,
  pendingModalScrollAction: null,
  compToggledSets: {}, // setId -> boolean explicit fold/unfold override
  compInspectItemId: null, // itemId currently inspected inside Compendium album
  compInspectLockedId: null, // locked itemId currently inspected for source clue & tracking
  catDiaryInspectId: null, // catId currently inspected inside 猫友手账 tab
  activeCatId: null, // catId currently showing B1 warm-cream micro-bubble
  catPoseOverrides: {}, // catId -> { pose: 'belly'|'walk', anim: 'pet'|'feed', timerId }
  catReactions: {}, // catId -> { text, timerId }
  settingsConfirmReset: false,
  wealthLadderExpanded: false,
  outingSeenNewItemIds: new Set(),
  // Interactive Game-Juice transient states
  isDigging: false,
  digPhaseLabel: '',
  isDayTransitioning: false,
  concealedSpawnUids: new Set(),
  justSpawnedMeta: new Map(), // uid -> { idx, isNew }
  justPlacedPolyUid: null,
  justBagCaught: false,
  justUpgradedKey: null,
  justExpandedFromSlotIdx: null,
};

const appRoot = document.getElementById('app-root');
const toastContainer = document.getElementById('toast-container');
const dragGhost = document.getElementById('drag-ghost');
const dragGhostImg = dragGhost.querySelector('img');
const dragGhostBadge = document.getElementById('drag-ghost-badge');
const stageWrapper = document.getElementById('stage-wrapper');

function getActiveCellPx() {
  return getCurrentContainer(state).cellPx || 32;
}

const nativeSafeAreaState = {
  hasOverride: false,
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
};

let appBooted = false;
let stageMetrics = {
  mode: 'desktop',
  scale: 1,
  stageW: 414,
  stageH: 736,
  sat: 0,
  sar: 0,
  sab: 0,
  sal: 0,
  skyPad: 0,
  extraH: 0,
};

function getStageMetrics() {
  return stageMetrics;
}

// Hidden probe reads real browser env(safe-area-inset-*) on iOS Safari / Android Chrome PWA / WeChat
let safeAreaProbeEl = null;
function ensureSafeAreaProbe() {
  if (safeAreaProbeEl || typeof document === 'undefined') return safeAreaProbeEl;
  safeAreaProbeEl = document.createElement('div');
  safeAreaProbeEl.id = 'safe-area-probe';
  safeAreaProbeEl.style.cssText =
    'position:fixed;inset:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);pointer-events:none;visibility:hidden;z-index:-1;';
  document.body.appendChild(safeAreaProbeEl);
  return safeAreaProbeEl;
}

function readRawSafeAreaCssPx() {
  if (nativeSafeAreaState.hasOverride) {
    return {
      top: nativeSafeAreaState.top,
      right: nativeSafeAreaState.right,
      bottom: nativeSafeAreaState.bottom,
      left: nativeSafeAreaState.left,
    };
  }
  // Synchronous read from Android native bridge on frame 0 so there is zero cold-start layout jump
  if (typeof window !== 'undefined' && window.TrashKingNative?.getSafeAreaPxJson) {
    try {
      const arr = JSON.parse(window.TrashKingNative.getSafeAreaPxJson());
      if (Array.isArray(arr) && arr.length >= 5) {
        const dpr = window.devicePixelRatio || Number(arr[4]) || 1;
        return {
          top: Math.max(0, Number(arr[0]) / dpr),
          right: Math.max(0, Number(arr[1]) / dpr),
          bottom: Math.max(0, Number(arr[2]) / dpr),
          left: Math.max(0, Number(arr[3]) / dpr),
        };
      }
    } catch (_) {}
  }
  // QA-only safe-area simulator on local host: ?safe=top,right,bottom,left
  if (IS_WHITELISTED_HOST && URL_PARAMS.has('safe')) {
    const parts = URL_PARAMS.get('safe')
      .split(',')
      .map((n) => Math.max(0, parseFloat(n) || 0));
    return {
      top: parts[0] || 0,
      right: parts[1] || 0,
      bottom: parts[2] || 0,
      left: parts[3] || 0,
    };
  }
  const probe = ensureSafeAreaProbe();
  if (probe) {
    const cs = getComputedStyle(probe);
    return {
      top: Math.max(0, parseFloat(cs.paddingTop) || 0),
      right: Math.max(0, parseFloat(cs.paddingRight) || 0),
      bottom: Math.max(0, parseFloat(cs.paddingBottom) || 0),
      left: Math.max(0, parseFloat(cs.paddingLeft) || 0),
    };
  }
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

function applyNativeSafeAreaCss(top, right, bottom, left) {
  nativeSafeAreaState.hasOverride = true;
  nativeSafeAreaState.top = Math.max(0, Number(top) || 0);
  nativeSafeAreaState.right = Math.max(0, Number(right) || 0);
  nativeSafeAreaState.bottom = Math.max(0, Number(bottom) || 0);
  nativeSafeAreaState.left = Math.max(0, Number(left) || 0);
  fitStageToWindow();
}

if (typeof window !== 'undefined') {
  window.__setNativeSafeArea = (top, right, bottom, left) => {
    applyNativeSafeAreaCss(top, right, bottom, left);
  };
  window.__setNativeSafeAreaPx = (topPx, rightPx, bottomPx, leftPx, density) => {
    const dpr = window.devicePixelRatio || Number(density) || 1;
    applyNativeSafeAreaCss(
      (Number(topPx) || 0) / dpr,
      (Number(rightPx) || 0) / dpr,
      (Number(bottomPx) || 0) / dpr,
      (Number(leftPx) || 0) / dpr
    );
  };
}

let lastSystemBarToneKey = '';
let lastThemeColorHex = '';
function syncWebThemeColor() {
  if (typeof document === 'undefined' || typeof state === 'undefined') return;
  let hex = '#84d6fb';
  if (state.screen === 'map') {
    hex = '#e5f6f1';
  } else if ((state.screen === 'home' || state.screen === 'sell') && state.phase === 'evening') {
    hex = '#8d96d0';
  }
  if (hex === lastThemeColorHex) return;
  lastThemeColorHex = hex;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', hex);
}

function syncNativeSystemBars() {
  syncWebThemeColor();
  if (typeof window === 'undefined' || !window.TrashKingNative?.setSystemBarStyle) return;
  const modalOpen = Boolean(typeof ui !== 'undefined' && ui?.modal);
  let darkTop = true;
  let darkBottom = true;
  if (modalOpen) {
    darkTop = false;
    darkBottom = false;
  } else if (typeof state !== 'undefined') {
    const isEve = state.phase === 'evening';
    if (state.screen === 'home' || state.screen === 'sell') {
      darkTop = !isEve;
      darkBottom = true;
    } else if (state.screen === 'map') {
      darkTop = true;
      darkBottom = true;
    } else if (state.screen === 'junkyard') {
      const isBoxedDark = stageMetrics.mode === 'boxed';
      darkTop = !isBoxedDark;
      darkBottom = !isBoxedDark;
    }
  }
  const key = `${darkTop ? 1 : 0}:${darkBottom ? 1 : 0}`;
  if (key === lastSystemBarToneKey) return;
  lastSystemBarToneKey = key;
  try {
    window.TrashKingNative.setSystemBarStyle(darkTop, darkBottom);
  } catch (_) {}
}

function fitStageToWindow() {
  const vvW = window.visualViewport?.width || window.innerWidth;
  const vvH = window.visualViewport?.height || window.innerHeight;
  const isNative = Boolean(window.TrashKingNative?.isNativeApp?.());
  const isTouchPortrait =
    isNative ||
    (vvW <= 560 && vvH >= vvW * 1.15) ||
    (IS_WHITELISTED_HOST && URL_PARAMS.has('mobile'));

  const rawSafe = readRawSafeAreaCssPx();
  const prevMetrics = stageMetrics;

  let mode = 'desktop';
  let scale = 1;
  let stageW = 414;
  let stageH = 736;
  let sat = 0;
  let sar = 0;
  let sab = 0;
  let sal = 0;
  let skyPad = 0;
  let extraH = 0;

  if (isTouchPortrait) {
    const availSafeW = Math.max(240, vvW - rawSafe.left - rawSafe.right);
    const availSafeH = Math.max(240, vvH - rawSafe.top - rawSafe.bottom);
    const safeRatio = availSafeH / availSafeW;

    if (safeRatio >= 736 / 414 - 0.005) {
      // Modern & classic portrait phones (16:9 ~ 22:9): true edge-to-edge full-bleed stage!
      mode = 'fullbleed';
      scale = vvW / 414;
      stageW = 414;
      stageH = Math.max(736, Math.ceil(vvH / scale));
      sat = Math.max(0, Math.min(96, Math.round(rawSafe.top / scale)));
      sar = Math.max(0, Math.min(48, Math.round(rawSafe.right / scale)));
      sab = Math.max(0, Math.min(76, Math.round(rawSafe.bottom / scale)));
      sal = Math.max(0, Math.min(48, Math.round(rawSafe.left / scale)));
      skyPad = sat;
      extraH = Math.max(0, stageH - skyPad - sab - 736);
      stageWrapper.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(5)})`;
    } else {
      // Short / wide mobile screens (foldable unfolded, tablet, split-screen, or 16:9 w/ tall 3-button nav bar):
      // Keep canonical 414x736 cleanly centered inside unobstructed safe zone — zero clipping or overlap!
      mode = 'boxed';
      const pad = vvW > 520 ? 10 : 0;
      scale = Math.min(
        Math.max(240, availSafeW - pad * 2) / 414,
        Math.max(240, availSafeH - pad * 2) / 736
      );
      stageW = 414;
      stageH = 736;
      const dx = (rawSafe.left - rawSafe.right) / 2;
      const dy = (rawSafe.top - rawSafe.bottom) / 2;
      stageWrapper.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(${scale.toFixed(5)})`;
    }
  } else {
    // Desktop landscape browser preview frame
    mode = 'desktop';
    const padW = 24;
    const padH = IS_DEV_MODE ? 54 : 20;
    const availW = Math.max(240, vvW - padW);
    const availH = Math.max(200, vvH - padH);
    scale = Math.min(1, availH / 736, availW / 414);
    stageWrapper.style.transform = `scale(${scale.toFixed(5)})`;
  }

  stageMetrics = { mode, scale, stageW, stageH, sat, sar, sab, sal, skyPad, extraH };

  document.body.classList.toggle('is-native-app', isNative);
  document.body.classList.toggle('mobile-fullbleed', mode === 'fullbleed');
  document.body.classList.toggle('mobile-boxed', mode === 'boxed');
  stageWrapper.classList.toggle('is-tall-stage', extraH >= 56);

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--stage-h', `${stageH}px`);
  rootStyle.setProperty('--sat', `${sat}px`);
  rootStyle.setProperty('--sar', `${sar}px`);
  rootStyle.setProperty('--sab', `${sab}px`);
  rootStyle.setProperty('--sal', `${sal}px`);
  rootStyle.setProperty('--sky-pad', `${skyPad}px`);

  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  if (document.documentElement.scrollLeft) document.documentElement.scrollLeft = 0;
  if (document.body.scrollLeft) document.body.scrollLeft = 0;
  // Dismiss transient inspect tooltips on viewport resize so they never drift over headers!
  if (typeof ui !== 'undefined' && (ui.homeInspectUid || ui.sellInspectUid)) {
    ui.homeInspectUid = null;
    ui.sellInspectUid = null;
    appRoot?.querySelectorAll('.stage-floating-tooltip').forEach((t) => t.remove());
  }
  // If stage height or safe-area insets updated dynamically (e.g. Android insets callback or fold/unfold),
  // refresh junkyard layout immediately so ground mat & bag stay vertically balanced.
  const layoutShifted =
    Math.abs(prevMetrics.stageH - stageH) >= 2 ||
    Math.abs(prevMetrics.skyPad - skyPad) >= 2 ||
    Math.abs(prevMetrics.extraH - extraH) >= 2 ||
    prevMetrics.mode !== mode;
  if (appBooted) {
    syncNativeSystemBars();
  }
  if (
    appBooted &&
    layoutShifted &&
    typeof state !== 'undefined' &&
    typeof render === 'function' &&
    state.screen === 'junkyard' &&
    !ui?.isDigging
  ) {
    render();
  }
}
window.addEventListener('resize', fitStageToWindow);
window.addEventListener('orientationchange', () => setTimeout(fitStageToWindow, 80));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', fitStageToWindow);
}
fitStageToWindow();

// Block native HTML5 ghost-dragging & accidental text selection everywhere (preserves custom pointer drag & touch scroll)
document.addEventListener(
  'dragstart',
  (e) => {
    e.preventDefault();
  },
  true
);
document.addEventListener(
  'selectstart',
  (e) => {
    const tag = e.target?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
  },
  true
);

function clearToasts() {
  toastContainer.innerHTML = '';
}

export function showToast(text) {
  while (toastContainer.children.length >= 1) {
    toastContainer.firstElementChild.remove();
  }
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.textContent = text;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 2100);
}

function formatCompactMoney(val) {
  const n = +(val || 0);
  if (n >= 100000000) return `${+(n / 100000000).toFixed(2)}亿`;
  if (n >= 10000) return `${+(n / 10000).toFixed(n >= 100000 ? 1 : 2)}万`;
  return Number.isInteger(n) ? `${n}` : n.toFixed(1);
}

function formatHudMoney(val) {
  const n = +(val || 0);
  if (n >= 10000) return formatCompactMoney(n);
  return n.toFixed(1);
}

const HUD_COIN_SVG = `<span class="hud-coin-svg" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#ffd447" stroke="#8c5308" stroke-width="2.2"/><path d="M9 10H15M9.5 13.5H14.5M12 7.5V16.5" stroke="#8c5308" stroke-width="2" stroke-linecap="round"/></svg></span>`;

const HUD_BOLT_SVG = `<span class="hud-bolt-svg" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M13.5 2.4L5.2 13.4H11.6L10.4 21.6L18.8 10.6H12.4L13.5 2.4Z" fill="#ffd447" stroke="#6b3e08" stroke-width="2.1" stroke-linejoin="round"/></svg></span>`;

const HUD_CAL_SVG = `<span class="hud-cal-svg" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5.5" width="17" height="15" rx="3.2" fill="#fffdf6" stroke="#6b4108" stroke-width="2.1"/><path d="M3.5 9.8H20.5" stroke="#6b4108" stroke-width="1.9"/><path d="M4.5 5.5H19.5C20 5.5 20.5 6 20.5 6.8V9.8H3.5V6.8C3.5 6 4 5.5 4.5 5.5Z" fill="#ea6642"/><path d="M8 3.2V6.6M16 3.2V6.6" stroke="#6b4108" stroke-width="2.2" stroke-linecap="round"/><circle cx="9.2" cy="14.2" r="1.35" fill="#6b4108"/><circle cx="14.8" cy="14.2" r="1.35" fill="#6b4108"/></svg></span>`;

function renderHudDayHtml(dayNum) {
  return `${HUD_CAL_SVG}<span class="hud-day-val">第 ${dayNum} 天</span>`;
}

// Unified 2px warm-outline vector icon set for main gameplay buttons, ribbons & action tags (zero system-emoji drift!)
const UI_ICONS = {
  box: `<span class="ui-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4 7.8L12 3.6L20 7.8V16.6L12 20.6L4 16.6V7.8Z" fill="#e8b264" stroke="#5c3812" stroke-width="2" stroke-linejoin="round"/><path d="M4 7.8L12 12L20 7.8M12 12V20.6" stroke="#5c3812" stroke-width="1.9" stroke-linejoin="round"/><path d="M8 5.8L16 10" stroke="#fff3d4" stroke-width="1.6" stroke-linecap="round"/></svg></span>`,
  recycle: `<span class="ui-ico ico-sm" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M7.5 10.2L10.8 4.8C11.4 3.9 12.6 3.9 13.2 4.8L15.6 8.8" stroke="#2d8a67" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.2 13L20.1 16.2C20.6 17.1 20 18.2 18.9 18.2H13.5" stroke="#2d8a67" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.6 18.2H5.1C4 18.2 3.4 17.1 3.9 16.2L5.8 13" stroke="#2d8a67" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.3 8.8L16.3 9.2L16.2 6.2M15.4 16L13.1 18.2L15.4 20.4M4.8 15.6L5.8 12.7L8.4 14.1" stroke="#2d8a67" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`,
  goOut: `<span class="ui-ico ico-btn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4.2 20.8H19.8" stroke="#fff7e2" stroke-width="2.1" stroke-linecap="round"/><path d="M6.4 20.8V4.6C6.4 3.6 7.2 2.9 8.2 2.9H15.8C16.8 2.9 17.6 3.6 17.6 4.6V20.8" fill="#ffd97a" stroke="#5c2810" stroke-width="2.1" stroke-linejoin="round"/><circle cx="14.4" cy="12.2" r="1.45" fill="#5c2810"/></svg></span>`,
  moon: `<span class="ui-ico ico-btn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M19.5 15A8.2 8.2 0 0 1 9 4.5A8.2 8.2 0 1 0 19.5 15Z" fill="#ffe066" stroke="#363d7a" stroke-width="2.1" stroke-linejoin="round"/><path d="M17.4 4.2L18.2 6.2L20.2 7L18.2 7.8L17.4 9.8L16.6 7.8L14.6 7L16.6 6.2L17.4 4.2Z" fill="#fff3b0"/></svg></span>`,
  sun: `<span class="ui-ico ico-btn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.8" fill="#ffe066" stroke="#7d4a08" stroke-width="2.1"/><path d="M12 2.8V5M12 19V21.2M2.8 12H5M19 12H21.2M5.5 5.5L7.1 7.1M16.9 16.9L18.5 18.5M18.5 5.5L16.9 7.1M7.1 16.9L5.5 18.5" stroke="#ffe066" stroke-width="2.1" stroke-linecap="round"/></svg></span>`,
  home: `<span class="ui-ico ico-btn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M3.6 11.4L12 3.6L20.4 11.4V19.6C20.4 20.2 19.9 20.7 19.3 20.7H4.7C4.1 20.7 3.6 20.2 3.6 19.6V11.4Z" fill="#fff4d4" stroke="#1f5c39" stroke-width="2.1" stroke-linejoin="round"/><path d="M9.4 20.7V13.8H14.6V20.7" fill="#f3a451" stroke="#1f5c39" stroke-width="1.9" stroke-linejoin="round"/></svg></span>`,
  search: `<span class="ui-ico ico-btn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="10.6" cy="11.5" r="6.2" fill="#fff7e2" stroke="#5c2810" stroke-width="2.2"/><path d="M15.4 16.2L20.3 21.1" stroke="#5c2810" stroke-width="2.6" stroke-linecap="round"/></svg></span>`,
  scissors: `<span class="ui-ico ico-xs" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="7" cy="7.5" r="2.8" stroke="#5b3b0e" stroke-width="2.2"/><circle cx="7" cy="16.5" r="2.8" stroke="#5b3b0e" stroke-width="2.2"/><path d="M9.5 9.2L19.5 16.5M9.5 14.8L19.5 7.5" stroke="#5b3b0e" stroke-width="2.2" stroke-linecap="round"/></svg></span>`,
  scissorsWarm: `<span class="ui-ico ico-sm" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="7" cy="7.5" r="2.8" stroke="#9e5e10" stroke-width="2.2"/><circle cx="7" cy="16.5" r="2.8" stroke="#9e5e10" stroke-width="2.2"/><path d="M9.5 9.2L19.5 16.5M9.5 14.8L19.5 7.5" stroke="#9e5e10" stroke-width="2.2" stroke-linecap="round"/></svg></span>`,
  coinMini: `<span class="ui-ico ico-xs" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.2" fill="#ffd447" stroke="#6b3e06" stroke-width="2.3"/><path d="M9 10H15M9.5 13.5H14.5M12 7.5V16.5" stroke="#6b3e06" stroke-width="2.1" stroke-linecap="round"/></svg></span>`,
  warn: `<span class="ui-ico ico-btn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L21 19.8H3L12 3.5Z" fill="#ffe17a" stroke="#5a4532" stroke-width="2.1" stroke-linejoin="round"/><path d="M12 9.4V14" stroke="#5a4532" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.1" r="1.25" fill="#5a4532"/></svg></span>`,
  back: `<span class="ui-ico ico-sm" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M14.8 5.2L8 12L14.8 18.8" stroke="#4a382b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`,
  check: `<span class="ui-ico ico-sm" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4.8 12.6L9.8 17.6L19.2 6.8" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`,
  checkTiny: `<svg class="sell-check-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.4L6.6 11.8L12.8 4.6" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  swap: `<span class="ui-ico ico-swap" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10.2" fill="#f3fdf9" stroke="#226854" stroke-width="1.8"/><path d="M6.4 9.2H13.2V6.8L17.9 10L13.2 13.2V10.8H6.4V9.2Z" fill="#1e624f"/><path d="M17.6 14.8H10.8V17.2L6.1 14L10.8 10.8V13.2H17.6V14.8Z" fill="#2c8d71"/></svg></span>`,
  lockSand: `<span class="ui-ico ico-xs" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10.5" width="14" height="10.2" rx="2.6" fill="#f7f1e5" stroke="#7d6e59" stroke-width="2.2"/><path d="M8.4 10.5V7.6A3.6 3.6 0 0 1 15.6 7.6V10.5" stroke="#7d6e59" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="1.4" fill="#7d6e59"/></svg></span>`,
  lockMuted: `<span class="ui-ico ico-xs" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10.5" width="14" height="10.2" rx="2.6" fill="#edf2f1" stroke="#5d6e6a" stroke-width="2.2"/><path d="M8.4 10.5V7.6A3.6 3.6 0 0 1 15.6 7.6V10.5" stroke="#5d6e6a" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="1.4" fill="#5d6e6a"/></svg></span>`,
  lockHero: `<span class="loc-lock-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="5.2" y="10.4" width="13.6" height="10.2" rx="2.6" fill="#fffdf6" stroke="#42504d" stroke-width="2"/><path d="M8.5 10.4V7.7A3.5 3.5 0 0 1 15.5 7.7V10.4" stroke="#fffdf6" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="15.3" r="1.5" fill="#42504d"/></svg></span>`,
  lockWarm: `<span class="ui-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="5.2" y="10.4" width="13.6" height="10.2" rx="2.6" fill="#f7eedc" stroke="#7d6a51" stroke-width="2.1"/><path d="M8.5 10.4V7.7A3.5 3.5 0 0 1 15.5 7.7V10.4" stroke="#7d6a51" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="15.3" r="1.4" fill="#7d6a51"/></svg></span>`,
  bookMini: `<span class="ui-ico ico-xs" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M3.5 5.6C3.5 4.6 4.3 3.9 5.3 3.9H10.5C11.3 3.9 12 4.5 12 5.4V19.2C11.2 18.6 10.2 18.3 9.2 18.3H5.1C4.2 18.3 3.5 17.6 3.5 16.7V5.6Z" fill="#fffdf7" stroke="#59350b" stroke-width="2" stroke-linejoin="round"/><path d="M20.5 5.6C20.5 4.6 19.7 3.9 18.7 3.9H13.5C12.7 3.9 12 4.5 12 5.4V19.2C12.8 18.6 13.8 18.3 14.8 18.3H18.9C19.8 18.3 20.5 17.6 20.5 16.7V5.6Z" fill="#faeed4" stroke="#59350b" stroke-width="2" stroke-linejoin="round"/></svg></span>`,
  undo: `<span class="ui-ico ico-xs" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M9 7L4.2 11.4L9 15.8" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 11.4H14.5C17.4 11.4 19.5 13.4 19.5 16C19.5 18.2 17.9 19.8 15.6 19.8H12.5" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/></svg></span>`,
  binWhite: `<span class="ui-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 7H19M9 7V5.2C9 4.5 9.5 4 10.2 4H13.8C14.5 4 15 4.5 15 5.2V7M7 7L8 19C8.1 19.8 8.7 20.4 9.5 20.4H14.5C15.3 20.4 15.9 19.8 16 19L17 7" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.2 10.8V16.2M13.8 10.8V16.2" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/></svg></span>`,
  plusWhite: `<svg class="ribbon-plus-svg" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 2.2V9.8M2.2 6H9.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  rotate: `<svg class="rotate-btn-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12A7 7 0 1 1 16.9 7L19 9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 4.5V9H14.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  evSparkle: `<span class="ev-badge-ico" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M8 1.4L9.7 6.1L14.6 8L9.7 9.9L8 14.6L6.3 9.9L1.4 8L6.3 6.1L8 1.4Z" fill="#b85d08" stroke="#4d2804" stroke-width="1.25" stroke-linejoin="round"/></svg></span>`,
  evFlame: `<span class="ev-badge-ico" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M8.4 1.6C8.8 4.1 11.4 5.5 11.8 8.4C12.2 11.2 10.3 13.8 7.8 14C5.2 14.2 3.5 12 3.8 9.2C4 7.4 5.2 6.2 5.8 5.2C6 6.4 6.7 7 7.1 7C6.6 5.1 7.2 3.1 8.4 1.6Z" fill="#ffe694" stroke="#6b1d0a" stroke-width="1.25" stroke-linejoin="round"/></svg></span>`,
  evCrown: `<span class="ev-badge-ico" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M2.2 11.8L1.6 5.2L5.2 7.8L8 3.2L10.8 7.8L14.4 5.2L13.8 11.8H2.2Z" fill="#d97006" stroke="#452203" stroke-width="1.25" stroke-linejoin="round"/><path d="M2.8 13.4H13.2" stroke="#452203" stroke-width="1.35" stroke-linecap="round"/></svg></span>`,
  boostUp: `<span class="ev-up-ico" aria-hidden="true"><svg viewBox="0 0 14 14" fill="none"><path d="M7 1.8L11.6 6.8H8.6V12.2H5.4V6.8H2.4L7 1.8Z" fill="currentColor" stroke="currentColor" stroke-width="0.9" stroke-linejoin="round"/></svg></span>`,
  boostUpDouble: `<span class="ev-up-ico is-double" aria-hidden="true"><svg viewBox="0 0 18 14" fill="none"><path d="M5.1 2.1L8.7 6.5H6.5V11.9H3.7V6.5H1.5L5.1 2.1Z" fill="currentColor" stroke="currentColor" stroke-width="0.7" stroke-linejoin="round"/><path d="M12.9 2.1L16.5 6.5H14.3V11.9H11.5V6.5H9.3L12.9 2.1Z" fill="currentColor" stroke="currentColor" stroke-width="0.7" stroke-linejoin="round"/></svg></span>`,
  trendUp: `<span class="trend-ico" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none"><path d="M6 2.1L10.4 9.6C10.6 10 10.3 10.5 9.8 10.5H2.2C1.7 10.5 1.4 10 1.6 9.6L6 2.1Z" fill="currentColor"/></svg></span>`,
  trendDown: `<span class="trend-ico" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none"><path d="M6 9.9L1.6 2.4C1.4 2 1.7 1.5 2.2 1.5H9.8C10.3 1.5 10.6 2 10.4 2.4L6 9.9Z" fill="currentColor"/></svg></span>`,
  arrowRight: `<span class="inline-arrow-ico" aria-hidden="true"><svg viewBox="0 0 14 14" fill="none"><path d="M1.8 5.4H7.6V2.6L12.4 7L7.6 11.4V8.6H1.8V5.4Z" fill="currentColor"/></svg></span>`,
  rareStar: `<span class="comp-rare-star" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M8 1.4L9.8 6L14.6 8L9.8 10L8 14.6L6.2 10L1.4 8L6.2 6L8 1.4Z" fill="#f5b324" stroke="#8a4c06" stroke-width="1.2" stroke-linejoin="round"/></svg></span>`,
  skyStar: `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.2L9.7 6.3L14.8 8L9.7 9.7L8 14.8L6.3 9.7L1.2 8L6.3 6.3L8 1.2Z" fill="#fff6c4"/></svg>`,
  ticketStar: `<span class="ticket-star-ico" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M8 1.5L9.9 5.6L14.4 6.2L11.1 9.3L12 13.8L8 11.6L4 13.8L4.9 9.3L1.6 6.2L6.1 5.6L8 1.5Z" fill="#ffe169" stroke="#8c4e08" stroke-width="1.15" stroke-linejoin="round"/></svg></span>`,
};

function renderHudMoneyHtml(val) {
  return `${HUD_COIN_SVG}<span class="hud-money-val">¥${formatHudMoney(val)}</span>`;
}

const MENU_LINES_SVG_ICON = `
  <svg width="18" height="18" viewBox="0 0 22 22" fill="none" aria-hidden="true" style="display:block;">
    <line x1="3.8" y1="5.6" x2="18.2" y2="5.6" stroke="#4c331b" stroke-width="2.7" stroke-linecap="round"/>
    <line x1="3.8" y1="11" x2="18.2" y2="11" stroke="#4c331b" stroke-width="2.7" stroke-linecap="round"/>
    <line x1="3.8" y1="16.4" x2="18.2" y2="16.4" stroke="#4c331b" stroke-width="2.7" stroke-linecap="round"/>
  </svg>
`;

const HANDBOOK_SVG_ICON = `
  <svg width="19" height="19" viewBox="0 0 22 22" aria-hidden="true" style="display:block;">
    <path d="M3 5.2C3 4.2 3.8 3.5 4.8 3.5H9.6C10.4 3.5 11 4.1 11 4.9V18.2C10.3 17.7 9.4 17.4 8.5 17.4H4.6C3.7 17.4 3 16.7 3 15.8V5.2Z" fill="#fffdf7" stroke="#4a3420" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M19 5.2C19 4.2 18.2 3.5 17.2 3.5H12.4C11.6 3.5 11 4.1 11 4.9V18.2C11.7 17.7 12.6 17.4 13.5 17.4H17.4C18.3 17.4 19 16.7 19 15.8V5.2Z" fill="#faeed4" stroke="#4a3420" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M14.2 3.6H16.6V10.4L15.4 9.3L14.2 10.4V3.6Z" fill="#ea5f3c" stroke="#4a3420" stroke-width="1.2" stroke-linejoin="round"/>
    <line x1="5.3" y1="7.4" x2="8.9" y2="7.4" stroke="#b3956b" stroke-width="1.4" stroke-linecap="round"/>
    <line x1="5.3" y1="10.4" x2="8.9" y2="10.4" stroke="#b3956b" stroke-width="1.4" stroke-linecap="round"/>
    <line x1="5.3" y1="13.4" x2="8.2" y2="13.4" stroke="#b3956b" stroke-width="1.4" stroke-linecap="round"/>
  </svg>
`;

function renderHandbookBtnHtml(btnId) {
  const hasClaim = hasClaimableCompendiumSet();
  return `
    <button class="pill-btn pill-handbook" id="${btnId}" title="图鉴、荣誉与设置">
      ${MENU_LINES_SVG_ICON}
      ${hasClaim ? '<span class="red-dot"></span>' : ''}
    </button>
  `;
}

function renderLevelPillHtml(btnId) {
  const lp = getLevelProgress(state);
  const upgReady = hasPurchasableUpgradeItem();
  return `
    <button class="pill-btn pill-level ${upgReady ? 'is-upg-ready' : ''}" id="${btnId}" title="成长升级（Lv.${lp.level} · ${lp.title}）">
      ${HUD_BOLT_SVG}
      <span class="pill-lv-text">升级</span>
      ${upgReady ? '<span class="red-dot"></span>' : ''}
    </button>
  `;
}

let activeCelebrationTimer = null;
let activeCelebrationEvent = null;
let activeCelebrationShownAt = 0;

function pauseCelebrationBanner(requeueIfBrief = true) {
  const prev = stageWrapper.querySelector('.celebration-float-banner');
  if (prev) prev.remove();
  if (activeCelebrationTimer) {
    clearTimeout(activeCelebrationTimer);
    activeCelebrationTimer = null;
  }
  if (requeueIfBrief && activeCelebrationEvent && Date.now() - activeCelebrationShownAt < 1200) {
    if (!Array.isArray(state.pendingCelebrations)) state.pendingCelebrations = [];
    state.pendingCelebrations.unshift(activeCelebrationEvent);
    saveState();
  }
  activeCelebrationEvent = null;
  stageWrapper.classList.remove('has-celebration-banner');
}

function flushCelebrations() {
  if (ui.modal) return;
  if (!Array.isArray(state.pendingCelebrations) || state.pendingCelebrations.length === 0) return;
  if (activeCelebrationTimer) return;

  const showNext = () => {
    const prev = stageWrapper.querySelector('.celebration-float-banner');
    if (prev) prev.remove();
    if (ui.modal || !state.pendingCelebrations || state.pendingCelebrations.length === 0) {
      activeCelebrationTimer = null;
      activeCelebrationEvent = null;
      stageWrapper.classList.remove('has-celebration-banner');
      saveState();
      return;
    }
    stageWrapper.classList.add('has-celebration-banner');
    const ev = state.pendingCelebrations.shift();
    if (ev.kind === 'villaMilestone') {
      activeCelebrationTimer = null;
      activeCelebrationEvent = null;
      stageWrapper.classList.remove('has-celebration-banner');
      if (!state.stats) state.stats = createDefaultStats();
      if (!state.stats.villaMilestoneShown) {
        state.stats.villaMilestoneShown = true;
        saveState();
        ui.modal = { type: 'villaMilestone' };
        playSfx('fanfare_car');
        render();
        return;
      }
      saveState();
      showNext();
      return;
    }
    activeCelebrationEvent = ev;
    activeCelebrationShownAt = Date.now();
    saveState();

    let icon = SB_ICONS.medal;
    let title = '';
    let sub = '';
    if (ev.kind === 'level') {
      icon = SB_ICONS.bolt;
      title = `升至 Lv.${ev.level}`;
      const sitePart = ev.unlockedSites?.length ? `解锁【${ev.unlockedSites.join('、')}】` : '';
      const vehPart = ev.unlockedVehicles?.length ? `可购【${ev.unlockedVehicles.join('、')}】` : '';
      sub = [sitePart, vehPart].filter(Boolean).join(' · ') || '全部 10 站地图已解锁';
      playSfx('fanfare_car');
    } else if (ev.kind === 'wealth') {
      icon = ev.titleDef.badge || HUD_COIN_SVG;
      title = `解锁头衔 · ${ev.titleDef.title}`;
      sub = `累计入账突破 ¥${formatCompactMoney(ev.titleDef.target)}`;
      playSfx('jackpot');
    } else if (ev.kind === 'achievement') {
      icon = ev.ach.icon || SB_ICONS.medal;
      title = `达成成就 · ${ev.ach.title}`;
      sub = ev.ach.desc;
      playSfx('jackpot');
    }
    const moreLeft = state.pendingCelebrations.length;
    const morePillHtml =
      moreLeft > 0
        ? `<span class="celebration-more-pill">+${moreLeft} 项${SB_ICONS.chevronRight}</span>`
        : '';

    const banner = document.createElement('div');
    banner.className = 'celebration-float-banner';
    banner.innerHTML = `
      <div class="celebration-banner-icon">${icon}</div>
      <div class="celebration-banner-body">
        <div class="celebration-banner-title">${title}</div>
        <div class="celebration-banner-sub">${sub}</div>
      </div>
      ${morePillHtml}
    `;
    banner.onclick = () => {
      if (activeCelebrationTimer) clearTimeout(activeCelebrationTimer);
      activeCelebrationTimer = null;
      activeCelebrationEvent = null;
      banner.remove();
      showNext();
    };
    stageWrapper.appendChild(banner);

    const waitMs = state.pendingCelebrations.length > 0 ? 2200 : 3100;
    activeCelebrationTimer = setTimeout(() => {
      activeCelebrationTimer = null;
      activeCelebrationEvent = null;
      if (banner.parentNode) banner.remove();
      showNext();
    }, waitMs);
  };

  showNext();
}

// ============================================================================
// Game Juice & Locked-Camera Courtyard Celestial Arc Helpers
// ============================================================================
const CELESTIAL_ARC_CX = 210;
const CELESTIAL_ARC_CY = 294;
const CELESTIAL_ARC_R = 230;
// Left-to-Right forward celestial progression (左升右落):
// Moon glides from upper-center-left (-6°) down behind right trees (+41°);
// Sun rises from behind left cottage roof (-36°) across zenith to upper-right morning sky (+16°)!
const EVENING_MOON_REST_DEG = -6;
const RIGHT_MOON_SET_DEG = 41;
const LEFT_SUN_RISE_DEG = -36;
const MORNING_SUN_REST_DEG = 16;

function celestialArcPos(deg) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: CELESTIAL_ARC_CX + CELESTIAL_ARC_R * Math.sin(rad),
    y: CELESTIAL_ARC_CY - CELESTIAL_ARC_R * Math.cos(rad),
  };
}

function getMorningSunSvg() {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315]
    .map(
      (a) =>
        `<line x1="20" y1="3.4" x2="20" y2="6.2" stroke="#ffe588" stroke-width="2.1" stroke-linecap="round" opacity="0.72" transform="rotate(${a} 20 20)" />`
    )
    .join('');
  return `
    <div class="celestial-sun-halo"></div>
    <svg width="40" height="40" viewBox="0 0 40 40" style="position:relative;z-index:2;filter:drop-shadow(0 0 8px rgba(255,204,76,0.58));">
      <defs>
        <radialGradient id="sunDiskGrad" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stop-color="#fffdf0" />
          <stop offset="56%" stop-color="#ffdf75" />
          <stop offset="100%" stop-color="#f5a63b" />
        </radialGradient>
      </defs>
      ${rays}
      <circle cx="20" cy="20" r="10.8" fill="url(#sunDiskGrad)" stroke="rgba(218,136,42,0.5)" stroke-width="1" />
    </svg>
  `;
}

function getEveningMoonSvg() {
  return `
    <div class="celestial-moon-halo"></div>
    <svg width="36" height="36" viewBox="0 0 36 36" style="position:relative;z-index:2;filter:drop-shadow(0 0 7px rgba(255,238,162,0.62));">
      <defs>
        <linearGradient id="moonCresGrad" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stop-color="#fffce4" />
          <stop offset="100%" stop-color="#f7da7c" />
        </linearGradient>
      </defs>
      <path
        d="M 21.8 5.2 A 12.6 12.6 0 1 1 6.4 23.6 A 10.1 10.1 0 1 0 21.8 5.2 Z"
        fill="url(#moonCresGrad)"
        stroke="rgba(215,172,78,0.52)"
        stroke-width="0.9"
        stroke-linejoin="round"
      />
    </svg>
  `;
}

function mountCourtyardCelestialSky(layer, isEvening) {
  layer.classList.add('is-courtyard-layer');
  layer.style.backgroundImage = `url('assets/bg_home.jpg${ASSET_VER}'), linear-gradient(180deg, #84D6FB 0%, #84D6FB calc(var(--sky-pad) + 180px), #E6F7F1 calc(var(--sky-pad) + 420px), #E6F7F1 100%)`;

  const eveningOverlay = document.createElement('div');
  eveningOverlay.className = 'home-evening-bg-overlay';
  eveningOverlay.style.backgroundImage = `url('assets/bg_home_evening.jpg${ASSET_VER}'), linear-gradient(180deg, #8D96D0 0%, #8D96D0 calc(var(--sky-pad) + 180px), #E7F8F2 calc(var(--sky-pad) + 420px), #E7F8F2 100%)`;
  eveningOverlay.style.opacity = isEvening ? '1' : '0';
  layer.appendChild(eveningOverlay);

  const nightWash = document.createElement('div');
  nightWash.className = 'courtyard-night-wash';
  layer.appendChild(nightWash);

  const skyStage = document.createElement('div');
  skyStage.className = 'courtyard-celestial-stage';

  const pWest = celestialArcPos(-36);
  const pEast = celestialArcPos(38);
  const moonInit = celestialArcPos(isEvening ? EVENING_MOON_REST_DEG : RIGHT_MOON_SET_DEG);
  const sunInit = celestialArcPos(isEvening ? LEFT_SUN_RISE_DEG : MORNING_SUN_REST_DEG);

  skyStage.innerHTML = `
    <div class="eastern-dawn-glow"></div>
    <svg class="celestial-arc-svg" viewBox="0 0 414 208.15" preserveAspectRatio="none">
      <defs>
        <linearGradient id="celestialArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#fff3b8" stop-opacity="0" />
          <stop offset="22%" stop-color="#fff3b8" stop-opacity="0.72" />
          <stop offset="78%" stop-color="#ffd97d" stop-opacity="0.78" />
          <stop offset="100%" stop-color="#ffd97d" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M ${pWest.x.toFixed(1)} ${pWest.y.toFixed(1)} A ${CELESTIAL_ARC_R} ${CELESTIAL_ARC_R} 0 0 1 ${pEast.x.toFixed(1)} ${pEast.y.toFixed(1)}"
        fill="none"
        stroke="url(#celestialArcGrad)"
        stroke-width="1.6"
        stroke-dasharray="4 5"
        stroke-linecap="round"
      />
    </svg>
    <div class="celestial-stars-group" style="opacity:${isEvening ? '0.88' : '0'};">
      <span class="evening-star-dot" style="left:198px;top:52px;width:11px;height:11px;animation-delay:0s;">${UI_ICONS.skyStar}</span>
      <span class="evening-star-dot" style="left:314px;top:40px;width:9.5px;height:9.5px;animation-delay:0.8s;">${UI_ICONS.skyStar}</span>
      <span class="evening-star-dot" style="left:146px;top:66px;width:9px;height:9px;animation-delay:1.5s;">${UI_ICONS.skyStar}</span>
      <span class="evening-star-dot" style="left:242px;top:42px;width:8.5px;height:8.5px;animation-delay:2.1s;">${UI_ICONS.skyStar}</span>
    </div>
    <div
      class="celestial-body-wrap celestial-moon-wrap"
      style="transform:translate3d(${moonInit.x.toFixed(2)}px, ${moonInit.y.toFixed(2)}px, 0);opacity:${isEvening ? '1' : '0'};"
    >
      ${getEveningMoonSvg()}
    </div>
    <div
      class="celestial-body-wrap celestial-sun-wrap"
      style="transform:translate3d(${sunInit.x.toFixed(2)}px, ${sunInit.y.toFixed(2)}px, 0);opacity:${isEvening ? '0' : '1'};"
    >
      ${getMorningSunSvg()}
    </div>
  `;
  layer.appendChild(skyStage);
}

function shakeElement(el) {
  playSfx('error');
  if (!el) return;
  el.classList.remove('anim-shake');
  void el.offsetWidth;
  el.classList.add('anim-shake');
  setTimeout(() => el.classList.remove('anim-shake'), 320);
}

function clientPointToStageCoords(clientX, clientY) {
  const sr = stageWrapper.getBoundingClientRect();
  const scale = sr.width / 414 || 1;
  return {
    x: (clientX - sr.left) / scale,
    y: (clientY - sr.top) / scale,
  };
}

let moneyRollRaf = null;
let activeDayTransitionAbort = null;
let activeDigFinishTimer = null;
let lastUpgradePurchaseAt = 0;
let lastModalClosedAt = 0;
let lastModalOpenedAt = 0;
let ghostClickShieldUntil = 0;

// Swallows ONLY the trailing synthetic touch/pointer `click` of a gesture already handled on `pointerup`
// (e.g. screen transition Home -> Map, opening/closing modals, or spawning corner controls).
// Disarmed immediately on the next real `pointerdown` so rapid intentional taps are NEVER blocked!
function armGhostClickShield(ms = 380) {
  ghostClickShieldUntil = Math.max(ghostClickShieldUntil, performance.now() + ms);
}
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isPrimary !== false) {
        ghostClickShieldUntil = 0;
      }
    },
    true
  );
  window.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted) return;
      if (ghostClickShieldUntil > 0 && performance.now() < ghostClickShieldUntil) {
        ghostClickShieldUntil = 0;
        e.stopImmediatePropagation();
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true
  );
}

function isPostModalClickThrough() {
  return performance.now() - lastModalClosedAt < 280;
}

function guardUpgradeDoubleTap() {
  const now = performance.now();
  if (now - lastUpgradePurchaseAt < 300) return false;
  lastUpgradePurchaseAt = now;
  return true;
}

function cancelTransientAnimations() {
  if (moneyRollRaf) {
    cancelAnimationFrame(moneyRollRaf);
    moneyRollRaf = null;
  }
  if (activeDayTransitionAbort) {
    activeDayTransitionAbort();
    activeDayTransitionAbort = null;
  }
  if (activeDigFinishTimer) {
    clearTimeout(activeDigFinishTimer);
    activeDigFinishTimer = null;
  }
  if (activePolyDragAbort) {
    activePolyDragAbort();
    activePolyDragAbort = null;
  }
  if (activeHomeDragAbort) {
    activeHomeDragAbort();
    activeHomeDragAbort = null;
  }
  stageWrapper?.querySelectorAll('.return-fly-icon').forEach((el) => el.remove());
}
function triggerCoinGainJuice(gainAmount, oldMoney, newMoney, sourceStagePoints = []) {
  if (gainAmount <= 0) return;
  playSfx('cash_cascade');

  const hudPill = document.getElementById('hud-money-pill');
  let coinTargetX = 185;
  let coinTargetY = 26;
  let pillRightX = 215;
  let pillCenterX = 185;
  let pillBottomY = 44;
  if (hudPill) {
    const pr = hudPill.getBoundingClientRect();
    const coinPt = clientPointToStageCoords(pr.left + Math.min(18, pr.width * 0.25), pr.top + pr.height / 2);
    const rightPt = clientPointToStageCoords(pr.right, pr.top + pr.height / 2);
    const centerPt = clientPointToStageCoords(pr.left + pr.width / 2, pr.bottom);
    coinTargetX = coinPt.x;
    coinTargetY = coinPt.y;
    pillRightX = rightPt.x;
    pillCenterX = centerPt.x;
    pillBottomY = centerPt.y;
  }

  const origins =
    sourceStagePoints.length > 0
      ? sourceStagePoints
      : [{ x: 207, y: 455 }];

  const coinCount = Math.min(12, Math.max(6, origins.length * 2 + 4));
  for (let i = 0; i < coinCount; i++) {
    const orig = origins[i % origins.length];
    const coin = document.createElement('div');
    coin.className = 'flying-coin-token';
    coin.textContent = '¥';
    const sx = orig.x + (Math.random() - 0.5) * 28;
    const sy = orig.y + (Math.random() - 0.5) * 20;
    coin.style.left = `${sx - 9.5}px`;
    coin.style.top = `${sy - 9.5}px`;
    stageWrapper.appendChild(coin);

    const midX = (sx + coinTargetX) / 2 + (Math.random() - 0.5) * 62;
    const midY = Math.min(sy, coinTargetY) - 22 - Math.random() * 28;
    const dur = 340 + i * 24;
    if (coin.animate) {
      const anim = coin.animate(
        [
          { transform: 'translate(0, 0) scale(0.68)', opacity: 0.92 },
          { transform: `translate(${midX - sx}px, ${midY - sy}px) scale(1.06)`, opacity: 1, offset: 0.48 },
          { transform: `translate(${coinTargetX - sx}px, ${coinTargetY - sy}px) scale(0.55)`, opacity: 0.35 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.22, 0.86, 0.38, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => {
        coin.remove();
        const livePill = document.getElementById('hud-money-pill');
        if (livePill && i % 3 === 0) {
          livePill.classList.remove('pill-impact-pop');
          void livePill.offsetWidth;
          livePill.classList.add('pill-impact-pop');
        }
      };
    } else {
      setTimeout(() => coin.remove(), dur);
    }
  }

  // Crisp floating golden +¥XXX typography tucked right beside the money pill (no bulky capsule!)
  stageWrapper.querySelectorAll('.floating-gain-pop').forEach((el) => el.remove());
  const pop = document.createElement('div');
  const popText = `+¥${gainAmount.toFixed(1)}`;
  pop.textContent = popText;
  const estPopW = popText.length * 10.5 + 8;
  if (hudPill && pillRightX + 7 + estPopW <= 406) {
    pop.className = 'floating-gain-pop';
    pop.style.left = `${pillRightX + 7}px`;
    pop.style.top = `${coinTargetY - 9}px`;
  } else if (hudPill) {
    pop.className = 'floating-gain-pop is-centered';
    pop.style.left = `${Math.min(358, Math.max(56, pillCenterX))}px`;
    pop.style.top = `${pillBottomY + 5}px`;
  } else {
    const anchor = origins[0] || { x: 207, y: 120 };
    pop.className = 'floating-gain-pop is-centered';
    pop.style.left = `${Math.min(350, Math.max(64, anchor.x))}px`;
    pop.style.top = `${Math.max(58 + getStageMetrics().skyPad, anchor.y - 28)}px`;
  }
  stageWrapper.appendChild(pop);
  setTimeout(() => pop.remove(), 960);

  // Rolling odometer counter on #hud-money-pill
  if (moneyRollRaf) cancelAnimationFrame(moneyRollRaf);
  const tStart = performance.now();
  const rollDur = 430;
  const stepRoll = (now) => {
    const p = Math.min(1, (now - tStart) / rollDur);
    const eased = 1 - Math.pow(1 - p, 3);
    const val = oldMoney + (newMoney - oldMoney) * eased;
    const livePill = document.getElementById('hud-money-pill');
    if (livePill) {
      const valEl = livePill.querySelector('.hud-money-val');
      if (valEl) valEl.textContent = `¥${formatHudMoney(p >= 1 ? state.money : val)}`;
      else livePill.innerHTML = renderHudMoneyHtml(p >= 1 ? state.money : val);
    }
    if (p < 1) {
      moneyRollRaf = requestAnimationFrame(stepRoll);
    } else {
      moneyRollRaf = null;
    }
  };
  moneyRollRaf = requestAnimationFrame(stepRoll);
}

function triggerReturnHomeWithJuice() {
  if (state.phase !== 'outing') return;
  const sprites = state.bagItems
    .slice(0, 6)
    .map((b) => ITEMS[b.itemId]?.spriteFlat)
    .filter(Boolean);

  settleReturnHome(state);
  render();
  flushCelebrations();
  playSfx('home_arrive');

  const whRibbon = document.getElementById('home-warehouse-ribbon');
  const whBoxIcon = whRibbon?.querySelector('.ui-ico');
  let tx = 26;
  let ty = 374;
  if (whBoxIcon) {
    const ir = whBoxIcon.getBoundingClientRect();
    const pt = clientPointToStageCoords(ir.left + ir.width / 2, ir.top + ir.height / 2);
    tx = pt.x;
    ty = pt.y;
  } else if (whRibbon) {
    const rr = whRibbon.getBoundingClientRect();
    const pt = clientPointToStageCoords(rr.left + 10, rr.top + rr.height / 2);
    tx = pt.x;
    ty = pt.y;
  }

  sprites.forEach((src, idx) => {
    const ic = document.createElement('img');
    ic.draggable = false;
    ic.className = 'return-fly-icon';
    ic.src = src;
    const sx = 224 + (idx - sprites.length / 2) * 14;
    const sy = 242 + getStageMetrics().skyPad;
    ic.style.left = `${sx - 17}px`;
    ic.style.top = `${sy - 17}px`;
    stageWrapper.appendChild(ic);

    const delay = idx * 46;
    if (ic.animate) {
      const anim = ic.animate(
        [
          { transform: 'translate(0, 0) scale(0.5)', opacity: 0 },
          { transform: `translate(${(tx - sx) * 0.4 - 16}px, -34px) scale(1.04)`, opacity: 1, offset: 0.36 },
          { transform: `translate(${tx - sx}px, ${ty - sy}px) scale(0.32)`, opacity: 0 },
        ],
        { duration: 360, delay, easing: 'cubic-bezier(0.22, 0.88, 0.38, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => {
        ic.remove();
        const liveRib = document.getElementById('home-warehouse-ribbon');
        if (liveRib) {
          liveRib.classList.remove('pill-impact-pop');
          void liveRib.offsetWidth;
          liveRib.classList.add('pill-impact-pop');
        }
      };
    } else {
      setTimeout(() => ic.remove(), 420 + delay);
    }
  });
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothStep01(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function easeInOutSine(t) {
  const c = clamp01(t);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function triggerSleepDayTransition() {
  if (ui.isDayTransitioning) return;

  const layer = appRoot.querySelector('.screen-layer');
  const eveningOverlay = layer?.querySelector('.home-evening-bg-overlay');
  const nightWash = layer?.querySelector('.courtyard-night-wash');
  const arcSvg = layer?.querySelector('.celestial-arc-svg');
  const dawnGlow = layer?.querySelector('.eastern-dawn-glow');
  const starsGroup = layer?.querySelector('.celestial-stars-group');
  const moonWrap = layer?.querySelector('.celestial-moon-wrap');
  const sunWrap = layer?.querySelector('.celestial-sun-wrap');
  const npcWrap = layer?.querySelector('.npc-buyer-wrap');
  const ctaBtn = layer?.querySelector('.bottom-cta-wrap .btn-primary-cta');
  const dayPill = document.getElementById('hud-day-pill');

  if (!layer || !eveningOverlay || !moonWrap || !sunWrap) {
    advanceToNextDay(state);
    saveState();
    render();
    return;
  }

  ui.isDayTransitioning = true;
  ui.homeInspectUid = null;
  layer.querySelectorAll('.stage-floating-tooltip').forEach((t) => t.remove());
  const nextDayNum = state.day + 1;
  const willResetBuyer = state.buyerVisitedToday || state.day >= state.nextBuyerDay;
  const buyerComingNextMorning = !willResetBuyer && state.nextBuyerDay <= nextDayNum;

  playSfx('dawn_breeze');

  if (ctaBtn) {
    ctaBtn.disabled = true;
    ctaBtn.style.transition = 'opacity 0.25s ease';
    ctaBtn.innerHTML = `${UI_ICONS.moon}<span>进入下一天…</span>`;
  }
  if (npcWrap) {
    npcWrap.style.transition = 'opacity 0.42s ease';
    npcWrap.style.opacity = '0';
  }

  const tapCatcher = document.createElement('div');
  tapCatcher.className = 'day-transition-tap-catcher';
  tapCatcher.title = '点击可快速完成破晓';
  stageWrapper.appendChild(tapCatcher);

  const DURATION = 2150;
  const t0 = performance.now();
  let rafId = null;
  let dawnAnnounced = false;
  let completed = false;

  const finalizeMorning = () => {
    if (completed) return;
    completed = true;
    activeDayTransitionAbort = null;
    if (rafId) cancelAnimationFrame(rafId);
    if (tapCatcher.parentNode) tapCatcher.remove();
    ui.isDayTransitioning = false;
    advanceToNextDay(state);
    saveState();
    render();
  };

  activeDayTransitionAbort = () => {
    completed = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (tapCatcher.parentNode) tapCatcher.remove();
    ui.isDayTransitioning = false;
  };

  tapCatcher.onclick = (ev) => {
    ev.stopPropagation();
    lastModalClosedAt = performance.now();
    finalizeMorning();
  };

  const step = (now) => {
    if (completed) return;
    const p = clamp01((now - t0) / DURATION);

    // 1. Moon glides smoothly left-to-right (-6° -> +41° behind eastern trees)
    const uMoon = easeInOutSine(p / 0.64);
    const moonDeg = EVENING_MOON_REST_DEG + (RIGHT_MOON_SET_DEG - EVENING_MOON_REST_DEG) * uMoon;
    const mPos = celestialArcPos(moonDeg);
    moonWrap.style.transform = `translate3d(${mPos.x.toFixed(2)}px, ${mPos.y.toFixed(2)}px, 0)`;
    moonWrap.style.opacity = p < 0.56 ? '1' : `${(1 - clamp01((p - 0.56) / 0.12)).toFixed(3)}`;

    // 2. Sun rises smoothly left-to-right from behind left cottage roof (-36° -> +16° morning sky)
    if (p < 0.35) {
      sunWrap.style.opacity = '0';
    } else {
      const uSunRaw = clamp01((p - 0.35) / 0.65);
      const uSun = 1 - Math.pow(1 - easeInOutSine(uSunRaw), 1.35);
      const sunDeg = LEFT_SUN_RISE_DEG + (MORNING_SUN_REST_DEG - LEFT_SUN_RISE_DEG) * uSun;
      const sPos = celestialArcPos(sunDeg);
      sunWrap.style.transform = `translate3d(${sPos.x.toFixed(2)}px, ${sPos.y.toFixed(2)}px, 0)`;
      sunWrap.style.opacity = `${clamp01((p - 0.35) / 0.12).toFixed(3)}`;
    }

    // 3. Courtyard Night Wash & Seamless Evening -> Morning Crossfade (Zero flash!)
    let nightAlpha = 0;
    if (p < 0.28) nightAlpha = smoothStep01(p / 0.28);
    else if (p < 0.44) nightAlpha = 1;
    else nightAlpha = 1 - smoothStep01((p - 0.44) / 0.44);
    if (nightWash) nightWash.style.opacity = nightAlpha.toFixed(3);

    const eveAlpha = p < 0.40 ? 1 : 1 - smoothStep01((p - 0.40) / 0.52);
    eveningOverlay.style.opacity = eveAlpha.toFixed(3);
    if (eveAlpha < 0.45 && document.body.classList.contains('is-evening-home')) {
      document.body.classList.remove('is-evening-home');
      lastSystemBarToneKey = '';
      if (window.TrashKingNative?.setSystemBarStyle) {
        try {
          window.TrashKingNative.setSystemBarStyle(true, true);
        } catch (_) {}
      }
    }

    // 4. Warm Apricot-Gold Eastern Dawn Horizon Glow
    if (dawnGlow) {
      let glowA = 0;
      if (p >= 0.32 && p < 0.58) glowA = smoothStep01((p - 0.32) / 0.26) * 0.92;
      else if (p >= 0.58) glowA = (1 - smoothStep01((p - 0.58) / 0.40)) * 0.92;
      dawnGlow.style.opacity = glowA.toFixed(3);
    }

    // 5. Stars & Poetic Circular Arc Shimmer
    if (starsGroup) {
      const stA = p < 0.28 ? 0.88 + 0.12 * (p / 0.28) : p < 0.46 ? 1 : 1 - smoothStep01((p - 0.46) / 0.36);
      starsGroup.style.opacity = stA.toFixed(3);
    }
    if (arcSvg) {
      let arcA = 0;
      if (p < 0.24) arcA = smoothStep01(p / 0.24) * 0.34;
      else if (p < 0.72) arcA = 0.34;
      else arcA = (1 - smoothStep01((p - 0.72) / 0.26)) * 0.34;
      arcSvg.style.opacity = arcA.toFixed(3);
    }

    // 6. Gentle Dawn HUD Day Flip
    if (!dawnAnnounced && p >= 0.66) {
      dawnAnnounced = true;
      if (dayPill) {
        dayPill.innerHTML = renderHudDayHtml(nextDayNum);
        dayPill.classList.remove('pill-impact-pop');
        void dayPill.offsetWidth;
        dayPill.classList.add('pill-impact-pop');
      }
      if (ctaBtn) {
        ctaBtn.innerHTML = `${UI_ICONS.sun}<span>第 ${nextDayNum} 天 · 清晨</span>`;
      }
      if (buyerComingNextMorning) {
        playSfx('bike_bell');
      }
    }

    if (p < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      finalizeMorning();
    }
  };

  rafId = requestAnimationFrame(step);
}

function isRareHaulItem(itemId) {
  const d = ITEMS[itemId];
  return !!(d && (d.category === 'elec' || d.rareMetal || d.rareSpecialty));
}

function triggerInteractiveDig() {
  if (state.digsLeft <= 0 || ui.isDigging) return;
  dismissActiveCatPopover();
  if (activePolyDragAbort) {
    activePolyDragAbort();
    activePolyDragAbort = null;
  }

  const { spawned } = executeDig(state);
  saveState();
  if (!spawned.length) return;

  ui.isDigging = true;
  ui.digPhaseLabel = `${UI_ICONS.search}<span>翻找中…</span>`;
  ui.concealedSpawnUids = new Set(spawned.map((s) => s.uid));
  ui.selectedPolyUid = null;
  render();

  playSfx('dig_rustle');

  if (activeDigFinishTimer) {
    clearTimeout(activeDigFinishTimer);
    activeDigFinishTimer = null;
  }

  activeDigFinishTimer = setTimeout(() => {
    activeDigFinishTimer = null;
    if (!ui.isDigging || state.screen !== 'junkyard') return;
    ui.isDigging = false;
    ui.digPhaseLabel = '';
    ui.concealedSpawnUids.clear();
    ui.justSpawnedMeta = new Map();
    spawned.forEach((sp, idx) => {
      const def = ITEMS[sp.itemId];
      const firstTimeEver =
        isCompendiumCollectible(def) &&
        !state.compendiumUnlocked[sp.itemId] &&
        !ui.outingSeenNewItemIds.has(sp.itemId);
      if (firstTimeEver) {
        ui.outingSeenNewItemIds.add(sp.itemId);
      }
      ui.justSpawnedMeta.set(sp.uid, {
        idx,
        isNew: firstTimeEver,
      });
    });

    render();
    flushCelebrations();

    const hasRareOrHighBox = spawned.some((sp) => {
      const d = ITEMS[sp.itemId];
      return d && (d.category === 'elec' || d.rareSpecialty || d.rareMetal || (d.isMysteryBox && (d.mysteryTier || 1) >= 2));
    });
    if (hasRareOrHighBox) {
      playSfx('rare_land');
    } else {
      const firstDef = ITEMS[spawned[0]?.itemId];
      if (firstDef) playMaterialPlaceSfx(firstDef.category);
    }
  }, 360);
}

function hasClaimableCompendiumSet() {
  return COMPENDIUM_SETS.some(
    (s) => !state.compendiumClaimed[s.id] && s.itemIds.every((id) => !!state.compendiumUnlocked[id])
  );
}

function hasPurchasableUpgradeItem() {
  const isOuting = state.phase === 'outing';
  const nextCont = CONTAINERS.find((c) => c.tier === state.containerTier + 1 && c.playable);
  if (!isOuting) {
    if (nextCont) {
      const lvMet = (state.level || 1) >= (nextCont.reqLevel || 1);
      if (lvMet && state.money >= Math.max(0, nextCont.price - nextCont.tradeIn)) return true;
    }
    const nextWh = WAREHOUSE_TIERS.find((w) => w.level === state.warehouseTier + 1);
    if (nextWh && state.money >= nextWh.cost) return true;
  }
  for (const key of ['digs', 'luck', 'rapport']) {
    const lv = state.upgrades[key];
    const cfg = PASSIVE_UPGRADES[key];
    if (lv < cfg.maxLevel && state.money >= cfg.costs[lv]) return true;
  }
  return false;
}

function openUpgradeModal(focusTarget = null) {
  if (ui.isDayTransitioning || state.phase === 'outing') return;
  ui.vehiclesExpanded = false;
  ui.upgFocusTarget = focusTarget;
  scrollMemory.modal.upgrade = 0;
  ui.modal = { type: 'upgrade' };
  playSfx('click');
  render();
}

function openHandbookModal(defaultTab = 'compendium') {
  if (ui.isDayTransitioning) return;
  ui.handbookTab = defaultTab;
  ui.compInspectItemId = null;
  ui.compInspectLockedId = null;
  ui.catDiaryInspectId = null;
  clearAllCatTransientUi();
  ui.settingsConfirmReset = false;
  scrollMemory.modal['handbook:compendium'] = 0;
  scrollMemory.modal['handbook:honors'] = 0;
  scrollMemory.modal['handbook:settings'] = 0;
  ui.modal = { type: 'handbook' };
  playSfx('click');
  render();
}

function performResetGameState(toastText = '已重置进度，回到第 1 天') {
  cancelTransientAnimations();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SAVE_BAK_KEY);
    }
  } catch (_) {}
  state = createInitialState();
  saveState();
  pauseCelebrationBanner(false);
  stageWrapper.querySelectorAll('.day-transition-tap-catcher').forEach((el) => el.remove());
  ui.isDayTransitioning = false;
  ui.digPhaseLabel = '';
  ui.modal = null;
  ui.upgFocusTarget = null;
  ui.homeFilter = 'all';
  ui.homeInspectUid = null;
  ui.sellFilter = 'all';
  ui.sellInspectUid = null;
  ui.selectedOverflowUid = null;
  ui.selectedPolyUid = null;
  ui.sellSelectedUids.clear();
  ui.outingSeenNewItemIds.clear();
  ui.handbookTab = 'compendium';
  ui.vehiclesExpanded = false;
  ui.compToggledSets = {};
  ui.compInspectItemId = null;
  ui.compInspectLockedId = null;
  ui.catDiaryInspectId = null;
  clearAllCatTransientUi();
  ui.settingsConfirmReset = false;
  ui.wealthLadderExpanded = false;
  ui.isDigging = false;
  ui.concealedSpawnUids.clear();
  ui.justSpawnedMeta.clear();
  ui.justPlacedPolyUid = null;
  ui.justBagCaught = false;
  ui.justUpgradedKey = null;
  ui.justExpandedFromSlotIdx = null;
  scrollMemory.wh.home = 0;
  scrollMemory.wh.sell = 0;
  scrollMemory.map = 0;
  scrollMemory.modal = {};
  scrollMemory.overflowX = 0;
  lastUpgradePurchaseAt = 0;
  lastModalClosedAt = 0;
  playSfx('click');
  showToast(toastText);
  render();
}

// All 169 item names are already concise (2~6 chars), so Compendium cards directly display def.name as the single source of truth.
function formatMysteryBoxClue(itemId, fallback = '拆开盲盒') {
  const tiers = [];
  for (const t of [1, 2, 3]) {
    const p = MYSTERY_BOX_POOLS[t];
    if (p && (p.midIds.includes(itemId) || p.jackIds.includes(itemId) || p.superIds?.includes(itemId))) {
      tiers.push(t === 1 ? '初级' : t === 2 ? '中级' : '高级');
    }
  }
  return tiers.length ? `拆开${tiers.join(' / ')}盲盒` : fallback;
}

function getCompPlateName(def) {
  return def ? def.name : '';
}

// Strict UI-level unlocked-only single-event accessor:
// NEVER returns an event for a locked site (playerLv < loc.reqLevel), and returns at most 1 site!
function getActiveUnlockedEventEntry() {
  const playerLv = state.level || 1;
  if (!state.dailyEvents || typeof state.dailyEvents !== 'object') return null;
  for (const loc of LOCATIONS) {
    if (!loc.playable || playerLv < loc.reqLevel) continue;
    const ev = state.dailyEvents[loc.id];
    if (ev && ev.title && ev.effectLabel) {
      return { loc, ev };
    }
  }
  return null;
}

function stripLeadingEmoji(str) {
  return String(str || '').replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');
}

function getEventTierIconHtml(tier) {
  if (tier === 3) return UI_ICONS.evCrown;
  if (tier === 2) return UI_ICONS.evFlame;
  return UI_ICONS.evSparkle;
}

function getEventTierPlainLabel(tier) {
  if (tier === 3) return '罕见大潮';
  if (tier === 2) return '特殊事件';
  return '今日奇遇';
}

function getEventTierCornerLabel(tier) {
  return `${getEventTierIconHtml(tier)}<span>${getEventTierPlainLabel(tier)}</span>`;
}

function formatEventEffectHtml(label) {
  return String(label || '')
    .replace(/↑↑/g, UI_ICONS.boostUpDouble)
    .replace(/↑/g, UI_ICONS.boostUp);
}

function formatEventEffectPlain(label) {
  return String(label || '')
    .replace(/↑↑/g, '大幅提升')
    .replace(/↑/g, '提升');
}

function formatStarDecorHtml(label) {
  return String(label || '').replace(/\s*★\s*/g, UI_ICONS.ticketStar);
}

function formatPriceRangeText(range) {
  if (!range) return '¥0.0';
  const fmt = (v) =>
    v >= 100
      ? Number.isInteger(v)
        ? v.toLocaleString('en-US')
        : v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : v.toFixed(1);
  return range.min === range.max ? `¥${fmt(range.min)}` : `¥${fmt(range.min)}~¥${fmt(range.max)}`;
}

// Persistent scroll memory so clicking items in Sell / Warehouse / Map / Drawer NEVER jumps back to top!
const scrollMemory = {
  wh: { home: 0, sell: 0 },
  map: 0,
  modal: {},
  overflowX: 0,
  lastScreen: null,
  lastModalKey: null,
};

function getModalScrollKey() {
  if (!ui.modal) return null;
  if (ui.modal.type === 'handbook') return `handbook:${ui.handbookTab}`;
  return ui.modal.type;
}

// Open Sell screen — strictly 0 items pre-selected and 0 pre-popped tooltips by default!
function openSellScreen() {
  state.lastBuyerHandledDay = state.day;
  ui.sellFilter = 'all';
  ui.sellSelectedUids.clear();
  ui.sellInspectUid = null;
  scrollMemory.wh.sell = 0;
  state.screen = 'sell';
  saveState();
  playSfx('click');
  render();
}

function proceedToMapScreen() {
  const activeEvEntry = getActiveUnlockedEventEntry();
  state.screen = 'map';
  if (activeEvEntry) {
    const locIdx = LOCATIONS.findIndex((l) => l.id === activeEvEntry.loc.id);
    const rowIdx = Math.floor(Math.max(0, locIdx) / 2);
    scrollMemory.map = rowIdx <= 1 ? 0 : Math.max(0, (rowIdx - 1) * 204);
  }
  playSfx('click');
  render();
}

// Smart return-home guard: skips redundant nagging when 0 digs left & bag is packed optimal, warns on real oversights!
function requestReturnHome() {
  if (ui.isDigging) return;
  const check = analyzeOutingReturnCheck(state);
  if (check.shouldConfirm) {
    ui.modal = {
      type: 'confirmReturn',
      data: check,
    };
    playSfx('click');
    render();
    return;
  }
  triggerReturnHomeWithJuice();
}

// Double-click quick-pack from ground into bag (with smooth flight arc & bag catch weight bounce!)
function autoPackItemToBag(groundInst) {
  const cont = getCurrentContainer(state);
  const def = ITEMS[groundInst.itemId];
  if (!def) return false;

  const srcDom = appRoot.querySelector(`.placed-poly-item[data-poly-uid="${groundInst.uid}"]`);
  const srcRect = srcDom ? srcDom.getBoundingClientRect() : null;

  const s0 = groundInst.shape;
  const s1 = rotateShape90(s0);
  const s2 = rotateShape90(s1);
  const s3 = rotateShape90(s2);
  const shapesToTry = [s0, s1, s2, s3];

  for (let rotIdx = 0; rotIdx < shapesToTry.length; rotIdx++) {
    const sh = shapesToTry[rotIdx];
    for (let y = 0; y < cont.rows; y++) {
      for (let x = 0; x < cont.cols; x++) {
        const check = checkGridPlacement(state.bagItems, cont.cols, cont.rows, groundInst, x, y, sh);
        if (check.valid) {
          state.groundItems = state.groundItems.filter((g) => g.uid !== groundInst.uid);
          trimEmptyTrailingGroundPages(state);
          const placed = {
            ...groundInst,
            page: 0,
            x,
            y,
            shape: sh,
            rotation: ((groundInst.rotation || 0) + rotIdx * 90) % 360,
          };
          state.bagItems.push(placed);
          ui.selectedPolyUid = null;
          render();

          const dstDom = appRoot.querySelector(`#poly-grid-bag .placed-poly-item[data-poly-uid="${placed.uid}"]`);
          const bagStage = appRoot.querySelector('.bag-stage-wrap');
          if (srcRect && dstDom && dstDom.animate) {
            const dstRect = dstDom.getBoundingClientRect();
            const scale = stageWrapper.getBoundingClientRect().width / 414 || 1;
            const dx = (srcRect.left - dstRect.left) / scale;
            const dy = (srcRect.top - dstRect.top) / scale;
            const anim = dstDom.animate(
              [
                { transform: `translate(${dx}px, ${dy}px) scale(1.06)` },
                { transform: `translate(${dx * 0.25}px, ${dy * 0.25 - 14}px) scale(1.1)`, offset: 0.45 },
                { transform: 'translate(0, 0) scale(1)' },
              ],
              { duration: 190, easing: 'cubic-bezier(0.22, 1.25, 0.45, 1)' }
            );
            anim.onfinish = () => {
              playMaterialPlaceSfx(def.category);
              if (bagStage) {
                bagStage.classList.remove('bag-catch-bump');
                void bagStage.offsetWidth;
                bagStage.classList.add('bag-catch-bump');
              }
            };
          } else {
            playMaterialPlaceSfx(def.category);
          }
          return true;
        }
      }
    }
  }
  shakeElement(appRoot.querySelector('.bag-stage-wrap'));
  showToast(`装不下了，双击${(state.containerTier || 1) <= 2 ? '袋' : '车'}内物品可卸下`);
  return false;
}

// Double-click quick-unload from bag back onto ground (auto-finds spot on current or next ground page!)
function autoUnloadBagItemToGround(bagInst) {
  const def = ITEMS[bagInst.itemId];
  if (!def) return false;

  const srcDom = appRoot.querySelector(`#poly-grid-bag .placed-poly-item[data-poly-uid="${bagInst.uid}"]`);
  const srcRect = srcDom ? srcDom.getBoundingClientRect() : null;

  state.bagItems = state.bagItems.filter((b) => b.uid !== bagInst.uid);
  const spot = findGroundPlacementAutoPage(state, def, state.groundPage || 0);
  const unloaded = {
    ...bagInst,
    page: spot.page,
    x: spot.x,
    y: spot.y,
    shape: spot.shape,
    rotation: spot.rotation,
  };
  state.groundItems.push(unloaded);
  state.groundPage = spot.page;
  ui.selectedPolyUid = null;
  render();

  const dstDom = appRoot.querySelector(`#poly-grid-ground .placed-poly-item[data-poly-uid="${unloaded.uid}"]`);
  if (srcRect && dstDom && dstDom.animate) {
    const dstRect = dstDom.getBoundingClientRect();
    const scale = stageWrapper.getBoundingClientRect().width / 414 || 1;
    const dx = (srcRect.left - dstRect.left) / scale;
    const dy = (srcRect.top - dstRect.top) / scale;
    const anim = dstDom.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1.04)` },
        { transform: `translate(${dx * 0.25}px, ${dy * 0.25 - 12}px) scale(1.08)`, offset: 0.45 },
        { transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: 180, easing: 'cubic-bezier(0.22, 1.25, 0.45, 1)' }
    );
    anim.onfinish = () => playMaterialPlaceSfx(def.category);
  } else {
    playMaterialPlaceSfx(def.category);
  }
  return true;
}

// Distance-sorted wall-kick offsets up to ±3 cells so 4x1 / 1x4 & irregular polyominoes rotate cleanly from any corner or edge
const ROTATE_WALL_KICK_OFFSETS = (() => {
  const list = [];
  for (let ox = -3; ox <= 3; ox++) {
    for (let oy = -3; oy <= 3; oy++) {
      list.push([ox, oy]);
    }
  }
  list.sort((a, b) => {
    const d2 = a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]);
    if (d2 !== 0) return d2;
    return Math.abs(a[0]) + Math.abs(a[1]) - (Math.abs(b[0]) + Math.abs(b[1]));
  });
  return list;
})();

// Rotate currently selected polyomino item on active ground page or in bag
function rotateSelectedPolyItem(uid) {
  if (ui.isDigging) return;
  let item = state.groundItems.find((i) => i.uid === uid);
  let list;
  let cols;
  let rows;
  if (item) {
    const p = item.page || 0;
    list = state.groundItems.filter((g) => (g.page || 0) === p);
    cols = GROUND_COLS;
    rows = GROUND_ROWS;
  } else {
    item = state.bagItems.find((i) => i.uid === uid);
    if (!item) return;
    list = state.bagItems;
    const cont = getCurrentContainer(state);
    cols = cont.cols;
    rows = cont.rows;
  }

  const newShape = rotateShape90(item.shape);
  const normShapeKey = (sh) => sh.map(([x, y]) => `${x},${y}`).sort().join('|');
  if (item.shape.length <= 1 || normShapeKey(item.shape) === normShapeKey(newShape)) return;
  const { w, h } = getShapeBounds(newShape);
  for (const [ox, oy] of ROTATE_WALL_KICK_OFFSETS) {
    const nx = item.x + ox;
    const ny = item.y + oy;
    if (nx < 0 || ny < 0 || nx + w > cols || ny + h > rows) continue;
    const res = checkGridPlacement(list, cols, rows, item, nx, ny, newShape);
    if (res.valid) {
      item.x = nx;
      item.y = ny;
      item.shape = newShape;
      item.rotation = ((item.rotation || 0) + 90) % 360;
      ui.justPlacedPolyUid = item.uid;
      playSfx('rotate');
      render();
      return;
    }
  }
  showToast('空间不足，无法旋转');
}

// 3-Tier Interactive Mystery Box Unboxing (Swipe/Cut Seal Tape -> Pop Open Reveal!)
function openMysteryBoxSlot(slotUid, fromOverflow = false) {
  const list = fromOverflow ? state.overflowQueue : state.warehouse;
  const boxSlot = list.find((s) => s.uid === slotUid);
  if (!boxSlot) return;
  const boxDef = ITEMS[boxSlot.itemId];
  const mTier = boxDef?.mysteryTier || 1;

  playSfx('click');
  ui.modal = {
    type: 'mysteryReveal',
    data: {
      slotUid,
      fromOverflow,
      boxDef,
      mTier,
      revealed: false,
      popping: false,
      outcome: null,
      itemDef: null,
      wasNewUnlock: false,
    },
  };
  render();
}

function spawnMysteryTapeShreds(stageEl, x, y, mTier, count = 2) {
  if (!stageEl) return;
  const palette =
    mTier === 3
      ? ['#f7d2f4', '#bfe7ff', '#d9c6ff']
      : mTier === 2
      ? ['#ffe06b', '#74dbc5', '#ff92b2']
      : ['#7ec3f0', '#bce2fb', '#ffb570'];
  for (let i = 0; i < count; i++) {
    const sh = document.createElement('div');
    sh.className = 'unbox-tape-shred';
    sh.style.left = `${x - 4}px`;
    sh.style.top = `${y - 2}px`;
    sh.style.background = palette[i % palette.length];
    sh.style.setProperty('--sx', `${(Math.random() - 0.5) * 64}px`);
    sh.style.setProperty('--sy', `${-16 - Math.random() * 28}px`);
    sh.style.setProperty('--sr', `${(Math.random() - 0.5) * 240}deg`);
    stageEl.appendChild(sh);
    setTimeout(() => sh.remove(), 440);
  }
}

function commitAndPopMysteryBox() {
  if (!ui.modal || ui.modal.type !== 'mysteryReveal') return;
  const d = ui.modal.data;
  if (d.popping || d.revealed) return;

  const srcList = d.fromOverflow ? state.overflowQueue : state.warehouse;
  const idx = srcList.findIndex((s) => s.uid === d.slotUid);
  if (idx === -1) {
    ui.modal = null;
    render();
    return;
  }

  d.popping = true;
  const boxSlot = srcList[idx];
  const mTier = d.mTier || 1;

  if (boxSlot.count > 1) {
    boxSlot.count -= 1;
  } else {
    srcList.splice(idx, 1);
  }

  if (!state.boxNoNewStreak || typeof state.boxNoNewStreak !== 'object') {
    state.boxNoNewStreak = { 1: 0, 2: 0, 3: 0 };
  }
  if (!state.boxSuperStreak || typeof state.boxSuperStreak !== 'object') {
    state.boxSuperStreak = { 1: 0, 2: 0, 3: 0 };
  }
  const prevDryStreak = state.boxNoNewStreak[mTier] || 0;
  const prevSuperStreak = state.boxSuperStreak[mTier] || 0;
  const prevDudRaw = Number(state.boxDudStreak);
  const prevDudStreak = Number.isFinite(prevDudRaw) && prevDudRaw > 0 ? Math.floor(prevDudRaw) : 0;
  const luckLv = state.upgrades?.luck || 1;
  const outcome = rollMysteryBoxOutcome(mTier, state.compendiumUnlocked, prevDryStreak, prevSuperStreak, luckLv, {
    forceFirstCollectible: !state.everOpenedBox,
    forceNonDud: prevDudStreak >= 3,
  });
  state.everOpenedBox = true;
  state.boxDudStreak = outcome.tier === 'dud' ? prevDudStreak + 1 : 0;
  const prizeDef = ITEMS[outcome.itemId];
  let wasNewUnlock = false;
  if (isCompendiumCollectible(prizeDef)) {
    wasNewUnlock = !state.compendiumUnlocked[outcome.itemId];
    state.compendiumUnlocked[outcome.itemId] = true;
    if (wasNewUnlock) {
      awardXp(state, 12);
    }
  }
  state.boxNoNewStreak[mTier] = wasNewUnlock ? 0 : prevDryStreak + 1;
  state.boxSuperStreak[mTier] = outcome.tier === 'super' ? 0 : prevSuperStreak + 1;
  if (outcome.tier === 'jackpot' || outcome.tier === 'super') {
    if (!state.stats) state.stats = createDefaultStats();
    state.stats.mysteryJackpots = (state.stats.mysteryJackpots || 0) + 1;
  }
  evaluateHonors(state, false);

  let merged = false;
  if (prizeDef.homeStackMax > 1) {
    const exist = state.warehouse.find(
      (s) => s.itemId === outcome.itemId && s.count < prizeDef.homeStackMax
    );
    if (exist) {
      exist.count += 1;
      merged = true;
    }
  }
  const countOvUnitsOf = (id) =>
    state.overflowQueue.reduce((sum, o) => sum + (o.itemId === id ? o.count || 1 : 0), 0);
  const ovPrizeBefore = countOvUnitsOf(outcome.itemId);
  if (!merged) {
    const cap = getWarehouseCapacity(state);
    const newSlot = { uid: nextUid(), itemId: outcome.itemId, count: 1 };
    if (state.warehouse.length < cap) {
      state.warehouse.splice(Math.min(idx, state.warehouse.length), 0, newSlot);
    } else {
      let mergedOv = false;
      if (prizeDef.homeStackMax > 1) {
        const existOv = state.overflowQueue.find(
          (o) => o.itemId === outcome.itemId && o.count < prizeDef.homeStackMax && !o.activeTicket
        );
        if (existOv) {
          existOv.count += 1;
          mergedOv = true;
        }
      }
      if (!mergedOv) {
        state.overflowQueue.push(newSlot);
      }
    }
  }

  const ovBonusBefore = outcome.bonusScratchId ? countOvUnitsOf(outcome.bonusScratchId) : 0;
  if (outcome.bonusScratchId) {
    pushUnitToHomeStorage(state, outcome.bonusScratchId, 1, false);
  }
  const prizeToOverflow = countOvUnitsOf(outcome.itemId) > ovPrizeBefore;
  const bonusToOverflow = !!(
    outcome.bonusScratchId && countOvUnitsOf(outcome.bonusScratchId) > ovBonusBefore
  );
  drainOverflowIntoWarehouse(state);
  saveState();

  // Pre-decode revealed prize & bonus sprites during the 310ms pop animation so reveal has 0 blank frames!
  if (typeof Image !== 'undefined') {
    if (prizeDef?.spriteFlat) {
      const pre1 = new Image();
      pre1.src = prizeDef.spriteFlat;
    }
    const bDef = outcome.bonusScratchId ? ITEMS[outcome.bonusScratchId] : null;
    if (bDef?.spriteFlat) {
      const pre2 = new Image();
      pre2.src = bDef.spriteFlat;
    }
  }

  playSfx('box_pop');

  const stageEl = document.getElementById('mystery-unbox-stage');
  const boxActor = document.getElementById('mystery-box-actor');
  const sealTrack = document.getElementById('mystery-seal-track');
  const guideEl = document.getElementById('mystery-cut-guide');
  const glowEl = document.getElementById('mystery-seam-glow');
  const barEl = document.getElementById('mystery-cut-bar');

  if (guideEl) guideEl.style.opacity = '0';
  if (barEl) barEl.style.width = '100%';
  if (glowEl) glowEl.style.opacity = '1';
  if (sealTrack) sealTrack.classList.add('snapped');
  if (boxActor) {
    boxActor.style.transform = '';
    boxActor.classList.add('popping-out');
  }
  if (stageEl) {
    spawnMysteryTapeShreds(stageEl, stageEl.offsetWidth / 2, stageEl.offsetHeight / 2, mTier, 10);
  }

  setTimeout(() => {
    if (!ui.modal || ui.modal.type !== 'mysteryReveal' || ui.modal.data !== d) return;
    d.popping = false;
    d.revealed = true;
    d.outcome = outcome;
    d.itemDef = prizeDef;
    d.wasNewUnlock = wasNewUnlock;
    d.prizeToOverflow = prizeToOverflow;
    d.bonusToOverflow = bonusToOverflow;
    playSfx(
      outcome.tier === 'super' || outcome.tier === 'jackpot'
        ? 'fanfare_car'
        : outcome.tier === 'dud'
        ? 'dud'
        : 'rare_land'
    );
    render();
  }, 310);
}

function initMysteryCutCanvas() {
  const canvas = document.getElementById('mystery-cut-canvas');
  const stageEl = document.getElementById('mystery-unbox-stage');
  if (!canvas || !stageEl) return;

  const w = Math.max(240, stageEl.offsetWidth);
  const h = Math.max(170, stageEl.offsetHeight);
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');

  const mTier = ui.modal?.data?.mTier || 1;
  const boxActor = document.getElementById('mystery-box-actor');
  const leftHalf = document.getElementById('mystery-seal-left');
  const rightHalf = document.getElementById('mystery-seal-right');
  const guideEl = document.getElementById('mystery-cut-guide');
  const glowEl = document.getElementById('mystery-seam-glow');
  const barEl = document.getElementById('mystery-cut-bar');

  let cutProgress = 0;
  let slicing = false;
  let lastPt = null;
  let dragDistThisGesture = 0;
  let lastSoundTs = 0;

  const applyProgressVisuals = (p) => {
    const clamped = Math.min(1, p);
    if (barEl) barEl.style.width = `${(clamped * 100).toFixed(1)}%`;
    if (guideEl && clamped > 0.06) guideEl.style.opacity = '0';
    if (glowEl) glowEl.style.opacity = `${(clamped * 0.92).toFixed(2)}`;
    if (leftHalf) leftHalf.style.transform = `translateX(${(-clamped * 8).toFixed(1)}px)`;
    if (rightHalf) rightHalf.style.transform = `translateX(${(clamped * 8).toFixed(1)}px)`;
    if (boxActor) {
      const sx = 1 + clamped * 0.08;
      const sy = 1 - clamped * 0.04;
      const tilt = Math.sin(clamped * 34) * 3.6;
      boxActor.style.transform = `scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`;
    }
    if (clamped > 0.02 && ui.modal?.data && !ui.modal.data.cutStarted) {
      ui.modal.data.cutStarted = true;
    }
    if (clamped >= 1) {
      commitAndPopMysteryBox();
    }
  };

  const toLocal = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / (r.width || 1)) * canvas.width,
      y: ((clientY - r.top) / (r.height || 1)) * canvas.height,
    };
  };

  const drawSlashSegment = (p0, p1) => {
    c.save();
    c.strokeStyle = '#fffbe3';
    c.shadowColor = '#ffb830';
    c.shadowBlur = 9;
    c.lineWidth = 3.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(p0.x, p0.y);
    c.lineTo(p1.x, p1.y);
    c.stroke();
    c.restore();
  };

  let activePointerId = null;

  canvas.onpointerdown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.isPrimary === false || slicing) return;
    if (!ui.modal || ui.modal.type !== 'mysteryReveal' || ui.modal.data.popping || ui.modal.data.revealed) return;
    slicing = true;
    activePointerId = e.pointerId;
    dragDistThisGesture = 0;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    lastPt = toLocal(e.clientX, e.clientY);
  };

  canvas.onpointermove = (e) => {
    if (!slicing || !lastPt) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    if (!ui.modal || ui.modal.type !== 'mysteryReveal' || ui.modal.data.popping || ui.modal.data.revealed) return;
    const pt = toLocal(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y);
    if (dist < 3) return;

    drawSlashSegment(lastPt, pt);
    dragDistThisGesture += dist;
    lastPt = pt;

    const now = performance.now();
    if (now - lastSoundTs > 72) {
      lastSoundTs = now;
      playSfx('tape_slice');
      spawnMysteryTapeShreds(stageEl, pt.x, pt.y, mTier, 2);
    }

    // ~92px smooth swipe across the box slices 100% through the seal cleanly!
    cutProgress = Math.min(1, cutProgress + dist / 92);
    applyProgressVisuals(cutProgress);
  };

  const endPointer = (e) => {
    if (!slicing) return;
    if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
    slicing = false;
    activePointerId = null;
    // Also support tap-tap-tap tearing (~3 taps opens the box) if player taps instead of dragging!
    if (dragDistThisGesture < 8 && ui.modal?.type === 'mysteryReveal' && !ui.modal.data.popping && !ui.modal.data.revealed) {
      const pt = lastPt || toLocal(e.clientX, e.clientY);
      drawSlashSegment({ x: pt.x - 16, y: pt.y - 4 }, { x: pt.x + 16, y: pt.y + 4 });
      playSfx('tape_slice');
      spawnMysteryTapeShreds(stageEl, pt.x, pt.y, mTier, 3);
      cutProgress = Math.min(1, cutProgress + 0.36);
      applyProgressVisuals(cutProgress);
    }
    lastPt = null;
  };

  canvas.onpointerup = endPointer;
  canvas.onpointercancel = (e) => {
    if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
    slicing = false;
    activePointerId = null;
    lastPt = null;
  };
}

// 3-Style Nostalgic "撕撕乐" Tactile Scratch-Off Ticket System (3D Upright Tilted Coin · Zero Clutter · Shavings & Scrape Physics)
const SCRATCH_COIN_SVG = `
  <svg viewBox="0 0 64 60" width="64" height="60" fill="none">
    <defs>
      <radialGradient id="scPaperShadow" cx="35%" cy="50%" r="65%">
        <stop offset="0%" stop-color="#241205" stop-opacity="0.40"/>
        <stop offset="58%" stop-color="#241205" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#241205" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="scRimWallGrad" x1="-22" y1="3" x2="22" y2="8" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#7B4607"/>
        <stop offset="28%" stop-color="#C9881E"/>
        <stop offset="55%" stop-color="#F6CA63"/>
        <stop offset="82%" stop-color="#B77412"/>
        <stop offset="100%" stop-color="#693A05"/>
      </linearGradient>
      <linearGradient id="scFaceGrad" x1="-20" y1="-10" x2="20" y2="11" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFF2A8"/>
        <stop offset="38%" stop-color="#F2BA49"/>
        <stop offset="75%" stop-color="#D48E1E"/>
        <stop offset="100%" stop-color="#A6650D"/>
      </linearGradient>
      <linearGradient id="scDishGrad" x1="-15" y1="-8" x2="16" y2="8" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#CA8619"/>
        <stop offset="52%" stop-color="#EBB03C"/>
        <stop offset="100%" stop-color="#FFE48F"/>
      </linearGradient>
      <linearGradient id="scStarGrad" x1="0" y1="-11" x2="0" y2="11" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFF9D2"/>
        <stop offset="100%" stop-color="#E7A52C"/>
      </linearGradient>
      <clipPath id="scFaceClip">
        <ellipse cx="0" cy="0" rx="21.5" ry="10.4"/>
      </clipPath>
    </defs>

    <!-- Grounded horizontal shadow cast onto the paper from the standing coin's contact point -->
    <ellipse cx="33.5" cy="48.8" rx="19.5" ry="4.8" transform="rotate(4 33.5 48.8)" fill="url(#scPaperShadow)"/>
    <ellipse cx="22.5" cy="48.0" rx="7.2" ry="2.1" transform="rotate(-5 22.5 48.0)" fill="rgba(34,17,5,0.38)"/>

    <!-- 3D Upright Coin standing on its lower-left rim, tilted at ~47 degrees -->
    <g transform="translate(31, 27) rotate(-47)">
      <!-- Extruded 3D metallic cylinder rim wall -->
      <path d="M -22.5 0 L -22.5 5.4 A 22.5 11.2 0 0 0 22.5 5.4 L 22.5 0 A 22.5 11.2 0 0 1 -22.5 0 Z"
            fill="url(#scRimWallGrad)" stroke="#5E3505" stroke-width="1.35" stroke-linejoin="round"/>
      <!-- Milled coin-edge vertical ridges along cylinder thickness -->
      <path d="M-19 6.0V11.1 M-16.5 7.6V12.7 M-14 8.8V13.9 M-11.5 9.6V14.7 M-9 10.3V15.4 M-6.5 10.7V15.8 M-4 11.0V16.1 M-1.5 11.2V16.3 M1 11.2V16.3 M3.5 11.1V16.2 M6 10.8V15.9 M8.5 10.4V15.5 M11 9.8V14.9 M13.5 9.0V14.1 M16 7.9V13.0 M18.5 6.4V11.5"
            stroke="#683B06" stroke-width="1.05" stroke-linecap="round"/>
      <path d="M-15.5 8.2V13.1 M-10.5 10.0V14.9 M-5.5 10.9V15.8 M-0.5 11.2V16.1 M4.5 11.0V15.9 M9.5 10.1V15.0 M14.5 8.5V13.4"
            stroke="rgba(255,243,184,0.46)" stroke-width="0.85" stroke-linecap="round"/>

      <!-- Foreshortened tilted front brass coin face -->
      <ellipse cx="0" cy="0" rx="22.5" ry="11.2" fill="url(#scFaceGrad)" stroke="#6B3E07" stroke-width="1.45"/>
      <!-- Upper bevel specular rim catchlight -->
      <path d="M -21.0 -2.1 A 21.5 10.4 0 0 1 20.4 -2.9" stroke="#FFF8CC" stroke-width="1.3" stroke-linecap="round" opacity="0.9"/>

      <!-- Recessed inner coin dish -->
      <ellipse cx="0" cy="0.35" rx="17.2" ry="8.3" fill="url(#scDishGrad)" stroke="#9C5E0E" stroke-width="1.15"/>
      <path d="M -16.0 -0.5 A 16.4 7.7 0 0 1 16.0 -0.5" stroke="rgba(90,48,4,0.48)" stroke-width="1.25"/>
      <path d="M -15.4 2.0 A 16.4 7.7 0 0 0 15.4 2.0" stroke="rgba(255,246,194,0.75)" stroke-width="1.1"/>

      <!-- Perspective-foreshortened 3D embossed star emblem -->
      <g transform="translate(0, 0.25) scale(1, 0.49)">
        <path d="M0 -9.6L2.7 -3.8L9.1 -2.9L4.4 1.5L5.6 7.8L0 4.7L-5.6 7.8L-4.4 1.5L-9.1 -2.9L-2.7 -3.8Z"
              transform="translate(0, 1.5)" fill="#8B5008" opacity="0.65"/>
        <path d="M0 -9.6L2.7 -3.8L9.1 -2.9L4.4 1.5L5.6 7.8L0 4.7L-5.6 7.8L-4.4 1.5L-9.1 -2.9L-2.7 -3.8Z"
              fill="url(#scStarGrad)" stroke="#854B07" stroke-width="1.25" stroke-linejoin="round"/>
      </g>

      <!-- Metallic sheen sweep across angled coin face -->
      <g clip-path="url(#scFaceClip)">
        <polygon points="-10,-13 -2,-13 -13,13 -21,13" fill="rgba(255,253,234,0.38)"/>
        <polygon points="2,-13 5,-13 -6,13 -9,13" fill="rgba(255,253,234,0.22)"/>
      </g>
    </g>

    <!-- Tiny bright silver-foil curl right at the biting edge -->
    <path d="M 15.2 47.6 Q 20.0 45.2 24.4 48.2" stroke="#F4F8FB" stroke-width="1.9" stroke-linecap="round" opacity="0.9"/>
  </svg>
`;

function spawnScratchFoilCrumbs(stageEl, x, y, count = 2) {
  if (!stageEl) return;
  const active = stageEl.querySelectorAll('.scratch-foil-crumb');
  if (active.length > 26) return;
  for (let i = 0; i < count; i++) {
    const crumb = document.createElement('span');
    crumb.className = 'scratch-foil-crumb';
    const w = 3 + Math.random() * 3.4;
    const h = 2 + Math.random() * 2.6;
    const dx = (Math.random() - 0.5) * 32;
    const dy = 14 + Math.random() * 22;
    const rot = (Math.random() - 0.5) * 260;
    crumb.style.width = `${w.toFixed(1)}px`;
    crumb.style.height = `${h.toFixed(1)}px`;
    crumb.style.left = `${(x + (Math.random() - 0.5) * 10).toFixed(1)}px`;
    crumb.style.top = `${(y + (Math.random() - 0.5) * 8).toFixed(1)}px`;
    crumb.style.setProperty('--dx', `${dx.toFixed(1)}px`);
    crumb.style.setProperty('--dy', `${dy.toFixed(1)}px`);
    crumb.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
    stageEl.appendChild(crumb);
    setTimeout(() => crumb.remove(), 500);
  }
}

function renderScratchFooterActionHtml(ticket, revealed) {
  if (!revealed) {
    return '';
  }
  if (ticket.totalPrize > 0) {
    return `<button class="btn-primary-cta scratch-claim-appear" id="btn-scratch-claim" style="height:44px;max-width:228px;border-radius:14px;font-size:15px;box-shadow:0 3.5px 0 #a33a1d, 0 10px 22px rgba(0,0,0,0.34), inset 0 1.5px 0 rgba(255,255,255,0.36);">
      收下 ¥${ticket.totalPrize.toFixed(1)}
    </button>`;
  }
  return `
    <button class="btn-discard-empty-ticket scratch-claim-appear" id="btn-scratch-claim">
      丢掉空卡
    </button>`;
}

function buildScratchZoneInkHtml(ticket, idx) {
  if (ticket.style === 'single_stamp') {
    const st = ticket.stamp;
    const stampCls = st.isWin ? (st.isJackpot ? 'win-stamp jackpot-stamp' : 'win-stamp') : '';
    return `
      <div class="sisile-stamp-box ${stampCls}">
        <div class="sisile-stamp-top">${formatStarDecorHtml(st.stampTop)}</div>
        <div class="sisile-stamp-main">${st.stampMain}</div>
      </div>`;
  }
  if (ticket.style === 'triple_numbers') {
    const row = ticket.rows[idx];
    const hitTileCls = row.kind === 'triplet' ? 'hit-triplet' : row.kind === 'pair' ? 'hit-pair' : '';
    const tilesHtml = row.digits
      .map((d, dIdx) => `<span class="sisile-num-tile ${row.matchMask[dIdx] ? hitTileCls : ''}">${d}</span>`)
      .join('');
    return `
      <div class="sisile-num-group">${tilesHtml}</div>
      <span class="sisile-prize-pill ${row.kind}">${row.tagText}</span>`;
  }
  const cell = ticket.cells[idx];
  return cell.isWin
    ? `<div class="sisile-c-amt">${cell.mainText}</div><div class="sisile-c-sub">${cell.subText}</div>`
    : `<div class="sisile-c-miss">谢谢</div>`;
}

function openScratchCardModal(slotUid, fromOverflow = false) {
  const list = fromOverflow ? state.overflowQueue : state.warehouse;
  const srcIdx = list.findIndex((s) => s.uid === slotUid);
  if (srcIdx === -1) return;
  let slot = list[srcIdx];
  let activeFromOverflow = fromOverflow;
  const def = ITEMS[slot.itemId];
  const sTier = def?.scratchTier || 1;

  // If opening an unscratched stack of 2+ tickets, split 1 active ticket into its own independent slot
  // ONLY when there is room; when the warehouse is exactly full, bind the single active ticket to the stack itself
  // (claim decrements by 1) so opening a ticket can NEVER spill into 满仓暂存 and lock outings/sleep!
  const canSplitScratch = fromOverflow || state.warehouse.length < getWarehouseCapacity(state);
  if (
    (!slot.activeTicket || slot.activeTicket.tier !== sTier || !slot.activeTicket.style) &&
    slot.count > 1 &&
    canSplitScratch
  ) {
    slot.count -= 1;
    const splitTicket = rollScratchCardTicketForState(state, sTier);
    const splitSlot = {
      uid: nextUid(),
      itemId: slot.itemId,
      count: 1,
      activeTicket: splitTicket,
      revealedZones: Array(splitTicket.zoneCount).fill(false),
      scratchStrokes: [],
    };
    const cap = getWarehouseCapacity(state);
    if (!fromOverflow && state.warehouse.length < cap) {
      state.warehouse.splice(srcIdx + 1, 0, splitSlot);
      activeFromOverflow = false;
    } else {
      state.overflowQueue.unshift(splitSlot);
      activeFromOverflow = true;
    }
    slot = splitSlot;
    saveState();
  } else if (!slot.activeTicket || slot.activeTicket.tier !== sTier || !slot.activeTicket.style) {
    slot.activeTicket = rollScratchCardTicketForState(state, sTier);
    slot.revealedZones = Array(slot.activeTicket.zoneCount).fill(false);
    slot.scratchStrokes = [];
    saveState();
  } else {
    if (!Array.isArray(slot.revealedZones) || slot.revealedZones.length !== slot.activeTicket.zoneCount) {
      slot.revealedZones = Array(slot.activeTicket.zoneCount).fill(false);
    }
    if (!Array.isArray(slot.scratchStrokes)) {
      slot.scratchStrokes = [];
    }
  }

  const allDone = slot.revealedZones.every(Boolean);
  ui.modal = {
    type: 'scratch',
    data: {
      slotUid: slot.uid,
      fromOverflow: activeFromOverflow,
      ticket: slot.activeTicket,
      revealedZones: slot.revealedZones,
      scratchStrokes: slot.scratchStrokes,
      prize: slot.activeTicket.totalPrize,
      revealed: allDone,
      claimed: false,
    },
  };
  render();
}

function finalizeScratchTicketReveal() {
  if (!ui.modal || ui.modal.type !== 'scratch' || ui.modal.data.revealed) return;
  const { ticket } = ui.modal.data;
  commitScratchCardOutcomeToState(state, ticket);
  ui.modal.data.revealed = true;
  saveState();

  if (ticket.totalPrize > 0) {
    playSfx(ticket.isJackpot ? 'fanfare_car' : 'jackpot');
  } else {
    playSfx('dud');
  }

  const canvas = document.getElementById('scratch-canvas');
  if (canvas) {
    canvas.style.opacity = '0';
    canvas.style.pointerEvents = 'none';
  }
  const coinEl = document.getElementById('scratch-coin-cursor');
  if (coinEl) {
    coinEl.classList.remove('is-active', 'is-hover');
  }

  const footerEl = document.getElementById('scratch-footer-slot');
  if (footerEl) {
    footerEl.innerHTML = renderScratchFooterActionHtml(ticket, true);
    const claimBtn = document.getElementById('btn-scratch-claim');
    if (claimBtn) bindInstantTapButton(claimBtn, claimScratchPrize);
  }
}

function closeUnrevealedScratchModal() {
  if (!ui.modal || ui.modal.type !== 'scratch') return;
  const { slotUid, fromOverflow, revealed, revealedZones, scratchStrokes } = ui.modal.data;
  const untouched =
    !revealed &&
    (!Array.isArray(scratchStrokes) || scratchStrokes.length === 0) &&
    (!Array.isArray(revealedZones) || !revealedZones.some(Boolean));
  if (untouched) {
    const list = fromOverflow ? state.overflowQueue : state.warehouse;
    const slot = list.find((s) => s.uid === slotUid);
    if (slot) {
      delete slot.activeTicket;
      delete slot.revealedZones;
      delete slot.scratchStrokes;
    }
    compactStorageStacks(state);
  }
  saveState();
  ui.modal = null;
  playSfx('click');
  render();
}

function claimScratchPrize() {
  if (!ui.modal || ui.modal.type !== 'scratch' || ui.modal.data.claimed) return;
  const { slotUid, fromOverflow, prize } = ui.modal.data;
  ui.modal.data.claimed = true;
  if (ui.selectedOverflowUid === slotUid) {
    ui.selectedOverflowUid = null;
  }

  const list = fromOverflow ? state.overflowQueue : state.warehouse;
  const slot = list.find((s) => s.uid === slotUid);
  if (slot) {
    delete slot.activeTicket;
    delete slot.revealedZones;
    delete slot.scratchStrokes;
    if (slot.count > 1) {
      slot.count -= 1;
    } else if (fromOverflow) {
      state.overflowQueue = state.overflowQueue.filter((s) => s.uid !== slotUid);
    } else {
      state.warehouse = state.warehouse.filter((s) => s.uid !== slotUid);
      drainOverflowIntoWarehouse(state);
    }
  }

  if (prize > 0) {
    const oldMoney = state.money;
    state.money = +(state.money + prize).toFixed(1);
    state.totalEarnedEver = +((state.totalEarnedEver || 0) + prize).toFixed(1);
    if (!state.stats) state.stats = createDefaultStats();
    state.stats.maxScratchWin = Math.max(state.stats.maxScratchWin || 0, prize);
    evaluateHonors(state, false);
    ui.modal = null;
    saveState();
    render();
    triggerCoinGainJuice(prize, oldMoney, state.money, [{ x: 207, y: 360 }]);
    flushCelebrations();
  } else {
    ui.modal = null;
    saveState();
    playSfx('place_paper');
    render();
  }
}

function drawRoundedRectPath(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

function initScratchCanvas() {
  const canvas = document.getElementById('scratch-canvas');
  const stageEl = document.getElementById('scratch-foil-stage');
  const coinEl = document.getElementById('scratch-coin-cursor');
  if (!canvas || !stageEl || !ui.modal || ui.modal.type !== 'scratch') return;

  const stageW = stageEl.offsetWidth;
  const stageH = stageEl.offsetHeight;
  if (!stageW || !stageH) {
    requestAnimationFrame(initScratchCanvas);
    return;
  }

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(stageW * dpr);
  canvas.height = Math.round(stageH * dpr);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, stageW, stageH);

  const { ticket, revealedZones } = ui.modal.data;
  const stageRect = stageEl.getBoundingClientRect();
  const scaleCssX = stageW / (stageRect.width || stageW);
  const scaleCssY = stageH / (stageRect.height || stageH);

  const zoneEls = Array.from(stageEl.querySelectorAll('.scratch-target-zone'));
  const zones = zoneEls.map((el) => {
    const idx = Number(el.dataset.zoneIdx || 0);
    const zr = el.getBoundingClientRect();
    const isWin =
      ticket.style === 'single_stamp'
        ? !!ticket.stamp?.isWin
        : ticket.style === 'triple_numbers'
        ? !!ticket.rows?.[idx]?.isWin
        : !!ticket.cells?.[idx]?.isWin;
    const accentEl = el.closest('.sisile-strip-row') || el;
    return {
      idx,
      el,
      accentEl,
      isWin,
      x: (zr.left - stageRect.left) * scaleCssX,
      y: (zr.top - stageRect.top) * scaleCssY,
      w: zr.width * scaleCssX,
      h: zr.height * scaleCssY,
    };
  });

  let inkHydrated = stageEl.dataset.inkHydrated === '1';
  const ensureScratchInkHydrated = () => {
    if (commitScratchCardOutcomeToState(state, ticket)) {
      saveState();
    }
    if (inkHydrated) return;
    inkHydrated = true;
    stageEl.dataset.inkHydrated = '1';
    zones.forEach((z) => {
      if (ticket.style === 'single_stamp') {
        if (ticket.stamp?.isWin) z.el.classList.add('is-win');
      } else if (ticket.style === 'triple_numbers') {
        const rk = ticket.rows?.[z.idx]?.kind;
        if (rk === 'triplet') z.accentEl.classList.add('win-triplet');
        else if (rk === 'pair') z.accentEl.classList.add('win-pair');
      } else {
        const cell = ticket.cells?.[z.idx];
        if (cell?.isWin) {
          z.el.classList.add('is-win');
          if (cell.isBig) z.el.classList.add('is-big');
        }
      }
      z.el.innerHTML = buildScratchZoneInkHtml(ticket, z.idx);
    });
  };

  // Paint authentic brushed metallic silver latex coating ONLY over unrevealed target windows
  c.globalCompositeOperation = 'source-over';
  zones.forEach((z) => {
    if (revealedZones[z.idx]) {
      z.accentEl.classList.add('zone-lit');
      return;
    }
    const pad = 2.2;
    const fx = z.x - pad;
    const fy = z.y - pad;
    const fw = z.w + pad * 2;
    const fh = z.h + pad * 2;

    c.save();
    drawRoundedRectPath(c, fx, fy, fw, fh, 9);
    c.clip();

    const grad = c.createLinearGradient(fx, fy, fx + fw, fy + fh);
    if (ticket.tier === 3) {
      grad.addColorStop(0, '#adb5be');
      grad.addColorStop(0.28, '#dce3e9');
      grad.addColorStop(0.55, '#b4bec7');
      grad.addColorStop(0.82, '#e3e9ee');
      grad.addColorStop(1, '#9ca6b0');
    } else {
      grad.addColorStop(0, '#a8b2bc');
      grad.addColorStop(0.3, '#d8e0e7');
      grad.addColorStop(0.58, '#b2bcc6');
      grad.addColorStop(0.84, '#e0e7ec');
      grad.addColorStop(1, '#98a3ae');
    }
    c.fillStyle = grad;
    c.fillRect(fx, fy, fw, fh);

    // Subtle anti-counterfeit diagonal foil sheen lines
    c.lineWidth = 1.2;
    for (let sx = fx - fh; sx < fx + fw + fh; sx += 10) {
      c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      c.beginPath();
      c.moveTo(sx, fy + fh);
      c.lineTo(sx + fh * 0.72, fy);
      c.stroke();
      c.strokeStyle = 'rgba(54, 64, 75, 0.11)';
      c.beginPath();
      c.moveTo(sx + 5, fy + fh);
      c.lineTo(sx + 5 + fh * 0.72, fy);
      c.stroke();
    }

    // Fine metallic latex micro-grain speckles for dense matte-silver feel
    const speckleCount = Math.min(130, Math.round((fw * fh) / 105));
    for (let s = 0; s < speckleCount; s++) {
      const px = fx + Math.random() * fw;
      const py = fy + Math.random() * fh;
      c.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.34)' : 'rgba(60,70,82,0.16)';
      c.fillRect(px, py, 1.6, 1.6);
    }

    // Inset dashed tear/scratch perforation line (clean foil with zero wordy instructions)
    c.strokeStyle = 'rgba(78, 90, 102, 0.44)';
    c.lineWidth = 1.3;
    c.setLineDash([5, 3.5]);
    drawRoundedRectPath(c, fx + 3.5, fy + 3.5, fw - 7, fh - 7, 6.5);
    c.stroke();
    c.setLineDash([]);

    if (ticket.style === 'six_grid') {
      c.fillStyle = 'rgba(255, 255, 255, 0.65)';
      c.beginPath();
      c.arc(fx + 13, fy + 13, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#57626d';
      c.font = '800 9.5px "Noto Sans SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${z.idx + 1}`, fx + 13, fy + 13.5);
    }

    c.restore();
  });

  const shellEl = document.getElementById('scratch-floating-shell') || stageEl.parentElement;
  const scratchStrokes = ui.modal.data.scratchStrokes;
  // Narrow standing-coin rim bite radius so you genuinely rub back-and-forth instead of wiping away in 1 pass
  const brushR = ticket.style === 'single_stamp' ? 7.6 : ticket.style === 'triple_numbers' ? 6.0 : 6.4;
  let scratching = false;
  let lastPt = null;
  let lastRecordedPt = null;
  let smoothRock = 0;
  let strokeCounter = 0;
  let lastScrapeSfxTs = 0;
  let lastCrumbTs = 0;
  let activeOnFoil = false;

  const toStageLocal = (clientX, clientY) => {
    const r = stageEl.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / (r.width || 1)) * stageW,
      y: ((clientY - r.top) / (r.height || 1)) * stageH,
    };
  };

  const updateCoinCursor = (clientX, clientY, dx = 0, dy = 0, mode = 'off') => {
    if (!coinEl || !shellEl) return;
    if (mode === 'off' || ui.modal?.data?.revealed) {
      coinEl.classList.remove('is-active', 'is-hover');
      return;
    }
    const cr = shellEl.getBoundingClientRect();
    let cx = ((clientX - cr.left) / (cr.width || 1)) * shellEl.offsetWidth;
    let cy = ((clientY - cr.top) / (cr.height || 1)) * shellEl.offsetHeight;

    // Tactile friction resistance & micro-chatter when the coin rim bites into intact silver latex coating!
    let chatterRot = 0;
    if (mode === 'active' && activeOnFoil) {
      cx += -Math.max(-4.5, Math.min(4.5, dx * 0.34)) + (Math.random() - 0.5) * 2.1;
      cy += -Math.max(-3.5, Math.min(3.5, dy * 0.30)) + (Math.random() - 0.5) * 1.7;
      chatterRot = (Math.random() - 0.5) * 3.2;
    }

    const targetRock = Math.max(-10, Math.min(10, dx * 0.58));
    smoothRock = smoothRock * 0.56 + targetRock * 0.44;

    // Anchor (20, 47.5) is the exact bottom-left biting rim of the 3D upright coin!
    const liftY = mode === 'hover' ? -51.5 : -47.5;
    const scaleVal = mode === 'hover' ? 1.03 : 0.98;
    coinEl.style.left = `${cx.toFixed(1)}px`;
    coinEl.style.top = `${cy.toFixed(1)}px`;
    coinEl.style.transform = `translate(-20px, ${liftY}px) rotate(${(smoothRock + chatterRot).toFixed(1)}deg) scale(${scaleVal})`;
    coinEl.classList.toggle('is-active', mode === 'active');
    coinEl.classList.toggle('is-hover', mode === 'hover');
  };

  const measureZoneRatios = (z) => {
    const padX = Math.max(2, Math.round(z.w * 0.03));
    const padY = Math.max(2, Math.round(z.h * 0.04));
    const rx = Math.max(0, Math.round((z.x + padX) * dpr));
    const ry = Math.max(0, Math.round((z.y + padY) * dpr));
    const rw = Math.min(canvas.width - rx, Math.max(4, Math.round((z.w - padX * 2) * dpr)));
    const rh = Math.min(canvas.height - ry, Math.max(4, Math.round((z.h - padY * 2) * dpr)));
    if (rw <= 0 || rh <= 0) {
      return { fullRatio: 0, coreRatio: 0, fullCleared: 0, fullTotal: 1 };
    }
    if (revealedZones[z.idx]) {
      const approxTotal = Math.max(1, Math.ceil(rw / 2) * Math.ceil(rh / 2));
      return { fullRatio: 1, coreRatio: 1, fullCleared: approxTotal, fullTotal: approxTotal };
    }

    // Central bullseye where the actual stamp / digits / prize text sits (excludes corner badges & margins)
    const cx0 = Math.round(rw * (ticket.style === 'triple_numbers' ? 0.08 : ticket.style === 'single_stamp' ? 0.16 : 0.14));
    const cx1 = Math.round(rw * (ticket.style === 'triple_numbers' ? 0.92 : ticket.style === 'single_stamp' ? 0.84 : 0.86));
    const cy0 = Math.round(rh * (ticket.style === 'triple_numbers' ? 0.18 : 0.20));
    const cy1 = Math.round(rh * (ticket.style === 'triple_numbers' ? 0.82 : 0.80));

    const data = c.getImageData(rx, ry, rw, rh).data;
    let fullCleared = 0;
    let fullTotal = 0;
    let coreCleared = 0;
    let coreTotal = 0;

    for (let py = 0; py < rh; py += 2) {
      const inCoreY = py >= cy0 && py <= cy1;
      const rowOffset = py * rw * 4;
      for (let px = 0; px < rw; px += 2) {
        fullTotal++;
        // Alpha < 135 means >47% of silver coating thickness is scraped off and underlying ink is clearly legible
        const isCleared = data[rowOffset + px * 4 + 3] < 135;
        if (isCleared) fullCleared++;
        if (inCoreY && px >= cx0 && px <= cx1) {
          coreTotal++;
          if (isCleared) coreCleared++;
        }
      }
    }

    return {
      fullRatio: fullTotal > 0 ? fullCleared / fullTotal : 0,
      coreRatio: coreTotal > 0 ? coreCleared / coreTotal : 0,
      fullCleared,
      fullTotal: Math.max(1, fullTotal),
    };
  };

  const snapClearZoneVisual = (z, emitZoneSfx = false) => {
    if (revealedZones[z.idx]) return;
    ensureScratchInkHydrated();
    revealedZones[z.idx] = true;
    z.accentEl.classList.add('zone-lit');
    z.el.removeAttribute('aria-hidden');

    c.save();
    c.globalCompositeOperation = 'destination-out';
    drawRoundedRectPath(c, z.x - 3, z.y - 3, z.w + 6, z.h + 6, 10);
    c.fill();
    c.restore();

    spawnScratchFoilCrumbs(stageEl, z.x + z.w / 2, z.y + z.h / 2, 5);
    if (emitZoneSfx) {
      playSfx(z.isWin ? 'zone_ding' : 'zone_miss');
    }
  };

  const evaluateZonesClearance = () => {
    if (!ui.modal || ui.modal.type !== 'scratch' || ui.modal.data.revealed) return;
    let newlyOpenedAny = false;

    const fullThresh = ticket.style === 'single_stamp' ? 0.42 : ticket.style === 'triple_numbers' ? 0.40 : 0.38;
    const coreThresh = ticket.style === 'single_stamp' ? 0.52 : 0.48;

    // 1. Per-zone smart auto-clear: once ~40% of a box OR ~50% of its center bullseye is scraped readable, pop it clean!
    let cardClearedSum = 0;
    let cardTotalSum = 0;
    const metrics = zones.map((z) => {
      let m = measureZoneRatios(z);
      if (!revealedZones[z.idx] && (m.fullRatio >= fullThresh || m.coreRatio >= coreThresh)) {
        const otherStillClosed = zones.some((oz) => oz.idx !== z.idx && !revealedZones[oz.idx]);
        snapClearZoneVisual(z, otherStillClosed);
        newlyOpenedAny = true;
        m = { fullRatio: 1, coreRatio: 1, fullCleared: m.fullTotal, fullTotal: m.fullTotal };
      }
      cardClearedSum += m.fullCleared;
      cardTotalSum += m.fullTotal;
      return m;
    });

    // 2. Whole-card global sweep: once overall card foil is >= 40% scraped (with every box swiped >= 28% in center)
    //    OR >= 52% scraped (with every box at least peeked >= 16% in center), clear all remaining corners across the entire card!
    if (!revealedZones.every(Boolean)) {
      const overallCardRatio = cardTotalSum > 0 ? cardClearedSum / cardTotalSum : 0;
      const allZonesSwiped = metrics.every((m) => m.coreRatio >= 0.28);
      const allZonesPeeked = metrics.every((m) => m.coreRatio >= 0.16);
      if ((overallCardRatio >= 0.40 && allZonesSwiped) || (overallCardRatio >= 0.52 && allZonesPeeked)) {
        zones.forEach((z) => snapClearZoneVisual(z, false));
        newlyOpenedAny = true;
      }
    }

    if (newlyOpenedAny) {
      saveState();
    }

    if (revealedZones.every(Boolean)) {
      finalizeScratchTicketReveal();
    }
  };

  const eraseCoinPoint = (x, y, pressure = 0.88, isReplay = false) => {
    let hitFoil = false;
    if (!isReplay) {
      const px = Math.round(x * dpr);
      const py = Math.round(y * dpr);
      if (px >= 0 && py >= 0 && px < canvas.width && py < canvas.height) {
        const alpha = c.getImageData(px, py, 1, 1).data[3];
        if (alpha > 85) hitFoil = true;
      }
      activeOnFoil = hitFoil;
    }

    // Two-stage gritty milled-coin bite:
    // 1) Outer milled ridges & ragged latex flakes (partial alpha leaves silvery tooth grooves on a single quick swipe)
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = Math.min(1, pressure * 0.44);
    c.beginPath();
    c.ellipse(x, y, brushR * 1.06, brushR * 0.56, -0.78, 0, Math.PI * 2);
    for (let k = 0; k < 3; k++) {
      const ang = ((x * 0.37 + y * 0.53 + k * 2.09) % (Math.PI * 2));
      const ox = Math.cos(ang) * brushR * 0.68;
      const oy = Math.sin(ang) * brushR * 0.48;
      c.moveTo(x + ox, y + oy);
      c.arc(x + ox, y + oy, brushR * 0.32, 0, Math.PI * 2);
    }
    c.fill();

    // 2) Inner narrow tilted coin-edge chisel bite (requires firm back-and-forth rubbing to scrape 100% clean)
    c.globalAlpha = Math.min(1, pressure * 0.86);
    c.beginPath();
    c.ellipse(x, y, brushR * 0.76, brushR * 0.40, -0.78, 0, Math.PI * 2);
    // Milled coin tooth grooves across the bite edge
    c.ellipse(x - brushR * 0.24, y + brushR * 0.20, brushR * 0.36, brushR * 0.22, -0.78, 0, Math.PI * 2);
    c.ellipse(x + brushR * 0.24, y - brushR * 0.20, brushR * 0.36, brushR * 0.22, -0.78, 0, Math.PI * 2);
    c.fill();
    c.restore();

    if (!isReplay) {
      if (
        Array.isArray(scratchStrokes) &&
        scratchStrokes.length < 1100 &&
        (!lastRecordedPt || Math.hypot(x - lastRecordedPt.x, y - lastRecordedPt.y) >= 2.2)
      ) {
        scratchStrokes.push([+(x / stageW).toFixed(3), +(y / stageH).toFixed(3), +pressure.toFixed(2)]);
        lastRecordedPt = { x, y };
      }
      if (hitFoil) {
        const now = performance.now();
        if (now - lastScrapeSfxTs > 56) {
          lastScrapeSfxTs = now;
          playSfx('foil_scrape');
        }
        if (now - lastCrumbTs > 32) {
          lastCrumbTs = now;
          spawnScratchFoilCrumbs(stageEl, x, y, 2);
        }
      }
    }
  };

  // Replay any persisted partial scratch strokes if the player previously closed mid-ticket
  if (Array.isArray(scratchStrokes) && scratchStrokes.length > 0) {
    for (const st of scratchStrokes) {
      if (!Array.isArray(st) || st.length < 2) continue;
      const rx = st[0] * stageW;
      const ry = st[1] * stageH;
      const inUnrevealed = zones.some(
        (z) => !revealedZones[z.idx] && rx >= z.x - 10 && rx <= z.x + z.w + 10 && ry >= z.y - 10 && ry <= z.y + z.h + 10
      );
      if (inUnrevealed) {
        eraseCoinPoint(rx, ry, st[2] || 0.84, true);
      }
    }
  }

  const scratchStrokeTo = (clientX, clientY) => {
    if (!ui.modal || ui.modal.type !== 'scratch' || ui.modal.data.revealed) return;
    const pt = toStageLocal(clientX, clientY);
    if (!lastPt) {
      eraseCoinPoint(pt.x, pt.y, 0.86, false);
      lastPt = pt;
      updateCoinCursor(clientX, clientY, 0, 0, 'active');
      return;
    }
    const dx = pt.x - lastPt.x;
    const dy = pt.y - lastPt.y;
    const dist = Math.hypot(dx, dy);
    // Speed-sensitive bite pressure: fast lazy flicks skim the coating lightly; deliberate back-and-forth rubbing bites deep!
    const bitePressure = Math.max(0.48, Math.min(0.90, 0.96 - dist * 0.013));
    const steps = Math.max(1, Math.ceil(dist / 2.2));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      eraseCoinPoint(lastPt.x + dx * t, lastPt.y + dy * t, bitePressure, false);
    }
    updateCoinCursor(clientX, clientY, dx, dy, 'active');
    lastPt = pt;

    strokeCounter++;
    if (strokeCounter % 2 === 0) {
      evaluateZonesClearance();
    }
  };

  canvas.onpointerenter = (e) => {
    if (!scratching && !ui.modal?.data?.revealed) {
      updateCoinCursor(e.clientX, e.clientY, 0, 0, 'hover');
    }
  };

  let activePointerId = null;

  canvas.onpointerdown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.isPrimary === false || scratching) return;
    if (!ui.modal || ui.modal.type !== 'scratch' || ui.modal.data.revealed) return;
    ensureScratchInkHydrated();
    scratching = true;
    activePointerId = e.pointerId;
    lastPt = null;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    scratchStrokeTo(e.clientX, e.clientY);
    evaluateZonesClearance();
  };

  canvas.onpointermove = (e) => {
    if (scratching) {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      scratchStrokeTo(e.clientX, e.clientY);
    } else if (!ui.modal?.data?.revealed) {
      updateCoinCursor(e.clientX, e.clientY, 0, 0, 'hover');
    }
  };

  canvas.onpointerleave = () => {
    if (!scratching) {
      updateCoinCursor(0, 0, 0, 0, 'off');
    }
  };

  const finishStroke = (e) => {
    if (!scratching) return;
    if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
    scratching = false;
    activePointerId = null;
    lastPt = null;
    activeOnFoil = false;
    smoothRock = 0;
    saveState();
    if (e && e.pointerType === 'mouse' && !ui.modal?.data?.revealed) {
      updateCoinCursor(e.clientX, e.clientY, 0, 0, 'hover');
    } else {
      updateCoinCursor(0, 0, 0, 0, 'off');
    }
    evaluateZonesClearance();
  };

  canvas.onpointerup = finishStroke;
  canvas.onpointercancel = (e) => {
    if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
    finishStroke(null);
  };
}

// ============================================================================
// Pure 1:1 Polyomino Drag-and-Drop Controller (No Flattening, No Bag Stacking)
// ============================================================================
let activePolyDragAbort = null;
let activeHomeDragAbort = null;
let lastPolyTap = { uid: null, grid: null, ts: 0, x: 0, y: 0, justSelected: false };

function countTotalOutingUnits() {
  return state.groundItems.length + state.bagItems.length;
}

function cloneOutingList(list) {
  return list.map((it) => ({
    ...it,
    shape: it.shape.map(([dx, dy]) => [dx, dy]),
  }));
}

function startPolyDrag(e, item, sourceType, sourceDomEl) {
  if (ui.isDigging || isPostModalClickThrough()) return;
  dismissActiveCatPopover();
  if (e.target.closest('.rotate-btn-circle')) return;
  if (e.button !== undefined && e.button !== 0) return;
  if (e.isPrimary === false) return;
  e.preventDefault();

  if (activePolyDragAbort) {
    activePolyDragAbort();
    activePolyDragAbort = null;
  }

  const activePointerId = e.pointerId;
  const startX = e.clientX;
  const startY = e.clientY;
  const isTouch = e.pointerType === 'touch';
  const anchorY = isTouch ? 0.62 : 0.5;
  const dragThreshold = isTouch ? 11 : 6;
  const dblWindow = isTouch ? 460 : 420;
  let moved = false;
  let finished = false;

  const def = ITEMS[item.itemId];
  if (!def) return;
  const bounds = getShapeBounds(item.shape);
  const cellPx = getActiveCellPx();

  const cleanupListeners = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('blur', onCancel);
    document.removeEventListener('visibilitychange', onVisCancel);
    clearSnapPreviews();
    dragGhost.style.display = 'none';
    dragGhostBadge.style.display = 'none';
    if (sourceDomEl) sourceDomEl.classList.remove('dragging-source');
  };

  const onCancel = (ev) => {
    if (finished) return;
    if (ev && ev.pointerId !== undefined && activePointerId !== undefined && ev.pointerId !== activePointerId) return;
    finished = true;
    activePolyDragAbort = null;
    cleanupListeners();
    render();
  };

  const onVisCancel = () => {
    if (document.hidden) onCancel();
  };

  activePolyDragAbort = onCancel;

  const onMove = (ev) => {
    if (finished) return;
    if (activePointerId !== undefined && ev.pointerId !== activePointerId) return;
    if (ev.cancelable) ev.preventDefault();
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > dragThreshold) {
      moved = true;
      ui.selectedPolyUid = item.uid;
      if (sourceDomEl) sourceDomEl.classList.add('dragging-source');
      appRoot.querySelectorAll('.stage-floating-tooltip').forEach((t) => {
        t.style.display = 'none';
      });

      const stageScale = stageWrapper.getBoundingClientRect().width / 414;
      const rotDeg = item.rotation || 0;
      const swappedAxes = rotDeg % 180 !== 0;
      const fillRatio = def.prealigned ? 1.0 : 0.90;
      const ghostW = bounds.w * cellPx * stageScale;
      const ghostH = bounds.h * cellPx * stageScale;
      const imgW = (swappedAxes ? bounds.h : bounds.w) * cellPx * stageScale * fillRatio;
      const imgH = (swappedAxes ? bounds.w : bounds.h) * cellPx * stageScale * fillRatio;

      dragGhost.style.width = `${ghostW}px`;
      dragGhost.style.height = `${ghostH}px`;
      dragGhost.style.transform = `translate(-50%, ${(-anchorY * 100).toFixed(0)}%)`;
      dragGhostImg.src = def.sprite3d;
      dragGhostImg.style.width = `${imgW}px`;
      dragGhostImg.style.height = `${imgH}px`;
      dragGhostImg.style.transform = rotDeg ? `rotate(${rotDeg}deg)` : 'none';
      dragGhostBadge.style.display = 'none';
      dragGhost.style.display = 'flex';
    }
    if (moved) {
      dragGhost.style.left = `${ev.clientX}px`;
      dragGhost.style.top = `${ev.clientY}px`;
      highlightSnapPreview(ev.clientX, ev.clientY, item, anchorY);
    }
  };

  const onUp = (ev) => {
    if (finished) return;
    if (activePointerId !== undefined && ev.pointerId !== activePointerId) return;
    finished = true;
    activePolyDragAbort = null;
    cleanupListeners();
    armGhostClickShield();

    if (!moved) {
      const now = performance.now();
      if (
        lastPolyTap.uid === item.uid &&
        lastPolyTap.grid === sourceType &&
        now - lastPolyTap.ts < dblWindow
      ) {
        lastPolyTap = { uid: null, grid: null, ts: 0, x: 0, y: 0, justSelected: false };
        if (sourceType === 'ground') {
          const liveGroundItem = state.groundItems.find((g) => g.uid === item.uid);
          if (liveGroundItem) {
            autoPackItemToBag(liveGroundItem);
            return;
          }
        } else if (sourceType === 'bag') {
          const liveBagItem = state.bagItems.find((b) => b.uid === item.uid);
          if (liveBagItem) {
            autoUnloadBagItemToGround(liveBagItem);
            return;
          }
        }
      }
      const wasSelected = ui.selectedPolyUid === item.uid;
      lastPolyTap = {
        uid: item.uid,
        grid: sourceType,
        ts: now,
        x: ev.clientX,
        y: ev.clientY,
        justSelected: !wasSelected,
      };
      ui.selectedPolyUid = item.uid;
      playSfx('click');
      render();
      return;
    }

    const snapGround = cloneOutingList(state.groundItems);
    const snapBag = cloneOutingList(state.bagItems);
    const countBefore = countTotalOutingUnits();

    const srcList = sourceType === 'ground' ? state.groundItems : state.bagItems;
    const liveItem = srcList.find((x) => x.uid === item.uid);
    if (!liveItem) {
      render();
      return;
    }

    const dropTarget = resolveGridDropTarget(ev.clientX, ev.clientY, liveItem, anchorY);
    if (!dropTarget) {
      render();
      return;
    }

    const { targetGrid, gx, gy } = dropTarget;
    const cont = getCurrentContainer(state);
    const curGroundPage = state.groundPage || 0;
    const collisionList =
      targetGrid === 'bag'
        ? state.bagItems
        : state.groundItems.filter((g) => (g.page || 0) === curGroundPage);
    const cols = targetGrid === 'bag' ? cont.cols : GROUND_COLS;
    const rows = targetGrid === 'bag' ? cont.rows : GROUND_ROWS;

    const check = checkGridPlacement(collisionList, cols, rows, liveItem, gx, gy, liveItem.shape);
    if (!check.valid) {
      showToast('放不下，已回原位');
      render();
      shakeElement(document.getElementById(`poly-grid-${targetGrid}`));
      return;
    }

    if (sourceType === 'ground') {
      state.groundItems = state.groundItems.filter((g) => g.uid !== liveItem.uid);
    } else {
      state.bagItems = state.bagItems.filter((b) => b.uid !== liveItem.uid);
    }

    const updated = {
      ...liveItem,
      x: gx,
      y: gy,
      page: targetGrid === 'ground' ? curGroundPage : 0,
    };

    if (targetGrid === 'bag') {
      state.bagItems.push(updated);
      if (sourceType === 'ground') {
        trimEmptyTrailingGroundPages(state);
      }
    } else {
      state.groundItems.push(updated);
    }

    if (countTotalOutingUnits() !== countBefore) {
      state.groundItems = snapGround;
      state.bagItems = snapBag;
    } else {
      ui.selectedPolyUid = updated.uid;
      ui.justPlacedPolyUid = updated.uid;
      if (targetGrid === 'bag' && sourceType === 'ground') {
        ui.justBagCaught = true;
      }
      playMaterialPlaceSfx(def.category);
    }
    render();
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('blur', onCancel);
  document.addEventListener('visibilitychange', onVisCancel);
}

function resolveGridDropTarget(clientX, clientY, item, anchorY = 0.5) {
  const bounds = getShapeBounds(item.shape);
  for (const gridName of ['bag', 'ground']) {
    const el = document.getElementById(`poly-grid-${gridName}`);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (
      clientX >= rect.left - 18 &&
      clientX <= rect.right + 18 &&
      clientY >= rect.top - 22 &&
      clientY <= rect.bottom + 18
    ) {
      const cont = getCurrentContainer(state);
      const cols = gridName === 'bag' ? cont.cols : GROUND_COLS;
      const rows = gridName === 'bag' ? cont.rows : GROUND_ROWS;
      const cellW = rect.width / cols;
      const cellH = rect.height / rows;
      const relX = clientX - rect.left - (bounds.w * cellW) / 2 + cellW / 2;
      const relY = clientY - rect.top - bounds.h * cellH * anchorY + cellH / 2;
      const gx = Math.round((relX - cellW / 2) / cellW);
      const gy = Math.round((relY - cellH / 2) / cellH);
      return {
        targetGrid: gridName,
        gx: Math.max(0, Math.min(cols - bounds.w, gx)),
        gy: Math.max(0, Math.min(rows - bounds.h, gy)),
      };
    }
  }
  return null;
}

function clearSnapPreviews() {
  document.querySelectorAll('.poly-grid-cell.snap-valid, .poly-grid-cell.snap-invalid').forEach((c) => {
    c.classList.remove('snap-valid', 'snap-invalid');
  });
}

function highlightSnapPreview(clientX, clientY, item, anchorY = 0.5) {
  clearSnapPreviews();
  const target = resolveGridDropTarget(clientX, clientY, item, anchorY);
  if (!target) return;
  const { targetGrid, gx, gy } = target;
  const cont = getCurrentContainer(state);
  const curGroundPage = state.groundPage || 0;
  const list =
    targetGrid === 'bag'
      ? state.bagItems
      : state.groundItems.filter((g) => (g.page || 0) === curGroundPage);
  const cols = targetGrid === 'bag' ? cont.cols : GROUND_COLS;
  const rows = targetGrid === 'bag' ? cont.rows : GROUND_ROWS;
  const check = checkGridPlacement(list, cols, rows, item, gx, gy, item.shape);
  const cls = check.valid ? 'snap-valid' : 'snap-invalid';
  const gridEl = document.getElementById(`poly-grid-${targetGrid}`);
  if (!gridEl) return;
  for (const [dx, dy] of item.shape) {
    const cx = gx + dx;
    const cy = gy + dy;
    if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
      const idx = cy * cols + cx;
      const cellEl = gridEl.children[idx];
      if (cellEl) cellEl.classList.add(cls);
    }
  }
}

// ============================================================================
// Home Courtyard Drag-to-Trash-Bin (Shows ×N Stack Count Badge on Drag Ghost!)
// ============================================================================
function moveSlotToTrashBin(slot, fromOverflow = false) {
  const def = ITEMS[slot.itemId];
  const hasScratchProgress = !!(slot.activeTicket || (Array.isArray(slot.scratchStrokes) && slot.scratchStrokes.length > 0));
  if (fromOverflow) {
    state.overflowQueue = state.overflowQueue.filter((s) => s.uid !== slot.uid);
    if (ui.selectedOverflowUid === slot.uid) ui.selectedOverflowUid = null;
  } else {
    state.warehouse = state.warehouse.filter((s) => s.uid !== slot.uid);
  }
  const exist = !hasScratchProgress
    ? state.trashBin.find(
        (t) => t.itemId === slot.itemId && !def?.isMysteryBox && !def?.isScratchCard && !t.activeTicket
      )
    : null;
  if (exist) {
    exist.count += slot.count;
  } else {
    const entry = {
      uid: nextUid(),
      itemId: slot.itemId,
      count: slot.count,
    };
    if (slot.activeTicket) {
      entry.activeTicket = slot.activeTicket;
      entry.revealedZones = Array.isArray(slot.revealedZones) ? [...slot.revealedZones] : [];
      entry.scratchStrokes = Array.isArray(slot.scratchStrokes) ? [...slot.scratchStrokes] : [];
    }
    state.trashBin.unshift(entry);
  }
  if (!fromOverflow && state.overflowQueue.length > 0) {
    drainOverflowIntoWarehouse(state);
  }
}

function restoreFromTrashBin(trashUid, restoreAll = true) {
  const idx = state.trashBin.findIndex((t) => t.uid === trashUid);
  if (idx === -1) return;
  const entry = state.trashBin[idx];
  const def = ITEMS[entry.itemId];
  const amount = restoreAll ? entry.count : 1;
  const ovUnitsBefore = state.overflowQueue.reduce((sum, o) => sum + (o.count || 1), 0);

  if (entry.activeTicket) {
    // Preserve exact half-scratched ticket state when restoring from trash bin so losing cards can NEVER be rerolled!
    const cap = getWarehouseCapacity(state);
    const firstSlot = {
      uid: nextUid(),
      itemId: entry.itemId,
      count: 1,
      activeTicket: entry.activeTicket,
      revealedZones: entry.revealedZones || [],
      scratchStrokes: entry.scratchStrokes || [],
    };
    delete entry.activeTicket;
    delete entry.revealedZones;
    delete entry.scratchStrokes;
    if (state.warehouse.length < cap) {
      state.warehouse.push(firstSlot);
    } else {
      state.overflowQueue.push(firstSlot);
    }
    if (amount > 1) {
      pushUnitToHomeStorage(state, entry.itemId, amount - 1, false);
    }
  } else {
    pushUnitToHomeStorage(state, entry.itemId, amount, false);
    compactStorageStacks(state);
  }

  entry.count -= amount;
  if (entry.count <= 0) {
    state.trashBin.splice(idx, 1);
  }
  const ovUnitsAfter = state.overflowQueue.reduce((sum, o) => sum + (o.count || 1), 0);
  const spilledToOverflow = ovUnitsAfter > ovUnitsBefore;
  saveState();
  playSfx('place');
  showToast(
    spilledToOverflow
      ? `仓库已满，【${def ? def.name : ''}】×${amount} 已撤回至暂存`
      : `已撤回【${def ? def.name : ''}】×${amount}`
  );
  render();
}

function startHomeSlotDrag(e, slot, fromOverflow = false) {
  if (isPostModalClickThrough()) return;
  dismissActiveCatPopover();
  if (e.button !== undefined && e.button !== 0) return;
  if (e.isPrimary === false) return;
  if (activeHomeDragAbort) {
    activeHomeDragAbort();
    activeHomeDragAbort = null;
  }

  const activePointerId = e.pointerId;
  const startX = e.clientX;
  const startY = e.clientY;
  let lastX = startX;
  let lastY = startY;
  const isTouch = e.pointerType === 'touch';
  const anchorY = isTouch ? 0.62 : 0.5;
  // Clean 3-state gesture machine: 'pending' -> 'drag' | 'scroll' (zero pan-y pointercancel hijack!)
  let gestureMode = 'pending';
  let holdTimer = null;
  let finished = false;
  const def = ITEMS[slot.itemId];
  if (!def) return;

  const scrollerEl = fromOverflow
    ? document.getElementById('overflow-list')
    : appRoot.querySelector('.warehouse-card');
  const sourceCellEl = e.currentTarget || null;
  const startScrollTop = scrollerEl ? scrollerEl.scrollTop : 0;
  const startScrollLeft = scrollerEl ? scrollerEl.scrollLeft : 0;
  const maxScrollY = scrollerEl ? Math.max(0, scrollerEl.scrollHeight - scrollerEl.clientHeight) : 0;
  const maxScrollX = scrollerEl ? Math.max(0, scrollerEl.scrollWidth - scrollerEl.clientWidth) : 0;
  const containerScrollable = fromOverflow ? maxScrollX > 2 : maxScrollY > 2;
  const panelEl = appRoot.querySelector('.home-lower-panel');
  const panelTopY = panelEl ? panelEl.getBoundingClientRect().top : startY - 120;
  const whCardTopY = !fromOverflow && scrollerEl ? scrollerEl.getBoundingClientRect().top : panelTopY;
  const ovSecEl = fromOverflow ? appRoot.querySelector('.overflow-section') : null;
  const ovSecRect = ovSecEl ? ovSecEl.getBoundingClientRect() : null;
  const ovTopY = ovSecRect ? ovSecRect.top : panelTopY;
  const ovBottomY = ovSecRect ? ovSecRect.bottom : panelTopY + 120;
  let hoveredSwapEl = null;

  const clearSwapHover = () => {
    if (hoveredSwapEl) {
      hoveredSwapEl.classList.remove('swap-drop-hover');
      hoveredSwapEl = null;
    }
    appRoot.querySelectorAll('.swap-drop-hover').forEach((el) => el.classList.remove('swap-drop-hover'));
  };

  const activateGhost = (cx, cy) => {
    if (gestureMode === 'drag' || finished) return;
    if (gestureMode === 'scroll' && scrollerEl && !fromOverflow) {
      if (Math.abs(scrollerEl.scrollTop - startScrollTop) < 48) {
        scrollerEl.scrollTop = startScrollTop;
      }
    }
    gestureMode = 'drag';
    if (sourceCellEl) sourceCellEl.style.opacity = '0.38';
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (ui.homeInspectUid) {
      ui.homeInspectUid = null;
      appRoot.querySelectorAll('.stage-floating-tooltip').forEach((t) => t.remove());
    }
    const stageScale = stageWrapper.getBoundingClientRect().width / 414 || 1;
    const ghostPx = Math.round(58 * stageScale);
    const imgPx = Math.round(48 * stageScale);
    dragGhost.style.width = `${ghostPx}px`;
    dragGhost.style.height = `${ghostPx}px`;
    dragGhost.style.transform = `translate(-50%, ${(-anchorY * 100).toFixed(0)}%)`;
    dragGhostImg.src = def.spriteFlat;
    dragGhostImg.style.width = `${imgPx}px`;
    dragGhostImg.style.height = `${imgPx}px`;
    dragGhostImg.style.transform = 'none';
    if (slot.count > 1) {
      dragGhostBadge.textContent = `×${slot.count}`;
      dragGhostBadge.style.display = 'block';
    } else {
      dragGhostBadge.style.display = 'none';
    }
    dragGhost.style.left = `${cx}px`;
    dragGhost.style.top = `${cy}px`;
    dragGhost.style.display = 'flex';
    const binEl = document.getElementById('courtyard-trash-bin');
    if (binEl) binEl.classList.add('drag-ready');
  };

  if (isTouch) {
    holdTimer = setTimeout(() => {
      if (!finished && gestureMode === 'pending') {
        activateGhost(lastX, lastY);
      }
    }, 190);
  }

  const cleanup = () => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('blur', onCancel);
    document.removeEventListener('visibilitychange', onVisCancel);
    if (sourceCellEl) sourceCellEl.style.opacity = '';
    clearSwapHover();
    dragGhost.style.display = 'none';
    dragGhostBadge.style.display = 'none';
    const binEl = document.getElementById('courtyard-trash-bin');
    if (binEl) binEl.classList.remove('drag-ready', 'drag-hover');
  };

  const onCancel = (ev) => {
    if (finished) return;
    if (ev && ev.pointerId !== undefined && activePointerId !== undefined && ev.pointerId !== activePointerId) return;
    finished = true;
    activeHomeDragAbort = null;
    cleanup();
  };

  const onVisCancel = () => {
    if (document.hidden) onCancel();
  };

  activeHomeDragAbort = onCancel;

  const isOverTrashBin = (cx, cy) => {
    const binEl = document.getElementById('courtyard-trash-bin');
    if (!binEl) return false;
    const r = binEl.getBoundingClientRect();
    return cx >= r.left - 24 && cx <= r.right + 24 && cy >= r.top - 24 && cy <= r.bottom + 24;
  };

  const resolveHomeSwapTargetEl = (cx, cy) => {
    if (isOverTrashBin(cx, cy)) return null;
    const hit = document.elementFromPoint(cx, cy);
    if (!hit) return null;
    const cellEl = hit.closest(
      '.overflow-cell[data-slot-uid], .home-lower-panel:not(.sell-lower-panel) .wh-cell.filled[data-slot-uid]'
    );
    if (!cellEl || cellEl.dataset.slotUid === slot.uid) return null;
    return cellEl;
  };

  const onMove = (ev) => {
    if (finished) return;
    if (activePointerId !== undefined && ev.pointerId !== activePointerId) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    const dist = Math.hypot(dx, dy);

    if (gestureMode === 'pending' && dist > 10) {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (!containerScrollable) {
        // Non-scrollable warehouse / overflow: ANY drag immediately lifts the item — zero deadlocks!
        activateGhost(ev.clientX, ev.clientY);
      } else if (fromOverflow) {
        // Horizontally scrollable overflow (>5 items): vertical drag UP (to trash) OR DOWN (to swap with warehouse) lifts immediately; sideways scrolls!
        if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx) * 0.72) {
          activateGhost(ev.clientX, ev.clientY);
        } else {
          gestureMode = 'scroll';
        }
      } else {
        // Vertically scrollable warehouse (25+ slots): pulling out upward, sideways drag, or pulling up at scroll bottom lifts immediately; vertical swipe inside scrolls smoothly!
        const atBottomPullUp = dy < -8 && startScrollTop >= maxScrollY - 2;
        const sidewaysLift = Math.abs(dx) > Math.abs(dy) * 1.35;
        const leftCardUpward = ev.clientY < whCardTopY + 8;
        if (atBottomPullUp || sidewaysLift || leftCardUpward) {
          activateGhost(ev.clientX, ev.clientY);
        } else {
          gestureMode = 'scroll';
        }
      }
    }

    if (gestureMode === 'scroll') {
      if (ev.cancelable) ev.preventDefault();
      if (scrollerEl) {
        if (fromOverflow) {
          scrollerEl.scrollLeft = Math.max(0, Math.min(maxScrollX, startScrollLeft - dx));
          if (ev.clientY < ovTopY - 6 || ev.clientY > ovBottomY + 6) {
            activateGhost(ev.clientX, ev.clientY);
          }
        } else {
          scrollerEl.scrollTop = Math.max(0, Math.min(maxScrollY, startScrollTop - dy));
          if (ev.clientY < whCardTopY - 6) {
            activateGhost(ev.clientX, ev.clientY);
          }
        }
      }
    }

    if (gestureMode === 'drag') {
      if (ev.cancelable) ev.preventDefault();
      dragGhost.style.left = `${ev.clientX}px`;
      dragGhost.style.top = `${ev.clientY}px`;
      const overBin = isOverTrashBin(ev.clientX, ev.clientY);
      const binEl = document.getElementById('courtyard-trash-bin');
      if (binEl) {
        binEl.classList.toggle('drag-hover', overBin);
      }
      const nextSwapEl = overBin ? null : resolveHomeSwapTargetEl(ev.clientX, ev.clientY);
      if (nextSwapEl !== hoveredSwapEl) {
        if (hoveredSwapEl) hoveredSwapEl.classList.remove('swap-drop-hover');
        hoveredSwapEl = nextSwapEl;
        if (hoveredSwapEl) hoveredSwapEl.classList.add('swap-drop-hover');
      }
      const whScrollCard = appRoot.querySelector('.home-lower-panel:not(.sell-lower-panel) .warehouse-card');
      if (whScrollCard && whScrollCard.scrollHeight > whScrollCard.clientHeight + 2) {
        const wr = whScrollCard.getBoundingClientRect();
        if (ev.clientX >= wr.left && ev.clientX <= wr.right) {
          if (ev.clientY >= wr.top && ev.clientY < wr.top + 24) {
            whScrollCard.scrollTop = Math.max(0, whScrollCard.scrollTop - 7);
          } else if (ev.clientY <= wr.bottom && ev.clientY > wr.bottom - 24) {
            whScrollCard.scrollTop = Math.min(
              whScrollCard.scrollHeight - whScrollCard.clientHeight,
              whScrollCard.scrollTop + 7
            );
          }
        }
      }
    }
  };

  const onUp = (ev) => {
    if (finished) return;
    if (activePointerId !== undefined && ev.pointerId !== activePointerId) return;
    finished = true;
    activeHomeDragAbort = null;
    const droppedInBin = gestureMode === 'drag' && isOverTrashBin(ev.clientX, ev.clientY);
    const swapTargetEl =
      gestureMode === 'drag' && !droppedInBin ? resolveHomeSwapTargetEl(ev.clientX, ev.clientY) : null;
    const swapTargetUid = swapTargetEl ? swapTargetEl.dataset.slotUid : null;
    const swapTargetZone = swapTargetEl ? swapTargetEl.dataset.homeZone : null;
    cleanup();

    if (droppedInBin) {
      armGhostClickShield();
      const hadOverflowBefore = state.overflowQueue.length > 0;
      moveSlotToTrashBin(slot, fromOverflow);
      if (ui.selectedOverflowUid === slot.uid) ui.selectedOverflowUid = null;
      if (ui.homeInspectUid === slot.uid) ui.homeInspectUid = null;
      saveState();
      playSfx('trash_drop');
      if (hadOverflowBefore && state.overflowQueue.length === 0) {
        ui.lastTrashToastDay = state.day;
        showToast('已移入垃圾桶，暂存物品已全部入库');
      } else if (ui.lastTrashToastDay !== state.day) {
        ui.lastTrashToastDay = state.day;
        showToast('已移入垃圾桶，今日可撤回');
      }
      render();
      return;
    }

    if (swapTargetUid && swapTargetZone) {
      armGhostClickShield();
      const srcList = fromOverflow ? state.overflowQueue : state.warehouse;
      const dstList = swapTargetZone === 'overflow' ? state.overflowQueue : state.warehouse;
      const srcIdx = srcList.findIndex((s) => s.uid === slot.uid);
      const dstIdx = dstList.findIndex((s) => s.uid === swapTargetUid);
      if (srcIdx >= 0 && dstIdx >= 0 && !(srcList === dstList && srcIdx === dstIdx)) {
        const srcItem = srcList[srcIdx];
        const dstItem = dstList[dstIdx];
        srcList[srcIdx] = dstItem;
        dstList[dstIdx] = srcItem;
        ui.selectedOverflowUid = null;
        ui.homeInspectUid = null;
        ui.justSwappedUids = [srcItem.uid, dstItem.uid];
        saveState();
        playMaterialPlaceSfx(def.category);
        render();
        return;
      }
    }

    if (gestureMode === 'pending') {
      armGhostClickShield();
      if (fromOverflow) {
        handleOverflowCellClick(slot);
      } else {
        handleWarehouseCellClick(slot);
      }
    }
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('blur', onCancel);
  document.addEventListener('visibilitychange', onVisCancel);
}

function handleOverflowCellClick(ov) {
  const def = ITEMS[ov.itemId];
  if (!def) return;
  if (def.isScratchCard) {
    ui.homeInspectUid = null;
    openScratchCardModal(ov.uid, true);
    return;
  }
  if (def.isMysteryBox) {
    ui.homeInspectUid = null;
    openMysteryBoxSlot(ov.uid, true);
    return;
  }
  ui.homeInspectUid = ui.homeInspectUid === ov.uid ? null : ov.uid;
  playSfx('click');
  render();
}

function handleWarehouseCellClick(slot) {
  const def = ITEMS[slot.itemId];
  if (!def) return;
  if (def.isMysteryBox) {
    openMysteryBoxSlot(slot.uid, false);
    return;
  }
  if (def.isScratchCard) {
    openScratchCardModal(slot.uid, false);
    return;
  }
  ui.homeInspectUid = ui.homeInspectUid === slot.uid ? null : slot.uid;
  playSfx('click');
  render();
}

// ============================================================================
// Render Functions for All Screens (Preserves scroll positions across updates!)
// ============================================================================
let lastRenderedModalType = null;

export function render() {
  // Capture live scroll offsets from previous DOM before clearing!
  if (scrollMemory.lastScreen === 'home' || scrollMemory.lastScreen === 'sell') {
    const prevWh = appRoot.querySelector('.warehouse-card');
    if (prevWh) scrollMemory.wh[scrollMemory.lastScreen] = prevWh.scrollTop;
  } else if (scrollMemory.lastScreen === 'map') {
    const prevMapGrid = appRoot.querySelector('.loc-grid-unified-10');
    if (prevMapGrid) scrollMemory.map = prevMapGrid.scrollTop;
  }
  const prevOv = document.getElementById('overflow-list');
  if (prevOv) scrollMemory.overflowX = prevOv.scrollLeft;
  if (scrollMemory.lastModalKey) {
    const prevModalBody = appRoot.querySelector('.modal-scroll-body');
    if (prevModalBody) scrollMemory.modal[scrollMemory.lastModalKey] = prevModalBody.scrollTop;
  }

  if (state.screen === 'sell' && !isBuyerPresentNow(state)) {
    state.screen = 'home';
  }
  if (state.screen === 'junkyard' && state.phase !== 'outing') {
    state.screen = 'home';
  }
  saveState();
  // Auto-clear transient inspect tooltips whenever leaving their screen or opening a modal!
  if (state.screen !== 'home' || ui.modal) {
    ui.homeInspectUid = null;
    ui.selectedOverflowUid = null;
  }
  if (state.screen !== 'sell' || ui.modal) {
    ui.sellInspectUid = null;
  }
  if (state.screen !== 'junkyard' || ui.modal) {
    ui.selectedPolyUid = null;
  }
  const wasModalOpen = document.body.classList.contains('has-open-modal');
  const screenChanged = !!(scrollMemory.lastScreen && scrollMemory.lastScreen !== state.screen);
  const siteChanged = !!(
    state.screen === 'junkyard' &&
    scrollMemory.lastSiteId &&
    scrollMemory.lastSiteId !== state.currentSiteId
  );
  const curDayPhase = `${state.day || 1}_${state.phase || 'morning'}`;
  const dayPhaseChanged = !!(scrollMemory.lastDayPhase && scrollMemory.lastDayPhase !== curDayPhase);
  if (screenChanged || siteChanged || dayPhaseChanged) {
    clearToasts();
    clearAllCatTransientUi();
  }
  if (!wasModalOpen && ui.modal) {
    clearToasts();
    dismissActiveCatPopover();
    pauseCelebrationBanner(true);
  }
  document.body.classList.toggle('has-open-modal', !!ui.modal);
  document.body.classList.toggle('is-evening-home', state.screen === 'home' && state.phase === 'evening');
  document.body.classList.toggle('is-sell-screen', state.screen === 'sell');
  document.body.classList.toggle('is-evening-sell', state.screen === 'sell' && state.phase === 'evening');
  document.body.classList.toggle('is-map-screen', state.screen === 'map');
  document.body.classList.toggle('is-junkyard-screen', state.screen === 'junkyard');
  syncNativeSystemBars();
  const activeJunkEv =
    state.screen === 'junkyard' ? getActiveUnlockedEventEntry() : null;
  stageWrapper.classList.toggle(
    'has-event-strip',
    !!(activeJunkEv && activeJunkEv.loc.id === state.currentSiteId)
  );

  appRoot.innerHTML = '';

  if (state.screen === 'home') {
    renderHomeScreen();
  } else if (state.screen === 'map') {
    renderMapScreen();
  } else if (state.screen === 'junkyard') {
    renderJunkyardScreen();
  } else if (state.screen === 'sell') {
    renderSellScreen();
  }
  scrollMemory.lastScreen = state.screen;
  scrollMemory.lastSiteId = state.screen === 'junkyard' ? state.currentSiteId : null;
  scrollMemory.lastDayPhase = `${state.day || 1}_${state.phase || 'morning'}`;

  const nextModalType = ui.modal ? ui.modal.type : null;
  const isFreshModalEnter = !!(nextModalType && nextModalType !== lastRenderedModalType);
  lastRenderedModalType = nextModalType;

  if (ui.modal) {
    if (isFreshModalEnter) {
      lastModalOpenedAt = performance.now();
    }
    renderModalOverlay();
    if (isFreshModalEnter) {
      appRoot.querySelector('.modal-card')?.classList.add('is-entering');
    }
    scrollMemory.lastModalKey = getModalScrollKey();
  } else {
    scrollMemory.lastModalKey = null;
    if (wasModalOpen) {
      lastModalClosedAt = performance.now();
      flushCelebrations();
    }
  }
}

function renderHomeScreen() {
  if (state.overflowQueue.length > 0 && hasWarehouseSpaceForOverflow(state)) {
    drainOverflowIntoWarehouse(state);
  }
  ui.selectedOverflowUid = null;
  if (
    ui.homeInspectUid &&
    !state.warehouse.some((w) => w.uid === ui.homeInspectUid) &&
    !state.overflowQueue.some((o) => o.uid === ui.homeInspectUid)
  ) {
    ui.homeInspectUid = null;
  }
  const isEvening = state.phase === 'evening';
  const layer = document.createElement('div');
  layer.className = 'screen-layer';
  mountCourtyardCelestialSky(layer, isEvening);

  const cap = getWarehouseCapacity(state);
  const buyerHere = isBuyerPresentNow(state);

  const hud = document.createElement('div');
  hud.className = 'hud-top-row hud-compact';
  hud.style.gap = '5px';
  hud.innerHTML = `
    ${renderHandbookBtnHtml('btn-open-handbook')}
    ${renderLevelPillHtml('btn-hud-level-home')}
    <div class="pill-badge pill-yellow" id="hud-day-pill">${renderHudDayHtml(state.day)}</div>
    <div class="pill-badge pill-coral" id="hud-money-pill">${renderHudMoneyHtml(state.money)}</div>
    <div class="hud-capsule-spacer" aria-hidden="true"></div>
  `;
  layer.appendChild(hud);

  if (buyerHere) {
    const npcWrap = document.createElement('div');
    npcWrap.className = 'npc-buyer-wrap';
    npcWrap.innerHTML = `
      <div class="npc-bubble">废品回收员</div>
      <img draggable="false" src="assets/npc_buyer.png${ASSET_VER}" alt="回收员" />
    `;
    let npcDownPt = null;
    npcWrap.onpointerdown = (e) => {
      npcDownPt = { x: e.clientX, y: e.clientY };
    };
    npcWrap.onclick = (e) => {
      if (isPostModalClickThrough()) return;
      if (npcDownPt && Math.hypot(e.clientX - npcDownPt.x, e.clientY - npcDownPt.y) > 12) {
        npcDownPt = null;
        return;
      }
      npcDownPt = null;
      openSellScreen();
    };
    layer.appendChild(npcWrap);
  }

  const binZone = document.createElement('div');
  binZone.className = 'trash-bin-zone';
  binZone.id = 'courtyard-trash-bin';
  binZone.title = '院角垃圾桶（点击可查看/撤回今日丢弃物品）';
  const tossedStacks = state.trashBin.length;
  binZone.innerHTML = `
    <div class="trash-bin-drop-icon">${UI_ICONS.binWhite}</div>
    ${tossedStacks > 0 ? `<div class="trash-bin-count-badge">${UI_ICONS.undo}<span>${tossedStacks}</span></div>` : ''}
  `;
  bindInstantTapButton(binZone, () => {
    if (isPostModalClickThrough()) return;
    ui.modal = { type: 'trashBin' };
    playSfx('click');
    render();
  });
  layer.appendChild(binZone);

  // Neighborhood Cats Visiting Home Courtyard (rotated unlocked cats + gratitude gift-bearing cat!)
  const mHome = getStageMetrics();
  const overflowCompact = state.overflowQueue.length > 0 && mHome.extraH < 56;
  mountSceneCats(layer, 'home', {
    skyPad: mHome.skyPad,
    buyerHere,
    overflowCompact,
  });

  const lower = document.createElement('div');
  lower.className = `home-lower-panel ${state.overflowQueue.length > 0 ? 'has-overflow' : ''}`;

  if (state.overflowQueue.length > 0) {
    const nextWh = WAREHOUSE_TIERS.find((w) => w.level === state.warehouseTier + 1);
    const canAffordWh = !!(nextWh && state.money >= nextWh.cost);
    const ovCount = state.overflowQueue.length;
    const warnDotSvg = `<svg class="ov-title-warn-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f5a623" stroke="#6e3f07" stroke-width="2"/><path d="M12 7.2V13" stroke="#fffdf8" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.4" fill="#fffdf8"/></svg>`;
    const trashSvg = `<svg class="ov-btn-ico" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 3.8h9M5.2 3.8V2.6c0-.4.3-.7.7-.7h2.2c.4 0 .7.3.7.7v1.2M3.8 3.8l.6 7.5c0 .6.5 1 1.1 1h3c.6 0 1.1-.4 1.1-1l.6-7.5M5.9 6.2v3.8M8.1 6.2v3.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const upgClauseHtml = nextWh
      ? canAffordWh
        ? `，或 <button type="button" class="ov-upg-inline-link" id="btn-ov-inline-upg"><span>升级仓库容量</span>${SB_ICONS.chevronRight}</button>`
        : `，或升级仓库容量`
      : '';
    const ovSec = document.createElement('div');
    ovSec.className = 'overflow-section';
    ovSec.innerHTML = `
      <div class="overflow-head-row">
        <div class="ov-sec-title">
          ${warnDotSvg}
          <span>暂存物品</span>
          <span class="ov-count-num">${ovCount}</span>
        </div>
        <button class="ov-text-discard" id="btn-ov-discard" title="全部移入院角垃圾桶（今日可撤回）">
          ${trashSvg}
          <span>全丢暂存</span>
        </button>
      </div>
      <div class="overflow-guide-line">
        仓库已满，请从暂存或仓库选 <strong>${ovCount} 件</strong>拖入垃圾桶${upgClauseHtml}
      </div>
      <div class="overflow-list" id="overflow-list"></div>
    `;
    lower.appendChild(ovSec);
  }

  let buyerPillHtml = '';
  if (buyerHere) {
    buyerPillHtml = `<button class="header-sell-btn" id="btn-header-sell">${UI_ICONS.coinMini}<span>卖废品</span>${SB_ICONS.chevronRight}</button>`;
  } else {
    const diff = Math.max(1, (state.nextBuyerDay || state.day + 1) - state.day);
    buyerPillHtml =
      diff === 1
        ? `<span class="header-status-note is-soon">${UI_ICONS.recycle}<span>明早收废品</span></span>`
        : `<span class="header-status-note">${UI_ICONS.recycle}<span>${diff}天后收废品</span></span>`;
  }

  const nextHomeWh = WAREHOUSE_TIERS.find((w) => w.level === state.warehouseTier + 1);
  const canAffordHomeWh = !!(nextHomeWh && state.money >= nextHomeWh.cost);
  const whCapHtml = nextHomeWh
    ? `<button class="wh-cap-chip is-expandable ${canAffordHomeWh ? 'can-afford' : ''}" id="btn-wh-quick-upg" title="扩充小院仓库（下一级 ${nextHomeWh.slots} 格 · ¥${nextHomeWh.cost}）"><span>${state.warehouse.length}/${cap}</span><span class="wh-cap-plus">${UI_ICONS.plusWhite}</span></button>`
    : `<span class="wh-cap-chip">${state.warehouse.length}/${cap}</span>`;

  const hdr = document.createElement('div');
  hdr.className = 'panel-header-row';
  hdr.innerHTML = `
    <div class="panel-title-group" id="home-warehouse-ribbon">
      ${UI_ICONS.box}<span class="panel-title-text">我的仓库</span>
      ${whCapHtml}
    </div>
    ${buyerPillHtml}
  `;
  lower.appendChild(hdr);

  const whCatCounts = {};
  for (const sl of state.warehouse) {
    const d = ITEMS[sl.itemId];
    if (d) {
      const fk = getHomeFilterKey(d);
      whCatCounts[fk] = (whCatCounts[fk] || 0) + 1;
    }
  }
  if (ui.homeFilter !== 'all' && !whCatCounts[ui.homeFilter]) {
    ui.homeFilter = 'all';
  }
  const activeHomeCatDefs = FILTER_TAB_DEFS.filter((f) => f.id !== 'all' && whCatCounts[f.id] > 0);

  const filterWrap = document.createElement('div');
  filterWrap.className = 'filter-bar-wrap';
  const tabsRow = document.createElement('div');
  tabsRow.className = 'filter-tabs-row';

  const allHomeBtn = document.createElement('button');
  allHomeBtn.className = `filter-pill ${ui.homeFilter === 'all' ? 'active' : ''}`;
  allHomeBtn.textContent = '全部';
  allHomeBtn.onclick = () => {
    ui.homeFilter = 'all';
    ui.homeInspectUid = null;
    scrollMemory.wh.home = 0;
    render();
  };
  tabsRow.appendChild(allHomeBtn);

  if (activeHomeCatDefs.length > 0) {
    activeHomeCatDefs.forEach((f) => {
      const b = document.createElement('button');
      b.className = `filter-pill ${ui.homeFilter === f.id ? 'active' : ''}`;
      b.textContent = f.label;
      b.onclick = () => {
        ui.homeFilter = f.id;
        ui.homeInspectUid = null;
        scrollMemory.wh.home = 0;
        render();
      };
      tabsRow.appendChild(b);
    });
  }
  filterWrap.appendChild(tabsRow);
  lower.appendChild(filterWrap);

  const whCard = document.createElement('div');
  whCard.className = 'warehouse-card';
  const whGrid = document.createElement('div');
  whGrid.className = 'warehouse-grid';

  const visibleSlots = state.warehouse.filter((s) => {
    const def = ITEMS[s.itemId];
    if (!def) return false;
    if (ui.homeFilter === 'all') return true;
    return getHomeFilterKey(def) === ui.homeFilter;
  });

  const expandedFrom = ui.justExpandedFromSlotIdx;
  if (ui.modal === null && expandedFrom !== null) {
    ui.justExpandedFromSlotIdx = null;
  }

  const hasOverflowNow = state.overflowQueue.length > 0;
  const homeRapport = getRapportPct(state);
  const estimateSlotVal = (sl) => {
    const d = ITEMS[sl?.itemId];
    if (!d || d.isScratchCard) return null;
    if (d.isMysteryBox) return getPriceRange(d, homeRapport).min;
    const flatUnit = getTodayUnitPrice(d, { [d.category]: { mult: 1.0, trend: 'flat' } }, homeRapport).price;
    return roundToTenth(flatUnit * (sl.count || 1));
  };
  let minWhVal = Infinity;
  if (hasOverflowNow) {
    for (const sl of state.warehouse) {
      const v = estimateSlotVal(sl);
      if (v !== null && v < minWhVal) minWhVal = v;
    }
  }

  let homeInspectedCellEl = null;
  let homeInspectedTipText = '';

  const swappedUidSet = new Set(Array.isArray(ui.justSwappedUids) ? ui.justSwappedUids : []);
  if (ui.modal === null) {
    ui.justSwappedUids = null;
  }

  const totalCells =
    ui.homeFilter === 'all' ? cap : Math.max(15, Math.ceil(visibleSlots.length / 5) * 5);
  for (let i = 0; i < totalCells; i++) {
    const slot = visibleSlots[i];
    const cell = document.createElement('div');
    const isNewExpandedSlot =
      ui.modal === null && ui.homeFilter === 'all' && expandedFrom !== null && i >= expandedFrom;
    if (slot) {
      const def = ITEMS[slot.itemId];
      const catInfo = CATEGORIES[def.category];
      const isSpecial = def.isMysteryBox || def.isScratchCard;
      const isHomeInspected = !isSpecial && ui.homeInspectUid === slot.uid;
      const slotEstVal = hasOverflowNow ? estimateSlotVal(slot) : null;
      const isJustSwapped = swappedUidSet.has(slot.uid);
      cell.className = `wh-cell filled ${isSpecial ? 'interactive-special' : ''} ${
        isHomeInspected ? 'sell-selected' : ''
      } ${
        isNewExpandedSlot ? 'wh-new-slot-pop' : ''
      } ${
        isJustSwapped ? 'just-swapped-pop' : ''
      }`;
      cell.dataset.homeZone = 'warehouse';
      cell.dataset.slotUid = slot.uid;
      if (isNewExpandedSlot) {
        cell.style.setProperty('--slot-delay', `${(i - expandedFrom) * 32}ms`);
      }
      cell.innerHTML = `
        ${
          def.isScratchCard
            ? slot.count > 1
              ? `<span class="cell-count-top">×${slot.count}</span>`
              : ''
            : def.isMysteryBox
            ? ''
            : catInfo
            ? `<span class="cell-cat-dot">${catInfo.short}</span>`
            : ''
        }
        ${
          hasOverflowNow && !isSpecial && slot.count > 1
            ? `<span class="cell-qty-tr">×${slot.count}</span>`
            : ''
        }
        <img draggable="false" src="${def.spriteFlat}" alt="${def.name}" />
        ${
          def.isMysteryBox
            ? hasOverflowNow && slotEstVal !== null
              ? `<span class="cell-stack-pill is-wh-val">¥${slotEstVal.toFixed(1)}</span>`
              : `<span class="cell-action-tag">${UI_ICONS.scissors}<span>拆盒</span></span>`
            : def.isScratchCard
            ? `<span class="cell-action-tag">${UI_ICONS.coinMini}<span>${
                slot.activeTicket &&
                ((slot.scratchStrokes && slot.scratchStrokes.length > 0) ||
                  (slot.revealedZones && slot.revealedZones.some(Boolean)))
                  ? '继续刮'
                  : '刮开'
              }</span></span>`
            : hasOverflowNow && slotEstVal !== null
            ? `<span class="cell-stack-pill is-wh-val">≈¥${slotEstVal.toFixed(1)}</span>`
            : `<span class="cell-stack-pill">${slot.count}/${def.homeStackMax}</span>`
        }
      `;
      if (isHomeInspected) {
        const range = getPriceRange(def, homeRapport);
        homeInspectedCellEl = cell;
        homeInspectedTipText = `${def.name} · ${formatPriceRangeText(range)}`;
      }
      cell.onpointerdown = (e) => startHomeSlotDrag(e, slot, false);
    } else {
      cell.className = `wh-cell ${isNewExpandedSlot ? 'wh-new-slot-pop' : ''}`;
      if (isNewExpandedSlot) {
        cell.style.setProperty('--slot-delay', `${(i - expandedFrom) * 32}ms`);
      }
    }
    whGrid.appendChild(cell);
  }
  whCard.appendChild(whGrid);
  if (state.warehouse.length === 0 && ui.homeFilter === 'all' && !hasOverflowNow) {
    const emptyHint = document.createElement('div');
    emptyHint.className = 'wh-empty-watermark';
    emptyHint.textContent =
      state.phase === 'morning'
        ? '仓库空空的 · 点下方出门拾荒吧'
        : '仓库空空的 · 休息进入下一天吧';
    whCard.appendChild(emptyHint);
  }
  lower.appendChild(whCard);

  const ctaWrap = document.createElement('div');
  ctaWrap.className = 'bottom-cta-wrap';
  const ctaBtn = document.createElement('button');
  if (state.phase === 'morning') {
    ctaBtn.className = 'btn-primary-cta';
    if (state.overflowQueue.length > 0) {
      ctaBtn.disabled = true;
      ctaBtn.innerHTML = `${UI_ICONS.warn}<span>先处理暂存物品</span>`;
    } else {
      ctaBtn.innerHTML = `${UI_ICONS.goOut}<span>出门拾荒</span>`;
      bindInstantTapButton(ctaBtn, () => {
        if (isPostModalClickThrough()) return;
        const sellableSlots = state.warehouse.filter((s) => {
          const d = ITEMS[s.itemId];
          return d && d.sellable !== false;
        }).length;
        if (isBuyerPresentNow(state) && state.lastBuyerHandledDay !== state.day && sellableSlots > 0) {
          ui.modal = {
            type: 'confirmBuyerLeave',
            data: { sellableSlots, cap },
          };
          playSfx('click');
          render();
          return;
        }
        proceedToMapScreen();
      });
    }
  } else {
    ctaBtn.className = 'btn-primary-cta evening-sleep';
    if (state.overflowQueue.length > 0) {
      ctaBtn.disabled = true;
      ctaBtn.innerHTML = `${UI_ICONS.warn}<span>先处理暂存物品</span>`;
    } else {
      ctaBtn.innerHTML = `${UI_ICONS.moon}<span>休息进入下一天</span>`;
      bindInstantTapButton(ctaBtn, () => {
        if (isPostModalClickThrough()) return;
        triggerSleepDayTransition();
      });
    }
  }
  ctaWrap.appendChild(ctaBtn);
  lower.appendChild(ctaWrap);

  layer.appendChild(lower);
  appRoot.appendChild(layer);
  whCard.scrollTop = scrollMemory.wh.home || 0;

  // Tap blank space on Home screen cancels selected overflow swap or inspected item state (never interrupts scrollbar drag or empty-slot placement!)
  let homeBlankDown = null;
  layer.addEventListener('pointerdown', (e) => {
    if (!ui.selectedOverflowUid && !ui.homeInspectUid) {
      homeBlankDown = null;
      return;
    }
    const skipSel = ui.selectedOverflowUid
      ? '.overflow-cell, .wh-cell, button, .trash-bin-zone, .npc-buyer-wrap'
      : '.overflow-cell, .wh-cell.filled, button, .trash-bin-zone, .npc-buyer-wrap';
    const ovEl = document.getElementById('overflow-list');
    if (e.target === whCard || e.target === ovEl || e.target.closest(skipSel)) {
      homeBlankDown = null;
      return;
    }
    homeBlankDown = { x: e.clientX, y: e.clientY, st: whCard.scrollTop };
  });
  layer.addEventListener('pointerup', (e) => {
    if (!homeBlankDown) return;
    const down = homeBlankDown;
    homeBlankDown = null;
    if (
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 &&
      Math.abs(whCard.scrollTop - down.st) < 3 &&
      (ui.selectedOverflowUid || ui.homeInspectUid)
    ) {
      armGhostClickShield();
      ui.selectedOverflowUid = null;
      ui.homeInspectUid = null;
      render();
    }
  });

  if (homeInspectedCellEl && homeInspectedTipText) {
    const whCardRect = whCard.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    const sc = layerRect.width / (layer.offsetWidth || 414) || 1;
    const whSafeTop = (whCardRect.top - layerRect.top) / sc + 2;
    mountStageFloatingTooltip(layer, homeInspectedCellEl, homeInspectedTipText, {
      minX: 22,
      minY: whSafeTop,
      scrollContainer: whCard,
    });
  }

  const hbHomeBtn = document.getElementById('btn-open-handbook');
  if (hbHomeBtn) hbHomeBtn.onclick = () => openHandbookModal('compendium');
  const lvHomeBtn = document.getElementById('btn-hud-level-home');
  if (lvHomeBtn) lvHomeBtn.onclick = () => openUpgradeModal();
  const whQuickUpgBtn = document.getElementById('btn-wh-quick-upg');
  if (whQuickUpgBtn) {
    whQuickUpgBtn.onclick = (e) => {
      e.stopPropagation();
      openUpgradeModal('wh');
    };
  }

  const hdrSellBtn = document.getElementById('btn-header-sell');
  if (hdrSellBtn) {
    hdrSellBtn.onclick = () => {
      if (isPostModalClickThrough()) return;
      openSellScreen();
    };
  }

  if (state.overflowQueue.length > 0) {
    const ovList = document.getElementById('overflow-list');
    let ovInspectedCellEl = null;
    let ovInspectedTipText = '';
    state.overflowQueue.forEach((ov) => {
      const def = ITEMS[ov.itemId];
      if (!def) return;
      const catInfo = CATEGORIES[def.category];
      const isSpecial = def.isMysteryBox || def.isScratchCard;
      const isOvInspected = !isSpecial && ui.homeInspectUid === ov.uid;
      const ovVal = estimateSlotVal(ov);
      const isJustSwappedOv = swappedUidSet.has(ov.uid);
      const oc = document.createElement('div');
      oc.className = `overflow-cell ${isSpecial ? 'interactive-special' : ''} ${
        isOvInspected ? 'sell-selected' : ''
      } ${isJustSwappedOv ? 'just-swapped-pop' : ''}`;
      oc.dataset.homeZone = 'overflow';
      oc.dataset.slotUid = ov.uid;
      oc.innerHTML = `
        ${
          def.isScratchCard
            ? ov.count > 1
              ? `<span class="cell-count-top">×${ov.count}</span>`
              : ''
            : def.isMysteryBox
            ? ''
            : catInfo
            ? `<span class="cell-cat-dot">${catInfo.short}</span>`
            : ''
        }
        ${!isSpecial && ov.count > 1 ? `<span class="cell-qty-tr">×${ov.count}</span>` : ''}
        <img draggable="false" src="${def.spriteFlat}" alt="${def.name}" />
        ${
          def.isMysteryBox
            ? `<span class="cell-action-tag">${UI_ICONS.scissors}<span>拆盒</span></span>`
            : def.isScratchCard
            ? `<span class="cell-action-tag">${UI_ICONS.coinMini}<span>刮开</span></span>`
            : `<span class="cell-stack-pill is-ov-val">≈¥${ovVal.toFixed(1)}</span>`
        }
      `;
      if (isOvInspected) {
        const range = getPriceRange(def, homeRapport);
        ovInspectedCellEl = oc;
        ovInspectedTipText = `${def.name} · ${formatPriceRangeText(range)}`;
      }
      oc.onpointerdown = (e) => startHomeSlotDrag(e, ov, true);
      ovList.appendChild(oc);
    });
    // Restore horizontal scroll position synchronously BEFORE mounting floating tooltip so scrolled items point accurately!
    ovList.scrollLeft = scrollMemory.overflowX || 0;
    if (ovInspectedCellEl && ovInspectedTipText) {
      const ovSecEl = layer.querySelector('.overflow-section');
      mountStageFloatingTooltip(layer, ovInspectedCellEl, ovInspectedTipText, {
        minX: 22,
        minY: getStageMetrics().skyPad + 54,
        gap: 6,
        scrollContainer: ovList,
        anchorYEl: ovSecEl || ovInspectedCellEl,
        hideArrow: !!ovSecEl,
      });
    }
    const syncOvScrollFade = () => {
      const maxScroll = Math.max(0, ovList.scrollWidth - ovList.clientWidth);
      ovList.classList.toggle('has-scroll-left', ovList.scrollLeft > 4);
      ovList.classList.toggle('has-scroll-right', maxScroll > 4 && ovList.scrollLeft < maxScroll - 4);
    };
    ovList.addEventListener('scroll', syncOvScrollFade, { passive: true });
    requestAnimationFrame(syncOvScrollFade);

    const inlineUpgBtn = document.getElementById('btn-ov-inline-upg');
    if (inlineUpgBtn) {
      bindInstantTapButton(inlineUpgBtn, (e) => {
        e.stopPropagation();
        openUpgradeModal('wh');
      });
    }

    bindInstantTapButton(document.getElementById('btn-ov-discard'), () => {
      if (isPostModalClickThrough() || state.overflowQueue.length === 0) return;
      const copy = [...state.overflowQueue];
      copy.forEach((ov) => moveSlotToTrashBin(ov, true));
      ui.selectedOverflowUid = null;
      ui.homeInspectUid = null;
      lastModalClosedAt = performance.now();
      saveState();
      playSfx('trash_drop');
      showToast('暂存物品已移入垃圾桶，今日可撤回');
      render();
    });
  }
}

function renderMapScreen() {
  const layer = document.createElement('div');
  layer.className = 'screen-layer is-map-layer';

  const hud = document.createElement('div');
  hud.className = 'hud-top-row hud-compact';
  hud.style.gap = '5px';
  hud.innerHTML = `
    <button class="pill-btn pill-white" id="btn-map-back">${UI_ICONS.back}<span>返回</span></button>
    ${renderHandbookBtnHtml('btn-open-handbook-map')}
    <div class="hud-capsule-spacer" aria-hidden="true"></div>
  `;
  layer.appendChild(hud);

  const body = document.createElement('div');
  body.className = 'map-screen-body';

  const grid = document.createElement('div');
  grid.className = 'loc-grid-unified-10';

  const playerLv = state.level || 1;
  // Quietly prewarm cat textures for all unlocked locations while player chooses a site -> 0ms pop-in on entry!
  const unlockedCatDefs = LOCATIONS.filter((l) => l.playable && playerLv >= l.reqLevel).flatMap((l) => getCatsForSite(l.id));
  prewarmCatAnimator(unlockedCatDefs);
  const activeEvEntry = getActiveUnlockedEventEntry();
  const isOutingZeroDigs = state.phase === 'outing' && (state.digsLeft || 0) <= 0;
  LOCATIONS.forEach((loc) => {
    const unlocked = loc.playable && playerLv >= loc.reqLevel;
    const isCurrentSite = state.phase === 'outing' && state.currentSiteId === loc.id;
    const leftoverHere = isCurrentSite
      ? (state.groundItems?.length || 0)
      : (state.siteGrounds?.[loc.id]?.items?.length || 0);
    const blockedByZeroDigs = unlocked && isOutingZeroDigs && !canSwitchToOutingSite(state, loc.id);
    // Strictly show event ONLY if this site is unlocked AND matches the single active event!
    const ev = unlocked && !blockedByZeroDigs && activeEvEntry?.loc.id === loc.id ? activeEvEntry.ev : null;
    const evTier = ev?.tier || 1;
    const card = document.createElement('div');
    card.className = `loc-card ${!unlocked ? 'locked' : blockedByZeroDigs ? 'is-digs-locked' : ev ? `event-active tier-${evTier}` : ''}`;
    const cornerBadgeHtml = loc.themeBadge
      ? `<div class="theme-corner-badge">Lv.${loc.reqLevel} · ${loc.themeBadge}</div>`
      : `<div class="lv-corner-badge">Lv.${loc.reqLevel}</div>`;

    let footBtnHtml = '';
    if (!unlocked) {
      footBtnHtml = `<div class="loc-req-tag">${UI_ICONS.lockMuted}<span>Lv.${loc.reqLevel} 解锁</span></div>`;
    } else if (blockedByZeroDigs) {
      footBtnHtml = `<button class="loc-go-btn is-disabled" disabled>今日次数已用完</button>`;
    } else if (isOutingZeroDigs) {
      footBtnHtml = `<button class="loc-go-btn">${isCurrentSite ? '返回现场' : `回去收拾 (${leftoverHere}件)`}</button>`;
    } else {
      footBtnHtml = `<button class="loc-go-btn">${ev ? '立即前往' : '前往翻找'}</button>`;
    }

    card.innerHTML = `
      <div class="loc-thumb">
        <div class="loc-thumb-bg" style="background-image:url('${loc.bg}')"></div>
        ${cornerBadgeHtml}
        ${!unlocked ? `<div class="loc-lock-icon">${UI_ICONS.lockHero}</div>` : ''}
        ${
          ev
            ? `<div class="loc-event-banner tier-${evTier}">
                <div class="ev-banner-tab">
                  ${getEventTierIconHtml(evTier)}
                  <span>${getEventTierPlainLabel(evTier)}</span>
                </div>
                <div class="ev-banner-line">
                  <span class="ev-banner-title">${stripLeadingEmoji(ev.title)}</span>
                  <span class="ev-banner-sep">·</span>
                  <span class="ev-banner-effect">${formatEventEffectHtml(ev.effectLabel)}</span>
                </div>
              </div>`
            : ''
        }
      </div>
      <div class="loc-card-foot">
        <div class="loc-title">${loc.name}</div>
        ${footBtnHtml}
      </div>
    `;
    if (unlocked && !blockedByZeroDigs) {
      card.style.cursor = 'pointer';
      const enterSite = () => {
        if (state.phase !== 'outing') {
          ui.outingSeenNewItemIds.clear();
          beginOutingToSite(state, loc.id);
        } else {
          if (!switchOutingSite(state, loc.id)) {
            showToast('今日翻找次数已用完，无法前往新地点');
            return;
          }
        }
        ui.selectedPolyUid = null;
        playSfx('click');
        render();
      };
      card.onclick = enterSite;
    } else if (blockedByZeroDigs) {
      card.onclick = () => {
        showToast('今日翻找次数已用完，无法前往新地点');
      };
    } else {
      card.onclick = () => {
        const lp = getLevelProgress(state);
        const needXp = LEVEL_DEFS[loc.reqLevel - 1]?.xpNeed || 0;
        const remainXp = Math.max(0, needXp - lp.xp);
        showToast(`需 Lv.${loc.reqLevel} 解锁 · 还差 ${remainXp} 经验`);
      };
    }
    grid.appendChild(card);
  });

  body.appendChild(grid);
  layer.appendChild(body);
  appRoot.appendChild(layer);
  grid.scrollTop = scrollMemory.map || 0;

  const hbMapBtn = document.getElementById('btn-open-handbook-map');
  if (hbMapBtn) hbMapBtn.onclick = () => openHandbookModal('compendium');

  document.getElementById('btn-map-back').onclick = () => {
    if (state.phase === 'outing') {
      state.screen = 'junkyard';
    } else {
      state.screen = 'home';
    }
    render();
  };
}

// Mount an edge-clamped floating tooltip onto `.screen-layer` so it NEVER clips against scroll containers or screen edges!
function mountStageFloatingTooltip(layer, anchorEl, text, opts = {}) {
  if (!layer || !anchorEl || !text) return;
  const tipEl = document.createElement('div');
  tipEl.className = 'stage-floating-tooltip';
  tipEl.textContent = text;
  layer.appendChild(tipEl);

  const minX = opts.minX ?? 12;
  const minY = opts.minY ?? 50;
  const gap = opts.gap ?? 8;
  const scrollBox = opts.scrollContainer || null;
  const anchorYEl = opts.anchorYEl || anchorEl;
  const hideArrow = !!opts.hideArrow;
  if (hideArrow) tipEl.classList.add('no-arrow');

  const positionTip = () => {
    const layerRect = layer.getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    const yRect = anchorYEl.getBoundingClientRect();
    if (!layerRect.width || !anchorRect.width) return;

    if (scrollBox) {
      const scRect = scrollBox.getBoundingClientRect();
      if (
        anchorRect.bottom <= scRect.top + 6 ||
        anchorRect.top >= scRect.bottom - 6 ||
        anchorRect.right <= scRect.left + 8 ||
        anchorRect.left >= scRect.right - 8
      ) {
        tipEl.style.display = 'none';
        return;
      }
    }
    tipEl.style.display = 'block';

    const stageW = layer.offsetWidth || 414;
    const scale = layerRect.width / stageW || 1;
    const cx = (anchorRect.left + anchorRect.width / 2 - layerRect.left) / scale;
    const topY = (yRect.top - layerRect.top) / scale;
    const botY = (yRect.bottom - layerRect.top) / scale;

    const tipW = tipEl.offsetWidth;
    const tipH = tipEl.offsetHeight;
    const maxX = stageW - minX;

    let left = cx - tipW / 2;
    left = Math.max(minX, Math.min(maxX - tipW, left));

    let top = topY - tipH - gap;
    let below = false;
    if (top < minY) {
      top = botY + gap;
      below = true;
    }

    const arrowX = Math.max(15, Math.min(tipW - 15, cx - left));
    tipEl.classList.toggle('tip-below', below);
    tipEl.style.left = `${left.toFixed(1)}px`;
    tipEl.style.top = `${top.toFixed(1)}px`;
    tipEl.style.setProperty('--arrow-x', `${arrowX.toFixed(1)}px`);
  };

  positionTip();
  if (scrollBox) {
    scrollBox.addEventListener('scroll', positionTip, { passive: true });
  }
}

const YELLOW_TRI_LEFT_SVG = `
  <svg viewBox="0 0 26 40" aria-hidden="true">
    <defs>
      <linearGradient id="ytriGradL" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff199"/>
        <stop offset="52%" stop-color="#ffd548"/>
        <stop offset="100%" stop-color="#f0a81b"/>
      </linearGradient>
    </defs>
    <path d="M20.8 4 C23.2 4 24 5.6 24 8 L24 32 C24 34.4 23.2 36 20.8 36 C19.3 36 18.1 35.3 16.9 34.2 L4.3 23.1 C2 21.1 2 18.9 4.3 16.9 L16.9 5.8 C18.1 4.7 19.3 4 20.8 4 Z"
      fill="url(#ytriGradL)" stroke="#4a3214" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M19.4 7.6 L7.2 18.3" stroke="rgba(255,255,255,0.68)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  </svg>
`;

const YELLOW_TRI_RIGHT_SVG = `
  <svg viewBox="0 0 26 40" aria-hidden="true">
    <defs>
      <linearGradient id="ytriGradR" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff199"/>
        <stop offset="52%" stop-color="#ffd548"/>
        <stop offset="100%" stop-color="#f0a81b"/>
      </linearGradient>
    </defs>
    <g transform="translate(26,0) scale(-1,1)">
      <path d="M20.8 4 C23.2 4 24 5.6 24 8 L24 32 C24 34.4 23.2 36 20.8 36 C19.3 36 18.1 35.3 16.9 34.2 L4.3 23.1 C2 21.1 2 18.9 4.3 16.9 L16.9 5.8 C18.1 4.7 19.3 4 20.8 4 Z"
        fill="url(#ytriGradR)" stroke="#4a3214" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M19.4 7.6 L7.2 18.3" stroke="rgba(255,255,255,0.68)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    </g>
  </svg>
`;

function bindInstantTapButton(btn, handler) {
  let downPt = null;
  let handledTs = 0;
  btn.addEventListener('pointerdown', (e) => {
    if (btn.disabled || (e.button !== undefined && e.button !== 0)) return;
    downPt = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  btn.addEventListener('pointerup', (e) => {
    if (!downPt || btn.disabled) return;
    if (downPt.id !== undefined && e.pointerId !== undefined && e.pointerId !== downPt.id) return;
    const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
    downPt = null;
    if (dist <= 16) {
      handledTs = performance.now();
      armGhostClickShield();
      handler(e);
    }
  });
  btn.addEventListener('pointercancel', () => {
    downPt = null;
  });
  btn.onclick = (e) => {
    if (btn.disabled || performance.now() - handledTs < 450) return;
    handledTs = performance.now();
    handler(e);
  };
}

// Screen 03: De-textualized Auto-Paginated 11x4 Ground + All 6 Calibrated Containers + Bottom Dual Bar
function renderJunkyardScreen() {
  const loc = LOCATIONS.find((l) => l.id === state.currentSiteId) || LOCATIONS[0];
  const cont = getCurrentContainer(state);
  const cellPx = cont.cellPx || 32;
  const m = getStageMetrics();
  const usableExtra = Math.min(240, m.extraH);
  const dynamicGroundTop = Math.round(m.skyPad + (cont.groundTop || 218) + usableExtra * 0.36);
  const dynamicBagTop = Math.round(m.skyPad + (cont.bagTop || 454) + usableExtra * 0.72);
  const layer = document.createElement('div');
  layer.className = 'screen-layer is-junkyard-layer';
  layer.style.backgroundImage = `url('${loc.bg}')`;

  const hud = document.createElement('div');
  hud.className = 'hud-top-row hud-compact';
  hud.style.gap = '5px';
  const canSwitchSiteNow = hasAnyOtherSwitchableOutingSite(state);
  hud.innerHTML = `
    ${renderHandbookBtnHtml('btn-open-handbook-junk')}
    <button class="pill-badge pill-mint pill-site-switch ${canSwitchSiteNow ? '' : 'is-switch-locked'}" id="btn-switch-site" title="${canSwitchSiteNow ? '切换拾荒地点' : '今日翻找次数已用完'}">
      <span>${loc.name}</span>
      ${canSwitchSiteNow ? UI_ICONS.swap : ''}
    </button>
    <div class="hud-capsule-spacer" aria-hidden="true"></div>
  `;
  layer.appendChild(hud);

  const activeSiteEvEntry = getActiveUnlockedEventEntry();
  if (activeSiteEvEntry && activeSiteEvEntry.loc.id === loc.id) {
    const evTier = activeSiteEvEntry.ev.tier || 1;
    const evStrip = document.createElement('div');
    evStrip.className = `junkyard-event-strip tier-${evTier}`;
    evStrip.innerHTML = `${getEventTierIconHtml(evTier)}<span class="ev-strip-title">${stripLeadingEmoji(activeSiteEvEntry.ev.title)}</span><span>·</span><strong>${formatEventEffectHtml(activeSiteEvEntry.ev.effectLabel)}</strong>`;
    layer.appendChild(evStrip);
  }

  // 1. De-textualized Auto-Paginated 11x4 Ground Mat
  const curPage = state.groundPage || 0;
  const pageCount = Math.max(1, state.groundPageCount || 1);
  const pageItems = state.groundItems.filter((g) => (g.page || 0) === curPage);

  const groundWrap = document.createElement('div');
  groundWrap.className = 'ground-mat-wrap';
  groundWrap.style.top = `${dynamicGroundTop}px`;
  if (pageCount > 1) {
    const leftCount = state.groundItems.filter((g) => (g.page || 0) < curPage).length;
    const rightCount = state.groundItems.filter((g) => (g.page || 0) > curPage).length;
    const dotsHtml = Array.from(
      { length: pageCount },
      (_, idx) =>
        `<button class="ground-page-dot ${idx === curPage ? 'active' : ''}" data-gpage="${idx}" aria-label="第${
          idx + 1
        }页"></button>`
    ).join('');
    groundWrap.innerHTML = `
      <button class="ground-side-tri tri-left" id="btn-gpage-prev" ${curPage <= 0 ? 'disabled' : ''} aria-label="上一页">
        ${YELLOW_TRI_LEFT_SVG}
        ${leftCount > 0 ? `<span class="tri-page-count">${leftCount}</span>` : ''}
      </button>
      <button class="ground-side-tri tri-right" id="btn-gpage-next" ${curPage >= pageCount - 1 ? 'disabled' : ''} aria-label="下一页">
        ${YELLOW_TRI_RIGHT_SVG}
        ${rightCount > 0 ? `<span class="tri-page-count">${rightCount}</span>` : ''}
      </button>
      <div class="ground-page-dots">${dotsHtml}</div>
    `;
  }
  const groundGrid = buildPolyGridDOM(
    'ground',
    GROUND_COLS,
    GROUND_ROWS,
    pageItems,
    loc.groundTheme || 'theme-ground-res',
    cellPx
  );
  groundWrap.appendChild(groundGrid);
  if (
    state.day === 1 &&
    state.groundItems.length === 0 &&
    state.bagItems.length === 0 &&
    state.digsLeft > 0 &&
    !ui.isDigging
  ) {
    const gHint = document.createElement('div');
    gHint.className = 'junk-stage-watermark';
    gHint.textContent = '点右下「翻找」开始拾荒';
    groundWrap.appendChild(gHint);
  }
  layer.appendChild(groundWrap);

  // 2. Unwarped Organic Bag / Cart / Tricycle Sprite + 1:1 Inscribed Grid (auto-centers asymmetric handles!)
  const bagW = cont.cols * cellPx;
  const bagH = cont.rows * cellPx;
  const { sw, sh, ix, iy, iw } = cont.calib;
  const scale = bagW / iw;
  const spriteW = sw * scale;
  const spriteH = sh * scale;
  const spriteLeft = -ix * scale;
  const spriteTop = -iy * scale;
  // Center the full vehicle visual bounding box around stage center x=207px!
  const spriteCenterRelGrid = spriteLeft + spriteW / 2;
  const bagLeftPx = 207 - spriteCenterRelGrid;

  const bagWrap = document.createElement('div');
  bagWrap.className = `bag-stage-wrap ${ui.justBagCaught ? 'bag-catch-bump' : ''}`;
  ui.justBagCaught = false;
  bagWrap.style.width = `${bagW}px`;
  bagWrap.style.height = `${bagH}px`;
  bagWrap.style.left = `${Math.round(bagLeftPx)}px`;
  bagWrap.style.top = `${dynamicBagTop}px`;
  bagWrap.style.transform = 'none';
  bagWrap.innerHTML = `
    <img draggable="false" class="bag-sprite-bg" src="${cont.sprite}" alt="${cont.name}"
      style="width:${spriteW.toFixed(1)}px;height:${spriteH.toFixed(1)}px;left:${spriteLeft.toFixed(1)}px;top:${spriteTop.toFixed(1)}px;" />
  `;
  const bagGrid = buildPolyGridDOM(
    'bag',
    cont.cols,
    cont.rows,
    state.bagItems,
    cont.gridTheme || 'theme-vest-bag',
    cellPx
  );
  bagWrap.appendChild(bagGrid);
  if (
    state.day === 1 &&
    state.groundItems.length > 0 &&
    state.bagItems.length === 0 &&
    !(state.stats?.totalItemsLooted > 0)
  ) {
    const bHint = document.createElement('div');
    bHint.className = 'junk-stage-watermark is-bag-hint';
    bHint.textContent = (state.containerTier || 1) <= 2 ? '拖入或双击物品装袋' : '拖入或双击物品装车';
    bagWrap.appendChild(bHint);
  }
  layer.appendChild(bagWrap);

  // Exclusive Resident Neighborhood Cats for This Scavenging Site (2 per site, 0 overlap, 4-pose interactive!)
  const groundGridBotPx = dynamicGroundTop + GROUND_ROWS * cellPx + 2;
  const groundBotPx = groundGridBotPx + (pageCount > 1 ? 20 : 0);
  const bagVisTopPx = Math.round(dynamicBagTop + spriteTop);
  mountSceneCats(layer, 'junkyard', {
    siteId: loc.id,
    stageW: 414,
    stageH: m.stageH,
    skyPad: m.skyPad,
    hasEventStrip: !!(activeSiteEvEntry && activeSiteEvEntry.loc.id === loc.id),
    dynamicGroundTop,
    groundGridBot: groundGridBotPx,
    groundBot: groundBotPx,
    dynamicBagTop,
    bagVisTop: bagVisTopPx,
    containerTier: cont.tier || 1,
  });

  // 3. Ergonomic Bottom Thumb Bar: [收工回家] (left) + [翻找 (X/Y)] (right)
  const digsEmpty = state.digsLeft <= 0 && !ui.isDigging;
  const bot = document.createElement('div');
  bot.className = `junkyard-bottom-bar ${digsEmpty ? 'is-digs-empty' : ''}`;

  const homeBtn = document.createElement('button');
  homeBtn.className = `btn-primary-cta return-green btn-return-side ${
    digsEmpty ? 'is-ready-home' : ''
  }`;
  homeBtn.id = 'btn-go-home';
  homeBtn.innerHTML = `${UI_ICONS.home}<span>收工回家</span>`;
  bindInstantTapButton(homeBtn, requestReturnHome);
  bot.appendChild(homeBtn);

  const effMaxDigs = getEffectiveDailyDigMax(state);
  const digBtn = document.createElement('button');
  digBtn.className = 'btn-primary-cta btn-dig-main';
  if (ui.isDigging) {
    digBtn.innerHTML = `
      <div class="dig-progress-fill normal-sweep"></div>
      <span class="dig-label-span" id="dig-btn-label-span">${ui.digPhaseLabel || `${UI_ICONS.search}<span>翻找中…</span>`}</span>
    `;
  } else if (state.digsLeft > 0) {
    digBtn.innerHTML = `<span class="dig-label-span">${UI_ICONS.search}<span>翻找 (${state.digsLeft}/${effMaxDigs})</span></span>`;
    bindInstantTapButton(digBtn, () => {
      triggerInteractiveDig();
    });
  } else {
    digBtn.disabled = true;
    digBtn.innerHTML = `<span class="dig-label-span">${UI_ICONS.search}<span>翻找 (0/${effMaxDigs})</span></span>`;
  }
  bot.appendChild(digBtn);
  layer.appendChild(bot);

  appRoot.appendChild(layer);

  // Click blank space (empty grid cell or scene floor/sky) deselects current polyomino & hides tooltip!
  layer.addEventListener('pointerdown', (e) => {
    if (ui.isDigging) return;
    if (
      ui.selectedPolyUid !== null &&
      !e.target.closest('.poly-hit-cell, .rotate-btn-circle, button, .ground-page-dot')
    ) {
      ui.selectedPolyUid = null;
      lastPolyTap = { uid: null, grid: null, ts: 0, x: 0, y: 0, justSelected: false };
      render();
    }
  });

  if (ui.selectedPolyUid) {
    const selEl = layer.querySelector(`.placed-poly-item[data-poly-uid="${ui.selectedPolyUid}"]`);
    if (selEl && selEl.dataset.tooltipText) {
      const inGround = !!selEl.closest('.ground-mat-wrap');
      const inBag = !!selEl.closest('.bag-stage-wrap');
      mountStageFloatingTooltip(layer, selEl, selEl.dataset.tooltipText, {
        minX: 12,
        minY: m.skyPad + 78,
        gap: inGround ? 6 : 8,
        anchorYEl: inGround ? groundWrap : inBag ? bagWrap : selEl,
        hideArrow: inGround || inBag,
      });
    }
  }

  const hbJunkBtn = document.getElementById('btn-open-handbook-junk');
  if (hbJunkBtn) {
    hbJunkBtn.onclick = () => {
      if (ui.isDigging) return;
      openHandbookModal('compendium');
    };
  }

  document.getElementById('btn-switch-site').onclick = () => {
    if (ui.isDigging) return;
    if (!hasAnyOtherSwitchableOutingSite(state)) {
      playSfx('click');
      showToast('今日翻找次数已用完，收拾好即可回家');
      return;
    }
    state.screen = 'map';
    playSfx('click');
    render();
  };

  const prevBtn = document.getElementById('btn-gpage-prev');
  if (prevBtn) {
    prevBtn.onclick = () => {
      if (ui.isDigging) return;
      if (state.groundPage > 0) {
        state.groundPage -= 1;
        ui.selectedPolyUid = null;
        playSfx('click');
        render();
      }
    };
  }
  const nextBtn = document.getElementById('btn-gpage-next');
  if (nextBtn) {
    nextBtn.onclick = () => {
      if (ui.isDigging) return;
      if (state.groundPage < state.groundPageCount - 1) {
        state.groundPage += 1;
        ui.selectedPolyUid = null;
        playSfx('click');
        render();
      }
    };
  }
  groundWrap.querySelectorAll('.ground-page-dot').forEach((dotEl) => {
    dotEl.onclick = () => {
      if (ui.isDigging) return;
      const targetP = Number(dotEl.dataset.gpage);
      if (!Number.isNaN(targetP) && targetP !== state.groundPage) {
        state.groundPage = targetP;
        ui.selectedPolyUid = null;
        playSfx('click');
        render();
      }
    };
  });
}

function buildPolyGridDOM(gridName, cols, rows, itemsList, themeCls = 'theme-ground-res', cellPx = 32) {
  const grid = document.createElement('div');
  grid.className = `poly-grid ${themeCls}`;
  grid.id = `poly-grid-${gridName}`;
  grid.style.width = `${cols * cellPx}px`;
  grid.style.height = `${rows * cellPx}px`;
  grid.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;
  grid.style.gridTemplateRows = `repeat(${rows}, ${cellPx}px)`;

  for (let i = 0; i < cols * rows; i++) {
    const c = document.createElement('div');
    const colIdx = i % cols;
    const rowIdx = Math.floor(i / cols);
    const cls = ['poly-grid-cell'];
    if (colIdx === cols - 1) cls.push('is-last-col');
    if (rowIdx === rows - 1) cls.push('is-last-row');
    if (rowIdx === 0 && colIdx === 0) cls.push('is-tl');
    if (rowIdx === 0 && colIdx === cols - 1) cls.push('is-tr');
    if (rowIdx === rows - 1 && colIdx === 0) cls.push('is-bl');
    if (rowIdx === rows - 1 && colIdx === cols - 1) cls.push('is-br');
    c.className = cls.join(' ');
    grid.appendChild(c);
  }

  const rapport = getRapportPct(state);

  const newBadgeTargetUidByItem = new Map();
  if (gridName === 'ground') {
    itemsList.forEach((it) => {
      const d = ITEMS[it.itemId];
      if (!d || !isCompendiumCollectible(d) || state.compendiumUnlocked[it.itemId]) return;
      if (state.bagItems.some((b) => b.itemId === it.itemId)) return;
      const sm = ui.justSpawnedMeta.get(it.uid);
      if (!newBadgeTargetUidByItem.has(it.itemId) || sm?.isNew) {
        newBadgeTargetUidByItem.set(it.itemId, it.uid);
      }
    });
  }

  itemsList.forEach((inst) => {
    const def = ITEMS[inst.itemId];
    if (!def) return;
    const bounds = getShapeBounds(inst.shape);
    const isSel = ui.selectedPolyUid === inst.uid;
    const isConcealed = gridName === 'ground' && ui.concealedSpawnUids.has(inst.uid);
    const spawnMeta = gridName === 'ground' ? ui.justSpawnedMeta.get(inst.uid) : null;
    const isJustPlaced = ui.justPlacedPolyUid === inst.uid;

    const el = document.createElement('div');
    el.className = `placed-poly-item ${isSel ? 'selected' : ''} ${
      isConcealed ? 'concealed-during-dig' : ''
    } ${spawnMeta ? 'just-tossed-in' : ''} ${!spawnMeta && isJustPlaced ? 'item-drop-pop' : ''}`;
    el.dataset.polyUid = inst.uid;
    el.style.left = `${inst.x * cellPx}px`;
    el.style.top = `${inst.y * cellPx}px`;
    el.style.width = `${bounds.w * cellPx}px`;
    el.style.height = `${bounds.h * cellPx}px`;

    if (spawnMeta) {
      const gridMidX = (cols * cellPx) / 2;
      const itemMidX = (inst.x + bounds.w / 2) * cellPx;
      const tossDx = gridMidX - itemMidX;
      const tossDy = -(inst.y * cellPx + 54);
      el.style.setProperty('--toss-dx', `${tossDx.toFixed(1)}px`);
      el.style.setProperty('--toss-dy', `${tossDy.toFixed(1)}px`);
      el.style.setProperty('--toss-delay', `${spawnMeta.idx * 55}ms`);
    }

    const rotDeg = inst.rotation || 0;
    const swappedAxes = rotDeg % 180 !== 0;
    const isIrregularShape = inst.shape.length < bounds.w * bounds.h;
    const fillRatio = def.prealigned ? (isIrregularShape ? 0.94 : 0.98) : 0.90;
    const imgW = (swappedAxes ? bounds.h : bounds.w) * cellPx * fillRatio;
    const imgH = (swappedAxes ? bounds.w : bounds.h) * cellPx * fillRatio;

    const range = getPriceRange(def, rapport);
    const priceText = def.isScratchCard
      ? '带回家刮开'
      : def.isMysteryBox
      ? `直卖 ¥${range.min.toFixed(1)} · 可拆盒`
      : formatPriceRangeText(range);

    const isUncollected = isCompendiumCollectible(def) && !state.compendiumUnlocked[inst.itemId];
    const alreadyPackedCopy =
      gridName === 'ground' && isUncollected && state.bagItems.some((b) => b.itemId === inst.itemId);

    if (isSel) {
      const colNote = isUncollected && !alreadyPackedCopy ? ' · 未收录' : '';
      el.dataset.tooltipText = `${def.name}${colNote} · ${priceText}`;
    }

    const normShapeKey = (sh) => sh.map(([x, y]) => `${x},${y}`).sort().join('|');
    const canRotate =
      inst.shape.length > 1 && normShapeKey(inst.shape) !== normShapeKey(rotateShape90(inst.shape));

    const isIrregular = inst.shape.length < bounds.w * bounds.h;
    el.style.pointerEvents = 'none';
    // Smaller items render above larger concave items so pocketed small items are NEVER visually swallowed!
    el.style.zIndex = String(isSel ? 45 : 28 - Math.min(9, inst.shape.length));
    if (isIrregular && isSel) {
      el.style.background = 'transparent';
      el.style.outline = 'none';
    }
    const cellPadsHtml = inst.shape
      .map(
        ([dx, dy]) =>
          `<div class="poly-hit-cell" style="position:absolute;left:${dx * cellPx}px;top:${
            dy * cellPx
          }px;width:${cellPx}px;height:${cellPx}px;pointer-events:auto;touch-action:none;cursor:grab;${
            isIrregular && isSel
              ? 'background:rgba(82,172,227,0.28);border:1.5px solid #4ca6df;border-radius:5px;'
              : ''
          }"></div>`
      )
      .join('');

    // Anchor badges & rotate button strictly to actual OCCUPIED cells in inst.shape
    // so concave items (whose bounding-box corners are empty!) NEVER float badges over neighboring items!
    const anchorNewCell = [...inst.shape].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0] || [0, 0];
    const anchorRotCell = [...inst.shape].sort((a, b) => a[1] - b[1] || b[0] - a[0])[0] || [bounds.w - 1, 0];
    const newBadgeLeft = anchorNewCell[0] * cellPx + 2;
    const newBadgeTop = anchorNewCell[1] * cellPx + 2;
    const popBadgeLeft = (anchorNewCell[0] + 0.5) * cellPx;
    const popBadgeTop = anchorNewCell[1] * cellPx - 10;
    const rotBtnLeft = Math.max(2, (anchorRotCell[0] + 1) * cellPx - 18);
    const rotBtnTop = anchorRotCell[1] * cellPx - 4;

    const rotOverlapsNew =
      isSel &&
      canRotate &&
      anchorNewCell[0] === anchorRotCell[0] &&
      anchorNewCell[1] === anchorRotCell[1];
    const isFirstGroundNewCopy =
      gridName !== 'ground' || newBadgeTargetUidByItem.get(inst.itemId) === inst.uid;
    const showUncollectedTag =
      gridName === 'ground' &&
      isUncollected &&
      !alreadyPackedCopy &&
      isFirstGroundNewCopy &&
      !rotOverlapsNew;

    el.innerHTML = `
      ${cellPadsHtml}
      <img draggable="false" src="${def.sprite3d}" alt="${def.name}" style="width:${imgW}px;height:${imgH}px;transform:rotate(${rotDeg}deg);" />
      ${
        showUncollectedTag
          ? `<span class="uncollected-corner-tag ${
              spawnMeta?.isNew ? 'is-reveal-after-pop' : ''
            }" style="left:${newBadgeLeft}px;top:${newBadgeTop}px;" title="未收录新图鉴">新</span>`
          : ''
      }
      ${
        spawnMeta?.isNew
          ? `<span class="new-comp-badge" style="left:${popBadgeLeft}px;top:${popBadgeTop}px;">${UI_ICONS.bookMini}<span>未收录</span></span>`
          : ''
      }
      ${
        isSel && canRotate
          ? `<button class="rotate-btn-circle" style="pointer-events:auto;left:${rotBtnLeft}px;top:${rotBtnTop}px;right:auto;" title="顺时针旋转90°">${UI_ICONS.rotate}</button>`
          : ''
      }
    `;

    const popBadge = el.querySelector('.new-comp-badge');
    if (popBadge) {
      popBadge.addEventListener('animationend', () => popBadge.remove(), { once: true });
    }

    el.onpointerdown = (e) => startPolyDrag(e, inst, gridName, el);
    el.oncontextmenu = (ev) => {
      ev.preventDefault();
      if (ui.isDigging) return;
      ui.selectedPolyUid = inst.uid;
      if (canRotate) {
        rotateSelectedPolyItem(inst.uid);
      } else {
        render();
      }
    };

    const rotBtn = el.querySelector('.rotate-btn-circle');
    if (rotBtn) {
      let rotBtnArmed = false;
      rotBtn.onpointerdown = (ev) => {
        rotBtnArmed = true;
        ev.stopPropagation();
      };
      rotBtn.onclick = (ev) => {
        ev.stopPropagation();
        if (!rotBtnArmed) return;
        rotBtnArmed = false;
        const now = performance.now();
        if (
          lastPolyTap.justSelected &&
          lastPolyTap.uid === inst.uid &&
          lastPolyTap.grid === gridName &&
          now - lastPolyTap.ts < 250 &&
          Math.hypot(ev.clientX - lastPolyTap.x, ev.clientY - lastPolyTap.y) <= 9
        ) {
          lastPolyTap = { uid: null, grid: null, ts: 0, x: 0, y: 0, justSelected: false };
          if (gridName === 'ground') {
            const liveGroundItem = state.groundItems.find((g) => g.uid === inst.uid);
            if (liveGroundItem) {
              autoPackItemToBag(liveGroundItem);
              return;
            }
          } else if (gridName === 'bag') {
            const liveBagItem = state.bagItems.find((b) => b.uid === inst.uid);
            if (liveBagItem) {
              autoUnloadBagItemToGround(liveBagItem);
              return;
            }
          }
        }
        lastPolyTap = { uid: null, grid: null, ts: 0, x: 0, y: 0, justSelected: false };
        rotateSelectedPolyItem(inst.uid);
      };
    }

    grid.appendChild(el);
  });

  if (gridName === 'ground' && ui.justSpawnedMeta.size > 0) {
    ui.justSpawnedMeta.clear();
  }
  if (ui.justPlacedPolyUid && itemsList.some((x) => x.uid === ui.justPlacedPolyUid)) {
    ui.justPlacedPolyUid = null;
  }

  return grid;
}

// Screen 05: Sell Screen (Uses Cozy Evening Courtyard Backdrop & Flying Coin Register Cascade!)
function renderSellScreen() {
  if (ui.sellInspectUid && !state.warehouse.some((w) => w.uid === ui.sellInspectUid)) {
    ui.sellInspectUid = null;
  }
  if (ui.sellSelectedUids.size > 0) {
    const validUids = new Set(state.warehouse.map((w) => w.uid));
    for (const uid of [...ui.sellSelectedUids]) {
      if (!validUids.has(uid)) ui.sellSelectedUids.delete(uid);
    }
  }
  const isEvening = state.phase === 'evening';
  const layer = document.createElement('div');
  layer.className = 'screen-layer';
  mountCourtyardCelestialSky(layer, isEvening);

  const rapport = getRapportPct(state);

  const hud = document.createElement('div');
  hud.className = 'hud-top-row hud-compact';
  hud.style.gap = '5px';
  hud.innerHTML = `
    ${renderHandbookBtnHtml('btn-open-handbook-sell')}
    <div class="pill-badge pill-coral" id="hud-money-pill">${renderHudMoneyHtml(state.money)}</div>
    <div class="hud-capsule-spacer" aria-hidden="true"></div>
  `;
  layer.appendChild(hud);

  const npcWrap = document.createElement('div');
  npcWrap.className = 'npc-buyer-wrap is-static';
  npcWrap.innerHTML = `<img draggable="false" src="assets/npc_buyer.png${ASSET_VER}" alt="回收员" />`;
  layer.appendChild(npcWrap);

  const lower = document.createElement('div');
  lower.className = 'home-lower-panel sell-lower-panel';

  const hdr = document.createElement('div');
  hdr.className = 'panel-header-row';
  hdr.innerHTML = `
    <div class="panel-title-group is-sell">${HUD_COIN_SVG}<span class="panel-title-text">卖废品</span></div>
  `;
  lower.appendChild(hdr);

  const sellableWarehouse = state.warehouse.filter((s) => {
    const d = ITEMS[s.itemId];
    return d && d.sellable !== false;
  });

  const sellCatCounts = {};
  for (const sl of sellableWarehouse) {
    const d = ITEMS[sl.itemId];
    if (d) {
      const fk = getSellFilterKey(d);
      sellCatCounts[fk] = (sellCatCounts[fk] || 0) + 1;
    }
  }
  if (ui.sellFilter !== 'all' && !sellCatCounts[ui.sellFilter]) {
    ui.sellFilter = 'all';
  }
  const activeSellCatDefs = FILTER_TAB_DEFS.filter((f) => f.id !== 'all' && sellCatCounts[f.id] > 0);

  const cap = getWarehouseCapacity(state);
  const filteredSlots = sellableWarehouse.filter((s) => {
    const def = ITEMS[s.itemId];
    if (!def) return false;
    if (ui.sellFilter === 'all') return true;
    return getSellFilterKey(def) === ui.sellFilter;
  });
  const sellableFiltered = filteredSlots;
  const selectAllTargets =
    ui.sellFilter === 'box'
      ? sellableFiltered
      : sellableFiltered.filter((s) => !ITEMS[s.itemId]?.isMysteryBox);
  const allVisibleChecked =
    selectAllTargets.length > 0 && selectAllTargets.every((s) => ui.sellSelectedUids.has(s.uid));

  const filterWrap = document.createElement('div');
  filterWrap.className = 'filter-bar-wrap';
  const tabsRow = document.createElement('div');
  tabsRow.className = 'filter-tabs-row';

  const allSellBtn = document.createElement('button');
  allSellBtn.className = `filter-pill ${ui.sellFilter === 'all' ? 'active' : ''}`;
  allSellBtn.textContent = '全部';
  allSellBtn.onclick = () => {
    ui.sellFilter = 'all';
    ui.sellInspectUid = null;
    scrollMemory.wh.sell = 0;
    render();
  };
  tabsRow.appendChild(allSellBtn);

  if (activeSellCatDefs.length > 0) {
    activeSellCatDefs.forEach((f) => {
      const b = document.createElement('button');
      b.className = `filter-pill ${ui.sellFilter === f.id ? 'active' : ''}`;
      b.textContent = f.label;
      b.onclick = () => {
        ui.sellFilter = f.id;
        ui.sellInspectUid = null;
        scrollMemory.wh.sell = 0;
        render();
      };
      tabsRow.appendChild(b);
    });
  }
  filterWrap.appendChild(tabsRow);

  if (sellableFiltered.length > 0) {
    const highFiltered = sellableFiltered.filter((s) => {
      const d = ITEMS[s.itemId];
      return d && !d.isMysteryBox && getTodayUnitPrice(d, state.market, rapport).trend === 'up';
    });
    const allHighChecked =
      highFiltered.length > 0 &&
      highFiltered.every((s) => ui.sellSelectedUids.has(s.uid)) &&
      sellableFiltered.every((s) => (highFiltered.includes(s) ? true : !ui.sellSelectedUids.has(s.uid)));

    const quickActWrap = document.createElement('div');
    quickActWrap.className = 'sell-quick-actions';

    if (highFiltered.length > 0) {
      const selHighBtn = document.createElement('button');
      selHighBtn.type = 'button';
      selHighBtn.className = `sell-check-btn is-high-opt ${allHighChecked ? 'is-checked' : ''}`;
      selHighBtn.id = 'btn-sell-select-high';
      selHighBtn.setAttribute('role', 'checkbox');
      selHighBtn.setAttribute('aria-checked', allHighChecked ? 'true' : 'false');
      selHighBtn.innerHTML = `<span class="sell-chk-box">${UI_ICONS.checkTiny}</span><span>选高价</span>`;
      selHighBtn.title = '仅选中今日高价废品（自动跳过未拆盲盒）';
      selHighBtn.onclick = () => {
        ui.sellInspectUid = null;
        if (allHighChecked) {
          highFiltered.forEach((s) => ui.sellSelectedUids.delete(s.uid));
        } else {
          sellableFiltered.forEach((s) => ui.sellSelectedUids.delete(s.uid));
          highFiltered.forEach((s) => ui.sellSelectedUids.add(s.uid));
        }
        playSfx('click');
        render();
      };
      quickActWrap.appendChild(selHighBtn);
    }

    if (selectAllTargets.length > 0) {
      const selAllBtn = document.createElement('button');
      selAllBtn.type = 'button';
      selAllBtn.className = `sell-check-btn ${allVisibleChecked ? 'is-checked' : ''}`;
      selAllBtn.id = 'btn-sell-select-all';
      selAllBtn.setAttribute('role', 'checkbox');
      selAllBtn.setAttribute('aria-checked', allVisibleChecked ? 'true' : 'false');
      const allLabel = ui.sellFilter === 'all' ? '全选' : '全选本类';
      selAllBtn.innerHTML = `<span class="sell-chk-box">${UI_ICONS.checkTiny}</span><span>${allLabel}</span>`;
      selAllBtn.title =
        ui.sellFilter === 'box'
          ? '一键全选当前页未拆盲盒'
          : '一键全选普通废品（自动跳过未拆盲盒）';
      selAllBtn.onclick = () => {
        ui.sellInspectUid = null;
        if (allVisibleChecked) {
          selectAllTargets.forEach((s) => ui.sellSelectedUids.delete(s.uid));
        } else {
          selectAllTargets.forEach((s) => ui.sellSelectedUids.add(s.uid));
          if (selectAllTargets.length < sellableFiltered.length) {
            showToast('已全选废品，盲盒需单独点选');
          }
        }
        playSfx('click');
        render();
      };
      quickActWrap.appendChild(selAllBtn);
    }
    if (quickActWrap.children.length > 0) {
      hdr.appendChild(quickActWrap);
    }
  }
  lower.appendChild(filterWrap);

  const whCard = document.createElement('div');
  whCard.className = 'warehouse-card';
  const whGrid = document.createElement('div');
  whGrid.className = 'warehouse-grid';

  let inspectedCellEl = null;
  let inspectedTipText = '';

  const totalCells =
    ui.sellFilter === 'all' ? Math.max(15, cap) : Math.max(15, Math.ceil(filteredSlots.length / 5) * 5);
  for (let i = 0; i < totalCells; i++) {
    const slot = filteredSlots[i];
    const cell = document.createElement('div');
    if (slot) {
      const def = ITEMS[slot.itemId];
      const checked = ui.sellSelectedUids.has(slot.uid);
      const { price, trend } = getTodayUnitPrice(def, state.market, rapport);
      const range = getPriceRange(def, rapport);
      const isInspected = ui.sellInspectUid === slot.uid;

      const pillCls = trend === 'up' ? 'price-up' : trend === 'down' ? 'price-down' : 'price-flat';
      const arrow = trend === 'up' ? UI_ICONS.trendUp : trend === 'down' ? UI_ICONS.trendDown : '';

      cell.className = `wh-cell filled ${checked ? 'sell-selected' : ''}`;

      cell.innerHTML = `
        <span class="cell-count-top">×${slot.count}</span>
        <span class="cell-check-top ${checked ? 'checked' : ''}">${checked ? UI_ICONS.checkTiny : ''}</span>
        <img draggable="false" src="${def.spriteFlat}" alt="${def.name}" />
        <span class="price-pill ${pillCls}">${arrow}<span>¥${price.toFixed(1)}</span></span>
      `;

      if (isInspected) {
        inspectedCellEl = cell;
        inspectedTipText = `${def.name} · ${
          def.isMysteryBox ? `原盒直卖 ¥${price.toFixed(1)}` : `回收价 ${formatPriceRangeText(range)}`
        }`;
      }

      cell.onclick = () => {
        if (ui.sellSelectedUids.has(slot.uid)) {
          ui.sellSelectedUids.delete(slot.uid);
          if (ui.sellInspectUid === slot.uid) ui.sellInspectUid = null;
        } else {
          ui.sellSelectedUids.add(slot.uid);
          ui.sellInspectUid = slot.uid;
        }
        playSfx('click');
        render();
      };
    } else {
      cell.className = 'wh-cell';
    }
    whGrid.appendChild(cell);
  }

  whCard.appendChild(whGrid);
  if (sellableWarehouse.length === 0) {
    const hasScratchOnly = state.warehouse.some((s) => ITEMS[s.itemId]?.isScratchCard);
    const soldAnyThisVisit = (state.visitSoldTenths || 0) > 0;
    const emptySellHint = document.createElement('div');
    emptySellHint.className = 'wh-empty-watermark is-sell-empty';
    emptySellHint.textContent = hasScratchOnly
      ? soldAnyThisVisit
        ? '可售废品已卖完 · 刮卡回小院刮开'
        : '仓库无可售物品 · 刮卡回小院刮开'
      : soldAnyThisVisit
      ? '已全部卖完'
      : '仓库暂无可售物品';
    whCard.appendChild(emptySellHint);
  }
  lower.appendChild(whCard);

  let totalPayout = 0;
  let freedSlots = 0;
  let hiddenSelectedSlots = 0;
  const visibleUidSet = new Set(filteredSlots.map((s) => s.uid));
  for (const slot of state.warehouse) {
    const def = ITEMS[slot.itemId];
    if (!def || def.sellable === false) continue;
    const { price } = getTodayUnitPrice(def, state.market, rapport);
    if (ui.sellSelectedUids.has(slot.uid)) {
      totalPayout += price * slot.count;
      freedSlots += 1;
      if (!visibleUidSet.has(slot.uid)) hiddenSelectedSlots += 1;
    }
  }
  totalPayout = roundToTenth(totalPayout);

  const isSellEmpty = sellableWarehouse.length === 0;
  const ctaWrap = document.createElement('div');
  ctaWrap.className = `sell-bottom-bar ${isSellEmpty ? 'is-sell-empty' : ''}`;

  const finishSellBtn = document.createElement('button');
  finishSellBtn.className = `btn-primary-cta return-green btn-sell-finish-side ${
    isSellEmpty ? 'is-ready-home' : ''
  }`;
  finishSellBtn.id = 'btn-sell-done-home';
  finishSellBtn.innerHTML = `${UI_ICONS.home}<span>结束出售</span>`;
  bindInstantTapButton(finishSellBtn, () => {
    ui.sellSelectedUids.clear();
    ui.sellInspectUid = null;
    state.screen = 'home';
    playSfx('click');
    render();
  });
  ctaWrap.appendChild(finishSellBtn);

  const sellBtn = document.createElement('button');
  sellBtn.id = 'btn-sell-commit';
  if (isSellEmpty) {
    sellBtn.className = 'btn-primary-cta btn-sell-main';
    sellBtn.disabled = true;
    sellBtn.textContent = (state.visitSoldTenths || 0) > 0 ? '已全部售出' : '无可售物品';
  } else {
    sellBtn.className = `btn-primary-cta btn-sell-main ${
      freedSlots > 0 && hiddenSelectedSlots > 0 ? 'has-sub-note' : ''
    }`;
    sellBtn.disabled = freedSlots === 0;
    const sellPayoutStr = totalPayout >= 10000 ? formatCompactMoney(totalPayout) : totalPayout.toFixed(1);
    sellBtn.innerHTML =
      freedSlots > 0
        ? `${HUD_COIN_SVG}<span>确认出售 ¥${sellPayoutStr}</span>${
            hiddenSelectedSlots > 0 ? `<span class="sell-cta-sub">(+${hiddenSelectedSlots}格)</span>` : ''
          }`
        : `点选物品出售`;
    bindInstantTapButton(sellBtn, () => {
      if (freedSlots === 0) return;
      // Capture screen positions of checked cells for flying gold coin origins!
      const origins = [];
      whGrid.querySelectorAll('.wh-cell.sell-selected').forEach((cEl) => {
        const r = cEl.getBoundingClientRect();
        if (r.width > 0) {
          origins.push(clientPointToStageCoords(r.left + r.width / 2, r.top + r.height / 2));
        }
      });

      const oldMoney = state.money;
      const soldSlots = state.warehouse.filter((s) => ui.sellSelectedUids.has(s.uid));
      state.warehouse = state.warehouse.filter((s) => !ui.sellSelectedUids.has(s.uid));
      ui.sellSelectedUids.clear();
      ui.sellInspectUid = null;
      state.money = +(state.money + totalPayout).toFixed(1);
      state.totalEarnedEver = +((state.totalEarnedEver || 0) + totalPayout).toFixed(1);
      recordSaleMetrics(state, soldSlots, totalPayout);
      compactStorageStacks(state);
      drainOverflowIntoWarehouse(state);
      const soldVillaItem = soldSlots.some((s) => ITEMS[s.itemId]?.siteId === 'villa');
      if (soldVillaItem) {
        if (!state.stats) state.stats = createDefaultStats();
        state.stats.lootedVillaEver = true;
      }
      const shouldShowVillaCard = !!(soldVillaItem && !state.stats?.villaMilestoneShown);
      if (shouldShowVillaCard) {
        if (!Array.isArray(state.pendingCelebrations)) state.pendingCelebrations = [];
        if (!state.pendingCelebrations.some((c) => c?.kind === 'villaMilestone')) {
          state.pendingCelebrations.push({ kind: 'villaMilestone' });
        }
      }
      saveState();
      // Stay right on the Sell screen so the player can continue checking & selling more items!
      render();
      triggerCoinGainJuice(totalPayout, oldMoney, state.money, origins);
      flushCelebrations();
    });
  }
  ctaWrap.appendChild(sellBtn);
  lower.appendChild(ctaWrap);

  layer.appendChild(lower);
  appRoot.appendChild(layer);
  // Restore scroll position synchronously BEFORE mounting floating tooltip so bottom rows NEVER jump to top!
  whCard.scrollTop = scrollMemory.wh.sell || 0;

  // Tap blank space (empty cells or outside grid) clears floating price inspection bubble without breaking scrollbar drag
  let sellBlankDown = null;
  layer.addEventListener('pointerdown', (e) => {
    if (ui.sellInspectUid === null || e.target === whCard || e.target.closest('.wh-cell.filled, button')) {
      sellBlankDown = null;
      return;
    }
    sellBlankDown = { x: e.clientX, y: e.clientY, st: whCard.scrollTop };
  });
  layer.addEventListener('pointerup', (e) => {
    if (!sellBlankDown) return;
    const down = sellBlankDown;
    sellBlankDown = null;
    if (
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 &&
      Math.abs(whCard.scrollTop - down.st) < 3 &&
      ui.sellInspectUid !== null
    ) {
      armGhostClickShield();
      ui.sellInspectUid = null;
      render();
    }
  });

  if (inspectedCellEl && inspectedTipText) {
    const whCardRect = whCard.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    const sc = layerRect.width / (layer.offsetWidth || 414) || 1;
    const whSafeTop = (whCardRect.top - layerRect.top) / sc + 2;
    mountStageFloatingTooltip(layer, inspectedCellEl, inspectedTipText, {
      minX: 22,
      minY: whSafeTop,
      scrollContainer: whCard,
    });
  }

  const hbSellBtn = document.getElementById('btn-open-handbook-sell');
  if (hbSellBtn) {
    hbSellBtn.onclick = () => openHandbookModal('compendium');
  }
}

// ============================================================================
// Modals: Unified 「暖木手账 · 立体糖果绘本」 Modal System (All 12 Modals)
// ============================================================================
const SB_ICONS = {
  warn: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L21 19.5H3L12 3.5Z" fill="#ffd447" stroke="#5c3508" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 9.5V14" stroke="#5c3508" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="17" r="1.3" fill="#5c3508"/></svg>`,
  buyerCoin: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" fill="#d9f9ec" stroke="#1e6b4f" stroke-width="2.2"/><path d="M9 10.5H15M9.5 14H14.5M12 7.5V16.5" stroke="#1e6b4f" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  coin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#ffd447" stroke="#8c5308" stroke-width="2.2"/><path d="M9 10H15M9.5 13.5H14.5M12 7.5V16.5" stroke="#8c5308" stroke-width="2" stroke-linecap="round"/></svg>`,
  bin: `<svg viewBox="0 0 24 24" fill="none"><path d="M5 7H19M9 7V5.2C9 4.5 9.5 4 10.2 4H13.8C14.5 4 15 4.5 15 5.2V7M7 7L8 19C8.1 19.8 8.7 20.4 9.5 20.4H14.5C15.3 20.4 15.9 19.8 16 19L17 7" stroke="#246394" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.2 10.8V16.2M13.8 10.8V16.2" stroke="#246394" stroke-width="2" stroke-linecap="round"/></svg>`,
  binClean: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none"><path d="M5 7.5H19M9 7.5V5.5C9 4.7 9.6 4 10.5 4H13.5C14.4 4 15 4.7 15 5.5V7.5M6.8 7.5L7.8 19C7.9 19.9 8.6 20.5 9.5 20.5H14.5C15.4 20.5 16.1 19.9 16.2 19L17.2 7.5" fill="#9fd7fb" stroke="#2c6f9e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.8 2.8L19.4 4.2L20.8 4.8L19.4 5.4L18.8 6.8L18.2 5.4L16.8 4.8L18.2 4.2L18.8 2.8Z" fill="#f5b92a"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L14.5 8.8L20.3 9.5L16 13.5L17.1 19.2L12 16.4L6.9 19.2L8 13.5L3.7 9.5L9.5 8.8L12 3.5Z" fill="#ffd447" stroke="#5c3508" stroke-width="2" stroke-linejoin="round"/></svg>`,
  medal: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="9.5" r="5.2" fill="#ffe169" stroke="#5c3508" stroke-width="2"/><path d="M9.2 14L8 20.5L12 18.2L16 20.5L14.8 14" fill="#ea623b" stroke="#5c3508" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  crown: `<svg width="36" height="36" viewBox="0 0 24 24" fill="none"><path d="M5 17.5H19V19.5H5V17.5Z" fill="#d98216" stroke="#5c3508" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.5 17.5L4 8.5L8.8 11.5L12 5.5L15.2 11.5L20 8.5L18.5 17.5H5.5Z" fill="#ffd954" stroke="#5c3508" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="4.2" r="1.4" fill="#ff744d" stroke="#5c3508" stroke-width="1.2"/></svg>`,
  box: `<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 9L12 5L19.5 9V16.5L12 20.5L4.5 16.5V9Z" fill="#e5d7ff" stroke="#53328a" stroke-width="2" stroke-linejoin="round"/><path d="M4.5 9L12 13L19.5 9M12 13V20.5" stroke="#53328a" stroke-width="1.9"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3L14.3 9.7L21 12L14.3 14.3L12 21L9.7 14.3L3 12L9.7 9.7L12 3Z" fill="#ffd954" stroke="#53328a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="none"><path d="M13 2.8L5.5 13.5H12L11 21.2L18.5 10.5H12L13 2.8Z" fill="#ffd447" stroke="#5c3508" stroke-width="2" stroke-linejoin="round"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none"><path d="M5 5.5H17.5C18.6 5.5 19.5 6.4 19.5 7.5V19H6.8C5.8 19 5 18.2 5 17.2V5.5Z" fill="#e2f7ee" stroke="#226e57" stroke-width="2" stroke-linejoin="round"/><path d="M9 10H15.5M9 13.8H13.5" stroke="#226e57" stroke-width="2" stroke-linecap="round"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.2" stroke="currentColor" stroke-width="2.4"/><path d="M15.8 15.8L20 20" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  searchBrown: `<svg viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.2" stroke="#6e461d" stroke-width="2.3"/><path d="M15.8 15.8L20 20" stroke="#6e461d" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  sparkleTint: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3L14.2 9.8L21 12L14.2 14.2L12 21L9.8 14.2L3 12L9.8 9.8L12 3Z" fill="currentColor" fill-opacity="0.20" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>`,
  checkCircle: `<svg viewBox="0 0 24 24" fill="none"><path d="M8 13L10.8 15.8L16.8 9.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="8.2" stroke="currentColor" stroke-width="2"/></svg>`,
  house: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 11L12 4.5L20 11V19.5H4V11Z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><rect x="9.5" y="13.5" width="5" height="6" stroke="currentColor" stroke-width="1.9"/></svg>`,
  cube: `<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 8.5L12 4.5L19.5 8.5V16.5L12 20.5L4.5 16.5V8.5Z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M4.5 8.5L12 12.5L19.5 8.5M12 12.5V20.5" stroke="currentColor" stroke-width="1.9"/></svg>`,
  rotateGuide: `<svg viewBox="0 0 24 24" fill="none"><path d="M19 12a7 7 0 1 1-2.05-4.95" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M19 4.5v4.3h-4.3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bookSmall: `<svg viewBox="0 0 24 24" fill="none"><path d="M5 4.5H17C18.1 4.5 19 5.4 19 6.5V19.5H6.5C5.7 19.5 5 18.8 5 18V4.5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 9H15M9 13H13.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  soundOn: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z" fill="#704a24"/><path d="M16.5 8.5C18 9.8 18 14.2 16.5 15.5M19 6C21.5 8.5 21.5 15.5 19 18" stroke="#704a24" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  soundOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z" fill="#9e876d"/><path d="M16.5 9.5L21 14M21 9.5L16.5 14" stroke="#b53d1e" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevronRight: `<svg class="inline-chev-right" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  closeX: `<svg class="modal-close-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/></svg>`,
};

function renderModalOverlay() {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  // Shield newly opened modal backdrops from trailing synthetic touch click events
  // when the trigger button/cell opened the modal on pointerdown/pointerup!
  backdrop.addEventListener(
    'click',
    (e) => {
      if (e.target === backdrop && performance.now() - lastModalOpenedAt < 220) {
        e.stopImmediatePropagation();
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true
  );

  if (ui.modal.type === 'catGift') {
    const { catId } = ui.modal.data || {};
    const cs = ensureCatState(state);
    const visitor = (cs.courtyard?.visitors || []).find((v) => v.catId === catId && v.gift);
    const catDef = CAT_BY_ID[catId];
    if (!visitor || !catDef) {
      ui.modal = null;
      return;
    }
    const gift = visitor.gift;
    const fedAtHome = gift.fromSiteId === 'home';
    const fromLoc = !fedAtHome ? LOCATIONS.find((l) => l.id === (gift.fromSiteId || catDef.siteId)) || LOCATIONS[0] : null;
    const isKeepsake = gift.kind === 'keepsake';
    const warmGift = isKeepsake
      ? WARM_GIFT_BY_ID[gift.warmGiftId] || WARM_GIFT_BY_ID[gift.keepsakeId] || CAT_WARM_GIFTS[0]
      : null;
    const itemDef = !isKeepsake ? ITEMS[gift.itemId] : null;
    const storyPreview = isKeepsake ? (warmGift?.story || '').replace('{cat}', catDef.name) : '';
    const whFullNow = state.warehouse.length >= getWarehouseCapacity(state);

    const giftBlockHtml = isKeepsake
      ? `
        <div class="cat-gift-showcase is-keepsake">
          <div class="cat-gift-icon-glow">
            <img draggable="false" src="${warmGift.icon}" alt="${warmGift.name}" />
          </div>
          <div class="cat-gift-info">
            <div class="cat-gift-badge is-keepsake">暖心小物 · 记入手账</div>
            <div class="cat-gift-name">${warmGift.name}</div>
            <div class="cat-gift-sub">不占仓库格子，记入「${catDef.name}」的相伴记事</div>
          </div>
        </div>
        <div class="cat-gift-diary-quote">“${storyPreview}”</div>
      `
      : `
        <div class="cat-gift-showcase">
          <div class="cat-gift-icon-glow">
            <img draggable="false" src="${itemDef?.sprite3d || ''}" alt="${itemDef?.name || '小礼'}" />
          </div>
          <div class="cat-gift-info">
            <div class="cat-gift-badge">${gift.kind === 'scratch' ? '猫咪叼来的幸运刮刮卡' : '猫咪叼来的神秘小盲盒'}</div>
            <div class="cat-gift-name">${itemDef?.name || '小礼物'} × 1</div>
            <div class="cat-gift-sub">${whFullNow ? '当前仓库已满，将安全放入暂存栏绝不丢失' : '直接收入小院仓库，随时可刮 / 可拆'}</div>
          </div>
        </div>
      `;

    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:356px;">
        <div class="sb-head tone-mint">
          <div class="sb-head-left">
            <span class="sb-emblem">${CAT_PAW_SVG}</span>
            <span class="sb-title">「${catDef.name}」来访送礼</span>
          </div>
          <button class="modal-close-btn" id="btn-close-cat-gift" title="稍后再收">${SB_ICONS.closeX}</button>
        </div>
        <div class="sb-body">
          <div class="cat-gift-hero">
            <div class="cat-gift-avatar">
              <img draggable="false" src="${catDef.sprites.sit}" alt="${catDef.name}" />
            </div>
            <div class="cat-gift-intro">
              <div class="cat-gift-intro-title">${fedAtHome ? '它记得你在小院喂的小鱼干！' : `它记得你在${fromLoc.name}喂的小鱼干！`}</div>
              <div class="cat-gift-intro-desc">今天悄悄跑到小院门口，把嘴里叼着的小礼物放在了你脚边~</div>
            </div>
          </div>
          ${giftBlockHtml}
          <div class="sb-btn-row" style="margin-top:12px;">
            <button class="sb-btn primary-mint" id="btn-claim-cat-gift">
              ${isKeepsake ? '收进相伴记事' : '开心收下回礼'}
            </button>
          </div>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeGiftModal = () => {
      ui.modal = null;
      render();
    };
    document.getElementById('btn-close-cat-gift').onclick = closeGiftModal;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeGiftModal();
    };
    document.getElementById('btn-claim-cat-gift').onclick = () => {
      const visitorPerch = HOME_PERCHES.find((p) => p.id === visitor.perchId);
      const res = claimCourtyardCatGift(state, catId, pushUnitToHomeStorage);
      ui.modal = null;
      if (res.ok) {
        saveState();
        playSfx('cat_gift');
        // Strictly obey ground-only belly rule! Wall cats nuzzle gently instead of flipping!
        if (visitorPerch?.layer === 'wall') {
          triggerCatPoseOverride(catId, 'sit', 'nuzzle', 2400);
        } else {
          triggerCatPoseOverride(catId, 'belly', 'belly', 3200);
        }
        if (res.kind === 'keepsake') {
          showToast(`已将「${res.keepsake?.name}」记入${catDef.name}的相伴记事！`);
        } else {
          showToast(`收下了${catDef.name}叼来的 ${res.itemDef?.name || '小礼物'}！`);
        }
      }
      render();
      flushCelebrations();
    };
    return;
  }

  if (ui.modal.type === 'catProfile') {
    const { catId } = ui.modal.data || {};
    const cs = ensureCatState(state);
    const catDef = CAT_BY_ID[catId];
    const rec = cs.met[catId];
    if (!catDef || !rec) {
      ui.modal = null;
      return;
    }
    backdrop.innerHTML = buildCatProfileCardHtml(catDef, rec, 'btn-close-cat-profile');
    appRoot.appendChild(backdrop);
    const closeProf = () => {
      ui.modal = null;
      render();
    };
    document.getElementById('btn-close-cat-profile').onclick = closeProf;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeProf();
    };
    return;
  }

  if (ui.modal.type === 'catFeedConfirm') {
    const { catId, siteId = null, idlePose = 'sit' } = ui.modal.data || {};
    const catDef = CAT_BY_ID[catId];
    if (!catDef) {
      ui.modal = null;
      return;
    }
    const met = isCatMet(state, catId);
    let skipChecked = false;
    backdrop.innerHTML = `
      <div class="cat-feed-confirm-card" role="dialog" aria-modal="true" aria-label="确认投喂小鱼干">
        <div class="cat-confirm-fish-icon">${CAT_ORB_FISH_SVG}</div>
        <div class="cat-confirm-msg">
          是否花费 <span class="cat-confirm-price"><span>${CAT_FEED_COST}</span>${HUD_COIN_SVG}</span> 购买小鱼干<br>并投喂给${met ? `「${catDef.name}」` : '这只小猫'}？
        </div>
        <button type="button" class="cat-confirm-check" id="btn-cat-skip-confirm" role="checkbox" aria-checked="false">
          <span class="cat-confirm-chk-box" aria-hidden="true"></span>
          <span>下次不再提示</span>
        </button>
        <div class="cat-confirm-btns">
          <button type="button" class="cat-confirm-cancel" id="btn-cat-feed-cancel">先不了</button>
          <button type="button" class="cat-confirm-ok" id="btn-cat-feed-ok">确认投喂</button>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeConfirm = () => {
      ui.modal = null;
      render();
    };
    const chkBtn = document.getElementById('btn-cat-skip-confirm');
    chkBtn.onclick = () => {
      skipChecked = !skipChecked;
      chkBtn.classList.toggle('is-checked', skipChecked);
      chkBtn.setAttribute('aria-checked', skipChecked ? 'true' : 'false');
      playSfx('click');
    };
    document.getElementById('btn-cat-feed-cancel').onclick = () => {
      playSfx('click');
      closeConfirm();
    };
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeConfirm();
    };
    document.getElementById('btn-cat-feed-ok').onclick = () => {
      const res = feedCatInState(state, catId, siteId);
      if (res.ok && skipChecked) {
        ensureCatState(state).skipFeedConfirm = true;
      }
      if (res.ok) {
        saveState();
        playSfx('cat_meow_happy');
        triggerCatLivingReaction(catId, 'eat', { idlePose, durationSec: 2.3 });
        triggerCatPoseOverride(catId, idlePose, 'feed', 2300);
      } else {
        playSfx('click');
      }
      ui.modal = null;
      render();
      const freshWrap = appRoot?.querySelector(`.scene-cat-wrap[data-cat-id="${catId}"]`);
      if (freshWrap) {
        if (res.ok) {
          spawnCatFloatParticles(freshWrap, 'feed', res.gainedAffinity ? getCatAffinityTone(res.affinity) : '');
          showCatReactionBubble(
            freshWrap,
            catId,
            res.line,
            res.isNewMet ? 3200 : 2800,
            res.isNewMet ? { meetName: catDef.name } : null
          );
        } else {
          showCatReactionBubble(freshWrap, catId, res.line, 2200);
        }
      }
    };
    return;
  }

  if (ui.modal.type === 'confirmBuyerLeave') {
    const { sellableSlots = 0 } = ui.modal.data || {};
    const highCats = Object.keys(CATEGORIES)
      .filter((k) => state.market?.[k]?.trend === 'up')
      .map((k) => CATEGORIES[k].name);
    const buyerQuote =
      highCats.length > 0
        ? `“今天【${highCats.join(' · ')}】行情走高，<br>先看看再出门？”`
        : '“今天收废品行情不错，<br>先看看再出门？”';

    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:348px;">
        <div class="sb-head tone-mint">
          <div class="sb-head-left">
            <span class="sb-emblem">${SB_ICONS.buyerCoin}</span>
            <span class="sb-title">废品回收员在门外</span>
          </div>
          <button class="modal-close-btn" id="modal-buyer-close-x" title="关闭">${SB_ICONS.closeX}</button>
        </div>
        <div class="sb-body">
          <div class="buyer-card">
            <div class="buyer-hero-row">
              <div class="buyer-avatar-ring">
                <img draggable="false" src="assets/npc_buyer.png${ASSET_VER}" alt="废品回收员" />
              </div>
              <div class="buyer-info-col">
                <span class="buyer-stat-badge">待售物品 <strong>${sellableSlots} 格</strong></span>
                <div class="buyer-copy">${buyerQuote}</div>
              </div>
            </div>
            <div class="buyer-foot">直接出门回收员将离开，下次需等 2~3 天</div>
          </div>
          <div class="sb-btn-row">
            <button class="sb-btn secondary-cream" id="modal-buyer-go-out">直接出门</button>
            <button class="sb-btn primary-coral" id="modal-buyer-go-sell">先卖废品</button>
          </div>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeBuyerModal = () => {
      ui.modal = null;
      render();
    };
    document.getElementById('modal-buyer-close-x').onclick = closeBuyerModal;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeBuyerModal();
    };
    document.getElementById('modal-buyer-go-sell').onclick = () => {
      ui.modal = null;
      openSellScreen();
    };
    document.getElementById('modal-buyer-go-out').onclick = () => {
      state.lastBuyerHandledDay = state.day;
      ui.modal = null;
      saveState();
      proceedToMapScreen();
    };
    return;
  }

  if (ui.modal.type === 'confirmReturn') {
    const check = ui.modal.data || analyzeOutingReturnCheck(state);
    const digs = check.digsLeft ?? state.digsLeft;
    const groundCount = check.groundCount || 0;
    const packableCount = check.packableCount || 0;
    const uncollectedCount = check.uncollectedCount || 0;
    const specialCount = check.specialCount || 0;
    const jumpOtherSiteId = !check.currentSiteActionable ? check.primaryOtherSiteId : null;
    const jumpOtherSiteName = check.primaryOtherSiteName || '';

    const isBagCarrier = (state.containerTier || 1) <= 2;
    const carrierNoun = isBagCarrier ? '袋' : '车';
    const packActionWord = isBagCarrier ? '回去装袋' : '回去装车';
    let title = '提前收工回家？';
    let cancelText = jumpOtherSiteId ? `切回${jumpOtherSiteName}` : packActionWord;
    const rows = [];

    const hasGroundRow = groundCount > 0 && packableCount > 0;
    const hasSpecialFullRow = specialCount > 0 && packableCount === 0;
    if (digs > 0) {
      rows.push({
        tone: 'c-amber',
        icon: SB_ICONS.search,
        headline: `今日还剩<strong>${digs}</strong>次翻找`,
        desc: '回家后今日结束，剩余次数作废',
      });
    }
    if (uncollectedCount > 0) {
      rows.push({
        tone: 'c-coral',
        icon: SB_ICONS.bookSmall,
        headline: `现场有<strong>${uncollectedCount}</strong>种未收录新货`,
        desc:
          packableCount === 0
            ? `${carrierNoun}已装满，可换出普通物品带回计入图鉴`
            : !digs && !hasGroundRow
            ? '直接回家将放弃现场物品，带回家可计入图鉴'
            : '带回家可计入图鉴',
      });
    }
    if (hasSpecialFullRow) {
      rows.push({
        tone: 'c-amber',
        icon: SB_ICONS.box,
        headline: `现场还有<strong>${specialCount}</strong>件盲盒/刮卡`,
        desc: `${carrierNoun}已装满，可换出普通物品带走`,
      });
    }
    if (hasGroundRow) {
      rows.push({
        tone: 'c-mint',
        icon: SB_ICONS.cube,
        headline: `地面还有<strong>${packableCount}</strong>件可装入`,
        desc: '直接回家将放弃现场物品',
      });
    }

    let otherSiteFootHtml = '';
    if (check.otherSitesWithAlerts?.length > 0) {
      const names = check.otherSitesWithAlerts.map((o) => o.siteName).join('、');
      otherSiteFootHtml = `<div class="return-foot">【${names}】还有遗留物品</div>`;
    }

    if (digs > 0 && (uncollectedCount > 0 || packableCount > 0 || specialCount > 0)) {
      title = '提前收工回家？';
      if (!jumpOtherSiteId) cancelText = '继续拾荒';
    } else if (digs > 0) {
      title = '提前收工回家？';
      if (!jumpOtherSiteId) cancelText = '继续翻找';
    } else if (uncollectedCount > 0 || specialCount > 0) {
      title = '确定现在回家？';
      if (!jumpOtherSiteId) cancelText = '回去看看';
    } else {
      title = '确定现在回家？';
      if (!jumpOtherSiteId) cancelText = packableCount > 0 ? packActionWord : '回去看看';
    }

    const rowsHtml = rows
      .map(
        (r) => `
          <div class="return-row">
            <span class="return-icon ${r.tone}">${r.icon}</span>
            <div class="return-info">
              <div class="return-title">${r.headline}</div>
              <div class="return-desc">${r.desc}</div>
            </div>
          </div>
        `
      )
      .join('');

    const unlockedPlayableCount = LOCATIONS.filter((l) => l.playable && l.reqLevel <= (state.level || 1)).length;
    const canOfferSwitchSite =
      unlockedPlayableCount >= 2 && (digs > 0 || (check.otherSitesWithAlerts?.length || 0) > 0);

    const actionsHtml = canOfferSwitchSite
      ? `
          <div class="sb-btn-row">
            <button class="sb-btn primary-mint" id="modal-cancel">${cancelText}</button>
            <button class="sb-btn primary-sky" id="modal-switch-site">换个地点</button>
          </div>
          <div class="sb-btn-row">
            <button class="sb-btn secondary-danger" id="modal-confirm-home">确定回家</button>
          </div>
        `
      : `
          <div class="sb-btn-row">
            <button class="sb-btn primary-mint" id="modal-cancel">${cancelText}</button>
            <button class="sb-btn secondary-danger" id="modal-confirm-home">确定回家</button>
          </div>
        `;

    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:348px;">
        <div class="sb-head tone-amber">
          <div class="sb-head-left">
            <span class="sb-emblem">${SB_ICONS.warn}</span>
            <span class="sb-title">${title}</span>
          </div>
          <button class="modal-close-btn" id="modal-close-x" title="关闭">${SB_ICONS.closeX}</button>
        </div>
        <div class="sb-body">
          <div class="return-card">
            ${rowsHtml}
            ${otherSiteFootHtml}
          </div>
          ${actionsHtml}
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeConfirm = () => {
      ui.modal = null;
      render();
    };
    document.getElementById('modal-close-x').onclick = closeConfirm;
    const switchSiteBtn = document.getElementById('modal-switch-site');
    if (switchSiteBtn) {
      switchSiteBtn.onclick = () => {
        ui.modal = null;
        state.screen = 'map';
        playSfx('click');
        render();
      };
    }
    document.getElementById('modal-cancel').onclick = () => {
      ui.modal = null;
      if (jumpOtherSiteId) {
        switchOutingSite(state, jumpOtherSiteId);
        playSfx('click');
      }
      render();
    };
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeConfirm();
    };
    document.getElementById('modal-confirm-home').onclick = () => {
      ui.modal = null;
      triggerReturnHomeWithJuice();
    };
    return;
  }

  if (ui.modal.type === 'newVehicle') {
    const { container, prevCells } = ui.modal.data;
    const newCells = container.cols * container.rows;
    const confettiColors = ['#ff6b4a', '#ffd23f', '#4ecdc4', '#a06cd5', '#56c985'];
    const confettiHtml = Array.from({ length: 16 }, (_, idx) => {
      const col = confettiColors[idx % confettiColors.length];
      const left = 12 + ((idx * 53) % 76);
      const cx = (idx % 2 === 0 ? 1 : -1) * (15 + ((idx * 9) % 45));
      const cy = 95 + ((idx * 17) % 85);
      const cr = (idx % 2 === 0 ? 1 : -1) * (140 + idx * 25);
      return `<span class="confetti-bit" style="left:${left}%;top:12px;background:${col};--cx:${cx}px;--cy:${cy}px;--cr:${cr}deg;"></span>`;
    }).join('');

    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:348px;">
        <div class="sb-head tone-gold">
          <div class="sb-head-left">
            <span class="sb-emblem">${SB_ICONS.star}</span>
            <span class="sb-title">${container.tier <= 2 ? '喜提新家伙！' : '喜提新座驾！'}</span>
          </div>
          <button class="modal-close-btn" id="btn-close-new-veh-x" title="关闭">${SB_ICONS.closeX}</button>
        </div>
        <div class="sb-body">
          <div class="new-vehicle-hero-box">
            <div class="sunburst-rays"></div>
            ${confettiHtml}
            <img draggable="false" src="${container.sprite}" alt="${container.name}" />
            <div class="veh-hero-name">${container.name}</div>
            <div class="veh-cap-pill"><span>装载容量：${prevCells}格</span>${UI_ICONS.arrowRight}<span>${newCells}格 (${container.cols}×${container.rows})</span></div>
          </div>
          <div class="sb-btn-row">
            <button class="sb-btn primary-mint" id="btn-close-new-veh">开心收下</button>
          </div>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeNewVeh = () => {
      ui.modal = null;
      render();
      flushCelebrations();
    };
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeNewVeh();
    };
    document.getElementById('btn-close-new-veh-x').onclick = closeNewVeh;
    document.getElementById('btn-close-new-veh').onclick = closeNewVeh;
    return;
  }

  if (ui.modal.type === 'trashBin') {
    const items = state.trashBin;
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:356px;">
        <div class="sb-head tone-sky">
          <div class="sb-head-left">
            <span class="sb-emblem">${SB_ICONS.bin}</span>
            <span class="sb-title">院角垃圾桶</span>
            ${items.length > 0 ? `<span class="sb-head-subtag">共 ${items.length} 组</span>` : ''}
          </div>
          <button class="modal-close-btn" id="btn-close-bin" title="关闭">${SB_ICONS.closeX}</button>
        </div>
        <div class="modal-scroll-body" id="trash-bin-scroll">
          <div id="trash-bin-list"></div>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeBin = () => {
      ui.modal = null;
      render();
    };
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeBin();
    };
    document.getElementById('btn-close-bin').onclick = closeBin;

    const listEl = document.getElementById('trash-bin-list');
    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="bin-empty-stage">
          <div class="bin-empty-medallion">${SB_ICONS.binClean}</div>
          <div class="bin-empty-title">垃圾桶干干净净</div>
          <div class="bin-empty-sub">丢进垃圾桶的物品会留在这里<br/><strong>次日自动清空</strong></div>
        </div>
      `;
    } else {
      const binRapport = getRapportPct(state);
      const listWrap = document.createElement('div');
      listWrap.className = 'bin-item-list';
      items.forEach((entry) => {
        const def = ITEMS[entry.itemId];
        if (!def) return;
        const binRange = getPriceRange(def, binRapport);
        const binPriceText = def.isScratchCard
          ? '刮刮卡'
          : def.isMysteryBox
          ? `原盒直卖 ¥${binRange.min.toFixed(1)}`
          : `回收价 ${formatPriceRangeText(binRange)}`;
        const row = document.createElement('div');
        row.className = 'bin-item-row';
        row.innerHTML = `
          <div class="bin-thumb">
            <img draggable="false" src="${def.spriteFlat}" alt="${def.name}" />
            <span class="bin-qty">×${entry.count}</span>
          </div>
          <div class="bin-meta">
            <div class="bin-name">${def.name}</div>
            <div class="bin-price">${binPriceText}</div>
          </div>
          <div class="bin-actions">
            ${
              entry.count > 1
                ? `<button class="mini-3d-btn soft" data-restore-one="${entry.uid}">撤1个</button>`
                : ''
            }
            <button class="mini-3d-btn" data-restore-all="${entry.uid}">${entry.count > 1 ? '全撤' : `${UI_ICONS.undo}<span>撤回</span>`}</button>
          </div>
        `;
        listWrap.appendChild(row);
      });
      listEl.appendChild(listWrap);
      const noteEl = document.createElement('div');
      noteEl.className = 'bin-foot-note';
      noteEl.textContent = '今日可随时撤回，次日自动清空';
      listEl.appendChild(noteEl);

      listEl.querySelectorAll('[data-restore-one]').forEach((b) => {
        b.onclick = () => restoreFromTrashBin(b.dataset.restoreOne, false);
      });
      listEl.querySelectorAll('[data-restore-all]').forEach((b) => {
        b.onclick = () => restoreFromTrashBin(b.dataset.restoreAll, true);
      });
    }
    const binScroll = document.getElementById('trash-bin-scroll');
    if (binScroll) binScroll.scrollTop = scrollMemory.modal.trashBin || 0;
    return;
  }

  if (ui.modal.type === 'villaMilestone') {
    const stStats = state.stats || {};
    const allCompIds = COMPENDIUM_SETS.flatMap((s) => s.itemIds);
    const compLit = allCompIds.filter((id) => !!state.compendiumUnlocked?.[id]).length;
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:348px;">
        <div class="sb-head tone-gold">
          <div class="sb-head-left">
            <span class="sb-emblem">${SB_ICONS.medal}</span>
            <span class="sb-title">从塑料袋到半山</span>
          </div>
          <button class="modal-close-btn" id="btn-close-villa-x" title="关闭">${SB_ICONS.closeX}</button>
        </div>
        <div class="sb-body">
          <div class="ms-hero-stage">
            <div class="sunburst-rays"></div>
            <div class="ms-crest-ring">${SB_ICONS.crown}</div>
            <div class="ms-hero-title">半山首单变现！</div>
            <div class="ms-hero-sub">全部 10 站解锁达成</div>
          </div>
          <div class="ms-grid-3">
            <div class="ms-pillar"><strong>${state.day} 天</strong><span>历时天数</span></div>
            <div class="ms-pillar"><strong>${(stStats.totalItemsLooted || 0).toLocaleString()} 件</strong><span>累计拾回</span></div>
            <div class="ms-pillar"><strong>${compLit} / ${allCompIds.length}</strong><span>图鉴收集</span></div>
          </div>
          <div class="sb-btn-row">
            <button class="sb-btn primary-gold" id="btn-close-villa-card">继续拾荒</button>
          </div>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeVilla = () => {
      ui.modal = null;
      render();
      flushCelebrations();
    };
    document.getElementById('btn-close-villa-x').onclick = closeVilla;
    document.getElementById('btn-close-villa-card').onclick = closeVilla;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeVilla();
    };
    return;
  }

  if (ui.modal.type === 'mysteryReveal') {
    const { boxDef, mTier, revealed, outcome, itemDef, wasNewUnlock, prizeToOverflow, bonusToOverflow } = ui.modal.data;
    const rapport = getRapportPct(state);
    const directVal = boxDef ? getPriceRange(boxDef, rapport).min : 9.0;
    const boxLuckBonusPct = Math.round((getLuckBlindBoxMult(state.upgrades?.luck || 1) - 1) * 100);

    if (!revealed) {
      backdrop.innerHTML = `
        <div class="modal-card" role="dialog" aria-modal="true" style="max-width:348px;">
          <div class="sb-head tone-aurora">
            <div class="sb-head-left">
              <span class="sb-emblem">${SB_ICONS.box}</span>
              <span class="sb-title">${boxDef ? boxDef.name : '未拆盲盒'}</span>
              <span class="sb-head-subtag">未拆封</span>
            </div>
            <button class="modal-close-btn" id="btn-cancel-mystery" title="暂不拆封">${SB_ICONS.closeX}</button>
          </div>
          <div class="sb-body" style="gap:9px;">
            <div class="box-topbar" style="justify-content:center;gap:6px;">
              <span>原盒直卖 <strong>¥${directVal.toFixed(1)}</strong></span>
              ${boxLuckBonusPct > 0 ? `<span style="opacity:0.45;">·</span><span>眼力大奖 <strong>+${boxLuckBonusPct}%</strong></span>` : ''}
            </div>
            <div class="mystery-unbox-stage tier-${mTier || 1}" id="mystery-unbox-stage" style="margin:0;">
              <div class="mystery-inner-seam-glow" id="mystery-seam-glow"></div>
              <img draggable="false" class="mystery-box-actor" id="mystery-box-actor" src="${boxDef.spriteFlat}" alt="${boxDef.name}" />
              <div class="mystery-seal-track" id="mystery-seal-track">
                <div class="mystery-seal-half half-left" id="mystery-seal-left"></div>
                <div class="mystery-seal-half half-right" id="mystery-seal-right"></div>
                <div class="mystery-cut-guide" id="mystery-cut-guide">
                  <span class="mystery-cut-scissor-glide">${UI_ICONS.scissorsWarm}</span>
                  <span>滑动划开封条</span>${SB_ICONS.chevronRight}
                </div>
              </div>
              <div class="mystery-cut-progress-pill">
                <div class="mystery-cut-progress-bar" id="mystery-cut-bar"></div>
              </div>
              <canvas id="mystery-cut-canvas"></canvas>
            </div>
          </div>
        </div>
      `;
      appRoot.appendChild(backdrop);
      const cancelUnbox = () => {
        if (ui.modal?.data?.popping || ui.modal?.data?.autoSlashing) return;
        ui.modal = null;
        render();
      };
      document.getElementById('btn-cancel-mystery').onclick = cancelUnbox;
      backdrop.onclick = (e) => {
        if (e.target === backdrop) cancelUnbox();
      };
      initMysteryCutCanvas();
      return;
    }

    const range = getPriceRange(itemDef, rapport);
    const bonusDef = outcome.bonusScratchId ? ITEMS[outcome.bonusScratchId] : null;
    const isSuper = outcome.tier === 'super';
    const isJackpot = outcome.tier === 'jackpot';
    const isDud = outcome.tier === 'dud';
    const confettiColors = isSuper
      ? ['#ffd644', '#ff8e3c', '#fff3a1', '#ff594f', '#f5b024']
      : ['#ff594f', '#ffc62e', '#3ac782', '#47a8f5', '#b96df2'];
    const confettiCount = isSuper ? 20 : isJackpot ? 14 : 0;
    const confettiHtml = confettiCount
      ? Array.from({ length: confettiCount }, (_, idx) => {
          const ang = (idx / confettiCount) * Math.PI * 2;
          const dist = (isSuper ? 72 : 65) + (idx % 3) * 24;
          const cx = Math.cos(ang) * dist;
          const cy = Math.sin(ang) * dist + 14;
          const cr = (idx % 2 === 0 ? 1 : -1) * (150 + idx * 18);
          return `<span class="confetti-bit" style="left:50%;top:46%;background:${
            confettiColors[idx % confettiColors.length]
          };--cx:${cx.toFixed(1)}px;--cy:${cy.toFixed(1)}px;--cr:${cr}deg;"></span>`;
        }).join('')
      : '';

    const rangeValColor = isDud || range.max < directVal ? '#7c6244' : '#d63b29';
    const priceComparisonHtml = `回收价 <strong style="color:${rangeValColor};">${formatPriceRangeText(range)}</strong>`;
    const showNewBadge = !!(wasNewUnlock && isCompendiumCollectible(itemDef));
    const popClass = isSuper ? 'pop-super' : isDud ? 'pop-dud' : 'pop-good';

    let overflowTipText = '';
    if (prizeToOverflow && bonusToOverflow) {
      overflowTipText = '仓库已满，两件物品均已放入暂存';
    } else if (prizeToOverflow) {
      overflowTipText = '仓库已满，已放入暂存';
    } else if (bonusToOverflow && bonusDef) {
      overflowTipText = `仓库已满，${bonusDef.name}已放入暂存`;
    }

    const stageInnerHtml = bonusDef
      ? `
          <div class="mystery-reveal-col has-divider">
            <div class="mystery-prize-showcase ${popClass} mystery-reveal-icon-box">
              <img draggable="false" class="mystery-col-img is-main" src="${itemDef.spriteFlat}" alt="${itemDef.name}" />
              ${showNewBadge ? '<span class="uncollected-corner-tag mystery-reveal-new" title="新收录图鉴">新</span>' : ''}
            </div>
            <div class="mystery-reveal-meta">
              <div class="box-prize-name">${itemDef.name}</div>
              <div class="mystery-col-sub">${priceComparisonHtml}</div>
            </div>
          </div>
          <div class="mystery-reveal-col">
            <div class="mystery-prize-showcase pop-good mystery-reveal-icon-box">
              <img draggable="false" class="mystery-col-img is-second" src="${bonusDef.spriteFlat}" alt="${bonusDef.name}" />
            </div>
            <div class="mystery-reveal-meta">
              <div class="mystery-col-name">${bonusDef.name}</div>
              <div class="mystery-col-sub is-scratch">刮刮卡 · 可刮开</div>
            </div>
          </div>
        `
      : `
          <div class="mystery-reveal-col is-single-col">
            <div class="mystery-prize-showcase ${popClass} mystery-reveal-icon-box is-single-box">
              <img draggable="false" class="mystery-col-img is-single-main" src="${itemDef.spriteFlat}" alt="${itemDef.name}" />
              ${showNewBadge ? '<span class="uncollected-corner-tag mystery-reveal-new" title="新收录图鉴">新</span>' : ''}
            </div>
            <div class="mystery-reveal-meta">
              <div class="box-prize-name">${itemDef.name}</div>
              <div class="mystery-col-sub">${priceComparisonHtml}</div>
            </div>
          </div>
        `;

    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:348px;">
        <div class="sb-head tone-aurora">
          <div class="sb-head-left">
            <span class="sb-emblem">${SB_ICONS.sparkle}</span>
            <span class="sb-title">盲盒开箱揭晓</span>
          </div>
          <button class="modal-close-btn" id="btn-close-mystery-x" title="关闭">${SB_ICONS.closeX}</button>
        </div>
        <div class="sb-body" style="align-items:center;text-align:center;gap:11px;">
          <div class="mystery-unbox-stage tier-${mTier || 1} is-revealed ${bonusDef ? 'is-dual' : 'is-single'}">
            ${isSuper || isJackpot ? '<div class="sunburst-rays"></div>' : ''}
            ${confettiHtml}
            ${stageInnerHtml}
          </div>
          ${overflowTipText ? `<div class="mystery-overflow-tip">${overflowTipText}</div>` : ''}
          <div class="sb-btn-row">
            <button class="sb-btn primary-coral" id="btn-close-mystery">${prizeToOverflow || bonusToOverflow ? '我知道了' : '收下入库'}</button>
          </div>
        </div>
      </div>
    `;
    appRoot.appendChild(backdrop);
    const closeReveal = () => {
      ui.modal = null;
      render();
      flushCelebrations();
    };
    bindInstantTapButton(document.getElementById('btn-close-mystery-x'), closeReveal);
    bindInstantTapButton(document.getElementById('btn-close-mystery'), closeReveal);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeReveal();
    };
    return;
  }

  if (ui.modal.type === 'scratch') {
    const { ticket, revealed, revealedZones = [], scratchStrokes = [] } = ui.modal.data;
    const isInkHydrated = !!(revealed || scratchStrokes.length > 0 || revealedZones.some(Boolean));
    let wellHtml = '';
    if (ticket.style === 'single_stamp') {
      const litCls = revealedZones[0] ? 'zone-lit' : '';
      const winCls = isInkHydrated && ticket.stamp.isWin ? 'is-win' : '';
      const ariaHidden = revealedZones[0] ? '' : 'aria-hidden="true"';
      wellHtml = `
        <div
          class="sisile-stamp-well scratch-target-zone ${litCls} ${winCls}"
          data-zone-idx="0"
          ${ariaHidden}
        >
          ${isInkHydrated ? buildScratchZoneInkHtml(ticket, 0) : ''}
        </div>
      `;
    } else if (ticket.style === 'triple_numbers') {
      wellHtml = `
        <div class="sisile-rows-3">
          ${ticket.rows
            .map((row, idx) => {
              const litCls = revealedZones[idx] ? 'zone-lit' : '';
              const rowWinCls = isInkHydrated
                ? row.kind === 'triplet'
                  ? 'win-triplet'
                  : row.kind === 'pair'
                  ? 'win-pair'
                  : ''
                : '';
              const ariaHidden = revealedZones[idx] ? '' : 'aria-hidden="true"';
              return `
                <div class="sisile-strip-row ${litCls} ${rowWinCls}">
                  <div class="sisile-strip-idx">第 ${idx + 1} 次</div>
                  <div
                    class="sisile-strip-body scratch-target-zone"
                    data-zone-idx="${idx}"
                    ${ariaHidden}
                  >
                    ${isInkHydrated ? buildScratchZoneInkHtml(ticket, idx) : ''}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      wellHtml = `
        <div class="sisile-grid-6">
          ${ticket.cells
            .map((cell, idx) => {
              const litCls = revealedZones[idx] ? 'zone-lit' : '';
              const winCls = isInkHydrated && cell.isWin ? (cell.isBig ? 'is-win is-big' : 'is-win') : '';
              const ariaHidden = revealedZones[idx] ? '' : 'aria-hidden="true"';
              return `
                <div
                  class="sisile-cell-6 scratch-target-zone ${litCls} ${winCls}"
                  data-zone-idx="${idx}"
                  ${ariaHidden}
                >
                  ${isInkHydrated ? buildScratchZoneInkHtml(ticket, idx) : ''}
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    backdrop.classList.add('scratch-backdrop');
    backdrop.innerHTML = `
      <div class="scratch-floating-shell" id="scratch-floating-shell" role="dialog" aria-modal="true" aria-label="${ticket.title.replace(/★/g, '').trim()}">
        <div class="scratch-ticket-card theme-${ticket.theme}" id="scratch-ticket-card">
          <div class="scratch-ticket-head">
            <div class="scratch-ticket-title">${formatStarDecorHtml(ticket.title)}</div>
            ${ticket.ruleText ? `<div class="scratch-ticket-rule">${ticket.ruleText}</div>` : ''}
            <button type="button" class="scratch-close-btn" id="btn-scratch-close" aria-label="关闭" title="关闭">${SB_ICONS.closeX}</button>
          </div>
          <div class="scratch-foil-stage" id="scratch-foil-stage" data-ink-hydrated="${isInkHydrated ? '1' : '0'}">
            ${wellHtml}
            <canvas id="scratch-canvas" style="${revealed ? 'opacity:0;pointer-events:none;' : ''}"></canvas>
          </div>
        </div>
        <div class="scratch-footer-slot" id="scratch-footer-slot">
          ${renderScratchFooterActionHtml(ticket, revealed)}
        </div>
        <div class="scratch-coin-cursor" id="scratch-coin-cursor">${SCRATCH_COIN_SVG}</div>
      </div>
    `;
    appRoot.appendChild(backdrop);

    const scratchCloseBtn = document.getElementById('btn-scratch-close');
    if (scratchCloseBtn) {
      scratchCloseBtn.onclick = () => {
        if (ui.modal?.data?.revealed) {
          claimScratchPrize();
        } else {
          closeUnrevealedScratchModal();
        }
      };
    }

    // Tap blank space outside the ticket (and outside the claim button) to close cleanly without ever misfiring on wild scrape overshoots!
    let blankTapOrigin = null;
    backdrop.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('#scratch-ticket-card, #btn-scratch-claim')) {
        blankTapOrigin = { x: e.clientX, y: e.clientY };
      } else {
        blankTapOrigin = null;
      }
    });
    backdrop.addEventListener('pointerup', (e) => {
      if (
        blankTapOrigin &&
        !e.target.closest('#scratch-ticket-card, #btn-scratch-claim') &&
        Math.hypot(e.clientX - blankTapOrigin.x, e.clientY - blankTapOrigin.y) < 18
      ) {
        blankTapOrigin = null;
        armGhostClickShield();
        if (ui.modal?.data?.revealed) {
          claimScratchPrize();
        } else {
          closeUnrevealedScratchModal();
        }
      } else {
        blankTapOrigin = null;
      }
    });

    const claimBtn = document.getElementById('btn-scratch-claim');
    if (claimBtn) {
      bindInstantTapButton(claimBtn, claimScratchPrize);
    }
    if (!revealed) {
      initScratchCanvas();
    }
    return;
  }

  if (ui.modal.type === 'upgrade') {
    const card = document.createElement('div');
    card.className = 'modal-card upg-modal-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    const hasCompClaim = hasClaimableCompendiumSet();
    const lp = getLevelProgress(state);
    const nextLvDef = !lp.isMaxLevel ? LEVEL_DEFS[lp.level] : null;
    const nextSiteLoc = nextLvDef?.unlockSiteId
      ? LOCATIONS.find((l) => l.id === nextLvDef.unlockSiteId)
      : null;
    const nextVehCont = nextLvDef?.unlockVehicleTier
      ? CONTAINERS.find((c) => c.tier === nextLvDef.unlockVehicleTier)
      : null;
    const nextHintText = lp.isMaxLevel
      ? '全部 10 站地图已解锁'
      : `升至 Lv.${nextLvDef.level} 解锁【${nextSiteLoc ? nextSiteLoc.name : ''}】${
          nextVehCont ? ` · 可购【${nextVehCont.name}】` : ''
        }`;

    card.innerHTML = `
      <div class="sb-head tone-amber">
        <div class="sb-head-left">
          <span class="sb-emblem">${SB_ICONS.bolt}</span>
          <span class="sb-title">成长升级</span>
          <span class="sb-money-pill">${SB_ICONS.coin}¥${formatHudMoney(state.money)}</span>
        </div>
        <button class="modal-close-btn" id="btn-close-upgrade" title="关闭">${SB_ICONS.closeX}</button>
      </div>
      <div id="upgrade-body" class="modal-scroll-body"></div>
    `;
    backdrop.appendChild(card);
    appRoot.appendChild(backdrop);

    const closeUpg = () => {
      ui.modal = null;
      ui.upgFocusTarget = null;
      render();
    };
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeUpg();
    };
    document.getElementById('btn-close-upgrade').onclick = closeUpg;

    const body = document.getElementById('upgrade-body');

    // 1. Compact Level & Next-Unlock Strip (with 1-click Handbook shortcut)
    const inLvXp = Math.max(0, lp.xp - lp.curFloorXp);
    const lvSpan = Math.max(1, lp.nextNeedXp - lp.curFloorXp);
    const lvStrip = document.createElement('div');
    lvStrip.className = 'upg-lv-strip';
    lvStrip.innerHTML = `
      <div class="upg-lv-top">
        <span class="upg-lv-title">等级 Lv.${lp.level}</span>
        <div class="upg-lv-right">
          <span class="upg-lv-xp">${lp.isMaxLevel ? `累计经验 ${lp.xp} · 已满级` : `经验 ${inLvXp}/${lvSpan}`}</span>
          <button class="upg-handbook-jump" id="btn-jump-handbook" style="position:relative;">
            <span>${hasCompClaim ? '领赏金' : '荣誉'}</span>${SB_ICONS.chevronRight}
            ${hasCompClaim ? '<span class="red-dot" style="top:-4px;right:-4px;width:9px;height:9px;"></span>' : ''}
          </button>
        </div>
      </div>
      <div class="career-xp-track">
        <div class="career-xp-fill" style="width:${(lp.progress01 * 100).toFixed(1)}%;"></div>
      </div>
      <div class="upg-lv-next">${nextHintText}</div>
    `;
    body.appendChild(lvStrip);

    // 2. TOP & CENTER: Personal Growth Abilities + Courtyard Warehouse (6-Pip Progress + Crystal-Clear Current vs Upgrade Gain!)
    const abSecHead = document.createElement('div');
    abSecHead.className = 'upg-sec-head';
    abSecHead.innerHTML = `<span class="upg-sec-label">能力与小院</span>`;
    body.appendChild(abSecHead);

    const abTray = document.createElement('div');
    abTray.className = 'sb-tray';
    abTray.style.gap = '6px';
    abTray.style.marginBottom = '8px';

    const renderUpgradePipsHtml = (filledCount, totalCount = 6) => {
      const pips = Array.from(
        { length: totalCount },
        (_, i) => `<span class="upg-pip ${i < filledCount ? 'on' : ''}"></span>`
      ).join('');
      return `<span class="upg-pip-bar" aria-label="${filledCount}/${totalCount}">${pips}</span>`;
    };

    const ABILITY_ICONS = {
      digs: { svg: SB_ICONS.search, cls: 'ico-digs' },
      luck: { svg: SB_ICONS.sparkleTint, cls: 'ico-luck' },
      rapport: { svg: SB_ICONS.checkCircle, cls: 'ico-rapport' },
    };

    const previewSiteId =
      (LOCATIONS.filter((l) => l.playable && l.reqLevel <= (state.level || 1)).slice(-1)[0] || LOCATIONS[0]).id;

    for (const key of ['digs', 'luck', 'rapport']) {
      const cfg = PASSIVE_UPGRADES[key];
      const lv = state.upgrades[key];
      const maxed = lv >= cfg.maxLevel;
      const cost = cfg.costs[lv];
      const curVal = cfg.values[lv - 1];
      const nextVal = maxed ? undefined : cfg.values[lv];
      const canBuyAttr = !maxed && state.money >= cost;
      const meta = ABILITY_ICONS[key];
      let curLine = '';
      let gainLine = '';
      if (key === 'digs') {
        curLine = `当前：每日翻找 ${curVal} 次`;
        if (!maxed) {
          const delta = nextVal - curVal;
          gainLine = `升级：变为 ${nextVal} 次（+${delta}次）`;
        }
      } else if (key === 'luck') {
        const curR = getSiteHighValueDropRate(state, previewSiteId, lv);
        const curBoxPct = Math.round((getLuckBlindBoxMult(lv) - 1) * 100);
        curLine =
          curBoxPct > 0
            ? `当前：好货 ${curR.ratePct}% · 盲盒奖 +${curBoxPct}%`
            : `当前：好货 ${curR.ratePct}%`;
        if (!maxed) {
          const nextR = getSiteHighValueDropRate(state, previewSiteId, lv + 1);
          const nextBoxPct = Math.round((getLuckBlindBoxMult(lv + 1) - 1) * 100);
          gainLine = `升级：好货 ${nextR.ratePct}% · 盲盒奖 +${nextBoxPct}%`;
        }
      } else if (key === 'rapport') {
        curLine = curVal > 0 ? `当前：卖出单价 +${curVal}%` : '当前：标准回收价';
        if (!maxed) {
          const delta = nextVal - curVal;
          gainLine =
            curVal > 0
              ? `升级：变为 +${nextVal}%（再+${delta}%）`
              : `升级：卖出单价 +${nextVal}%`;
        }
      }
      const descStackHtml = maxed
        ? `<div class="upg-desc-stack"><div class="upg-cur-line">${curLine}</div></div>`
        : `<div class="upg-desc-stack"><div class="upg-cur-line">${curLine}</div><div class="upg-gain-line">${gainLine}</div></div>`;
      const row = document.createElement('div');
      row.className = `upg-ability-row ${canBuyAttr ? 'can-afford' : ''} ${
        ui.justUpgradedKey === key ? 'just-upgraded-shine' : ''
      }`;
      row.innerHTML = `
        <div class="upg-ability-ico ${meta.cls}">${meta.svg}</div>
        <div class="upg-info">
          <div class="upg-name">
            <span>${cfg.name}</span>
            ${renderUpgradePipsHtml(lv, cfg.maxLevel)}
          </div>
          ${descStackHtml}
        </div>
        ${
          maxed
            ? `<button class="upg-btn" disabled>已满级</button>`
            : `<button class="upg-btn is-2line" data-upg-attr="${key}" ${state.money < cost ? 'disabled' : ''}><span class="upg-btn-act">升级</span><span class="upg-btn-price">¥${cost}</span></button>`
        }
      `;
      abTray.appendChild(row);
    }

    const curWhCap = getWarehouseCapacity(state);
    const nextWh = WAREHOUSE_TIERS.find((w) => w.level === state.warehouseTier + 1);
    const canBuyWh = !!(nextWh && state.money >= nextWh.cost);
    const focusWh = ui.upgFocusTarget === 'wh';
    const whDelta = nextWh ? nextWh.slots - curWhCap : 0;
    const whDescStackHtml = nextWh
      ? `<div class="upg-desc-stack"><div class="upg-cur-line">当前：${curWhCap} 格容量</div><div class="upg-gain-line">升级：扩至 ${nextWh.slots} 格（+${whDelta}格）</div></div>`
      : `<div class="upg-desc-stack"><div class="upg-cur-line">当前：${curWhCap} 格容量</div></div>`;
    const whRow = document.createElement('div');
    whRow.className = `upg-ability-row ${canBuyWh ? 'can-afford' : ''} ${
      ui.justUpgradedKey === 'wh' ? 'just-upgraded-shine' : ''
    } ${focusWh ? 'focus-pulse' : ''}`;
    whRow.innerHTML = `
      <div class="upg-ability-ico ico-wh">${SB_ICONS.house}</div>
      <div class="upg-info">
        <div class="upg-name">
          <span>小院仓库</span>
          ${renderUpgradePipsHtml(state.warehouseTier || 1, WAREHOUSE_TIERS.length)}
        </div>
        ${whDescStackHtml}
      </div>
      ${
        !nextWh
          ? `<button class="upg-btn" disabled>已满级</button>`
          : `<button class="upg-btn is-2line" id="btn-upg-wh" ${state.money < nextWh.cost ? 'disabled' : ''}><span class="upg-btn-act">升级</span><span class="upg-btn-price">¥${nextWh.cost}</span></button>`
      }
    `;
    abTray.appendChild(whRow);
    body.appendChild(abTray);
    ui.justUpgradedKey = null;
    ui.upgFocusTarget = null;

    // 3. Clean Spacious Vehicle Section (Restores cols×rows cleanly, zero cramped wrapping!)
    const playerLv = state.level || 1;
    const curCont = getCurrentContainer(state);
    const nextCont = CONTAINERS.find((c) => c.tier === state.containerTier + 1);

    const vehSecHead = document.createElement('div');
    vehSecHead.className = 'upg-sec-head';
    vehSecHead.id = 'upg-veh-sec-head';
    vehSecHead.innerHTML = `<span class="upg-sec-label">拾荒载具</span>`;
    body.appendChild(vehSecHead);

    const vehTray = document.createElement('div');
    vehTray.className = 'sb-tray';
    vehTray.style.gap = '6px';

    if (!ui.vehiclesExpanded) {
      const curCells = curCont.cols * curCont.rows;
      const curRow = document.createElement('div');
      curRow.className = 'upg-ability-row';
      curRow.innerHTML = `
        <div class="veh-next-thumb">
          <img draggable="false" src="${curCont.sprite}" alt="${curCont.name}" />
        </div>
        <div class="upg-info">
          <div class="upg-name">${curCont.name}</div>
          <div class="upg-desc">${
            nextCont
              ? `${curCells}格 (${curCont.cols}×${curCont.rows})`
              : `${curCells}格 (${curCont.cols}×${curCont.rows}) · 已满级`
          }</div>
        </div>
        <button class="upg-btn" disabled style="background:#37a982;border-color:#21634c;color:#fff;">使用中</button>
      `;
      vehTray.appendChild(curRow);

      if (nextCont) {
        const nextCells = nextCont.cols * nextCont.rows;
        const lvMet = playerLv >= (nextCont.reqLevel || 1);
        const netCost = Math.max(0, nextCont.price - nextCont.tradeIn);
        const canBuyNext = lvMet && state.money >= netCost;
        let nextBtnHtml = '';
        if (!lvMet) {
          nextBtnHtml = `<button class="upg-btn" disabled>${UI_ICONS.lockSand}<span>Lv.${nextCont.reqLevel}</span></button>`;
        } else {
          nextBtnHtml = `<button class="upg-btn" ${
            state.money < netCost ? 'disabled' : ''
          } data-buy-cont="${nextCont.tier}">¥${netCost}</button>`;
        }

        const nextCard = document.createElement('div');
        nextCard.className = `upg-ability-row ${canBuyNext ? 'can-afford' : ''}`;
        nextCard.innerHTML = `
          <div class="veh-next-thumb">
            <img draggable="false" src="${nextCont.sprite}" alt="${nextCont.name}" />
          </div>
          <div class="upg-info">
            <div class="upg-name">
              <span>${nextCont.name}</span>
              ${!lvMet ? `<span class="veh-price-tag">¥${netCost}</span>` : ''}
            </div>
            <div class="upg-desc">${nextCells}格 (${nextCont.cols}×${nextCont.rows})</div>
          </div>
          ${nextBtnHtml}
        `;
        vehTray.appendChild(nextCard);
      }
    } else {
      const contList = document.createElement('div');
      contList.style.display = 'flex';
      contList.style.flexDirection = 'column';
      contList.style.gap = '6px';
      CONTAINERS.forEach((c) => {
        const isCurrent = state.containerTier === c.tier;
        const owned = state.containerTier >= c.tier;
        const isNext = c.tier === state.containerTier + 1;
        const lvMet = playerLv >= (c.reqLevel || 1);
        const netCost = Math.max(0, c.price - c.tradeIn);
        const canBuyCont = isNext && lvMet && state.money >= netCost;
        const row = document.createElement('div');
        row.className = `upgrade-row ${canBuyCont ? 'can-afford' : ''}`;
        row.style.marginBottom = '0';
        row.style.background = canBuyCont
          ? 'linear-gradient(180deg, #fffef9 0%, #fbf0d3 100%)'
          : 'linear-gradient(180deg, #ffffff 0%, #fffbf2 100%)';
        let btnHtml = '';
        if (isCurrent) {
          btnHtml = `<button class="upg-btn" disabled style="background:#37a982;border-color:#21634c;color:#fff;">使用中</button>`;
        } else if (owned) {
          btnHtml = `<button class="upg-btn" disabled>已拥有</button>`;
        } else if (!lvMet) {
          btnHtml = `<button class="upg-btn" disabled>${UI_ICONS.lockSand}<span>Lv.${c.reqLevel}</span></button>`;
        } else if (isNext) {
          btnHtml = `<button class="upg-btn" ${
            state.money < netCost ? 'disabled' : ''
          } data-buy-cont="${c.tier}">¥${netCost}</button>`;
        } else {
          btnHtml = `<button class="upg-btn" disabled>逐档解锁</button>`;
        }
        const showExpandedPriceTag = !owned && (!lvMet || !isNext);
        row.innerHTML = `
          <img draggable="false" src="${c.sprite}" style="width:44px;height:40px;object-fit:contain;flex-shrink:0;" />
          <div class="upg-info">
            <div class="upg-name">
              <span>${c.name}</span>
              ${showExpandedPriceTag ? `<span class="veh-price-tag">¥${netCost}</span>` : ''}
            </div>
            <div class="upg-desc">${c.desc}</div>
          </div>
          ${btnHtml}
        `;
        contList.appendChild(row);
      });
      vehTray.appendChild(contList);
    }

    const expandBar = document.createElement('button');
    expandBar.className = `veh-expand-bar ${ui.vehiclesExpanded ? 'is-expanded' : ''}`;
    expandBar.id = 'btn-toggle-all-vehicles';
    expandBar.innerHTML = `<span>${ui.vehiclesExpanded ? '收起载具列表' : '展开全部 6 档载具'}</span>${SB_ICONS.chevronDown}`;
    vehTray.appendChild(expandBar);
    body.appendChild(vehTray);

    document.getElementById('btn-toggle-all-vehicles').onclick = () => {
      const nextExpanded = !ui.vehiclesExpanded;
      ui.vehiclesExpanded = nextExpanded;
      ui.pendingModalScrollAction = nextExpanded ? 'upgrade:expandVehicles' : 'upgrade:collapseVehicles';
      playSfx('click');
      render();
    };

    const jumpHbBtn = document.getElementById('btn-jump-handbook');
    if (jumpHbBtn) {
      jumpHbBtn.onclick = () => {
        openHandbookModal(hasCompClaim ? 'compendium' : 'honors');
      };
    }

    body.querySelectorAll('[data-buy-cont]').forEach((btn) => {
      btn.onclick = () => {
        if (state.phase === 'outing') return;
        const tier = Number(btn.dataset.buyCont);
        if (tier !== (state.containerTier || 1) + 1) return;
        const c = CONTAINERS.find((x) => x.tier === tier);
        if (!c) return;
        if ((state.level || 1) < (c.reqLevel || 1)) return;
        const cost = Math.max(0, c.price - c.tradeIn);
        if (state.money < cost) return;
        if (!guardUpgradeDoubleTap()) return;
        const prevCont = getCurrentContainer(state);
        const prevCells = prevCont.cols * prevCont.rows;
        state.money = +(state.money - cost).toFixed(1);
        state.containerTier = tier;
        evaluateHonors(state, false);
        saveState();
        playSfx('fanfare_car');
        ui.modal = {
          type: 'newVehicle',
          data: { container: c, prevCells },
        };
        render();
      };
    });

    const btnWh = document.getElementById('btn-upg-wh');
    if (btnWh) {
      btnWh.onclick = () => {
        if (state.phase === 'outing') return;
        if (!nextWh || state.money < nextWh.cost) return;
        if (!guardUpgradeDoubleTap()) return;
        const oldCap = getWarehouseCapacity(state);
        state.money = +(state.money - nextWh.cost).toFixed(1);
        state.warehouseTier += 1;
        drainOverflowIntoWarehouse(state);
        saveState();
        ui.justUpgradedKey = 'wh';
        ui.justExpandedFromSlotIdx = oldCap;
        playSfx('upgrade_shine');
        render();
      };
    }

    body.querySelectorAll('[data-upg-attr]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.upgAttr;
        const cfg = PASSIVE_UPGRADES[key];
        if (!cfg) return;
        const lv = state.upgrades[key];
        if (lv >= cfg.maxLevel) return;
        const cost = cfg.costs[lv];
        if (typeof cost !== 'number' || !Number.isFinite(cost) || state.money < cost) return;
        if (!guardUpgradeDoubleTap()) return;
        state.money = +(state.money - cost).toFixed(1);
        state.upgrades[key] += 1;
        const newVal = cfg.values[lv];
        let immediateToday = false;
        if (state.phase === 'morning' || state.phase === 'outing') {
          if (key === 'digs') {
            const delta = Math.max(0, newVal - state.activeDailyDigMax);
            state.activeDailyDigMax = newVal;
            state.digsLeft += delta;
            immediateToday = true;
          } else if (key === 'luck') {
            state.activeDailyLuckBonus = newVal;
            immediateToday = true;
          }
        }
        saveState();
        ui.justUpgradedKey = key;
        playSfx('upgrade_shine');
        if (key === 'digs' && !immediateToday) {
          showToast('体力升级，次日生效');
        }
        render();
      };
    });

    const curKey = getModalScrollKey();
    if (curKey && body) {
      const prevTop = scrollMemory.modal[curKey] || 0;
      const scrollAct = ui.pendingModalScrollAction;
      ui.pendingModalScrollAction = null;
      if (scrollAct === 'upgrade:expandVehicles') {
        body.scrollTop = prevTop;
        requestAnimationFrame(() => {
          const liveBody = document.getElementById('upgrade-body');
          const liveVehHead = document.getElementById('upg-veh-sec-head');
          if (!liveBody) return;
          const maxScroll = Math.max(0, liveBody.scrollHeight - liveBody.clientHeight);
          const headAnchor = liveVehHead ? Math.max(0, liveVehHead.offsetTop - 8) : maxScroll;
          const targetTop = Math.min(headAnchor, maxScroll);
          liveBody.scrollTo({ top: targetTop, behavior: 'smooth' });
          scrollMemory.modal[curKey] = targetTop;
        });
      } else if (scrollAct === 'upgrade:collapseVehicles') {
        const clampedTop = Math.min(prevTop, Math.max(0, body.scrollHeight - body.clientHeight));
        body.scrollTop = clampedTop;
        scrollMemory.modal[curKey] = clampedTop;
      } else {
        body.scrollTop = prevTop;
      }
    }
    return;
  }

  if (ui.modal.type === 'handbook') {
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.style.position = 'relative';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    const allSetItemIds = COMPENDIUM_SETS.flatMap((s) => s.itemIds);
    const unlockedSetCount = allSetItemIds.filter((id) => !!state.compendiumUnlocked[id]).length;
    const hasCompClaim = hasClaimableCompendiumSet();
    const unlockedAchCount = ACHIEVEMENTS.filter((a) => !!state.achievementsUnlocked?.[a.id]).length;

    card.innerHTML = `
      <div class="sb-head tone-teal">
        <div class="hdr-tabs">
          <button class="hdr-tab ${ui.handbookTab === 'compendium' ? 'active' : ''}" id="tab-comp">
            图鉴
            ${hasCompClaim ? '<span class="red-dot"></span>' : ''}
          </button>
          <button class="hdr-tab ${ui.handbookTab === 'cats' ? 'active' : ''}" id="tab-cats">
            猫友
          </button>
          <button class="hdr-tab ${ui.handbookTab === 'honors' ? 'active' : ''}" id="tab-honors">
            荣誉
          </button>
          <button class="hdr-tab ${ui.handbookTab === 'settings' ? 'active' : ''}" id="tab-settings">
            设置
          </button>
        </div>
        <button class="modal-close-btn" id="btn-close-handbook" title="关闭">${SB_ICONS.closeX}</button>
      </div>
      <div id="drawer-body" class="modal-scroll-body"></div>
    `;
    backdrop.appendChild(card);
    appRoot.appendChild(backdrop);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) {
        ui.settingsConfirmReset = false;
        ui.catDiaryInspectId = null;
        ui.modal = null;
        render();
      }
    };

    document.getElementById('btn-close-handbook').onclick = () => {
      ui.settingsConfirmReset = false;
      ui.catDiaryInspectId = null;
      ui.modal = null;
      render();
    };
    document.getElementById('tab-comp').onclick = () => {
      ui.handbookTab = 'compendium';
      ui.compInspectItemId = null;
      ui.compInspectLockedId = null;
      ui.catDiaryInspectId = null;
      ui.settingsConfirmReset = false;
      render();
    };
    document.getElementById('tab-cats').onclick = () => {
      ui.handbookTab = 'cats';
      ui.compInspectItemId = null;
      ui.compInspectLockedId = null;
      ui.catDiaryInspectId = null;
      ui.settingsConfirmReset = false;
      render();
    };
    document.getElementById('tab-honors').onclick = () => {
      ui.handbookTab = 'honors';
      ui.compInspectItemId = null;
      ui.compInspectLockedId = null;
      ui.catDiaryInspectId = null;
      ui.settingsConfirmReset = false;
      render();
    };
    document.getElementById('tab-settings').onclick = () => {
      ui.handbookTab = 'settings';
      ui.compInspectItemId = null;
      ui.compInspectLockedId = null;
      ui.catDiaryInspectId = null;
      ui.settingsConfirmReset = false;
      render();
    };

    const body = document.getElementById('drawer-body');

    if (ui.handbookTab === 'compendium') {
      // Boutique Collector's Album (拾荒博物手账) — Overview Plaque + Smart Chapter Folding + Specimen Pedestals!
      const playerLv = state.level || 1;
      const totalItemsAll = allSetItemIds.length;
      const overallPct = totalItemsAll > 0 ? Math.min(100, (unlockedSetCount / totalItemsAll) * 100) : 0;
      const completedChapters = COMPENDIUM_SETS.filter((s) =>
        s.itemIds.every((id) => !!state.compendiumUnlocked[id])
      ).length;
      const totalRewardPool = COMPENDIUM_SETS.reduce((acc, s) => acc + s.reward, 0);
      const claimedRewardSum = COMPENDIUM_SETS.reduce(
        (acc, s) => acc + (state.compendiumClaimed[s.id] ? s.reward : 0),
        0
      );

      const heroEl = document.createElement('div');
      heroEl.className = 'comp-hero-plaque';
      heroEl.innerHTML = `
        <div class="comp-hero-top">
          <div class="comp-hero-medallion">${HANDBOOK_SVG_ICON}</div>
          <div class="comp-hero-info">
            <div class="comp-hero-title-row">
              <span class="comp-hero-title">图鉴总进度</span>
              <span class="comp-hero-count">已收录 ${unlockedSetCount} / ${totalItemsAll}</span>
            </div>
            <div class="comp-hero-bar-track">
              <div class="comp-hero-bar-fill" style="width:${overallPct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <div class="comp-hero-foot">
          <span class="comp-hero-stat">${UI_ICONS.bookMini}<span>已集齐 ${completedChapters} / ${COMPENDIUM_SETS.length} 章</span></span>
          <span class="comp-hero-stat">${UI_ICONS.coinMini}<span>累计赏金 ¥${claimedRewardSum} / ¥${totalRewardPool}</span></span>
        </div>
      `;
      body.appendChild(heroEl);

      // Smart default chapter expansion: keep initial mount light (claimable + up to 2 unlocked chapters)
      // so Lv.10 never mounts 161 filtered images simultaneously and every chapter stays 1-click expandable!
      const autoExpandedIds = new Set();
      for (const s of COMPENDIUM_SETS) {
        const unlockedN = s.itemIds.filter((id) => !!state.compendiumUnlocked[id]).length;
        if (unlockedN >= s.itemIds.length && !state.compendiumClaimed[s.id]) {
          autoExpandedIds.add(s.id);
        }
      }
      const unlockedOrdered = COMPENDIUM_SETS.filter(
        (s) => playerLv >= (s.reqLevel || 1) || s.itemIds.some((id) => !!state.compendiumUnlocked[id])
      );
      for (const s of unlockedOrdered) {
        if (autoExpandedIds.size >= 2) break;
        const unlockedN = s.itemIds.filter((id) => !!state.compendiumUnlocked[id]).length;
        if (unlockedN < s.itemIds.length) autoExpandedIds.add(s.id);
      }
      if (autoExpandedIds.size === 0 && unlockedOrdered.length > 0) {
        autoExpandedIds.add(unlockedOrdered[0].id);
      }

      COMPENDIUM_SETS.forEach((setCfg) => {
        const unlockedInSet = setCfg.itemIds.filter((id) => !!state.compendiumUnlocked[id]).length;
        const totalInSet = setCfg.itemIds.length;
        const claimed = !!state.compendiumClaimed[setCfg.id];
        const canClaim = unlockedInSet >= totalInSet && !claimed;
        const chapterUnlocked = playerLv >= (setCfg.reqLevel || 1) || unlockedInSet > 0;
        const defaultExpanded = canClaim || autoExpandedIds.has(setCfg.id);
        const isExpanded =
          canClaim
            ? true
            : typeof ui.compToggledSets[setCfg.id] === 'boolean'
            ? ui.compToggledSets[setCfg.id]
            : defaultExpanded;
        const setPct = totalInSet > 0 ? Math.min(100, (unlockedInSet / totalInSet) * 100) : 0;

        const box = document.createElement('div');
        box.dataset.compBox = setCfg.id;
        box.className = `comp-album-card ${canClaim ? 'is-claimable' : ''} ${
          !isExpanded ? 'is-folded' : ''
        } ${!chapterUnlocked ? 'is-locked-chapter' : ''}`;

        let rightBadgeHtml = '';
        if (canClaim) {
          rightBadgeHtml = `
            <button class="comp-claim-cta" data-claim-set="${setCfg.id}">
              领取 ¥${setCfg.reward}
              <span class="red-dot"></span>
            </button>
          `;
        } else if (claimed) {
          rightBadgeHtml = `<span class="comp-claimed-seal">${UI_ICONS.check}<span>已领 ¥${setCfg.reward}</span></span>`;
        } else {
          rightBadgeHtml = `
            <div class="comp-bounty-plaque">
              <span class="comp-bounty-lbl">集齐赏金</span>
              <span class="comp-bounty-val">¥${setCfg.reward}</span>
            </div>
          `;
        }

        const tilesHtml = isExpanded
          ? `<div class="comp-specimen-grid">
              ${setCfg.itemIds
                .map((id) => {
                  const def = ITEMS[id];
                  if (!def) return '';
                  const lit = !!state.compendiumUnlocked[id];
                  if (!lit) {
                    return `
                      <div class="comp-specimen-tile is-locked" data-comp-locked="${id}" title="点击查看获取线索">
                        <img draggable="false" src="${def.spriteFlat}" alt="未收录" />
                        <span class="comp-lock-qmark">?</span>
                      </div>
                    `;
                  }
                  const isRare = isRareHaulItem(id) || !!def.blindBoxExclusive;
                  return `
                    <div class="comp-specimen-tile is-lit ${isRare ? 'is-rare' : ''}" data-comp-item="${id}">
                      <div class="comp-specimen-stage">
                        ${isRare ? UI_ICONS.rareStar : ''}
                        <img draggable="false" src="${def.spriteFlat}" alt="${def.name}" />
                      </div>
                      <div class="comp-plate-bar">
                        <span class="comp-plate-text">${getCompPlateName(def)}</span>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : '';

        const dispTitle = setCfg.shortTitle || setCfg.title;
        box.innerHTML = `
          <div class="comp-album-head" data-toggle-comp-set="${setCfg.id}">
            <div class="comp-head-left">
              <div class="comp-set-emblem">${!chapterUnlocked ? UI_ICONS.lockWarm : setCfg.icon || UI_ICONS.box}</div>
              <div class="comp-head-meta">
                <div class="comp-head-title-line">
                  <span class="comp-head-title">${dispTitle}</span>
                  ${canClaim ? '' : `<span class="comp-fold-chevron ${isExpanded ? 'is-open' : ''}"><span>${isExpanded ? '收起' : chapterUnlocked ? '展开' : '预览'}</span>${SB_ICONS.chevronDown}</span>`}
                </div>
                <div class="comp-prog-row">
                  <div class="comp-prog-bar">
                    <div class="comp-prog-fill" style="width:${setPct.toFixed(1)}%;"></div>
                  </div>
                  <span class="comp-prog-num">${unlockedInSet} / ${totalInSet}</span>
                </div>
              </div>
            </div>
            ${rightBadgeHtml}
          </div>
          ${tilesHtml}
        `;
        body.appendChild(box);
      });

      body.querySelectorAll('[data-toggle-comp-set]').forEach((hdrEl) => {
        hdrEl.onclick = (e) => {
          if (e.target.closest('[data-claim-set]')) return;
          const setId = hdrEl.dataset.toggleCompSet;
          const setCfg = COMPENDIUM_SETS.find((s) => s.id === setId);
          if (!setCfg) return;
          const unlockedInSet = setCfg.itemIds.filter((id) => !!state.compendiumUnlocked[id]).length;
          const canClaim = unlockedInSet >= setCfg.itemIds.length && !state.compendiumClaimed[setId];
          if (canClaim) return;
          const curOpen =
            typeof ui.compToggledSets[setId] === 'boolean'
              ? ui.compToggledSets[setId]
              : autoExpandedIds.has(setId);
          ui.compToggledSets[setId] = !curOpen;
          if (!curOpen) ui.pendingModalScrollAction = `comp:${setId}`;
          playSfx('click');
          render();
        };
      });

      body.querySelectorAll('[data-claim-set]').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const setId = btn.dataset.claimSet;
          const setCfg = COMPENDIUM_SETS.find((s) => s.id === setId);
          if (!setCfg || state.compendiumClaimed[setId]) return;
          if (!setCfg.itemIds.every((id) => !!state.compendiumUnlocked[id])) return;
          const r = btn.getBoundingClientRect();
          const pt = r.width ? [clientPointToStageCoords(r.left + r.width / 2, r.top + r.height / 2)] : [];
          const oldMoney = state.money;
          state.compendiumClaimed[setId] = true;
          state.money = +(state.money + setCfg.reward).toFixed(1);
          state.totalEarnedEver = +((state.totalEarnedEver || 0) + setCfg.reward).toFixed(1);
          evaluateHonors(state, false);
          render();
          triggerCoinGainJuice(setCfg.reward, oldMoney, state.money, pt);
          flushCelebrations();
        };
      });

      body.querySelectorAll('[data-comp-locked]').forEach((tile) => {
        tile.onclick = () => {
          const id = tile.dataset.compLocked;
          if (!id || !ITEMS[id]) return;
          ui.compInspectItemId = null;
          ui.compInspectLockedId = id;
          playSfx('click');
          render();
        };
      });

      if (ui.compInspectLockedId && ITEMS[ui.compInspectLockedId]) {
        const lDef = ITEMS[ui.compInspectLockedId];
        const activeEvEntry = getActiveUnlockedEventEntry();
        let clueLabel = '产出地点：';
        let clueTarget = '已解锁站点翻找';
        let eventHtml = '';
        if (lDef.universalLow || lDef.universalBasic) {
          clueTarget = '日常街区（老居民楼 / 大学城等）';
        } else if (lDef.siteId) {
          const loc = LOCATIONS.find((l) => l.id === lDef.siteId);
          if (loc) {
            const unlocked = (state.level || 1) >= loc.reqLevel;
            clueTarget = `Lv.${loc.reqLevel} ${loc.name}${unlocked ? '' : '（未解锁）'}`;
            if (unlocked && activeEvEntry?.loc.id === loc.id) {
              const evTier = activeEvEntry.ev.tier || 1;
              eventHtml = `<div class="comp-clue-ev-pill tier-${evTier}">
                <span class="comp-clue-ev-tag">${getEventTierIconHtml(evTier)}<span>${getEventTierPlainLabel(evTier)}</span></span>
                <span class="comp-clue-ev-copy">
                  <span class="comp-clue-ev-title">${stripLeadingEmoji(activeEvEntry.ev.title)}</span>
                  <span class="comp-clue-ev-sep">·</span>
                  <span class="comp-clue-ev-effect">${formatEventEffectHtml(activeEvEntry.ev.effectLabel)}</span>
                </span>
              </div>`;
            }
          }
        } else if (lDef.blindBoxExclusive) {
          clueLabel = '获取方式：';
          clueTarget = formatMysteryBoxClue(lDef.id, '拆开盲盒');
        }
        const lockOv = document.createElement('div');
        lockOv.className = 'comp-detail-overlay';
        lockOv.innerHTML = `
          <div class="comp-detail-card" role="dialog" aria-modal="true">
            <div class="sb-head tone-bronze">
              <div class="sb-head-left">
                <span class="sb-emblem">${SB_ICONS.searchBrown}</span>
                <span class="sb-title">未收录线索</span>
              </div>
              <button class="modal-close-btn" id="btn-close-locked-detail" title="关闭">${SB_ICONS.closeX}</button>
            </div>
            <div class="sb-body" style="gap:9px;">
              <div class="comp-detail-stage is-clue">
                <span class="comp-clue-qmark">?</span>
                <img draggable="false" src="${lDef.spriteFlat}" alt="未收录" style="filter:brightness(0);opacity:0.42;" />
              </div>
              <div class="comp-detail-name is-mystery">？？？</div>
              <div class="comp-clue-box">
                <div>${clueLabel}<strong>${clueTarget}</strong></div>
                ${eventHtml}
              </div>
              <button class="sb-btn secondary-cream" id="btn-ok-locked-detail">我知道了</button>
            </div>
          </div>
        `;
        card.appendChild(lockOv);
        const closeLockDetail = () => {
          ui.compInspectLockedId = null;
          render();
        };
        lockOv.onclick = (ev) => {
          if (ev.target === lockOv) closeLockDetail();
        };
        document.getElementById('btn-close-locked-detail').onclick = closeLockDetail;
        document.getElementById('btn-ok-locked-detail').onclick = closeLockDetail;
      }

      body.querySelectorAll('[data-comp-item]').forEach((tile) => {
        tile.onclick = () => {
          const id = tile.dataset.compItem;
          if (!id || !ITEMS[id]) return;
          ui.compInspectLockedId = null;
          ui.compInspectItemId = id;
          playSfx('click');
          render();
        };
      });

      // Render Specimen Collector Detail Card if an unlocked tile was tapped!
      if (ui.compInspectItemId && ITEMS[ui.compInspectItemId]) {
        const def = ITEMS[ui.compInspectItemId];
        const cat = CATEGORIES[def.category] || { name: '其他', color: '#7a6852' };
        const SPECIMEN_CAT_LABELS = {
          paper: '废纸',
          plastic: '塑料',
          metal: '金属',
          elec: '电器',
          ceramic: '瓷器',
          toy: '潮玩',
          wood: '木作',
        };
        const catTagLabel = SPECIMEN_CAT_LABELS[def.category] || cat.name;
        let originPrefix = '产出地点：';
        let originLabel = '日常街区（老居民楼 / 大学城等）';
        if (def.siteId) {
          const loc = LOCATIONS.find((l) => l.id === def.siteId);
          originLabel = loc ? loc.name : '专属站点';
        } else if (def.blindBoxExclusive) {
          originPrefix = '获取方式：';
          originLabel = formatMysteryBoxClue(def.id, '盲盒专属产出');
        }
        const detailOv = document.createElement('div');
        detailOv.className = 'comp-detail-overlay';
        detailOv.innerHTML = `
          <div class="comp-detail-card" role="dialog" aria-modal="true">
            <div class="sb-head tone-kiln">
              <div class="sb-head-left">
                <span class="sb-emblem">${SB_ICONS.book}</span>
                <span class="sb-title">${catTagLabel}图鉴</span>
              </div>
              <button class="modal-close-btn" id="btn-close-comp-detail" title="关闭">${SB_ICONS.closeX}</button>
            </div>
            <div class="sb-body" style="gap:9px;">
              <div class="comp-detail-stage">
                <img draggable="false" src="${def.spriteFlat}" alt="${def.name}" />
              </div>
              <div class="comp-detail-name">${def.name}</div>
              <div class="comp-detail-specs">
                <div class="comp-detail-meta-list">
                  <div>${originPrefix}<strong>${originLabel}</strong></div>
                  <div>回收价：<strong>${formatPriceRangeText(getPriceRange(def, getRapportPct(state)))}</strong></div>
                </div>
              </div>
              <button class="sb-btn secondary-cream" id="btn-ok-comp-detail">我知道了</button>
            </div>
          </div>
        `;
        card.appendChild(detailOv);
        const closeDetail = () => {
          ui.compInspectItemId = null;
          render();
        };
        detailOv.onclick = (ev) => {
          if (ev.target === detailOv) closeDetail();
        };
        document.getElementById('btn-close-comp-detail').onclick = closeDetail;
        document.getElementById('btn-ok-comp-detail').onclick = closeDetail;
      }
    } else if (ui.handbookTab === 'cats') {
      renderCatFriendsHandbookTab(body, card);
    } else if (ui.handbookTab === 'honors') {
      // 2nd Tab: Clean Collapsible Career Wealth Plaque (¥0 ~ ¥100万 Final Goal) + 12 Fun Street-Life Honor Achievements!
      const wp = getWealthTitleProgress(state);
      const ladderRowsHtml = ui.wealthLadderExpanded
        ? `<div class="wealth-ladder-list">
            ${WEALTH_TITLES.map((wt, idx) => {
              const rowCls = idx === wp.idx ? 'is-current' : idx < wp.idx ? 'is-lit' : '';
              const rightTxt =
                idx === wp.idx
                  ? '当前头衔'
                  : idx < wp.idx
                  ? `<span class="wealth-done-tag">${UI_ICONS.check}<span>已达成</span></span>`
                  : `目标 ¥${formatCompactMoney(wt.target)}`;
              return `
                <div class="wealth-step-row ${rowCls}">
                  <span>${wt.badge} ${wt.title}</span>
                  <span>${rightTxt}</span>
                </div>
              `;
            }).join('')}
          </div>`
        : '';

      const plaque = document.createElement('div');
      plaque.className = 'wealth-plaque-card';
      plaque.innerHTML = `
        <div class="wealth-hero-row">
          <div class="wealth-emblem-box">${wp.current.badge}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-size:15px;font-weight:900;color:#5c3506;">${wp.current.title}</span>
              <span style="font-size:11.5px;font-weight:900;color:#754a12;">累计入账 ¥${formatCompactMoney(wp.wealth)}</span>
            </div>
            <div class="career-xp-track" style="margin:5px 0 0;">
              <div class="career-xp-fill" style="width:${(wp.progress01 * 100).toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <div class="wealth-foot-row" style="margin-top:7px;">
          <span style="font-size:11px;font-weight:800;color:#6f4b1a;">
            ${
              wp.next
                ? `下一档：${wp.next.title}（¥${formatCompactMoney(wp.next.target)}）`
                : `已达成最终头衔【百万垃圾大王】`
            }
          </span>
          <button class="btn-toggle-wealth-ladder ${ui.wealthLadderExpanded ? 'is-open' : ''}" id="btn-toggle-wealth-ladder">
            <span>${ui.wealthLadderExpanded ? '收起阶梯' : '全部头衔'}</span>${SB_ICONS.chevronDown}
          </button>
        </div>
        ${ladderRowsHtml}
      `;
      body.appendChild(plaque);
      const toggleLadderBtn = plaque.querySelector('#btn-toggle-wealth-ladder');
      if (toggleLadderBtn) {
        toggleLadderBtn.onclick = () => {
          ui.wealthLadderExpanded = !ui.wealthLadderExpanded;
          playSfx('click');
          render();
        };
      }

      const achHdr = document.createElement('div');
      achHdr.className = 'honors-sec-hdr';
      achHdr.innerHTML = `${SB_ICONS.medal}<span>拾荒成就 (${unlockedAchCount}/${ACHIEVEMENTS.length})</span>`;
      body.appendChild(achHdr);

      const countLitBySite = (sId) =>
        Object.values(ITEMS).filter((it) => it.siteId === sId && !!state.compendiumUnlocked?.[it.id]).length;
      const achProgMap = {
        ach_mosquito: `${Math.min(30, state.stats?.mosquitoSold || 0)}/30`,
        ach_plush_collector: `${Math.min(10, countLitBySite('toyfactory'))}/10`,
        ach_kiln_connoisseur: `${Math.min(10, countLitBySite('kiln'))}/10`,
        ach_fake_prop_king: `${Math.min(10, state.stats?.fakePropsLooted || 0)}/10`,
        ach_wood_artisan: `${Math.min(10, countLitBySite('woodshop'))}/10`,
        ach_scratch_lucky: `最高 ¥${(state.stats?.maxScratchWin || 0).toFixed(0)}/30`,
        ach_big_sale: `最高 ¥${(state.stats?.maxVisitHighGain || 0).toFixed(0)}/60`,
        ach_compendium_all: `${unlockedSetCount}/${allSetItemIds.length}`,
      };

      ACHIEVEMENTS.forEach((ach) => {
        const gotDay = state.achievementsUnlocked?.[ach.id];
        const progTxt = !gotDay && achProgMap[ach.id] ? achProgMap[ach.id] : '未达成';
        const row = document.createElement('div');
        row.className = `ach-card-row ${gotDay ? 'unlocked' : ''}`;
        row.innerHTML = `
          <div class="ach-icon-box">${ach.icon}</div>
          <div class="upg-info">
            <div class="upg-name">${ach.title}</div>
            <div class="upg-desc">${ach.desc}</div>
          </div>
          <span class="ach-state-tag">${gotDay ? `第${gotDay}天达成` : progTxt}</span>
        `;
        body.appendChild(row);
      });
    } else if (ui.handbookTab === 'settings') {
      const muted = isSfxMuted();
      const lp = getLevelProgress(state);
      const wrap = document.createElement('div');
      wrap.className = 'settings-wrap';
      wrap.innerHTML = `
        <div class="settings-card settings-audio-card">
          <div class="settings-audio-left">
            <span class="settings-ico-badge ico-sound ${muted ? 'is-muted' : ''}">${
              muted ? SB_ICONS.soundOff : SB_ICONS.soundOn
            }</span>
            <div class="settings-audio-info">
              <div class="settings-card-title">游戏音效</div>
              <div class="settings-card-sub">${muted ? '当前已关闭' : '当前已开启'}</div>
            </div>
          </div>
          <button
            type="button"
            class="sb-toggle-switch ${muted ? '' : 'is-on'}"
            id="btn-settings-sfx"
            role="switch"
            aria-checked="${muted ? 'false' : 'true'}"
            aria-label="游戏音效"
          >
            <span class="sb-toggle-thumb"></span>
          </button>
        </div>

        <div class="settings-card settings-guide-card">
          <div class="settings-sec-head">玩法速览</div>
          <div class="settings-guide-list">
            <div class="settings-guide-row">
              <span class="settings-ico-badge ico-pack">${SB_ICONS.rotateGuide}</span>
              <div class="settings-guide-txt">
                <strong>装包旋转</strong>
                <span>拖动或双击装入，选中后可旋转方向</span>
              </div>
            </div>
            <div class="settings-guide-row">
              <span class="settings-ico-badge ico-sell">${SB_ICONS.buyerCoin}</span>
              <div class="settings-guide-txt">
                <strong>高价出货</strong>
                <span>回收员每 2~3 天到访，高价再卖更赚钱</span>
              </div>
            </div>
            <div class="settings-guide-row">
              <span class="settings-ico-badge ico-box">${SB_ICONS.box}</span>
              <div class="settings-guide-txt">
                <strong>盲盒刮卡</strong>
                <span>盲盒可拆限定藏品，刮刮卡可刮出奖金</span>
              </div>
            </div>
            <div class="settings-guide-row">
              <span class="settings-ico-badge ico-upg">${SB_ICONS.bolt}</span>
              <div class="settings-guide-txt">
                <strong>升级开图</strong>
                <span>卖废品涨经验升级，解锁 10 站地图与新载具</span>
              </div>
            </div>
          </div>
        </div>

        <div class="settings-card settings-save-card">
          <div class="settings-save-top">
            <span class="settings-sec-head" style="margin:0;">存档管理</span>
            <span class="settings-save-meta">第 ${state.day} 天 · Lv.${lp.level}</span>
          </div>
          <div class="settings-card-sub">进度自动保存至本地设备</div>
          <button type="button" class="sb-btn secondary-danger sb-btn-slim" id="btn-settings-reset">
            重置进度
          </button>
        </div>

        <div class="settings-version-foot">《垃圾大王》 · ${APP_VERSION_LABEL}</div>
      `;
      body.appendChild(wrap);

      document.getElementById('btn-settings-sfx').onclick = () => {
        const nextMuted = !isSfxMuted();
        setSfxMuted(nextMuted);
        try {
          localStorage.setItem(SFX_MUTE_KEY, nextMuted ? '1' : '0');
        } catch (_) {}
        if (!nextMuted) playSfx('click');
        render();
      };

      document.getElementById('btn-settings-reset').onclick = () => {
        ui.settingsConfirmReset = true;
        playSfx('click');
        render();
      };

      if (ui.settingsConfirmReset) {
        const resetOv = document.createElement('div');
        resetOv.className = 'comp-detail-overlay';
        resetOv.innerHTML = `
          <div class="comp-detail-card" role="dialog" aria-modal="true">
            <div class="sb-head tone-amber">
              <div class="sb-head-left">
                <span class="sb-emblem">${SB_ICONS.warn}</span>
                <span class="sb-title">重置游戏进度？</span>
              </div>
              <button class="modal-close-btn" id="btn-cancel-reset-x" title="关闭">${SB_ICONS.closeX}</button>
            </div>
            <div class="sb-body" style="gap:10px;">
              <div class="settings-reset-warn">
                <strong>将清空当前全部游戏进度</strong>
                <span>存款、等级、载具、仓库、图鉴与成就均会重置回第 1 天，清空后无法恢复。</span>
              </div>
              <div class="sb-btn-row">
                <button type="button" class="sb-btn secondary-cream" id="btn-cancel-reset">取消</button>
                <button type="button" class="sb-btn primary-coral" id="btn-confirm-reset">确定重置</button>
              </div>
            </div>
          </div>
        `;
        card.appendChild(resetOv);
        const closeResetOv = () => {
          ui.settingsConfirmReset = false;
          render();
        };
        resetOv.onclick = (ev) => {
          if (ev.target === resetOv) closeResetOv();
        };
        document.getElementById('btn-cancel-reset-x').onclick = closeResetOv;
        document.getElementById('btn-cancel-reset').onclick = closeResetOv;
        document.getElementById('btn-confirm-reset').onclick = () => {
          performResetGameState('已重置进度，回到第 1 天');
        };
      }
    }
    const curKey = getModalScrollKey();
    if (curKey && body) {
      const prevTop = scrollMemory.modal[curKey] || 0;
      body.scrollTop = prevTop;
      const scrollAct = ui.pendingModalScrollAction;
      ui.pendingModalScrollAction = null;
      if (scrollAct && scrollAct.startsWith('comp:')) {
        const targetId = scrollAct.slice(5);
        requestAnimationFrame(() => {
          const boxEl = body.querySelector(`[data-comp-box="${targetId}"]`);
          if (!boxEl) return;
          const boxBottom = boxEl.offsetTop + boxEl.offsetHeight + 10;
          if (boxBottom > body.scrollTop + body.clientHeight) {
            const targetTop = Math.max(
              body.scrollTop,
              Math.min(boxEl.offsetTop - 8, boxBottom - body.clientHeight)
            );
            body.scrollTo({ top: targetTop, behavior: 'smooth' });
            scrollMemory.modal[curKey] = targetTop;
          }
        });
      }
    }
  }
}

// ============================================================================
// External Dev Testing Shortcut Bar — STRICTLY gated behind host whitelist (localhost/127.0.0.1/file:)
// or private owner tester token (?tester=tk_owner_2026), dynamically mounted so production DOM stays clean!
// ============================================================================
if (IS_DEV_MODE && typeof document !== 'undefined' && document.body) {
  let devBar = document.querySelector('.dev-toolbar');
  if (!devBar) {
    devBar = document.createElement('div');
    devBar.className = 'dev-toolbar';
    devBar.innerHTML = `
      <span>调测栏：</span>
      <button id="dev-add-money">+¥500</button>
      <button id="dev-level-up">升1级开新图</button>
      <button id="dev-next-vehicle">升下一档载具</button>
      <button id="dev-give-specials">发三档盲盒&amp;刮卡</button>
      <button id="dev-toggle-buyer">召唤/隐藏回收员</button>
      <button id="dev-roll-event">刷词条测试</button>
      <button id="dev-next-day">切下一天</button>
      <button id="dev-reset">重置新档</button>
    `;
    document.body.insertBefore(devBar, stageWrapper || document.body.firstChild);
  }
  const devAddMoneyBtn = document.getElementById('dev-add-money');
  if (devAddMoneyBtn) {
    devAddMoneyBtn.onclick = () => {
      state.money = roundToTenth(state.money + 500);
      state.totalEarnedEver = roundToTenth((state.totalEarnedEver || 0) + 500);
      evaluateHonors(state, false);
      playSfx('coin');
      showToast('调测：+¥500');
      render();
      flushCelebrations();
    };
  }

  const devLevelUpBtn = document.getElementById('dev-level-up');
  if (devLevelUpBtn) {
    devLevelUpBtn.onclick = () => {
      const curLv = state.level || 1;
      if (curLv < LEVEL_DEFS.length) {
        const targetXp = LEVEL_DEFS[curLv].xpNeed;
        const delta = Math.max(1, targetXp - (state.xp || 0));
        awardXp(state, delta);
        render();
        flushCelebrations();
      } else {
        showToast('等级已达最高 Lv.10（全部 10 站已开放）');
        render();
      }
    };
  }

  const devNextVehicleBtn = document.getElementById('dev-next-vehicle');
  if (devNextVehicleBtn) {
    devNextVehicleBtn.onclick = () => {
      if (state.containerTier < 6) {
        state.containerTier += 1;
        const c = getCurrentContainer(state);
        if ((state.level || 1) < (c.reqLevel || 1)) {
          const targetXp = LEVEL_DEFS[(c.reqLevel || 1) - 1].xpNeed;
          awardXp(state, Math.max(1, targetXp - (state.xp || 0)));
        }
        evaluateHonors(state, false);
        playSfx('jackpot');
        showToast(`已换上【${c.name}】(${c.cols * c.rows}格)`);
        render();
        flushCelebrations();
      } else {
        showToast('已达顶配 48 格【重载电三轮】');
        render();
      }
    };
  }

  const devGiveSpecialsBtn = document.getElementById('dev-give-specials');
  if (devGiveSpecialsBtn) {
    devGiveSpecialsBtn.onclick = () => {
      ['scratch_t1', 'scratch_t2', 'scratch_t3', 'mystery_t1', 'mystery_t2', 'mystery_t3'].forEach((id) => {
        pushUnitToHomeStorage(state, id, 1, false);
      });
      state.screen = 'home';
      ui.modal = null;
      playSfx('jackpot');
      showToast('已发放三档刮卡与盲盒');
      render();
    };
  }

  const devToggleBuyerBtn = document.getElementById('dev-toggle-buyer');
  if (devToggleBuyerBtn) {
    devToggleBuyerBtn.onclick = () => {
      state.screen = 'home';
      state.phase = 'morning';
      state.buyerVisitedToday = !state.buyerVisitedToday;
      state.lastBuyerHandledDay = 0;
      if (state.buyerVisitedToday) {
        state.visitSoldTenths = 0;
        state.visitHighGainTenths = 0;
        const { market, pity } = rollDailyMarket(state.pity, {
          playerLevel: state.level || 1,
          warehouse: state.warehouse,
          preferWarehouseHigh: false,
        });
        state.market = market;
        state.pity = pity;
      } else {
        if (state.nextBuyerDay <= state.day) {
          state.nextBuyerDay = state.day + 1;
        }
      }
      playSfx('place');
      showToast(
        state.buyerVisitedToday
          ? '已切至清晨并召唤废品回收员（每类材质 4 次来访内必涨一次）'
          : '已切为非到访清晨（门外无回收员）'
      );
      render();
    };
  }

  const devRollEventBtn = document.getElementById('dev-roll-event');
  if (devRollEventBtn) {
    let debugTierCycle = 0;
    devRollEventBtn.onclick = () => {
      const playerLv = state.level || 1;
      const unlockedSites = LOCATIONS.filter((l) => l.playable && l.reqLevel <= playerLv && l.events?.length);
      if (!unlockedSites.length) return;
      const pool = unlockedSites.length <= 3 ? unlockedSites : unlockedSites.slice(-3);
      const pickedLoc = pool[debugTierCycle % pool.length];
      const tierWanted = (debugTierCycle % 3) + 1;
      debugTierCycle += 1;
      const pickedEv = pickedLoc.events.find((e) => e.tier === tierWanted) || pickedLoc.events[0];
      state.dailyEvents = { [pickedLoc.id]: pickedEv };
      state.eventDigProgress = {};
      if (!state.seenEventIds) state.seenEventIds = {};
      state.seenEventIds[pickedEv.id] = true;
      state.daysSinceLastEvent = 0;
      playSfx('coin');
      showToast(`【${pickedLoc.name}】${stripLeadingEmoji(pickedEv.title)} · ${formatEventEffectPlain(pickedEv.effectLabel)}`);
      render();
    };
  }

  const devNextDayBtn = document.getElementById('dev-next-day');
  if (devNextDayBtn) {
    devNextDayBtn.onclick = () => {
      if (ui.isDayTransitioning) return;
      const res = advanceToNextDay(state);
      if (res && res.ok === false) {
        playSfx('dud');
        showToast('暂存栏还有物品未处理，请先收进空位或丢弃后再切下一天');
        render();
        return;
      }
      ui.modal = null;
      playSfx(state.buyerVisitedToday ? 'bike_bell' : 'coin');
      showToast(
        state.buyerVisitedToday
          ? `第 ${state.day} 天清晨：废品回收员来收废品啦！`
          : `第 ${state.day} 天清晨：今日无回收员（第 ${state.nextBuyerDay} 天早再来）`
      );
      render();
    };
  }

  const devResetBtn = document.getElementById('dev-reset');
  if (devResetBtn) {
    let resetArmedTimer = null;
    devResetBtn.onclick = () => {
      if (!IS_QA_SANDBOX) {
        if (!resetArmedTimer) {
          devResetBtn.textContent = '再点确认重置';
          resetArmedTimer = setTimeout(() => {
            resetArmedTimer = null;
            devResetBtn.textContent = '重置新档';
          }, 3000);
          return;
        }
        clearTimeout(resetArmedTimer);
        resetArmedTimer = null;
        devResetBtn.textContent = '重置新档';
      }
      performResetGameState('已重置为第 1 天零资产新档');
    };
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !ui.modal) return;
    if (ui.modal.type === 'handbook') {
      if (ui.settingsConfirmReset) {
        ui.settingsConfirmReset = false;
        render();
        return;
      }
      if (ui.compInspectItemId) {
        ui.compInspectItemId = null;
        render();
        return;
      }
      if (ui.compInspectLockedId) {
        ui.compInspectLockedId = null;
        render();
        return;
      }
      if (ui.catDiaryInspectId) {
        ui.catDiaryInspectId = null;
        render();
        return;
      }
    }
    if (ui.modal.type === 'mysteryReveal') {
      const md = ui.modal.data;
      if (md?.popping || md?.autoSlashing) return;
      ui.modal = null;
      render();
      if (md?.revealed) flushCelebrations();
      return;
    }
    if (ui.modal.type === 'scratch') {
      if (ui.modal.data?.revealed) {
        claimScratchPrize();
      } else {
        closeUnrevealedScratchModal();
      }
      return;
    }
    const wasMilestone = ui.modal.type === 'newVehicle' || ui.modal.type === 'villaMilestone';
    ui.modal = null;
    ui.upgFocusTarget = null;
    render();
    if (wasMilestone) flushCelebrations();
  });
}

// ============================================================================
// Neighborhood Cats UI (v1.6.18):
// - 26px Independent Floating Pastel Orbs (Plan I, ZERO outer capsule box, ZERO ¥1 clutter)
// - Pixel-accurate per-sprite head-center anchoring across all 80 poses (CAT_RIG_DATA + live flip)
// - Petting (#2 rosy minimalist heart), Cat-Ear Profile Booklet (met cats), Blue/Pure-Gray Fish
// - Feed Coin Confirmation Dialog (with "下次不再提示" persistence) & Warm 1-A First-Meet Bubble
// - Unified 3-A (No-Bio) Detailed Cat Profile Modal shared by Scene & 「猫友」 Handbook
// ============================================================================
const CAT_PAW_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="7.4" cy="8.8" r="2.2"/><circle cx="12" cy="6.6" r="2.3"/><circle cx="16.6" cy="8.8" r="2.2"/><circle cx="19.1" cy="13.2" r="1.9"/><circle cx="4.9" cy="13.2" r="1.9"/><path d="M12 11.4c-3.1 0-5.4 2.4-5.4 5.1 0 1.8 1.4 3.1 3.1 3.1 1 0 1.7-.4 2.3-.4s1.3.4 2.3.4c1.7 0 3.1-1.3 3.1-3.1 0-2.7-2.3-5.1-5.4-5.1z"/></svg>`;
const CAT_HEART_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.6c-.4 0-.8-.1-1.1-.4C6.1 16 3 13 3 9.2 3 6.2 5.3 4 8.2 4c1.6 0 3 .8 3.8 2 .8-1.2 2.2-2 3.8-2 2.9 0 5.2 2.2 5.2 5.2 0 3.8-3.1 6.8-7.9 11-.3.3-.7.4-1.1.4z"/></svg>`;
const CAT_ORB_PET_SVG = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19.8C12 19.8 4.2 15 4.2 9.4C4.2 6.5 6.4 4.5 9 4.5C10.5 4.5 11.5 5.3 12 6.4C12.5 5.3 13.5 4.5 15 4.5C17.6 4.5 19.8 6.5 19.8 9.4C19.8 15 12 19.8 12 19.8Z" fill="#ff98a4" stroke="#b85364" stroke-width="1.45" stroke-linejoin="round"/><path d="M7.5 8.8C7.6 7.6 8.5 6.8 9.7 6.8" stroke="#fff4f6" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const CAT_ORB_PROFILE_SVG = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7.2L7.3 4.5L9.4 6.5H14.6L16.7 4.5L19 7.2V17.2C19 18.5 17.9 19.5 16.6 19.5H7.4C6.1 19.5 5 18.5 5 17.2V7.2Z" fill="#ffeec7" stroke="#966832" stroke-width="1.55" stroke-linejoin="round"/><circle cx="9.6" cy="11.4" r="1.15" fill="#8a5c28"/><circle cx="14.4" cy="11.4" r="1.15" fill="#8a5c28"/><path d="M10.7 13.6C11.3 14.2 12.7 14.2 13.3 13.6" stroke="#966832" stroke-width="1.35" stroke-linecap="round"/><path d="M8.6 16.5H15.4" stroke="#b98a4e" stroke-width="1.35" stroke-linecap="round"/></svg>`;
const CAT_ORB_FISH_SVG = `<svg viewBox="0 0 26 18" fill="none" aria-hidden="true"><path d="M2.2 9C5.2 4.2 12 3.2 18.4 6.8L23.5 3.6V14.4L18.4 11.2C12 14.8 5.2 13.8 2.2 9Z" fill="#a8d8f8" stroke="#3c75a6" stroke-width="1.6" stroke-linejoin="round"/><circle cx="7.4" cy="8.2" r="1.3" fill="#2d5a82"/><path d="M12.2 6.6C11.5 8 11.5 10 12.2 11.4" stroke="#3c75a6" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const CAT_ORB_FISH_GRAY_SVG = `<svg viewBox="0 0 26 18" fill="none" aria-hidden="true"><path d="M2.2 9C5.2 4.2 12 3.2 18.4 6.8L23.5 3.6V14.4L18.4 11.2C12 14.8 5.2 13.8 2.2 9Z" fill="#dcdfe4" stroke="#8a919b" stroke-width="1.6" stroke-linejoin="round"/><circle cx="7.4" cy="8.2" r="1.3" fill="#777e88"/><path d="M12.2 6.6C11.5 8 11.5 10 12.2 11.4" stroke="#8a919b" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const CAT_LOC_PIN_SVG = `<svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M7 12.5C7 12.5 11 9.1 11 5.8C11 3.5 9.2 1.8 7 1.8C4.8 1.8 3 3.5 3 5.8C3 9.1 7 12.5 7 12.5Z" stroke="#a1825e" stroke-width="1.4"/><circle cx="7" cy="5.7" r="1.4" fill="#a1825e"/></svg>`;
const CAT_TRAIT_PAW_SVG = `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="4.3" cy="6.2" r="1.5"/><circle cx="8" cy="4.7" r="1.6"/><circle cx="11.7" cy="6.2" r="1.5"/><path d="M4.6 11.4C4.6 9.5 6.2 8.2 8 8.2C9.8 8.2 11.4 9.5 11.4 11.4C11.4 12.6 10.4 13.3 9.3 13.1C8.7 13 8.4 12.8 8 12.8C7.6 12.8 7.3 13 6.7 13.1C5.6 13.3 4.6 12.6 4.6 11.4Z"/></svg>`;

function getCatHeadPointPx(wrapEl, catId) {
  const cx = Number(wrapEl?.dataset.cx || 207);
  const bottomY = Number(wrapEl?.dataset.bottomY || 240);
  const curH = Number(wrapEl?.dataset.curHeight || 54);
  const pose = wrapEl?.dataset.curPose || wrapEl?.dataset.idlePose || 'sit';
  const flipped = wrapEl?.dataset.curFlip === '1';
  const rig = CAT_RIG_DATA[catId]?.[pose] || CAT_RIG_DATA[catId]?.sit;
  const boxEl = wrapEl?.querySelector('.scene-cat-img');
  const fbImg = wrapEl?.querySelector('.scene-cat-fallback-img');
  let curW = Number(wrapEl?.dataset.curWidth || 0);
  if (!curW && boxEl?.offsetWidth) curW = boxEl.offsetWidth;
  if (!curW && fbImg?.naturalWidth && fbImg?.naturalHeight) {
    curW = Math.round(curH * (fbImg.naturalWidth / fbImg.naturalHeight));
  }
  if (!curW) curW = Math.round(curH * (pose === 'sit' ? 0.80 : 1.42));
  let headU = 0.5;
  let headTopV = 0.02;
  if (rig) {
    const earMidU = rig.eL && rig.eR ? (rig.eL[0] + rig.eR[0]) * 0.5 : rig.hc ? rig.hc[0] : 0.5;
    headU = pose === 'belly' && rig.hc ? rig.hc[0] : earMidU;
    headTopV = rig.eL && rig.eR ? Math.min(rig.eL[1], rig.eR[1]) : 0.02;
  }
  const visualU = flipped ? 1 - headU : headU;
  const headX = Math.round(cx + (visualU - 0.5) * curW);
  const headTopY = Math.round(bottomY - curH + headTopV * curH);
  return { headX, headTopY, cx, bottomY, curH, curW };
}

function buildCatProfileCardHtml(catDef, rec, closeBtnId = 'btn-close-cat-detail') {
  const loc = LOCATIONS.find((l) => l.id === catDef.siteId) || LOCATIONS[0];
  const aff = Math.max(0, Math.min(CAT_MAX_AFFINITY, rec.affinity || 0));
  const tone = getCatAffinityTone(aff);
  const pct = Math.round((aff / CAT_MAX_AFFINITY) * 100);
  const logs = Array.isArray(rec.logs) ? rec.logs : [];
  const isGirl = catDef.gender === 'female';
  const genderLabel = isGirl ? '♀ 女孩' : '♂ 男孩';
  const ageLabel = `${catDef.age || 2}岁`;
  const traitLabel = catDef.trait || '开朗活泼';

  const logsHtml = logs
    .map((lg) => {
      const isGift = lg.kind === 'gift_warm' || lg.kind === 'gift_item';
      const isMile = lg.kind === 'familiar';
      const dayStr = `第${lg.day}天${lg.tod ? ` ${lg.tod}` : ''}`;
      return `
        <div class="cat-prof-log-row ${isGift ? 'is-gift' : isMile ? 'is-mile' : ''}">
          <span class="cat-prof-day">${dayStr}</span>
          ${lg.icon ? `<img draggable="false" class="cat-prof-gift-ico" src="${lg.icon}" alt="" />` : ''}
          <span class="cat-prof-log-txt">${lg.text}</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="cat-prof-card" role="dialog" aria-modal="true" aria-label="${catDef.name}详细资料">
      <button type="button" class="cat-prof-close" id="${closeBtnId}" title="关闭" aria-label="关闭">${SB_ICONS.closeX}</button>
      <div class="cat-prof-top">
        <div class="cat-prof-left">
          <img draggable="false" class="cat-prof-photo" src="${catDef.sprites.sit}" alt="${catDef.name}" />
          <div class="cat-prof-loc">${CAT_LOC_PIN_SVG}<span>${loc.name}</span></div>
        </div>
        <div class="cat-prof-right">
          <div class="cat-prof-name-row">
            <span class="cat-prof-name">${catDef.name}</span>
            <span class="cat-prof-aff cat-aff-${tone}">${CAT_HEART_SVG}<span>${aff} / ${CAT_MAX_AFFINITY}</span></span>
          </div>
          <div class="cat-prof-track"><i class="cat-aff-bg-${tone}" style="width:${pct}%;"></i></div>
          <div class="cat-prof-facts">
            <span class="${isGirl ? 'is-girl' : 'is-boy'}">${genderLabel}</span>
            <span class="cat-prof-dot">·</span>
            <span>${ageLabel}</span>
            <span class="cat-prof-dot">·</span>
            <span class="is-neutered">已绝育</span>
          </div>
          <div class="cat-prof-trait">${CAT_TRAIT_PAW_SVG}<span>${traitLabel}</span></div>
        </div>
      </div>
      <div class="cat-prof-dashed"></div>
      <div class="cat-prof-sec-title">相伴记事</div>
      <div class="cat-prof-scroll">
        <div class="cat-prof-logs">
          ${logsHtml || `<div class="cat-prof-log-empty">第${rec.metDay}天在${loc.name}初次认识，记住了你的味道。</div>`}
        </div>
      </div>
    </div>
  `;
}

function dismissActiveCatPopover() {
  if (!ui.activeCatId) return;
  ui.activeCatId = null;
  appRoot?.querySelectorAll('.cat-action-popover').forEach((el) => el.remove());
  appRoot?.querySelectorAll('.scene-cat-wrap.is-selected').forEach((el) => el.classList.remove('is-selected'));
}

function clearAllCatTransientUi() {
  ui.activeCatId = null;
  clearAllCatAnimReactions();
  Object.values(ui.catPoseOverrides || {}).forEach((o) => {
    if (o?.timerId) clearTimeout(o.timerId);
  });
  ui.catPoseOverrides = {};
  Object.values(ui.catReactions || {}).forEach((r) => {
    if (r?.timerId) clearTimeout(r.timerId);
  });
  ui.catReactions = {};
}

function triggerCatPoseOverride(catId, pose, animKind, durationMs = 2800) {
  const prev = ui.catPoseOverrides[catId];
  if (prev?.timerId) clearTimeout(prev.timerId);
  const entry = { pose, anim: animKind, timerId: null };
  ui.catPoseOverrides[catId] = entry;
  entry.timerId = setTimeout(() => {
    if (ui.catPoseOverrides[catId] === entry) {
      delete ui.catPoseOverrides[catId];
      const wrap = appRoot?.querySelector(`.scene-cat-wrap[data-cat-id="${catId}"]`);
      const catDef = CAT_BY_ID[catId];
      if (wrap && catDef && !wrap.classList.contains('has-cat-gift')) {
        const idlePose = wrap.dataset.idlePose || 'sit';
        const idleH = Number(wrap.dataset.idleHeight || 54);
        const idleFlip = wrap.dataset.idleFlip === '1';
        const fallbackImg = wrap.querySelector('.scene-cat-fallback-img');
        if (fallbackImg) {
          fallbackImg.src = catDef.sprites[idlePose] || catDef.sprites.sit;
          fallbackImg.style.height = `${idleH}px`;
          fallbackImg.classList.toggle('is-flipped', idleFlip);
        }
        wrap.dataset.curHeight = String(idleH);
        wrap.dataset.curPose = idlePose;
        wrap.dataset.curFlip = idleFlip ? '1' : '0';
        wrap.classList.remove('anim-cat-nuzzle', 'anim-cat-belly-soft', 'anim-cat-feed', 'pose-belly', 'pose-walk', 'pose-sit', 'pose-idle2');
        wrap.classList.add(`pose-${idlePose}`);
        // If floating orbs are still open on this cat, recenter cleanly over its restored idle head!
        if (ui.activeCatId === catId) {
          const openPop = appRoot?.querySelector(`.cat-action-popover[data-cat-id="${catId}"]`);
          if (openPop && !openPop.classList.contains('is-below')) {
            const hp = getCatHeadPointPx(wrap, catId);
            const popW = Math.ceil(openPop.offsetWidth || 84);
            const popH = Math.ceil(openPop.offsetHeight || 31);
            const mNow = getStageMetrics();
            const minTop = mNow.skyPad + (stageWrapper?.classList?.contains('has-event-strip') ? 76 : 46);
            const nextLeft = Math.max(8, Math.min(414 - popW - 8, Math.round(hp.headX - popW / 2)));
            const nextTop = Math.round(hp.headTopY - popH - 6);
            openPop.style.left = `${nextLeft}px`;
            if (nextTop >= minTop) {
              openPop.style.top = `${nextTop}px`;
            }
          }
        }
      }
    }
  }, durationMs);
}

function getLogicalObstacleRect(layer, selector) {
  const el = layer?.querySelector(selector);
  if (!el) return null;
  const lr = layer.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  if (!lr.width || !er.width || !er.height) return null;
  const sc = lr.width / 414 || 1;
  return {
    l: (er.left - lr.left) / sc,
    t: (er.top - lr.top) / sc,
    r: (er.right - lr.left) / sc,
    b: (er.bottom - lr.top) / sc,
  };
}

function getTopUiObstacleRects(layer) {
  const rects = [];
  if (!layer) return rects;
  const lr = layer.getBoundingClientRect();
  if (!lr.width) return rects;
  const sc = lr.width / 414 || 1;
  const pushEl = (el) => {
    if (!el) return;
    const er = el.getBoundingClientRect();
    if (!er.width || !er.height) return;
    rects.push({
      l: (er.left - lr.left) / sc,
      t: (er.top - lr.top) / sc,
      r: (er.right - lr.left) / sc,
      b: (er.bottom - lr.top) / sc,
    });
  };
  // Measure actual visible HUD pills/buttons instead of the full-width transparent .hud-top-row wrapper!
  layer
    .querySelectorAll('.hud-top-row button, .hud-top-row .hud-pill, .hud-top-row .pill-site-switch, .hud-top-row .hud-money-pill, .hud-top-row .hud-day-pill, .junkyard-event-strip')
    .forEach(pushEl);
  return rects;
}

function rectsOverlapPx(a, b, pad = 0) {
  if (!a || !b) return false;
  return a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad;
}

function formatCatReactionHtml(rawText) {
  const s = String(rawText || '').trim();
  if (s.length <= 11) return s;
  // Prefer splitting cleanly right after the natural Chinese clause punctuation closest to the midpoint
  // so every longer reaction displays as two balanced, cozy lines instead of a wide single bar or 1-char widow!
  const mid = s.length / 2;
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 4; i <= s.length - 5; i++) {
    const ch = s[i];
    if (ch === '，' || ch === '！' || ch === '。' || ch === '、' || ch === '~' || ch === '～') {
      const dist = Math.abs(i + 1 - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i + 1;
      }
    }
  }
  if (bestIdx > 0) {
    const line1 = s.slice(0, bestIdx).trim();
    const line2 = s.slice(bestIdx).trim();
    if (line1.length >= 4 && line2.length >= 4) {
      return `${line1}<br>${line2}`;
    }
  }
  return s;
}

function showCatReactionBubble(wrapEl, catId, text, durationMs = 2600, opts = null) {
  // Keep at most ONE active reaction bubble on screen at a time so adjacent cats never overlap each other!
  Object.values(ui.catReactions || {}).forEach((r) => {
    if (r?.timerId) clearTimeout(r.timerId);
  });
  ui.catReactions = {};
  const layer = wrapEl?.closest('.screen-layer');
  if (!layer || !wrapEl) return;
  layer.querySelectorAll('.cat-reaction-bubble').forEach((b) => b.remove());

  const optObj = typeof opts === 'string' ? { badgeText: opts } : opts || {};
  const meetName = optObj.meetName || '';
  const badgeText = optObj.badgeText || '';
  const aboveOrbs = !!optObj.aboveOrbs;

  const hp = getCatHeadPointPx(wrapEl, catId);
  const cx = hp.headX;
  const bottomY = hp.bottomY;
  let anchorTopY = hp.headTopY;
  if (aboveOrbs) {
    const openPop = layer.querySelector(`.cat-action-popover[data-cat-id="${catId}"]`);
    if (openPop) {
      const popTop = parseFloat(openPop.style.top);
      if (Number.isFinite(popTop) && !openPop.classList.contains('is-below')) {
        anchorTopY = popTop + 2;
      }
    }
  }

  const b = document.createElement('div');
  b.className = `cat-reaction-bubble${meetName ? ' is-first-meet' : ''}`;
  b.dataset.catId = catId;
  if (meetName) {
    // Approved 1-A warm first-meet bubble
    b.innerHTML = `
      <div class="cat-react-badge is-meet">${CAT_HEART_SVG}<span>和「${meetName}」认识啦</span></div>
      <div class="cat-react-text">${formatCatReactionHtml(text)}</div>
      <div class="cat-react-meet-hint">已记入「猫友」手账</div>
    `;
  } else {
    b.innerHTML = `${badgeText ? `<div class="cat-react-badge">${badgeText}</div>` : ''}<div class="cat-react-text">${formatCatReactionHtml(text)}</div>`;
  }
  b.style.left = '207px';
  b.style.top = '120px';
  layer.appendChild(b);

  // Measure real untransformed width/height for razor-accurate edge & obstacle clamping!
  const bw = Math.ceil(b.offsetWidth || 168);
  const bh = Math.ceil(b.offsetHeight || 44);
  const m = getStageMetrics();
  const topObstacles = getTopUiObstacleRects(layer);
  const minScreenTop = 8;
  let clampedX = Math.max(10 + bw / 2, Math.min(404 - bw / 2, cx));
  const aboveTopY = Math.round(anchorTopY - 8);
  const aboveRectAt = (xCenter) => ({
    l: xCenter - bw / 2,
    t: aboveTopY - bh,
    r: xCenter + bw / 2,
    b: aboveTopY,
  });
  let placeBelow = aboveTopY - bh < minScreenTop;
  if (!placeBelow && topObstacles.length) {
    const hit = topObstacles.find((obs) => rectsOverlapPx(aboveRectAt(clampedX), obs, 4));
    if (hit) {
      // If only grazing a left/right HUD pill in the open sky, gently nudge horizontally to stay ABOVE the cat!
      const tryRight = Math.min(404 - bw / 2, Math.round(hit.r + 6 + bw / 2));
      const tryLeft = Math.max(10 + bw / 2, Math.round(hit.l - 6 - bw / 2));
      if (tryRight - cx <= 64 && !topObstacles.some((o) => rectsOverlapPx(aboveRectAt(tryRight), o, 4))) {
        clampedX = tryRight;
      } else if (cx - tryLeft <= 64 && !topObstacles.some((o) => rectsOverlapPx(aboveRectAt(tryLeft), o, 4))) {
        clampedX = tryLeft;
      } else {
        placeBelow = true;
      }
    }
  }
  // Never let below-placed reaction bubble collide with bottom bar or home lower panel!
  const maxBotY = state.screen === 'junkyard' ? m.stageH - 78 : m.skyPad + 364;
  if (placeBelow && bottomY + 8 + bh > maxBotY) {
    placeBelow = false;
  }
  let topPx = placeBelow ? Math.round(bottomY + 8) : aboveTopY;

  // Avoid overlapping NPC Buyer speech bubble on Home Courtyard!
  const buyerBub = state.screen === 'home' ? getLogicalObstacleRect(layer, '.npc-bubble') : null;
  if (buyerBub) {
    const rbTop = placeBelow ? topPx : topPx - bh;
    const rbRect = { l: clampedX - bw / 2, t: rbTop, r: clampedX + bw / 2, b: rbTop + bh };
    if (rectsOverlapPx(rbRect, buyerBub, 4)) {
      if (cx < (buyerBub.l + buyerBub.r) / 2 && buyerBub.l - 6 - bw >= 10) {
        clampedX = buyerBub.l - 6 - bw / 2;
      } else if (buyerBub.t - 6 - bh >= m.skyPad + 46) {
        placeBelow = false;
        topPx = Math.round(buyerBub.t - 6);
      } else if (buyerBub.l - 6 - bw >= 10) {
        clampedX = buyerBub.l - 6 - bw / 2;
      } else {
        // Ultra-long 3-line toast: place cleanly below buyer bubble & clear of lower panel
        placeBelow = true;
        topPx = Math.min(maxBotY - bh, Math.round(buyerBub.b + 6));
      }
    }
  }

  b.style.left = `${Math.round(clampedX)}px`;
  b.style.top = `${topPx}px`;
  if (placeBelow) b.classList.add('is-below');

  const entry = { text, timerId: null };
  ui.catReactions[catId] = entry;
  entry.timerId = setTimeout(() => {
    if (ui.catReactions[catId] === entry) delete ui.catReactions[catId];
    b.classList.add('is-fading');
    setTimeout(() => b.remove(), 260);
  }, durationMs);
}

function spawnCatFloatParticles(wrapEl, kind = 'pet', affGainTone = '') {
  const layer = wrapEl?.closest('.screen-layer');
  if (!layer || !wrapEl) return;
  const hp = getCatHeadPointPx(wrapEl, wrapEl.dataset.catId);
  const cx = hp.headX;
  const baseY = hp.headTopY - 4;
  const count = kind === 'feed' ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = `cat-float-particle ${kind === 'feed' && i === 0 ? 'is-gold' : 'is-pink'}`;
    p.innerHTML = CAT_HEART_SVG;
    const dx = (i - (count - 1) / 2) * 18 + (Math.random() * 6 - 3);
    const dy = Math.random() * 8 - 4;
    p.style.left = `${Math.round(cx + dx)}px`;
    p.style.top = `${Math.round(baseY + dy)}px`;
    p.style.animationDelay = `${i * 90}ms`;
    layer.appendChild(p);
    setTimeout(() => p.remove(), 1200 + i * 90);
  }
  if (kind === 'feed' && affGainTone) {
    const plusEl = document.createElement('div');
    plusEl.className = `cat-float-plus cat-aff-${affGainTone}`;
    plusEl.innerHTML = `${CAT_HEART_SVG}<span>+1</span>`;
    // Offset slightly to the side of the cat's ear so +1 never crosses centered reaction bubble text!
    const sideOffset = cx > 207 ? -26 : 26;
    plusEl.style.left = `${Math.round(Math.max(24, Math.min(390, cx + sideOffset)))}px`;
    plusEl.style.top = `${Math.round(baseY - 4)}px`;
    layer.appendChild(plusEl);
    setTimeout(() => plusEl.remove(), 1280);
  }
}

function applyInPlaceCatPose(wrapEl, catDef, poseKey, animClass, perch, sceneKind, layout) {
  const jitter = Number(wrapEl.dataset.jitter || 0);
  const box = resolvePerchLayout(sceneKind, perch, catDef, poseKey, layout, jitter);
  const nextH = box ? box.heightPx : Number(wrapEl.dataset.idleHeight || 52);
  const cx = Number(wrapEl.dataset.cx || 207);
  const shouldFlip = poseKey === 'walk' ? cx > 220 : wrapEl.dataset.idleFlip === '1';
  const fallbackImg = wrapEl.querySelector('.scene-cat-fallback-img');
  if (fallbackImg) {
    fallbackImg.src = catDef.sprites[poseKey] || catDef.sprites.sit;
    fallbackImg.style.height = `${nextH}px`;
    fallbackImg.classList.toggle('is-flipped', shouldFlip);
  }
  wrapEl.dataset.curHeight = String(nextH);
  wrapEl.dataset.curPose = poseKey;
  wrapEl.dataset.curFlip = shouldFlip ? '1' : '0';
  wrapEl.classList.remove('anim-cat-nuzzle', 'anim-cat-belly-soft', 'anim-cat-feed', 'pose-sit', 'pose-idle2', 'pose-walk', 'pose-belly');
  void wrapEl.offsetWidth;
  wrapEl.classList.add(`pose-${poseKey}`, animClass);
}

/**
 * 26px Independent Floating Pastel Orbs (Plan I, ZERO outer capsule box, ZERO ¥1 clutter!)
 * Anchored dead-center over the cat's actual head/ears across all 80 sprites & flips:
 * - Unmet stranger: 2 symmetric orbs [Heart Pet] [Blue/Gray Fish]
 * - Met cat: 3 arched orbs [Heart Pet] [Cat-Ear Profile Booklet (+5px arch)] [Blue/Gray Fish]
 */
function openCatActionPopover(layer, wrapEl, catDef, perch, sceneKind, layout) {
  layer.querySelectorAll('.cat-action-popover').forEach((el) => el.remove());
  layer.querySelectorAll('.scene-cat-wrap.is-selected').forEach((el) => el.classList.remove('is-selected'));
  layer.querySelectorAll('.cat-reaction-bubble').forEach((el) => el.remove());
  Object.values(ui.catReactions || {}).forEach((r) => {
    if (r?.timerId) clearTimeout(r.timerId);
  });
  ui.catReactions = {};

  ui.activeCatId = catDef.id;
  wrapEl.classList.add('is-selected');

  const met = isCatMet(state, catDef.id);
  const canFeed = canFeedCatToday(state, catDef.id);
  const curMoney = roundToTenth(state.money || 0);
  const canAfford = curMoney >= CAT_FEED_COST;

  const pop = document.createElement('div');
  pop.className = `cat-action-popover ${met ? 'is-met-arch' : 'is-stranger-pair'}`;
  pop.dataset.catId = catDef.id;
  pop.innerHTML = `
    <button type="button" class="cat-orb-btn is-pet" id="btn-cat-pet" aria-label="摸摸头" title="摸摸头">
      <span class="cat-orb-ic">${CAT_ORB_PET_SVG}</span>
    </button>
    ${
      met
        ? `<button type="button" class="cat-orb-btn is-profile" id="btn-cat-profile" aria-label="查看${catDef.name}资料" title="查看${catDef.name}资料">
            <span class="cat-orb-ic">${CAT_ORB_PROFILE_SVG}</span>
          </button>`
        : ''
    }
    <button type="button" class="cat-orb-btn ${!canFeed ? 'is-done' : !canAfford ? 'is-fish is-poor' : 'is-fish'}" id="btn-cat-feed" aria-label="${canFeed ? '喂小鱼干' : '今天已投喂'}" title="${canFeed ? '喂小鱼干' : '今天已投喂'}">
      <span class="cat-orb-ic is-fish-ic">${canFeed ? CAT_ORB_FISH_SVG : CAT_ORB_FISH_GRAY_SVG}</span>
    </button>
  `;

  layer.appendChild(pop);
  const popW = Math.ceil(pop.offsetWidth || (met ? 84 : 60));
  const popH = Math.ceil(pop.offsetHeight || (met ? 31 : 26));
  const hp = getCatHeadPointPx(wrapEl, catDef.id);
  const cx = hp.headX;
  const bottomY = hp.bottomY;
  const headTopY = hp.headTopY;
  const m = getStageMetrics();
  let leftPx = Math.max(8, Math.min(414 - popW - 8, Math.round(cx - popW / 2)));
  const evRect = getLogicalObstacleRect(layer, '.junkyard-event-strip');
  const hudRect = getLogicalObstacleRect(layer, '.hud-top-row');
  const minTop = Math.max(
    m.skyPad + 46,
    hudRect ? Math.ceil(hudRect.b + 5) : 0,
    evRect ? Math.ceil(evRect.b + 5) : 0
  );
  let placeBelow = headTopY - popH - 6 < minTop;
  let topPx = placeBelow ? Math.round(bottomY + 6) : Math.round(headTopY - popH - 6);

  // On Home Courtyard, keep floating orbs 100% clear of the NPC Buyer speech bubble (废品回收员)!
  if (sceneKind === 'home' && layout?.buyerHere) {
    const buyerBub = getLogicalObstacleRect(layer, '.npc-bubble');
    if (buyerBub) {
      const popRect = { l: leftPx, t: topPx, r: leftPx + popW, b: topPx + popH };
      if (rectsOverlapPx(popRect, buyerBub, 3)) {
        const buyerMid = (buyerBub.l + buyerBub.r) / 2;
        if (cx < buyerMid && buyerBub.l - 6 - popW >= 8) {
          leftPx = Math.round(buyerBub.l - 6 - popW);
        } else if (buyerBub.t - 6 - popH >= minTop) {
          placeBelow = false;
          topPx = Math.round(buyerBub.t - 6 - popH);
        }
      }
    }
  }

  pop.style.left = `${leftPx}px`;
  pop.style.top = `${topPx}px`;
  if (placeBelow) pop.classList.add('is-below');

  pop.querySelector('#btn-cat-pet').onclick = (ev) => {
    ev.stopPropagation();
    const placeId = sceneKind === 'home' ? 'home' : layout?.siteId || catDef.siteId;
    const res = petCatInState(state, catDef.id, placeId);
    dismissActiveCatPopover();
    if (!res.ok) return;
    saveState();
    playSfx('cat_purr');

    // Terrain-safe natural reaction: NEVER flip belly-up on walls/pillars OR tight bag-flanking corners!
    const isTightSpot = perch.layer === 'wall' || perch.narrow || perch.kind === 'lower_corner';
    const allowBelly = !isTightSpot && res.isFamiliar;
    const idlePose = wrapEl.dataset.idlePose || 'sit';
    const nextPose = allowBelly ? 'belly' : idlePose;
    const animKind = allowBelly ? 'belly' : 'nuzzle';
    const animCls = allowBelly ? 'anim-cat-belly-soft' : 'anim-cat-nuzzle';
    const durMs = allowBelly ? 3200 : 2100;
    triggerCatLivingReaction(catDef.id, allowBelly ? 'belly' : 'pet', { idlePose, durationSec: durMs / 1000 });
    triggerCatPoseOverride(catDef.id, nextPose, animKind, durMs);
    applyInPlaceCatPose(wrapEl, catDef, nextPose, animCls, perch, sceneKind, layout);
    spawnCatFloatParticles(wrapEl, 'pet');
    showCatReactionBubble(
      wrapEl,
      catDef.id,
      res.line,
      res.isNewMet ? 3200 : 2600,
      res.isNewMet ? { meetName: catDef.name } : null
    );
  };

  const profBtn = pop.querySelector('#btn-cat-profile');
  if (profBtn) {
    profBtn.onclick = (ev) => {
      ev.stopPropagation();
      dismissActiveCatPopover();
      playSfx('click');
      ui.modal = { type: 'catProfile', data: { catId: catDef.id } };
      render();
    };
  }

  pop.querySelector('#btn-cat-feed').onclick = (ev) => {
    ev.stopPropagation();
    const siteId = sceneKind === 'home' ? 'home' : layout?.siteId || null;
    const csNow = ensureCatState(state);
    // Case 1: Already fed today -> gentle warm bubble above open gray fish orb (NO confirm popup!)
    if (!canFeedCatToday(state, catDef.id)) {
      playSfx('click');
      showCatReactionBubble(wrapEl, catDef.id, `今天已经投喂过${catDef.name}啦，明天再来吧~`, 2200, { aboveOrbs: true });
      return;
    }
    // Case 2: Insufficient coins -> gentle warm bubble (NO confirm popup!)
    if (roundToTenth(state.money || 0) < CAT_FEED_COST) {
      playSfx('click');
      showCatReactionBubble(wrapEl, catDef.id, '金币不够买小鱼干啦，卖点废品再来吧~', 2200, { aboveOrbs: true });
      return;
    }
    // Case 3: Ask coin confirmation unless player checked "下次不再提示"
    if (!csNow.skipFeedConfirm) {
      dismissActiveCatPopover();
      playSfx('click');
      ui.modal = {
        type: 'catFeedConfirm',
        data: { catId: catDef.id, siteId, idlePose: wrapEl.dataset.idlePose || 'sit' },
      };
      render();
      return;
    }
    // Case 4: Instant feed (skipFeedConfirm === true)
    const res = feedCatInState(state, catDef.id, siteId);
    dismissActiveCatPopover();
    if (!res.ok) {
      playSfx('click');
      showCatReactionBubble(wrapEl, catDef.id, res.line, 2200);
      return;
    }
    saveState();
    playSfx('cat_meow_happy');
    const moneyPill = document.getElementById('hud-money-pill');
    if (moneyPill) {
      moneyPill.innerHTML = renderHudMoneyHtml(state.money);
    }
    const reactPose = wrapEl.dataset.idlePose || 'sit';
    triggerCatLivingReaction(catDef.id, 'eat', { idlePose: reactPose, durationSec: 2.3 });
    triggerCatPoseOverride(catDef.id, reactPose, 'feed', 2300);
    applyInPlaceCatPose(wrapEl, catDef, reactPose, 'anim-cat-feed', perch, sceneKind, layout);
    spawnCatFloatParticles(wrapEl, 'feed', res.gainedAffinity ? getCatAffinityTone(res.affinity) : '');
    showCatReactionBubble(
      wrapEl,
      catDef.id,
      res.line,
      res.isNewMet ? 3200 : 2800,
      res.isNewMet ? { meetName: catDef.name } : null
    );
  };
}

function mountSceneCats(layer, sceneKind, layout) {
  if (!layer) return;
  const cs = ensureCatState(state);
  let entries = [];
  let perchPool = [];
  if (sceneKind === 'home') {
    const stamp = `${state.day || 1}_${state.phase || 'morning'}`;
    const wasStamped = cs.courtyard?.stamp === stamp;
    entries = ensureCourtyardCats(state, {
      buyerHere: !!layout.buyerHere,
      overflowCompact: !!layout.overflowCompact,
    });
    if (!wasStamped && cs.courtyard?.stamp === stamp) {
      saveState();
    }
    perchPool = HOME_PERCHES;
  } else {
    const day = state.day || 1;
    const wasCached = !!(
      cs.dailySite?.[layout.siteId]?.day === day && Array.isArray(cs.dailySite[layout.siteId].spawns)
    );
    // Roll immediately on site entry so cats are ALREADY peacefully sitting there from Frame 0 (ZERO pop-in!)
    entries = ensureSiteCatsForToday(state, layout.siteId, layout);
    if (!wasCached && cs.dailySite?.[layout.siteId]?.day === day) {
      saveState();
    }
    perchPool = SITE_PERCHES[layout.siteId] || [];
  }
  if (!entries || !entries.length) return;

  const isEveningTint = sceneKind === 'home' && state.phase === 'evening';
  // Two-pass perch assignment: reserve all valid primary perches first, then clean non-colliding fallbacks (>=72px gap)
  const reservedPerchIds = new Set();
  const placedPoints = [];
  const isClearOfPlaced = (bx, by) =>
    placedPoints.every((pt) => Math.hypot(pt.x - bx, pt.y - by) >= 72);

  const plan = entries.map((ent) => {
    const catDef = CAT_BY_ID[ent.catId];
    if (!catDef) return null;
    const idlePose = ent.initPose || 'sit';
    if (ent.gift && ui.catPoseOverrides[catDef.id]) {
      if (ui.catPoseOverrides[catDef.id].timerId) clearTimeout(ui.catPoseOverrides[catDef.id].timerId);
      delete ui.catPoseOverrides[catDef.id];
    }
    const ov = ent.gift ? null : ui.catPoseOverrides[catDef.id];
    let activePose = ent.gift ? 'sit' : ov?.pose || idlePose;
    const jitter = Number(ent.jitter || 0);
    const origPerch = perchPool.find((p) => p.id === ent.perchId) || null;
    if (origPerch && !reservedPerchIds.has(origPerch.id)) {
      if (origPerch.narrow && activePose !== 'sit') activePose = 'sit';
      let box = resolvePerchLayout(sceneKind, origPerch, catDef, activePose, layout, jitter);
      if (!box && activePose !== 'sit') {
        activePose = 'sit';
        box = resolvePerchLayout(sceneKind, origPerch, catDef, 'sit', layout, jitter);
      }
      if (box && isClearOfPlaced(box.x, box.bottomY)) {
        reservedPerchIds.add(origPerch.id);
        placedPoints.push({ x: box.x, y: box.bottomY });
        return { ent, catDef, idlePose: activePose === 'sit' && origPerch.narrow ? 'sit' : idlePose, ov, activePose, jitter, perch: origPerch, box };
      }
    }
    return { ent, catDef, idlePose, ov, activePose, jitter: 0, perch: null, box: null };
  });

  for (const item of plan) {
    if (!item || item.box) continue;
    const orderedCandidates =
      sceneKind === 'home' && item.ent.gift
        ? [
            ...perchPool.filter((p) => p.layer === 'ground'),
            ...perchPool.filter((p) => p.layer !== 'ground'),
          ]
        : perchPool;
    for (const cand of orderedCandidates) {
      if (reservedPerchIds.has(cand.id)) continue;
      // Never carry a wide belly/walk/loaf pose onto a narrow pillar cap or tight bag-flanking corner!
      let safePose = cand.narrow
        ? 'sit'
        : (cand.layer === 'wall' || cand.kind === 'lower_corner') &&
            (item.activePose === 'belly' || item.activePose === 'walk')
          ? 'sit'
          : item.activePose;
      let cBox = resolvePerchLayout(sceneKind, cand, item.catDef, safePose, layout, 0);
      if (!cBox && safePose !== 'sit') {
        safePose = 'sit';
        cBox = resolvePerchLayout(sceneKind, cand, item.catDef, 'sit', layout, 0);
      }
      if (cBox && isClearOfPlaced(cBox.x, cBox.bottomY)) {
        reservedPerchIds.add(cand.id);
        placedPoints.push({ x: cBox.x, y: cBox.bottomY });
        item.perch = cand;
        item.activePose = safePose;
        if (cand.narrow || safePose !== item.idlePose) item.idlePose = safePose;
        item.box = cBox;
        break;
      }
    }
  }

  for (const item of plan) {
    if (!item || !item.box || !item.perch) continue;
    const { ent, catDef, idlePose, ov, activePose, jitter, perch, box } = item;

    const idleBox = resolvePerchLayout(sceneKind, perch, catDef, idlePose, layout, jitter) || box;
    const idleFlip = idlePose === 'walk' ? box.x > 220 : !!ent.flip;
    const shouldFlip = activePose === 'walk' ? box.x > 220 : idleFlip;
    const animCls = ent.gift
      ? ''
      : ov?.anim === 'belly'
        ? 'anim-cat-belly-soft'
        : ov?.anim === 'nuzzle'
          ? 'anim-cat-nuzzle'
          : ov?.anim === 'feed'
            ? 'anim-cat-feed'
            : '';

    const wrap = document.createElement('div');
    wrap.className = `scene-cat-wrap pose-${activePose} ${box.narrow ? 'is-narrow-perch' : ''} ${
      isEveningTint ? 'is-evening-tint' : ''
    } ${ent.gift ? 'has-cat-gift' : ''} ${animCls}`;
    wrap.dataset.catId = catDef.id;
    wrap.dataset.perchId = perch.id;
    wrap.dataset.idlePose = idlePose;
    wrap.dataset.idleFlip = idleFlip ? '1' : '0';
    wrap.dataset.curPose = activePose;
    wrap.dataset.curFlip = shouldFlip ? '1' : '0';
    wrap.dataset.jitter = String(jitter);
    wrap.dataset.idleHeight = String(idleBox.heightPx);
    wrap.dataset.curHeight = String(box.heightPx);
    wrap.dataset.cx = String(box.x);
    wrap.dataset.bottomY = String(box.bottomY);
    wrap.style.left = `${box.x}px`;
    wrap.style.top = `${box.bottomY}px`;
    wrap.title = ent.gift ? `${catDef.name}叼来了回礼，点击收下` : '街区小猫（点击互动）';

    let giftHtml = '';
    if (ent.gift) {
      const gIcon =
        (ent.gift.kind === 'keepsake'
          ? (WARM_GIFT_BY_ID[ent.gift.warmGiftId] || WARM_GIFT_BY_ID[ent.gift.keepsakeId] || CAT_WARM_GIFTS[0])?.icon
          : ITEMS[ent.gift.itemId]?.sprite3d) || CAT_WARM_GIFTS[0]?.icon || '';
      const parcelSide = box.x > 210 ? 'is-left' : 'is-right';
      const liftAboveBuyer = sceneKind === 'home' && layout?.buyerHere && perch.id === 'home_pillar_right';
      const calloutAlign =
        box.x > 318
          ? `align-right${liftAboveBuyer ? ' lift-above-buyer' : ''}`
          : box.x < 96
            ? 'align-left'
            : sceneKind === 'home' && layout?.buyerHere && perch.layer === 'wall' && box.x > 165 && box.x < 245
              ? 'align-right'
              : '';
      giftHtml = `
        <div class="cat-gift-parcel ${parcelSide}">
          <span class="cat-gift-spark"></span>
          <img draggable="false" src="${gIcon}" alt="回礼" />
        </div>
        <div class="cat-gift-callout ${calloutAlign}">
          <span class="cat-callout-heart">${CAT_HEART_SVG}</span>
          <span>「${catDef.name}」叼来回礼</span>
        </div>
      `;
    }

    wrap.innerHTML = `
      <span class="scene-cat-shadow"></span>
      <div class="scene-cat-img" style="height:${box.heightPx}px;">
        <img draggable="false" class="scene-cat-fallback-img ${shouldFlip ? 'is-flipped' : ''}" src="${
          catDef.sprites[activePose] || catDef.sprites.sit
        }" alt="${catDef.name}" style="height:${box.heightPx}px;" />
      </div>
      ${giftHtml}
    `;

    let catDownPt = null;
    wrap.onpointerdown = (e) => {
      e.stopPropagation();
      catDownPt = { x: e.clientX, y: e.clientY };
    };
    wrap.onclick = (e) => {
      e.stopPropagation();
      if (isPostModalClickThrough() || ui.isDigging) return;
      if (catDownPt && Math.hypot(e.clientX - catDownPt.x, e.clientY - catDownPt.y) > 14) {
        catDownPt = null;
        return;
      }
      catDownPt = null;
      if (ent.gift) {
        dismissActiveCatPopover();
        playSfx('click');
        ui.modal = { type: 'catGift', data: { catId: catDef.id } };
        render();
        return;
      }
      if (ui.activeCatId === catDef.id) {
        dismissActiveCatPopover();
      } else {
        playSfx('click');
        triggerCatLivingReaction(catDef.id, 'tap_curious', { idlePose });
        openCatActionPopover(layer, wrap, catDef, perch, sceneKind, layout);
      }
    };

    layer.appendChild(wrap);
    mountLivingCatCanvas({
      wrapEl: wrap,
      boxEl: wrap.querySelector('.scene-cat-img'),
      fallbackImg: wrap.querySelector('.scene-cat-fallback-img'),
      catDef,
      idlePose,
      idleFlip,
      hasGift: !!ent.gift,
      cx: box.x,
      baseHeightPx: box.heightPx,
      getPoseHeightPx: (pKey) => {
        const rBox = resolvePerchLayout(sceneKind, perch, catDef, pKey, layout, jitter);
        return rBox ? rBox.heightPx : box.heightPx;
      },
    });
    if (!ent.gift && ui.activeCatId === catDef.id) {
      openCatActionPopover(layer, wrap, catDef, perch, sceneKind, layout);
    }
  }
}

// Dismiss cat popover smoothly when tapping outside on any scene
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!ui.activeCatId) return;
      if (e.target.closest('.scene-cat-wrap') || e.target.closest('.cat-action-popover')) return;
      dismissActiveCatPopover();
    },
    true
  );
}

/**
 * Flat, Zero-Nested-Box 「猫友」 Handbook List & 《深宫曲》-Style Chronological 「相伴记事」 Detail Card
 */
function renderCatFriendsHandbookTab(body, card) {
  const cs = ensureCatState(state);
  const sum = getCatDiarySummary(state);
  const playerLv = state.level || 1;

  const topLine = document.createElement('div');
  topLine.className = 'cat-flat-head-line';
  topLine.innerHTML = `
    <span class="cat-flat-head-title">街区猫友</span>
    <span class="cat-flat-head-cnt">已结识 ${sum.metCount} / ${sum.totalCats}</span>
  `;
  body.appendChild(topLine);

  for (const loc of LOCATIONS) {
    if (!loc.playable) continue;
    const siteCats = getCatsForSite(loc.id);
    if (!siteCats.length) continue;
    const siteUnlocked = (loc.reqLevel || 1) <= playerLv;

    const sec = document.createElement('div');
    sec.className = `cat-flat-site-sec ${siteUnlocked ? '' : 'is-locked-site'}`;
    sec.innerHTML = `
      <div class="cat-flat-site-title">
        <span class="cat-flat-site-lv">Lv.${loc.reqLevel}</span>
        <span>${loc.name}</span>
      </div>
      <div class="cat-flat-pair"></div>
    `;
    const grid = sec.querySelector('.cat-flat-pair');

    for (const catDef of siteCats) {
      const rec = cs.met[catDef.id] || null;
      const isMet = !!rec;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `cat-flat-card ${isMet ? 'is-met' : 'is-unmet'}`;
      cell.dataset.catId = catDef.id;

      if (!siteUnlocked && !isMet) {
        cell.disabled = true;
        cell.innerHTML = `
          <img draggable="false" class="cat-flat-img is-sil" src="${catDef.sprites.sit}" alt="未知小猫" />
          <div class="cat-flat-info">
            <div class="cat-flat-name is-muted">???</div>
          </div>
        `;
      } else if (!isMet) {
        cell.disabled = true;
        cell.innerHTML = `
          <img draggable="false" class="cat-flat-img is-sil" src="${catDef.sprites.sit}" alt="待偶遇" />
          <div class="cat-flat-info">
            <div class="cat-flat-name is-muted">待偶遇</div>
          </div>
        `;
      } else {
        const aff = Math.max(0, Math.min(CAT_MAX_AFFINITY, rec.affinity || 0));
        const tone = getCatAffinityTone(aff);
        const pct = Math.round((aff / CAT_MAX_AFFINITY) * 100);
        cell.innerHTML = `
          <img draggable="false" class="cat-flat-img" src="${catDef.sprites.sit}" alt="${catDef.name}" />
          <div class="cat-flat-info">
            <div class="cat-flat-top">
              <span class="cat-flat-name">${catDef.name}</span>
              <span class="cat-flat-score cat-aff-${tone}">${CAT_HEART_SVG}${aff}/${CAT_MAX_AFFINITY}</span>
            </div>
            <div class="cat-flat-track"><i class="cat-aff-bg-${tone}" style="width:${pct}%;"></i></div>
          </div>
        `;
        cell.onclick = () => {
          ui.catDiaryInspectId = catDef.id;
          playSfx('click');
          render();
        };
      }
      grid.appendChild(cell);
    }
    body.appendChild(sec);
  }

  // Unified 3-A (No-Bio) Detailed Cat Profile Overlay inside 「猫友」 Handbook Tab!
  if (ui.catDiaryInspectId && CAT_BY_ID[ui.catDiaryInspectId] && cs.met[ui.catDiaryInspectId]) {
    const catDef = CAT_BY_ID[ui.catDiaryInspectId];
    const rec = cs.met[catDef.id];
    const detailOv = document.createElement('div');
    detailOv.className = 'comp-detail-overlay';
    detailOv.innerHTML = buildCatProfileCardHtml(catDef, rec, 'btn-close-cat-detail');
    card.appendChild(detailOv);
    const closeDetail = () => {
      ui.catDiaryInspectId = null;
      render();
    };
    detailOv.onclick = (ev) => {
      if (ev.target === detailOv) closeDetail();
    };
    document.getElementById('btn-close-cat-detail').onclick = closeDetail;
  }
}

// Localhost QA harness hook for 11-scene visual perch auditing (NEVER active on production hosts!)
if (typeof window !== 'undefined' && IS_DEV_MODE) {
  window.__TK_CAT_QA__ = {
    getState: () => state,
    rerender: () => render(),
    setScreenSite: (siteId, { level = 10, containerTier = 4, money = 50, forceBoth = true } = {}) => {
      state.level = level;
      state.containerTier = containerTier;
      state.money = money;
      state.firstBuyerVisited = true;
      state.totalEarnedEver = Math.max(state.totalEarnedEver || 0, 50);
      state.screen = 'junkyard';
      state.phase = 'outing';
      state.currentSiteId = siteId;
      state.dailyEvents = {};
      const cs = ensureCatState(state);
      const cats = getCatsForSite(siteId);
      const perches = SITE_PERCHES[siteId] || [];
      const m = getStageMetrics();
      const cont = getCurrentContainer(state);
      const cellPx = cont.cellPx || 32;
      const usableExtra = Math.min(240, m.extraH);
      const dynamicGroundTop = Math.round(m.skyPad + (cont.groundTop || 218) + usableExtra * 0.36);
      const dynamicBagTop = Math.round(m.skyPad + (cont.bagTop || 454) + usableExtra * 0.72);
      const scale = (cont.cols * cellPx) / cont.calib.iw;
      const bagVisTop = Math.round(dynamicBagTop - cont.calib.iy * scale);
      const layout = {
        siteId, stageW: 414, stageH: m.stageH, skyPad: m.skyPad, hasEventStrip: false,
        dynamicGroundTop, groundGridBot: dynamicGroundTop + GROUND_ROWS * cellPx + 2,
        groundBot: dynamicGroundTop + GROUND_ROWS * cellPx + 2,
        dynamicBagTop, bagVisTop, containerTier: cont.tier || 1,
      };
      const valid = perches.filter((p) => resolvePerchLayout('junkyard', p, cats[0], 'sit', layout, 0) !== null);
      const wall = valid.filter((p) => p.layer === 'wall');
      const ground = valid.filter((p) => p.layer !== 'wall');
      const picks = [];
      if (wall[0]) picks.push(wall[0]);
      if (forceBoth) {
        if (ground[0]) picks.push(ground[0]);
        else if (wall[1]) picks.push(wall[1]);
        else if (ground[1]) picks.push(ground[1]);
      }
      if (!picks.length && ground[0]) picks.push(ground[0]);
      if (forceBoth && picks.length < 2 && ground[1]) picks.push(ground[1]);
      cs.dailySite[siteId] = {
        day: state.day,
        spawns: picks.map((p, idx) => ({
          catId: cats[idx % cats.length].id,
          perchId: p.id,
          initPose: idx === 0 ? 'sit' : 'idle2',
          flip: false,
          jitter: 0,
        })),
      };
      ui.activeCatId = null;
      ui.modal = null;
      render();
      return picks.map((p) => p.id);
    },
    setHomeGiftDemo: ({ evening = true, buyer = false, keepsake = true, catId = 'xiaoman' } = {}) => {
      state.screen = 'home';
      state.phase = evening ? 'evening' : 'morning';
      state.buyerVisitedToday = buyer;
      state.firstBuyerVisited = true;
      state.totalEarnedEver = Math.max(state.totalEarnedEver || 0, 50);
      state.money = 50;
      const cs = ensureCatState(state);
      // Ensure demo cats are met & familiar (>=3)
      for (const cid of [catId, 'dafu']) {
        if (!cs.met[cid]) {
          cs.met[cid] = {
            metDay: 3, metSiteId: CAT_BY_ID[cid].siteId, affinity: 4, feeds: 4, pets: 2,
            lastFedDay: 0, lastPetLogDay: 0, giftsGiven: 0, warmGiftIds: [],
            logs: [{ day: 3, tod: '', kind: 'meet', text: `在老居民楼第一次遇见了${CAT_BY_ID[cid].name}。`, icon: '' }],
          };
        } else {
          cs.met[cid].affinity = Math.max(cs.met[cid].affinity || 0, 4);
        }
      }
      cs.courtyard = {
        stamp: `${state.day}_${state.phase}`,
        visitors: [
          {
            catId,
            perchId: buyer ? 'home_yard_center' : 'home_gate_front',
            initPose: 'sit',
            flip: false,
            jitter: 0,
            gift: keepsake
              ? { kind: 'keepsake', warmGiftId: 'ks_xiaoman', fromSiteId: CAT_BY_ID[catId].siteId }
              : { kind: 'scratch', itemId: 'scratch_t1', fromSiteId: CAT_BY_ID[catId].siteId },
          },
          {
            catId: 'dafu',
            perchId: 'home_wall_left',
            initPose: 'idle2',
            flip: false,
            jitter: 0,
            gift: null,
          },
        ],
      };
      ui.activeCatId = null;
      ui.modal = null;
      render();
    },
    openCatDiary: (inspectId = null) => {
      ui.handbookTab = 'cats';
      ui.catDiaryInspectId = inspectId;
      ui.modal = { type: 'handbook' };
      render();
    },
  };
}

render();
appBooted = true;
flushCelebrations();
if (bootSaveNotice) {
  showToast(bootSaveNotice);
  bootSaveNotice = '';
}

// Quietly preload morning/evening courtyard & all 6 site backgrounds + 6 container sprites during idle time!
setTimeout(() => {
  if (typeof Image === 'undefined') return;
  [`assets/bg_home.jpg${ASSET_VER}`, `assets/bg_home_evening.jpg${ASSET_VER}`].forEach((src) => {
    const img = new Image();
    img.src = src;
  });
  LOCATIONS.forEach((loc) => {
    const img = new Image();
    img.src = loc.bg;
  });
  CONTAINERS.forEach((c) => {
    const img = new Image();
    img.src = c.sprite;
  });
  // Pre-warm shared WebGL shader & unlocked resident cat sprites during idle so entering any map has 0 stutter & 0 pop-in!
  const initLv = state?.level || 1;
  const bootCats = LOCATIONS.filter((l) => l.playable && l.reqLevel <= Math.max(2, initLv)).flatMap((l) => getCatsForSite(l.id));
  prewarmCatAnimator(bootCats);
}, 250);

// Offline support: register Service Worker and hand it the full static asset manifest for precaching,
// so after the first online launch the game cold-starts in airplane mode. Skip with ?nosw.
if (
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  typeof location !== 'undefined' &&
  /^https?:$/.test(location.protocol) &&
  !URL_PARAMS.has('nosw')
) {
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      const urls = new Set([
        './',
        './index.html',
        `./manifest.webmanifest${ASSET_VER}`,
        `./styles.css${ASSET_VER}`,
        `./src/app.js${ASSET_VER}`,
        `./src/sfx.js${ASSET_VER}`,
        `./src/core/gameConfig.js${ASSET_VER}`,
        `./src/core/gameEngine.js${ASSET_VER}`,
        `./src/core/catRigData.js${ASSET_VER}`,
        `./src/core/catAnimator.js${ASSET_VER}`,
        `./src/core/catSystem.js${ASSET_VER}`,
        './assets/fonts/NotoSansSC-VF.woff2',
        `./assets/icons/favicon.ico${ASSET_VER}`,
        `./assets/icons/icon-32.png${ASSET_VER}`,
        `./assets/icons/icon-64.png${ASSET_VER}`,
        `./assets/icons/icon-144.png${ASSET_VER}`,
        `./assets/icons/icon-180.png${ASSET_VER}`,
        `./assets/icons/icon-192.png${ASSET_VER}`,
        `./assets/icons/icon-256.png${ASSET_VER}`,
        `./assets/icons/icon-512.png${ASSET_VER}`,
        `./assets/icons/icon-1024.png${ASSET_VER}`,
        `assets/bg_home.jpg${ASSET_VER}`,
        `assets/bg_home_evening.jpg${ASSET_VER}`,
        `assets/home_sky_mask.png${ASSET_VER}`,
        `assets/npc_buyer.png${ASSET_VER}`,
      ]);
      LOCATIONS.forEach((l) => urls.add(l.bg));
      CONTAINERS.forEach((c) => urls.add(c.sprite));
      Object.values(ITEMS).forEach((it) => {
        if (it.sprite3d) urls.add(it.sprite3d);
        if (it.spriteFlat) urls.add(it.spriteFlat);
      });
      getAllCatAssetUrls().forEach((u) => urls.add(u));
      if (reg && reg.active) reg.active.postMessage({ type: 'precache', urls: [...urls] });
    })
    .catch(() => {});
}

// Mobile lifecycle safeguard: flush saveState on backgrounding or page unload so mid-scratch/outing progress is never lost
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      try {
        saveState();
      } catch (_) {}
    }
  });
}
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (
      (e.key === 'r' || e.key === 'R') &&
      state.screen === 'junkyard' &&
      !ui.modal &&
      !ui.isDigging &&
      ui.selectedPolyUid
    ) {
      e.preventDefault();
      rotateSelectedPolyItem(ui.selectedPolyUid);
    }
  });
  window.addEventListener('pagehide', () => {
    try {
      saveState();
    } catch (_) {}
  });
  // Request persistent storage on iOS 17+ / mobile standalone PWA so saves resist cache eviction
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {});
  }
}
