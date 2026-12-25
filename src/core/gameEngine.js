// Decoupled Core Rules & State Engine for 《垃圾大王》 (Unified 10-Site + Lv.1~Lv.10 Progression + Honors)
import {
  CATEGORIES,
  CONTAINERS,
  LEVEL_DEFS,
  WEALTH_TITLES,
  ACHIEVEMENTS,
  COMPENDIUM_SETS,
  LOCATIONS,
  ITEMS,
  WAREHOUSE_TIERS,
  PASSIVE_UPGRADES,
  GROUND_COLS,
  GROUND_ROWS,
} from './gameConfig.js?v=175';
import {
  createDefaultCatState,
  ensureCatState,
  markSiteDugToday,
  ensureCourtyardCats,
  preserveUnclaimedCourtyardGifts,
} from './catSystem.js?v=175';

export function roundToTenth(val) {
  return Math.round(((val || 0) + 1e-9) * 10) / 10;
}

let uidSeq = 1;
export const nextUid = () => `inst_${uidSeq++}`;

export function syncUidCounterFromState(state) {
  let maxNum = uidSeq;
  const scan = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const it of arr) {
      if (typeof it?.uid === 'string' && it.uid.startsWith('inst_')) {
        const n = parseInt(it.uid.slice(5), 10);
        if (!Number.isNaN(n) && n >= maxNum) maxNum = n + 1;
      }
    }
  };
  scan(state.warehouse);
  scan(state.overflowQueue);
  scan(state.trashBin);
  scan(state.groundItems);
  scan(state.bagItems);
  if (state.siteGrounds && typeof state.siteGrounds === 'object') {
    for (const sg of Object.values(state.siteGrounds)) {
      scan(sg?.items);
    }
  }
  uidSeq = maxNum + 1;
}

export function isCompendiumCollectible(def) {
  return !!(def && (def.universalLow || def.universalBasic || def.siteId || def.blindBoxExclusive));
}

export function createDefaultStats() {
  return {
    mosquitoSold: 0,
    fakePropsLooted: 0,
    maxVisitHighGain: 0,
    mysteryJackpots: 0,
    maxScratchWin: 0,
    fullBagTrips: 0,
    totalItemsLooted: 0,
    lootedVillaEver: false,
    villaMilestoneShown: false,
  };
}

export function getLevelProgress(state) {
  const maxLv = LEVEL_DEFS.length;
  const lv = Math.max(1, Math.min(maxLv, state.level || 1));
  const xp = Math.max(0, Math.round(state.xp || 0));
  const curDef = LEVEL_DEFS[lv - 1] || LEVEL_DEFS[0];
  if (lv >= maxLv) {
    return {
      level: maxLv,
      title: curDef.title,
      xp,
      curFloorXp: curDef.xpNeed,
      nextNeedXp: curDef.xpNeed,
      progress01: 1,
      isMaxLevel: true,
    };
  }
  const nextDef = LEVEL_DEFS[lv];
  const span = Math.max(1, nextDef.xpNeed - curDef.xpNeed);
  const progress01 = Math.max(0, Math.min(1, (xp - curDef.xpNeed) / span));
  return {
    level: lv,
    title: curDef.title,
    xp,
    curFloorXp: curDef.xpNeed,
    nextNeedXp: nextDef.xpNeed,
    progress01,
    isMaxLevel: false,
  };
}

export function getWealthTitleProgress(state) {
  const wealth = +Math.max(0, state.totalEarnedEver || state.money || 0).toFixed(1);
  let idx = 0;
  for (let i = 0; i < WEALTH_TITLES.length; i++) {
    if (wealth >= WEALTH_TITLES[i].target) idx = i;
  }
  const current = WEALTH_TITLES[idx];
  const next = WEALTH_TITLES[idx + 1] || null;
  let progress01 = 1;
  if (next) {
    const span = Math.max(1, next.target - current.target);
    progress01 = Math.max(0, Math.min(1, (wealth - current.target) / span));
  }
  return { idx, current, next, wealth, progress01 };
}

export function computeSellXp(payout) {
  const tenths = Math.max(0, Math.round(((payout || 0) + 1e-9) * 10));
  if (tenths <= 0) return 0;
  const yuan = tenths / 10;
  return Math.max(1, Math.round(3.2 * Math.pow(yuan, 0.48)));
}

export function awardXp(state, rawAmount) {
  const gain = Math.max(0, Math.round(rawAmount || 0));
  if (gain <= 0) return { gain: 0, leveledUp: false, oldLevel: state.level || 1, newLevel: state.level || 1 };

  if (!Array.isArray(state.pendingCelebrations)) state.pendingCelebrations = [];
  const oldLevel = Math.max(1, Math.min(LEVEL_DEFS.length, state.level || 1));
  state.xp = Math.max(0, Math.round((state.xp || 0) + gain));

  let newLevel = oldLevel;
  while (newLevel < LEVEL_DEFS.length && state.xp >= LEVEL_DEFS[newLevel].xpNeed) {
    newLevel += 1;
  }

  if (newLevel > oldLevel) {
    state.level = newLevel;
    const unlockedSites = [];
    const unlockedVehicles = [];
    for (let lv = oldLevel + 1; lv <= newLevel; lv++) {
      const def = LEVEL_DEFS[lv - 1];
      if (def?.unlockSiteId) {
        const loc = LOCATIONS.find((l) => l.id === def.unlockSiteId);
        if (loc) unlockedSites.push(loc.name);
      }
      if (def?.unlockVehicleTier) {
        const cont = CONTAINERS.find((c) => c.tier === def.unlockVehicleTier);
        if (cont) unlockedVehicles.push(cont.name);
      }
    }
    state.pendingCelebrations.push({
      kind: 'level',
      level: newLevel,
      title: LEVEL_DEFS[newLevel - 1].title,
      unlockedSites,
      unlockedVehicles,
    });
  }

  return { gain, leveledUp: newLevel > oldLevel, oldLevel, newLevel };
}

export function evaluateHonors(state, silent = false) {
  if (!state.stats) state.stats = createDefaultStats();
  if (!state.achievementsUnlocked) state.achievementsUnlocked = {};
  if (!Array.isArray(state.pendingCelebrations)) state.pendingCelebrations = [];

  // 1. Wealth Title check
  const wp = getWealthTitleProgress(state);
  if (wp.idx > (state.wealthTitleIdx || 0)) {
    state.wealthTitleIdx = wp.idx;
    if (!silent) {
      state.pendingCelebrations.push({
        kind: 'wealth',
        titleDef: wp.current,
      });
    }
  }

  // 2. 12 Street-Life Achievements check
  const countUnlockedBySite = (siteId) =>
    Object.values(ITEMS).filter((it) => it.siteId === siteId && !!state.compendiumUnlocked?.[it.id]).length;
  const allCompIds = COMPENDIUM_SETS.flatMap((s) => s.itemIds);
  const totalCompLit = allCompIds.filter((id) => !!state.compendiumUnlocked?.[id]).length;

  const checks = {
    ach_full_bag: (state.stats.fullBagTrips || 0) >= 1,
    ach_mosquito: (state.stats.mosquitoSold || 0) >= 30,
    ach_first_1k: (state.containerTier || 1) >= 2,
    ach_plush_collector: countUnlockedBySite('toyfactory') >= 10,
    ach_kiln_connoisseur: countUnlockedBySite('kiln') >= 10,
    ach_fake_prop_king: (state.stats.fakePropsLooted || 0) >= 10,
    ach_wood_artisan: countUnlockedBySite('woodshop') >= 10,
    ach_box_jackpot: (state.stats.mysteryJackpots || 0) >= 1,
    ach_scratch_lucky: (state.stats.maxScratchWin || 0) >= 30,
    ach_big_sale: (state.stats.maxVisitHighGain || 0) >= 60,
    ach_max_trike: (state.containerTier || 1) >= 6,
    ach_compendium_all: totalCompLit >= allCompIds.length,
  };

  for (const ach of ACHIEVEMENTS) {
    if (checks[ach.id] && !state.achievementsUnlocked[ach.id]) {
      state.achievementsUnlocked[ach.id] = state.day || 1;
      if (!silent) {
        state.pendingCelebrations.push({
          kind: 'achievement',
          ach,
        });
      }
    }
  }
}

export function recordSaleMetrics(state, soldSlots, totalPayout) {
  if (!state.stats) state.stats = createDefaultStats();
  const rapportPct = getRapportPct(state);
  let batchHighBonusTenths = 0;
  for (const sl of soldSlots) {
    const def = ITEMS[sl.itemId];
    if (!def) continue;
    if (def.universalLow || def.universalBasic) {
      state.stats.mosquitoSold = (state.stats.mosquitoSold || 0) + (sl.count || 1);
    }
    if (!def.isMysteryBox && !def.isScratchCard && state.market?.[def.category]?.trend === 'up') {
      const tiers = computeItemPriceTiers(def, rapportPct);
      const todayPrice = getTodayUnitPrice(def, state.market, rapportPct).price;
      const unitGain = Math.max(0, roundToTenth(todayPrice - tiers.mid));
      batchHighBonusTenths += Math.round((unitGain * (sl.count || 1) + 1e-9) * 10);
    }
  }
  state.visitHighGainTenths = Math.max(0, Math.round(state.visitHighGainTenths || 0)) + batchHighBonusTenths;
  state.stats.maxVisitHighGain = Math.max(
    state.stats.maxVisitHighGain || 0,
    roundToTenth(state.visitHighGainTenths / 10)
  );

  const addedTenths = Math.max(0, Math.round(((totalPayout || 0) + 1e-9) * 10));

  // Visit-cumulative XP delta F(S + A) - F(S): guarantees 1 batch of ¥100 and 10 batches of ¥10 yield IDENTICAL XP!
  const prevTenths = Math.max(0, Math.round(state.visitSoldTenths || 0));
  const nextTenths = prevTenths + addedTenths;
  state.visitSoldTenths = nextTenths;
  const xpGain = Math.max(0, computeSellXp(nextTenths / 10) - computeSellXp(prevTenths / 10));

  const xpRes = awardXp(state, xpGain);
  evaluateHonors(state, false);
  return xpRes;
}

export function migrateLegacyStateProgression(state) {
  const hadVillaShown = state.stats?.villaMilestoneShown;
  if (!state.stats) state.stats = createDefaultStats();
  else state.stats = { ...createDefaultStats(), ...state.stats };
  delete state.stats.maxSingleSale;
  delete state.stats.bestTripBaseValue;
  delete state.stats.firstLootedItemId;
  delete state.stats.siteTrips;
  delete state.totalDigsEver;
  if (hadVillaShown === undefined && (state.level || 1) >= 10 && (state.totalEarnedEver || 0) > 40000) {
    state.stats.villaMilestoneShown = true;
  }
  if (!state.achievementsUnlocked) state.achievementsUnlocked = {};
  // Keep valid un-shown celebrations across reloads so a level-up / title / achievement is NEVER silently lost!
  state.pendingCelebrations = Array.isArray(state.pendingCelebrations)
    ? state.pendingCelebrations
        .filter(
          (c) =>
            c &&
            ((c.kind === 'level' && typeof c.level === 'number') ||
              (c.kind === 'wealth' && c.titleDef) ||
              (c.kind === 'achievement' && c.ach) ||
              c.kind === 'villaMilestone')
        )
        .slice(-8)
    : [];
  if (typeof state.visitSoldTenths !== 'number' || state.visitSoldTenths < 0) state.visitSoldTenths = 0;
  if (typeof state.visitHighGainTenths !== 'number' || state.visitHighGainTenths < 0) state.visitHighGainTenths = 0;
  if (typeof state.lastBuyerHandledDay !== 'number') {
    state.lastBuyerHandledDay = state.buyerCheckedToday ? state.day || 1 : 0;
  }
  delete state.buyerCheckedToday;
  delete state.pinnedGoal;
  delete state.trackedItemId;
  delete state.seenFirstUpgradeHint;
  if (typeof state.everSeenTicket !== 'boolean') {
    state.everSeenTicket =
      (state.day || 1) > 4 ||
      (state.stats.maxScratchWin || 0) > 0 ||
      (Array.isArray(state.warehouse) && state.warehouse.some((s) => ITEMS[s?.itemId]?.isScratchCard));
  }
  if (typeof state.everSeenBox !== 'boolean') {
    state.everSeenBox =
      (state.day || 1) > 6 ||
      (state.stats.mysteryJackpots || 0) > 0 ||
      Object.keys(state.compendiumUnlocked || {}).some((id) => ITEMS[id]?.blindBoxExclusive) ||
      (Array.isArray(state.warehouse) && state.warehouse.some((s) => ITEMS[s?.itemId]?.isMysteryBox));
  }
  if (typeof state.firstBuyerVisited !== 'boolean') {
    state.firstBuyerVisited = (state.day || 1) >= 4 || (state.totalEarnedEver || 0) > 0;
  }
  if (typeof state.everScratched !== 'boolean') {
    state.everScratched = (state.day || 1) > 6 || (state.stats.maxScratchWin || 0) > 0;
  }
  {
    const sd = Number(state.scratchDryStreak);
    state.scratchDryStreak = Number.isFinite(sd) && sd > 0 ? Math.min(20, Math.floor(sd)) : 0;
  }
  if (typeof state.everOpenedBox !== 'boolean') {
    state.everOpenedBox =
      (state.day || 1) > 10 ||
      (state.stats.mysteryJackpots || 0) > 0 ||
      Object.keys(state.compendiumUnlocked || {}).some((id) => ITEMS[id]?.blindBoxExclusive);
  }
  {
    const bd = Number(state.boxDudStreak);
    state.boxDudStreak = Number.isFinite(bd) && bd > 0 ? Math.min(20, Math.floor(bd)) : 0;
  }
  {
    const t3 = Number(state.eventsSinceT3);
    state.eventsSinceT3 = Number.isFinite(t3) && t3 > 0 ? Math.min(50, Math.floor(t3)) : 0;
  }
  if (!state.seenEventIds || typeof state.seenEventIds !== 'object') state.seenEventIds = {};
  ensureCatState(state);
  if (!state.eventDigProgress || typeof state.eventDigProgress !== 'object' || Array.isArray(state.eventDigProgress)) {
    state.eventDigProgress = {};
  } else {
    const cleanEvProg = {};
    for (const [sId, rawP] of Object.entries(state.eventDigProgress)) {
      if (!rawP || typeof rawP !== 'object' || Array.isArray(rawP)) continue;
      const d = Number(rawP.digs);
      cleanEvProg[sId] = {
        digs: Number.isFinite(d) && d > 0 ? Math.floor(d) : 0,
        hit: rawP.hit === true,
      };
    }
    state.eventDigProgress = cleanEvProg;
  }
  if (!state.boxNoNewStreak || typeof state.boxNoNewStreak !== 'object') {
    state.boxNoNewStreak = { 1: 0, 2: 0, 3: 0 };
  } else {
    for (const t of [1, 2, 3]) {
      if (typeof state.boxNoNewStreak[t] !== 'number' || state.boxNoNewStreak[t] < 0) {
        state.boxNoNewStreak[t] = 0;
      }
    }
  }
  if (!state.boxSuperStreak || typeof state.boxSuperStreak !== 'object') {
    state.boxSuperStreak = { 1: 0, 2: 0, 3: 0 };
  } else {
    for (const t of [1, 2, 3]) {
      if (typeof state.boxSuperStreak[t] !== 'number' || state.boxSuperStreak[t] < 0) {
        state.boxSuperStreak[t] = 0;
      }
    }
  }

  if (typeof state.level !== 'number' || typeof state.xp !== 'number') {
    const tierToMinLv = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 7, 6: 9 };
    let minLv = tierToMinLv[state.containerTier || 1] || 1;
    if (state.licenseOwned) minLv = 10;
    const floorXp = LEVEL_DEFS[minLv - 1]?.xpNeed || 0;
    const compBonusXp = Math.max(
      0,
      (Object.keys(state.compendiumUnlocked || {}).length - 3) * 14
    );
    state.xp = Math.max(floorXp, compBonusXp);
    let computedLv = minLv;
    while (computedLv < LEVEL_DEFS.length && state.xp >= LEVEL_DEFS[computedLv].xpNeed) {
      computedLv += 1;
    }
    state.level = computedLv;
  } else {
    state.level = Math.max(1, Math.min(LEVEL_DEFS.length, state.level));
    let syncedLv = state.level;
    while (syncedLv < LEVEL_DEFS.length && state.xp >= LEVEL_DEFS[syncedLv].xpNeed) {
      syncedLv += 1;
    }
    state.level = syncedLv;
  }

  // Smoothly migrate any legacy evening-buyer state to the new Morning-Buyer schedule
  if (state.phase === 'evening' && state.buyerVisitedToday) {
    state.buyerVisitedToday = false;
    state.nextBuyerDay = (state.day || 1) + 1;
  }
  if (typeof state.nextBuyerDay !== 'number' || (!state.buyerVisitedToday && state.nextBuyerDay <= (state.day || 1))) {
    state.nextBuyerDay = (state.day || 1) + 1;
  }

  // Clamp wealthTitleIdx safely if title ladder expanded/updated, never revoking unlocked progress
  const wp = getWealthTitleProgress(state);
  state.wealthTitleIdx = wp.idx;

  // Ensure market pity holds a valid 7-category visit rotation queue
  if (!state.pity || typeof state.pity !== 'object') state.pity = {};
  const catKeys = Object.keys(CATEGORIES);
  if (
    !Array.isArray(state.pity.__queue) ||
    state.pity.__queue.length !== catKeys.length ||
    !catKeys.every((k) => state.pity.__queue.includes(k))
  ) {
    const sorted = [...catKeys].sort((a, b) => (state.pity[b] || 0) - (state.pity[a] || 0));
    state.pity.__queue = sorted;
  }

  sanitizeDailyEventsForLevel(state);
  evaluateHonors(state, true);
  return state;
}

// Enforce strict invariants on any loaded/legacy save:
// 1. ONLY currently unlocked locations (reqLevel <= state.level) may ever hold an event;
// 2. At most ONE (1) location across the entire map may hold an event on any day;
// 3. Event IDs must match canonical v34 event definitions.
export function sanitizeDailyEventsForLevel(state) {
  const playerLv = state.level || 1;
  const clean = {};
  if (state.dailyEvents && typeof state.dailyEvents === 'object') {
    for (const [locId, rawEv] of Object.entries(state.dailyEvents)) {
      if (Object.keys(clean).length >= 1) break;
      const loc = LOCATIONS.find((l) => l.id === locId);
      if (!loc || !loc.playable || loc.reqLevel > playerLv) continue;
      const canonEv = loc.events?.find((e) => e.id === rawEv?.id);
      if (canonEv) {
        clean[locId] = canonEv;
      }
    }
  }
  state.dailyEvents = clean;
  if (typeof state.daysSinceLastEvent !== 'number' || state.daysSinceLastEvent < 0) {
    state.daysSinceLastEvent = Object.keys(clean).length > 0 ? 0 : 2;
  }
  // Strip legacy site-bound event bonus-dig fields and clamp digsLeft cleanly to personal stamina
  delete state.eventBonusSiteId;
  delete state.eventBonusTotal;
  delete state.eventBonusRemaining;
  delete state.eventBonusMounted;
  const maxBaseDigs = state.activeDailyDigMax || PASSIVE_UPGRADES.digs.values[(state.upgrades?.digs || 1) - 1] || 5;
  if (typeof state.digsLeft === 'number' && state.digsLeft > maxBaseDigs) {
    state.digsLeft = maxBaseDigs;
  }
}

// Normalize rotated coordinates so min dx = 0, min dy = 0 (90° clockwise on screen)
export function rotateShape90(shape) {
  const rotated = shape.map(([x, y]) => [-y, x]);
  const minX = Math.min(...rotated.map((p) => p[0]));
  const minY = Math.min(...rotated.map((p) => p[1]));
  return rotated.map(([x, y]) => [x - minX, y - minY]);
}

export function getShapeBounds(shape) {
  const w = Math.max(...shape.map((p) => p[0])) + 1;
  const h = Math.max(...shape.map((p) => p[1])) + 1;
  return { w, h };
}

// Continuous market fluctuation band (Plan B: symmetric around 1.00x/1.50x mean -> 0.65x ~ 1.65x):
// Guarantees strictly separated Down < Flat < Up at 0.1-yuan precision across all items and rapport tiers.
export const MARKET_MULT_BOUNDS = {
  downMin: 0.65,
  downMax: 0.80,
  flatMin: 0.92,
  flatMax: 1.08,
  upMin: 1.35,
  upMax: 1.65,
};

function computeItemPriceTiers(itemDef, rapportPct = 0) {
  const bonus = 1 + rapportPct / 100;
  const mid = Math.max(0.2, roundToTenth(itemDef.basePrice * bonus));
  const low = Math.max(
    0.1,
    Math.min(roundToTenth(mid - 0.1), roundToTenth(itemDef.basePrice * MARKET_MULT_BOUNDS.downMin * bonus))
  );
  const high = Math.max(
    roundToTenth(mid + 0.1),
    roundToTenth(itemDef.basePrice * MARKET_MULT_BOUNDS.upMax * bonus)
  );
  return { low, mid, high };
}

export function getPriceRange(itemDef, rapportPct = 0) {
  const bonus = 1 + rapportPct / 100;
  if (itemDef.isMysteryBox) {
    const p = Math.max(0.1, roundToTenth(itemDef.fixedSellPrice * bonus));
    return { min: p, max: p, fixed: true };
  }
  const tiers = computeItemPriceTiers(itemDef, rapportPct);
  return { min: tiers.low, max: tiers.high, fixed: false };
}

export function getTodayUnitPrice(itemDef, marketMap, rapportPct = 0) {
  const bonus = 1 + rapportPct / 100;
  if (itemDef.isMysteryBox) {
    return { price: Math.max(0.1, roundToTenth(itemDef.fixedSellPrice * bonus)), trend: 'flat' };
  }
  if (itemDef.sellable === false) {
    return { price: 0, trend: 'none' };
  }
  const catState = marketMap[itemDef.category] || { mult: 1.0, trend: 'flat' };
  const tiers = computeItemPriceTiers(itemDef, rapportPct);
  const mult =
    typeof catState.mult === 'number' && Number.isFinite(catState.mult) && catState.mult > 0
      ? catState.mult
      : catState.trend === 'down'
      ? 0.72
      : catState.trend === 'up'
      ? 1.5
      : 1.0;
  const raw = roundToTenth(itemDef.basePrice * mult * bonus);
  const downCeil = Math.max(tiers.low, roundToTenth(tiers.mid - 0.1));
  const upFloor = Math.min(tiers.high, roundToTenth(tiers.mid + 0.1));
  let price;
  if (catState.trend === 'down') {
    price = Math.min(downCeil, Math.max(tiers.low, raw));
  } else if (catState.trend === 'up') {
    price = Math.max(upFloor, Math.min(tiers.high, raw));
  } else if (catState.trend === 'flat') {
    const downBandMax = Math.min(
      downCeil,
      Math.max(tiers.low, roundToTenth(itemDef.basePrice * MARKET_MULT_BOUNDS.downMax * bonus))
    );
    const upBandMin = Math.max(
      upFloor,
      Math.min(tiers.high, roundToTenth(itemDef.basePrice * MARKET_MULT_BOUNDS.upMin * bonus))
    );
    const flatFloor = roundToTenth(downBandMax + 0.1);
    const flatCeil = roundToTenth(upBandMin - 0.1);
    if (flatFloor <= flatCeil && Math.abs(mult - 1.0) > 1e-6) {
      price = Math.min(flatCeil, Math.max(flatFloor, raw));
    } else {
      price = tiers.mid;
    }
  } else {
    price = Math.max(0.1, raw);
  }
  return {
    price,
    trend: catState.trend,
  };
}

function rollStepMult(min, max) {
  const steps = Math.round((max - min) * 100);
  const idx = Math.floor(Math.random() * (steps + 1));
  return Math.round((min * 100 + idx)) / 100;
}

export function getActiveMarketCategories(playerLevel = 10, warehouse = null) {
  const allCats = Object.keys(CATEGORIES);
  const active = new Set(['paper', 'plastic', 'metal', 'elec']);
  if (playerLevel >= 4) active.add('toy');
  if (playerLevel >= 6) active.add('ceramic');
  if (playerLevel >= 9) active.add('wood');
  if (Array.isArray(warehouse)) {
    for (const sl of warehouse) {
      const def = ITEMS[sl?.itemId];
      if (!def || def.isScratchCard || def.isMysteryBox) continue;
      if (CATEGORIES[def.category]) active.add(def.category);
    }
  }
  return allCats.filter((k) => active.has(k));
}

// Queue-based unlocked-category guaranteed high-price rotation with continuous Plan-B market bands:
// Restricts Up/Down rotation to categories the player has unlocked (or already owns via blind boxes),
// preventing wasted high-price slots on locked Lv.4/Lv.6/Lv.9 categories!
export function rollDailyMarket(
  prevPity = {},
  { playerLevel = 10, warehouse = null, preferWarehouseHigh = false } = {}
) {
  const allCats = Object.keys(CATEGORIES);
  const activeCats = getActiveMarketCategories(playerLevel, warehouse);
  const activeSet = new Set(activeCats);
  const shuffleLocal = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const pity = {};
  for (const k of allCats) pity[k] = typeof prevPity?.[k] === 'number' ? prevPity[k] : 0;

  let queue;
  if (Array.isArray(prevPity?.__queue)) {
    // Preserve waiting order of previously queued active categories (deduplicated!); fold newly unlocked in front half
    const kept = [];
    const keptSet = new Set();
    for (const k of prevPity.__queue) {
      if (activeSet.has(k) && !keptSet.has(k)) {
        kept.push(k);
        keptSet.add(k);
      }
    }
    const added = shuffleLocal(activeCats.filter((k) => !keptSet.has(k)));
    queue = [...added, ...kept];
  } else {
    const randomized = shuffleLocal(activeCats);
    randomized.sort((a, b) => (pity[b] || 0) - (pity[a] || 0));
    queue = randomized;
  }

  const highCount = activeCats.length >= 5 ? 2 : 1;
  const lowCount = activeCats.length >= 5 ? 2 : 1;
  const highList = queue.splice(0, highCount);

  // One-time Day-3 first-buyer onboarding polish: ensure at least 1 high-price category matches a sellable item in warehouse
  if (preferWarehouseHigh && Array.isArray(warehouse) && warehouse.length > 0) {
    const whCats = new Set();
    for (const sl of warehouse) {
      const def = ITEMS[sl?.itemId];
      if (def && !def.isScratchCard && !def.isMysteryBox && activeSet.has(def.category)) {
        whCats.add(def.category);
      }
    }
    if (whCats.size > 0 && !highList.some((k) => whCats.has(k))) {
      const matchIdx = queue.findIndex((k) => whCats.has(k));
      if (matchIdx !== -1) {
        const picked = queue.splice(matchIdx, 1)[0];
        const displaced = highList.shift();
        highList.unshift(picked);
        if (displaced) queue.unshift(displaced);
      }
    }
  }

  const highSet = new Set(highList);
  queue.push(...shuffleLocal(highList));

  const remForLow = shuffleLocal(activeCats.filter((k) => !highSet.has(k)));
  const lowSet = new Set(remForLow.slice(0, lowCount));

  const market = {};
  for (const k of allCats) {
    if (!activeSet.has(k)) {
      market[k] = { mult: rollStepMult(MARKET_MULT_BOUNDS.flatMin, MARKET_MULT_BOUNDS.flatMax), trend: 'flat' };
    } else if (highSet.has(k)) {
      market[k] = { mult: rollStepMult(MARKET_MULT_BOUNDS.upMin, MARKET_MULT_BOUNDS.upMax), trend: 'up' };
      pity[k] = 0;
    } else if (lowSet.has(k)) {
      market[k] = { mult: rollStepMult(MARKET_MULT_BOUNDS.downMin, MARKET_MULT_BOUNDS.downMax), trend: 'down' };
      pity[k] = (pity[k] || 0) + 1;
    } else {
      market[k] = { mult: rollStepMult(MARKET_MULT_BOUNDS.flatMin, MARKET_MULT_BOUNDS.flatMax), trend: 'flat' };
      pity[k] = (pity[k] || 0) + 1;
    }
  }
  pity.__queue = queue;
  return { market, pity };
}

// Strictly unlocked-only, single-site, low-frequency (mean 5.0 days) 3-tier event roller with unseen-in-tier & T3 pity!
export function rollDailyLocationEvents(
  _day,
  playerLevel = 1,
  gapDays = 1,
  forceTrigger = false,
  seenEventIds = {},
  eventsSinceT3 = 0
) {
  const curSinceT3 = Number.isFinite(Number(eventsSinceT3)) && Number(eventsSinceT3) > 0 ? Math.floor(Number(eventsSinceT3)) : 0;
  const unlockedSites = LOCATIONS.filter(
    (l) => l.playable && Array.isArray(l.events) && l.events.length > 0 && l.reqLevel <= playerLevel
  );
  if (unlockedSites.length === 0) {
    return { dailyEvents: {}, daysSinceLastEvent: gapDays, eventsSinceT3: curSinceT3 };
  }

  let shouldTrigger = forceTrigger;
  if (!shouldTrigger) {
    // Discrete gap G in {3,4,5,6,7} with P = [0.15, 0.20, 0.30, 0.20, 0.15] => Exact Mean E[G] = 5.00 days!
    let hazard = 0;
    if (gapDays <= 2) hazard = 0;
    else if (gapDays === 3) hazard = 0.15;
    else if (gapDays === 4) hazard = 4 / 17;
    else if (gapDays === 5) hazard = 6 / 13;
    else if (gapDays === 6) hazard = 4 / 7;
    else hazard = 1.0;
    shouldTrigger = Math.random() < hazard;
  }

  if (!shouldTrigger) {
    return { dailyEvents: {}, daysSinceLastEvent: gapDays, eventsSinceT3: curSinceT3 };
  }

  // Tier rarity pyramid: Tier 1 = 60% (~8.3d), Tier 2 = 30% (~16.7d), Tier 3 = 10% (~50.0d),
  // plus 12-event T3 bad-luck guarantee so no player finishes a 140d run without experiencing a golden T3 event!
  const tr = Math.random();
  let targetTier = tr < 0.60 ? 1 : tr < 0.90 ? 2 : 3;
  if (curSinceT3 >= 12 && unlockedSites.some((l) => l.events?.some((e) => e.tier === 3))) {
    targetTier = 3;
  }

  // 78% focused on latest 3 frontier sites, 22% across earlier unlocked sites
  let primaryRegion = unlockedSites;
  let secondaryRegion = [];
  if (unlockedSites.length > 3) {
    const frontierSites = unlockedSites.slice(-3);
    const earlierSites = unlockedSites.slice(0, -3);
    if (Math.random() < 0.78) {
      primaryRegion = frontierSites;
      secondaryRegion = earlierSites;
    } else {
      primaryRegion = earlierSites;
      secondaryRegion = frontierSites;
    }
  }

  const getEventForTier = (loc) => loc.events.find((e) => e.tier === targetTier) || loc.events[0];
  const unseenPrimary = primaryRegion.filter((loc) => !seenEventIds?.[getEventForTier(loc)?.id]);
  let candidateSites = unseenPrimary;
  if (candidateSites.length === 0 && secondaryRegion.length > 0) {
    const unseenSecondary = secondaryRegion.filter((loc) => !seenEventIds?.[getEventForTier(loc)?.id]);
    candidateSites = unseenSecondary.length > 0 ? unseenSecondary : primaryRegion;
  }
  if (candidateSites.length === 0) candidateSites = primaryRegion;

  // Weight selection ~2.0x toward the player's 2 highest currently unlocked main sites so newly unlocked late-game maps stay lively
  const topReqLv = unlockedSites[unlockedSites.length - 1]?.reqLevel || playerLevel;
  const weightedCandidates = candidateSites.map((loc) => {
    const diff = topReqLv - (loc.reqLevel || 1);
    const siteW = diff <= 0 ? 2.4 : diff === 1 ? 1.8 : 1.0;
    return { loc, siteW };
  });
  const totalSiteW = weightedCandidates.reduce((sum, c) => sum + c.siteW, 0);
  let pickRoll = Math.random() * totalSiteW;
  let pickedLoc = weightedCandidates[weightedCandidates.length - 1].loc;
  for (const c of weightedCandidates) {
    pickRoll -= c.siteW;
    if (pickRoll <= 0) {
      pickedLoc = c.loc;
      break;
    }
  }
  const pickedEv = getEventForTier(pickedLoc);

  return {
    dailyEvents: { [pickedLoc.id]: pickedEv },
    daysSinceLastEvent: 0,
    eventsSinceT3: pickedEv?.tier === 3 ? 0 : curSinceT3 + 1,
  };
}

export function createInitialState() {
  const { market, pity } = rollDailyMarket({}, { playerLevel: 1 });
  const initDigs = PASSIVE_UPGRADES.digs.values[0];
  return {
    saveVersion: 14,
    day: 1,
    phase: 'morning',
    screen: 'home',
    level: 1,
    xp: 0,
    wealthTitleIdx: 0,
    achievementsUnlocked: {},
    stats: createDefaultStats(),
    pendingCelebrations: [],
    money: 0.0,
    totalEarnedEver: 0.0,
    containerTier: 1,
    warehouseTier: 1,
    upgrades: {
      digs: 1,
      luck: 1,
      rapport: 1,
    },
    activeDailyDigMax: initDigs,
    activeDailyLuckBonus: 0,
    digsLeft: initDigs,
    nextBuyerDay: 3,
    buyerVisitedToday: false,
    firstBuyerVisited: false,
    lastBuyerHandledDay: 0,
    visitSoldTenths: 0,
    visitHighGainTenths: 0,
    everSeenTicket: false,
    everSeenBox: false,
    everScratched: false,
    scratchDryStreak: 0,
    everOpenedBox: false,
    boxDudStreak: 0,
    market,
    pity,
    daysSinceLastEvent: 1,
    eventsSinceT3: 0,
    dailyEvents: {},
    eventDigProgress: {},
    seenEventIds: {},
    boxNoNewStreak: { 1: 0, 2: 0, 3: 0 },
    boxSuperStreak: { 1: 0, 2: 0, 3: 0 },
    currentSiteId: 'residential',
    warehouse: [],
    overflowQueue: [],
    trashBin: [],
    groundPage: 0,
    groundPageCount: 1,
    groundItems: [],
    siteGrounds: {},
    bagItems: [],
    compendiumUnlocked: {},
    compendiumClaimed: {},
    cats: createDefaultCatState(),
  };
}

export function isBuyerPresentNow(state) {
  return state.phase === 'morning' && !!state.buyerVisitedToday;
}

export function getEffectiveDailyDigMax(state) {
  return state.activeDailyDigMax || PASSIVE_UPGRADES.digs.values[(state.upgrades?.digs || 1) - 1] || 5;
}

export function beginOutingToSite(state, siteId) {
  if (state.buyerVisitedToday || state.day >= state.nextBuyerDay) {
    const gap = Math.random() < 0.6 ? 2 : 3;
    state.nextBuyerDay = state.day + gap;
    state.buyerVisitedToday = false;
  }
  state.phase = 'outing';
  state.siteGrounds = {};
  state.groundItems = [];
  state.groundPage = 0;
  state.groundPageCount = 1;
  state.currentSiteId = siteId;
  state.screen = 'junkyard';
}

export function canSwitchToOutingSite(state, targetSiteId) {
  if (!state || state.phase !== 'outing') return true;
  if (!targetSiteId || targetSiteId === state.currentSiteId) return true;
  if ((state.digsLeft || 0) > 0) return true;
  // Once today's digs hit 0, ONLY allow returning to another site that still has leftover ground items from today!
  const sg = state.siteGrounds?.[targetSiteId];
  return !!(sg && Array.isArray(sg.items) && sg.items.length > 0);
}

export function hasAnyOtherSwitchableOutingSite(state) {
  if (!state || state.phase !== 'outing') return false;
  if ((state.digsLeft || 0) > 0) return true;
  if (!state.siteGrounds || typeof state.siteGrounds !== 'object') return false;
  return Object.entries(state.siteGrounds).some(
    ([sId, sg]) => sId !== state.currentSiteId && Array.isArray(sg?.items) && sg.items.length > 0
  );
}

export function switchOutingSite(state, siteId) {
  if (!canSwitchToOutingSite(state, siteId)) return false;
  if (!state.siteGrounds || typeof state.siteGrounds !== 'object') {
    state.siteGrounds = {};
  }
  if (state.currentSiteId && state.currentSiteId !== siteId) {
    state.siteGrounds[state.currentSiteId] = {
      items: state.groundItems || [],
      page: state.groundPage || 0,
      pageCount: state.groundPageCount || 1,
    };
    const nextGround = state.siteGrounds[siteId];
    state.groundItems = Array.isArray(nextGround?.items) ? nextGround.items : [];
    state.groundPage = nextGround?.page || 0;
    state.groundPageCount = Math.max(1, nextGround?.pageCount || 1);
  }
  state.currentSiteId = siteId;
  state.screen = 'junkyard';
  return true;
}

export function getCurrentContainer(state) {
  return CONTAINERS.find((c) => c.tier === state.containerTier) || CONTAINERS[0];
}

export function getWarehouseCapacity(state) {
  const t = WAREHOUSE_TIERS.find((w) => w.level === state.warehouseTier) || WAREHOUSE_TIERS[0];
  return t.slots;
}

export function getRapportPct(state) {
  return PASSIVE_UPGRADES.rapport.values[state.upgrades.rapport - 1] || 0;
}

// Pure geometric collision check (NO flattening or stacking during scavenging — 1 item = 1 authentic shape!)
export function checkGridPlacement(itemsList, cols, rows, movingItem, targetX, targetY, targetShape) {
  const { w, h } = getShapeBounds(targetShape);
  if (targetX < 0 || targetY < 0 || targetX + w > cols || targetY + h > rows) {
    return { valid: false };
  }

  const occupiedSet = new Set();
  for (const it of itemsList) {
    if (it.uid === movingItem.uid) continue;
    for (const [dx, dy] of it.shape) {
      occupiedSet.add(`${it.x + dx},${it.y + dy}`);
    }
  }

  for (const [dx, dy] of targetShape) {
    if (occupiedSet.has(`${targetX + dx},${targetY + dy}`)) {
      return { valid: false };
    }
  }

  return { valid: true };
}

export function findFirstFreePlacement(itemsList, cols, rows, itemDef) {
  const s0 = itemDef.shape;
  const s1 = rotateShape90(s0);
  const s2 = rotateShape90(s1);
  const s3 = rotateShape90(s2);
  const shapesToTry = [s0, s1, s2, s3];
  for (let rot = 0; rot < shapesToTry.length; rot++) {
    const sh = shapesToTry[rot];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const res = checkGridPlacement(
          itemsList,
          cols,
          rows,
          { uid: '__probe__', itemId: itemDef.id },
          x,
          y,
          sh
        );
        if (res.valid) {
          return { x, y, shape: sh, rotation: rot * 90 };
        }
      }
    }
  }
  return null;
}

export function findGroundPlacementAutoPage(state, itemDef, preferredStartPage = 0) {
  const maxCheck = Math.max(state.groundPageCount, 1) + 4;
  const order = [];
  if (preferredStartPage >= 0 && preferredStartPage < state.groundPageCount) {
    order.push(preferredStartPage);
  }
  for (let p = 0; p < maxCheck; p++) {
    if (!order.includes(p)) order.push(p);
  }

  for (const p of order) {
    const pageItems = state.groundItems.filter((g) => (g.page || 0) === p);
    const spot = findFirstFreePlacement(pageItems, GROUND_COLS, GROUND_ROWS, itemDef);
    if (spot) {
      if (p >= state.groundPageCount) {
        state.groundPageCount = p + 1;
      }
      return { page: p, ...spot };
    }
  }
  const newPage = state.groundPageCount;
  state.groundPageCount += 1;
  return { page: newPage, x: 0, y: 0, shape: itemDef.shape, rotation: 0 };
}

export function trimEmptyTrailingGroundPages(state) {
  if (!state.groundItems || state.groundItems.length === 0) {
    state.groundPageCount = 1;
    state.groundPage = 0;
    return;
  }
  const usedPages = Array.from(new Set(state.groundItems.map((g) => g.page || 0))).sort((a, b) => a - b);
  const pageRemap = new Map();
  usedPages.forEach((oldP, newIdx) => pageRemap.set(oldP, newIdx));
  for (const g of state.groundItems) {
    g.page = pageRemap.get(g.page || 0) ?? 0;
  }
  const prevCur = state.groundPage || 0;
  let nextCur = usedPages.length - 1;
  for (let i = 0; i < usedPages.length; i++) {
    if (usedPages[i] >= prevCur) {
      nextCur = i;
      break;
    }
  }
  state.groundPageCount = Math.max(1, usedPages.length);
  state.groundPage = Math.max(0, Math.min(nextCur, state.groundPageCount - 1));
}

export function rollDigDropCount() {
  const r = Math.random();
  if (r < 0.76) return 1;
  if (r < 0.95) return 2;
  return 3;
}

// Unified two-step site drop distribution (Single Source of Truth for executeDig, Upgrade UI preview & Product Docs!):
// 1. Special items (mystery boxes & scratch tickets) scale monotonically with 淘货眼力 and are NEVER diluted by uncollected ordinary boosts!
// 2. Uncollected universal & site collectibles BOTH receive anti-duplicate 淘货眼力 protection (uncollected universal scraps are NEVER suppressed!).
// 3. Event surge items attenuate after 2+ copies in the same outing to prevent extreme duplicate flooding.
export function computeLocationDropDistribution(
  loc,
  {
    luckLv = 1,
    luckPctOverride = null,
    compendiumUnlocked = null,
    allCollected = false,
    activeEv = null,
    spawnedCounts = null,
  } = {}
) {
  const clampedLv = Math.max(1, Math.min(PASSIVE_UPGRADES.luck.maxLevel, luckLv || 1));
  const luckPct =
    typeof luckPctOverride === 'number' ? luckPctOverride : PASSIVE_UPGRADES.luck.values[clampedLv - 1] || 0;
  const specEntries = [];
  const ordEntries = [];
  let ordBaseSum = 0;

  for (const [itemId, baseW] of Object.entries(loc.weights)) {
    const def = ITEMS[itemId];
    if (!def) continue;

    let evMult = activeEv?.boostWeights?.[itemId] || 1;
    if (evMult > 1 && spawnedCounts && !def.isMysteryBox && !def.isScratchCard) {
      const cnt = spawnedCounts[itemId] || 0;
      if (cnt >= 3) evMult = Math.max(1.2, evMult * 0.25);
      else if (cnt >= 2) evMult = Math.max(1.5, evMult * 0.5);
    }

    if (def.isMysteryBox || def.isScratchCard) {
      const w = baseW * evMult * (1 + (luckPct * 0.065) / 100);
      specEntries.push({ itemId, w, def });
    } else {
      ordBaseSum += baseW * evMult;
      let w = baseW * evMult;
      const isUncollected =
        !allCollected && isCompendiumCollectible(def) && !(compendiumUnlocked && compendiumUnlocked[itemId]);

      if (luckPct > 0) {
        if (def.category === 'elec' || def.rareMetal || def.rareSpecialty) {
          w *= 1 + luckPct / 100;
        } else if (
          !def.universalLow &&
          !def.universalBasic &&
          !def.fakeProp &&
          (def.basePrice >= 4.0 || def.category === 'metal')
        ) {
          w *= 1 + (luckPct * 0.24) / 100;
        } else if (def.universalLow && !isUncollected) {
          w /= 1 + luckPct * 0.0038;
        } else if (def.universalBasic && !isUncollected) {
          w /= 1 + luckPct * 0.0018;
        }
      }

      if (isUncollected) {
        if (clampedLv >= 2) {
          w *= clampedLv >= 6 ? 1.6 : clampedLv >= 4 ? 1.45 : 1.25;
        }
        if ((loc.reqLevel || 1) <= 3 && (def.category === 'elec' || def.basePrice >= 2.5)) {
          w *= 1.18;
        }
      }
      ordEntries.push({ itemId, w, def });
    }
  }

  const specSum = specEntries.reduce((acc, e) => acc + e.w, 0);
  const ordSum = ordEntries.reduce((acc, e) => acc + e.w, 0);
  const pSpec = specSum > 0 ? Math.min(0.68, specSum / (specSum + Math.max(1e-6, ordBaseSum))) : 0;
  const pOrd = 1 - pSpec;

  const dist = [];
  for (const e of specEntries) {
    dist.push({ itemId: e.itemId, prob: specSum > 0 ? pSpec * (e.w / specSum) : 0, def: e.def });
  }
  for (const e of ordEntries) {
    dist.push({ itemId: e.itemId, prob: ordSum > 0 ? pOrd * (e.w / ordSum) : 0, def: e.def });
  }
  return dist;
}

const SCRATCH_TICKET_EV = { 1: 2.28, 2: 5.3, 3: 13.38 };

// Upgrade-panel preview: "好货率" = rare goods + blind boxes + tickets, plus expected base value per dig.
// Both strictly increase with 淘货眼力 in every collection state (asserted in regression suite).
export function getSiteHighValueDropRate(state, siteId, luckLv) {
  const loc =
    LOCATIONS.find((l) => l.id === siteId) ||
    LOCATIONS.filter((l) => l.playable && l.reqLevel <= (state.level || 1)).slice(-1)[0] ||
    LOCATIONS[0];
  const unlocked = state.compendiumUnlocked || {};
  const dist = computeLocationDropDistribution(loc, {
    luckLv,
    compendiumUnlocked: unlocked,
  });
  let goodProb = 0;
  let evItem = 0;
  for (const d of dist) {
    const df = d.def;
    const isGood =
      df.isMysteryBox ||
      df.isScratchCard ||
      df.category === 'elec' ||
      df.rareMetal ||
      df.rareSpecialty;
    if (isGood) goodProb += d.prob;
    evItem += d.prob * (df.isScratchCard ? SCRATCH_TICKET_EV[df.scratchTier || 1] : df.isMysteryBox ? df.fixedSellPrice : df.basePrice);
  }
  return {
    siteName: loc.name,
    ratePct: +(goodProb * 100).toFixed(1),
    evPerDig: +(evItem * 1.29).toFixed(1),
  };
}

function countOutingSpawnedByItem(state) {
  const counts = {};
  const addList = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const it of arr) {
      if (it?.itemId) counts[it.itemId] = (counts[it.itemId] || 0) + 1;
    }
  };
  addList(state.groundItems);
  addList(state.bagItems);
  if (state.siteGrounds && typeof state.siteGrounds === 'object') {
    for (const [sId, sg] of Object.entries(state.siteGrounds)) {
      if (sId !== state.currentSiteId) addList(sg?.items);
    }
  }
  return counts;
}

function getAllOutingSiteItems(state) {
  const bag = Array.isArray(state.bagItems) ? state.bagItems : [];
  const loose = [...(Array.isArray(state.groundItems) ? state.groundItems : [])];
  if (state.siteGrounds && typeof state.siteGrounds === 'object') {
    for (const [sId, sg] of Object.entries(state.siteGrounds)) {
      if (sId !== state.currentSiteId && Array.isArray(sg?.items)) {
        loose.push(...sg.items);
      }
    }
  }
  return { bag, loose };
}

// Fast 2D greedy auto-pack feasibility test matching the exact real autoPackItemToBag algorithm!
function canGreedyAutoPack(fixedPlacedItems, looseDefs, cols, rows) {
  const placed = fixedPlacedItems.map((it) => ({
    uid: it.uid || '__fixed__',
    itemId: it.itemId,
    x: it.x,
    y: it.y,
    shape: it.shape,
  }));
  let seq = 0;
  for (const def of looseDefs) {
    if (!def?.shape) continue;
    const s0 = def.shape;
    const s1 = rotateShape90(s0);
    const s2 = rotateShape90(s1);
    const s3 = rotateShape90(s2);
    const shapesToTry = [s0, s1, s2, s3];
    let ok = false;
    outer: for (let r = 0; r < shapesToTry.length; r++) {
      const sh = shapesToTry[r];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (checkGridPlacement(placed, cols, rows, { uid: `__probe_${seq}__`, itemId: def.id }, x, y, sh).valid) {
            placed.push({ uid: `__sim_${seq}__`, itemId: def.id, x, y, shape: sh });
            seq += 1;
            ok = true;
            break outer;
          }
        }
      }
    }
    if (!ok) return false;
  }
  return true;
}

// Perform 1 dig: NEVER mutates state.money, enforces authentic rarity pyramid + rookie pack-all & special-encounter protection!
export function executeDig(state) {
  if (state.digsLeft <= 0) return { spawned: [] };

  const loc = LOCATIONS.find((l) => l.id === state.currentSiteId) || LOCATIONS[0];
  const activeEv = state.dailyEvents?.[loc.id] || null;
  const luckPct = state.activeDailyLuckBonus || 0;
  const luckLv = state.upgrades?.luck || 1;
  const spawnedCounts = countOutingSpawnedByItem(state);

  state.digsLeft -= 1;
  markSiteDugToday(state, loc.id);
  awardXp(state, 1);

  const curDay = state.day || 1;
  // First 2 outings (Day 1 & Day 2) with starter 5x4 red vest bag:
  // Gently pace drop count (5~6 items total, never 8~9!) & verify real 2D 5x4 auto-pack feasibility
  // so brand-new players can comfortably pack EVERYTHING they dig up! From Day 3+ full random multi-drops resume.
  const isRookiePackAll = curDay <= 2 && (state.containerTier || 1) === 1;
  const cont = getCurrentContainer(state);
  const bagCols = cont?.cols || 5;
  const bagRows = cont?.rows || 4;
  const bagArea = bagCols * bagRows;
  const { bag: existingBag, loose: existingLoose } = getAllOutingSiteItems(state);
  const existingLooseDefs = existingLoose.map((it) => ITEMS[it.itemId]).filter(Boolean);
  const existingBagDefs = existingBag.map((it) => ITEMS[it.itemId]).filter(Boolean);

  const pickWeightedFromEntries = (entries) => {
    const sum = entries.reduce((acc, d) => acc + d.prob, 0);
    if (sum <= 0) return entries[0]?.itemId;
    let r = Math.random() * sum;
    for (const d of entries) {
      r -= d.prob;
      if (r <= 0) return d.itemId;
    }
    return entries[entries.length - 1].itemId;
  };

  const pickRandomItem = () => {
    const dist = computeLocationDropDistribution(loc, {
      luckLv,
      luckPctOverride: luckPct,
      compendiumUnlocked: state.compendiumUnlocked || {},
      activeEv,
      spawnedCounts,
    });
    return pickWeightedFromEntries(dist);
  };

  const chosenIds = [];
  if (isRookiePackAll) {
    const existingCount = existingBag.length + existingLoose.length;
    let curCells =
      existingBag.reduce((s, it) => s + (it.shape?.length || 1), 0) +
      existingLoose.reduce((s, it) => s + (it.shape?.length || 1), 0);
    let bulkyCount =
      existingBag.filter((it) => (it.shape?.length || 1) >= 4).length +
      existingLoose.filter((it) => (it.shape?.length || 1) >= 4).length;
    const curNewDefs = [];
    // Comfortable 17-cell target inside 20-cell vest bag (leaves >=3 slack cells so zero-stress packing!)
    const rookieSoftMaxCells = Math.max(12, bagArea - 3);
    // Reserve >=1 cell per remaining future dig so later digs never starve; Day 2 dig #5 also reserves 1 cell if ticket not yet seen
    const futureDigReserve = state.digsLeft;

    const fitsRookieBag = (candDef, strictInOrder = true) => {
      const nextLoose = [...existingLooseDefs, ...curNewDefs, candDef];
      // 1) Preferred: fits directly into the player's LIVE bag layout without rearranging!
      if (canGreedyAutoPack(existingBag, nextLoose, bagCols, bagRows)) {
        if (!strictInOrder) return true;
        // Also ensure largest-first packing works cleanly
        const bySize = [...nextLoose].sort((a, b) => (b.shape?.length || 1) - (a.shape?.length || 1));
        if (canGreedyAutoPack(existingBag, bySize, bagCols, bagRows)) return true;
      }
      return false;
    };

    const fitsCleanBag = (candDef) => {
      const allDefs = [...existingBagDefs, ...existingLooseDefs, ...curNewDefs, candDef];
      const bySize = [...allDefs].sort((a, b) => (b.shape?.length || 1) - (a.shape?.length || 1));
      return canGreedyAutoPack([], allDefs, bagCols, bagRows) && canGreedyAutoPack([], bySize, bagCols, bagRows);
    };

    const pickRookieItem = (extraCellReserve = 0, allowFallback = true) => {
      const dist = computeLocationDropDistribution(loc, {
        luckLv,
        luckPctOverride: luckPct,
        compendiumUnlocked: state.compendiumUnlocked || {},
        activeEv,
        spawnedCounts,
      });
      const maxCellsNow = rookieSoftMaxCells - futureDigReserve - extraCellReserve;
      const withinBudget = dist.filter((d) => {
        const len = d.def?.shape?.length || 1;
        if (curCells + len > maxCellsNow) return false;
        if (len >= 4 && bulkyCount >= 2) return false;
        return true;
      });
      const liveFit = withinBudget.filter((d) => fitsRookieBag(d.def, true));
      if (liveFit.length > 0) return pickWeightedFromEntries(liveFit);
      const liveRelaxed = withinBudget.filter((d) => fitsRookieBag(d.def, false));
      if (liveRelaxed.length > 0) return pickWeightedFromEntries(liveRelaxed);
      const cleanFit = withinBudget.filter((d) => fitsCleanBag(d.def));
      if (cleanFit.length > 0) return pickWeightedFromEntries(cleanFit);
      if (!allowFallback) return null;
      // Last-resort tiny 1x1 filler that fits into any single remaining hole in the 5x4 bag!
      const tiny = dist.filter((d) => (d.def?.shape?.length || 1) === 1);
      const tinyLive = tiny.filter((d) => fitsRookieBag(d.def, false));
      if (tinyLive.length > 0) return pickWeightedFromEntries(tinyLive);
      const tinyClean = tiny.filter((d) => fitsCleanBag(d.def));
      if (tinyClean.length > 0) return pickWeightedFromEntries(tinyClean);
      return tiny.length > 0 ? pickWeightedFromEntries(tiny) : pickWeightedFromEntries(dist);
    };

    // Always 1 well-sized item per dig; at most 1 modest double-drop per outing (total 5~6 items, NEVER 8~9!)
    const firstId = pickRookieItem(0, true);
    if (firstId) {
      const def1 = ITEMS[firstId];
      chosenIds.push(firstId);
      spawnedCounts[firstId] = (spawnedCounts[firstId] || 0) + 1;
      curCells += def1?.shape?.length || 1;
      if ((def1?.shape?.length || 1) >= 4) bulkyCount += 1;
      if (def1) curNewDefs.push(def1);
      if (def1?.isScratchCard) state.everSeenTicket = true;
      if (def1?.isMysteryBox) state.everSeenBox = true;
    }

    const totalDigsUsedSoFar = Math.max(1, getEffectiveDailyDigMax(state) - state.digsLeft);
    const alreadyHadBonusDrop = existingCount >= totalDigsUsedSoFar;
    const canBonusSecond =
      !alreadyHadBonusDrop &&
      existingCount + chosenIds.length < 6 &&
      curCells + futureDigReserve + 2 <= rookieSoftMaxCells &&
      Math.random() < 0.22;
    if (canBonusSecond) {
      const secondId = pickRookieItem(1, false);
      if (secondId) {
        const def2 = ITEMS[secondId];
        if (def2 && (def2.shape?.length || 1) <= 2) {
          chosenIds.push(secondId);
          spawnedCounts[secondId] = (spawnedCounts[secondId] || 0) + 1;
          curCells += def2.shape.length;
          curNewDefs.push(def2);
          if (def2.isScratchCard) state.everSeenTicket = true;
          if (def2.isMysteryBox) state.everSeenBox = true;
        }
      }
    }
  } else {
    const dropCount = rollDigDropCount() + (activeEv?.bonusDrops || 0);
    for (let i = 0; i < dropCount; i++) {
      const itemId = pickRandomItem();
      chosenIds.push(itemId);
      spawnedCounts[itemId] = (spawnedCounts[itemId] || 0) + 1;
      const def = ITEMS[itemId];
      if (def?.isScratchCard) state.everSeenTicket = true;
      if (def?.isMysteryBox) state.everSeenBox = true;
    }
  }

  // Rookie first-encounter protection (Review §6.1) + Implicit Event Boost Pity Guarantee:
  // Shared helper strictly selects a non-rare / non-special / non-boosted common drop to swap without adding extra count.
  const findSwappableDropIdx = (allowUncollectedCommonSite = false) =>
    chosenIds.findIndex((id) => {
      const df = ITEMS[id];
      if (!df || df.isScratchCard || df.isMysteryBox) return false;
      const isRare = df.category === 'elec' || df.rareMetal || df.rareSpecialty;
      if (isRare) return false;
      if (!allowUncollectedCommonSite && df.siteId && !state.compendiumUnlocked?.[id]) return false;
      if (activeEv?.boostWeights?.[id]) return false;
      return true;
    });

  // Implicit Event Boost Pity Guarantee (all 17 probability-boost events across Lv.1~Lv.10):
  // If player has dug >=3 times at an active boost-event site (or finishes today's digs with >=2 digs here)
  // and still hasn't hit any boosted target item at this site today, silently convert 1 common drop into a
  // weighted boosted target item (max once per site per day, never overwriting blind boxes / tickets / rares).
  const boostIds =
    activeEv?.boostWeights && typeof activeEv.boostWeights === 'object'
      ? Object.keys(activeEv.boostWeights).filter((id) => ITEMS[id] && (loc.weights?.[id] || 0) > 0)
      : [];
  if (boostIds.length > 0) {
    if (!state.eventDigProgress || typeof state.eventDigProgress !== 'object' || Array.isArray(state.eventDigProgress)) {
      state.eventDigProgress = {};
    }
    const prevProg = state.eventDigProgress[loc.id];
    const prevDigsRaw = prevProg && typeof prevProg === 'object' ? Number(prevProg.digs) : 0;
    const prevDigs = Number.isFinite(prevDigsRaw) && prevDigsRaw > 0 ? Math.floor(prevDigsRaw) : 0;
    const prog = {
      digs: prevDigs + 1,
      hit: !!(prevProg && typeof prevProg === 'object' && prevProg.hit === true),
    };
    const boostSet = new Set(boostIds);
    if (!prog.hit && chosenIds.some((id) => boostSet.has(id))) {
      prog.hit = true;
    }
    if (!prog.hit && (prog.digs >= 3 || (state.digsLeft === 0 && prog.digs >= 2))) {
      const dist = computeLocationDropDistribution(loc, {
        luckLv,
        luckPctOverride: luckPct,
        compendiumUnlocked: state.compendiumUnlocked || {},
        activeEv,
        spawnedCounts,
      });
      const boostEntries = dist.filter((d) => boostSet.has(d.itemId) && d.prob > 0);
      const totalBoostProb = boostEntries.reduce((sum, d) => sum + d.prob, 0);
      let pityItemId = boostIds[0];
      if (totalBoostProb > 0) {
        let r = Math.random() * totalBoostProb;
        for (const d of boostEntries) {
          r -= d.prob;
          if (r <= 0) {
            pityItemId = d.itemId;
            break;
          }
        }
      }
      let swapIdx = findSwappableDropIdx(false);
      if (swapIdx === -1) {
        swapIdx = findSwappableDropIdx(true);
      }
      if (swapIdx !== -1) {
        chosenIds[swapIdx] = pityItemId;
        prog.hit = true;
      } else if (state.digsLeft === 0) {
        chosenIds.push(pityItemId);
        prog.hit = true;
      }
      if (prog.hit) {
        const pDef = ITEMS[pityItemId];
        if (pDef?.isScratchCard) state.everSeenTicket = true;
        if (pDef?.isMysteryBox) state.everSeenBox = true;
      }
    }
    state.eventDigProgress[loc.id] = prog;
  }

  if (!state.everSeenTicket && ((curDay === 2 && state.digsLeft === 0) || curDay >= 3)) {
    let swapIdx = findSwappableDropIdx(false);
    if (swapIdx === -1 && curDay >= 2 && state.digsLeft === 0) {
      swapIdx = findSwappableDropIdx(true);
    }
    if (swapIdx !== -1) {
      chosenIds[swapIdx] = 'scratch_t1';
      state.everSeenTicket = true;
    } else if (curDay >= 2 && state.digsLeft === 0) {
      chosenIds.push('scratch_t1');
      state.everSeenTicket = true;
    }
  } else if (!state.everSeenBox && ((curDay === 5 && state.digsLeft <= 1) || curDay >= 6)) {
    let swapIdx = findSwappableDropIdx(false);
    if (swapIdx === -1 && curDay >= 5 && state.digsLeft === 0) {
      swapIdx = findSwappableDropIdx(true);
    }
    const guaranteedBoxId = loc.reqLevel >= 6 ? 'mystery_t2' : 'mystery_t1';
    if (swapIdx !== -1) {
      chosenIds[swapIdx] = guaranteedBoxId;
      state.everSeenBox = true;
    } else if (curDay >= 5 && state.digsLeft === 0) {
      chosenIds.push(guaranteedBoxId);
      state.everSeenBox = true;
    }
  }

  const spawned = [];
  let bestPage = state.groundPage || 0;
  let bestScore = -1;

  for (const itemId of chosenIds) {
    const def = ITEMS[itemId];
    const spot = findGroundPlacementAutoPage(state, def, state.groundPage || 0);
    const inst = {
      uid: nextUid(),
      itemId,
      page: spot.page,
      x: spot.x,
      y: spot.y,
      shape: spot.shape,
      rotation: spot.rotation,
      count: 1,
    };
    state.groundItems.push(inst);
    spawned.push(inst);
    const isRareDrop = !!(
      def &&
      (def.category === 'elec' || def.rareMetal || def.rareSpecialty || def.isMysteryBox || def.isScratchCard)
    );
    const score = (isRareDrop ? 10000 : 0) + (def?.basePrice || 0);
    if (score >= bestScore) {
      bestScore = score;
      bestPage = spot.page;
    }
  }

  // Always focus camera on the page where the rarest / highest-value drop landed so jackpots are NEVER hidden off-page!
  state.groundPage = bestPage;
  return { spawned };
}

export function pushUnitToHomeStorage(state, itemId, countToAdd, awardNewCompXp = true) {
  const cap = getWarehouseCapacity(state);
  const def = ITEMS[itemId];
  if (!def) return;
  if (isCompendiumCollectible(def)) {
    const wasNew = !state.compendiumUnlocked[itemId];
    state.compendiumUnlocked[itemId] = true;
    if (wasNew && awardNewCompXp) {
      awardXp(state, 12);
      evaluateHonors(state, false);
    }
  }
  let rem = countToAdd;

  if (def.homeStackMax > 1) {
    for (const slot of state.warehouse) {
      if (rem <= 0) break;
      if (slot.itemId === itemId && slot.count < def.homeStackMax && !hasStartedScratchState(slot)) {
        const add = Math.min(rem, def.homeStackMax - slot.count);
        slot.count += add;
        rem -= add;
      }
    }
  }

  while (rem > 0) {
    const chunk = Math.min(rem, def.homeStackMax);
    rem -= chunk;
    const newSlot = { uid: nextUid(), itemId, count: chunk };
    if (state.warehouse.length < cap) {
      state.warehouse.push(newSlot);
    } else {
      let mergedOverflow = false;
      if (def.homeStackMax > 1) {
        for (const ov of state.overflowQueue) {
          if (ov.itemId === itemId && ov.count < def.homeStackMax && !hasStartedScratchState(ov)) {
            const add = Math.min(newSlot.count, def.homeStackMax - ov.count);
            ov.count += add;
            newSlot.count -= add;
            if (newSlot.count <= 0) {
              mergedOverflow = true;
              break;
            }
          }
        }
      }
      if (!mergedOverflow && newSlot.count > 0) {
        state.overflowQueue.push(newSlot);
      }
    }
  }
}

export function analyzeOutingReturnCheck(state) {
  const digsLeft = state.digsLeft || 0;
  const curItems = Array.isArray(state.groundItems) ? state.groundItems : [];
  const bItems = Array.isArray(state.bagItems) ? state.bagItems : [];
  const cont = getCurrentContainer(state);

  const siteEntries = [{ siteId: state.currentSiteId, items: curItems, isCurrent: true }];
  if (state.siteGrounds && typeof state.siteGrounds === 'object') {
    for (const [sId, sg] of Object.entries(state.siteGrounds)) {
      if (sId === state.currentSiteId) continue;
      siteEntries.push({
        siteId: sId,
        items: Array.isArray(sg?.items) ? sg.items : [],
        isCurrent: false,
      });
    }
  }

  let totalGroundCount = 0;
  const packableCandidates = [];
  let uncollectedCount = 0;
  let specialCount = 0;
  let betterValueCount = 0;

  const bagItemIds = new Set(bItems.map((b) => b.itemId));
  let minBagDensity = Infinity;
  for (const b of bItems) {
    const bDef = ITEMS[b.itemId];
    if (!bDef || bDef.isScratchCard || bDef.isMysteryBox) continue;
    if (isCompendiumCollectible(bDef) && !state.compendiumUnlocked?.[b.itemId]) continue;
    const cells = Math.max(1, b.shape?.length || bDef.shape?.length || 1);
    const density = (bDef.basePrice || 0) / cells;
    if (density < minBagDensity) minBagDensity = density;
  }

  const countedUncollectedIds = new Set();
  const otherSiteSummaryMap = new Map();
  const ensureOtherSite = (sId) => {
    if (!otherSiteSummaryMap.has(sId)) {
      const loc = LOCATIONS.find((l) => l.id === sId);
      otherSiteSummaryMap.set(sId, {
        siteId: sId,
        siteName: loc ? loc.name : sId,
        itemCount: 0,
        valuableCount: 0,
      });
    }
    return otherSiteSummaryMap.get(sId);
  };

  let currentSiteActionable = false;

  for (const entry of siteEntries) {
    for (const g of entry.items) {
      const def = ITEMS[g.itemId];
      if (!def) continue;
      totalGroundCount += 1;
      let isActionable = false;

      if (findFirstFreePlacement(bItems, cont.cols, cont.rows, def) !== null) {
        packableCandidates.push({ def, cells: Math.max(1, def.shape?.length || 1) });
        isActionable = true;
      }
      if (
        isCompendiumCollectible(def) &&
        !state.compendiumUnlocked?.[g.itemId] &&
        !bagItemIds.has(g.itemId) &&
        !countedUncollectedIds.has(g.itemId)
      ) {
        countedUncollectedIds.add(g.itemId);
        uncollectedCount += 1;
        isActionable = true;
      }
      if (def.isScratchCard || def.isMysteryBox) {
        specialCount += 1;
        isActionable = true;
      } else if (Number.isFinite(minBagDensity)) {
        const gCells = Math.max(1, g.shape?.length || def.shape?.length || 1);
        const gDensity = (def.basePrice || 0) / gCells;
        if (gDensity >= Math.max(minBagDensity * 1.25, minBagDensity + 0.5)) {
          betterValueCount += 1;
        }
      }

      if (entry.isCurrent && isActionable) {
        currentSiteActionable = true;
      } else if (!entry.isCurrent) {
        const os = ensureOtherSite(entry.siteId);
        os.itemCount += 1;
        if (isActionable) os.valuableCount += 1;
      }
    }
  }

  // Compute true simultaneous additional-fit capacity (smallest-first greedy pack on a copy of current bag)
  // so 8 small items on ground vs 4 remaining empty cells NEVER falsely claims "还可装入 8 件"!
  const simBag = [...bItems];
  let packableCount = 0;
  const sortedCandidates = [...packableCandidates].sort((a, b) => a.cells - b.cells);
  for (const cand of sortedCandidates) {
    const spot = findFirstFreePlacement(simBag, cont.cols, cont.rows, cand.def);
    if (spot) {
      simBag.push({ x: spot.x, y: spot.y, shape: spot.shape });
      packableCount += 1;
    }
  }

  const otherSitesWithAlerts = [...otherSiteSummaryMap.values()].filter((os) => os.valuableCount > 0);
  const primaryOtherSite = otherSitesWithAlerts[0] || null;

  const shouldConfirm =
    digsLeft > 0 ||
    packableCount > 0 ||
    uncollectedCount > 0 ||
    specialCount > 0;

  return {
    shouldConfirm,
    digsLeft,
    groundCount: totalGroundCount,
    currentSiteActionable: digsLeft > 0 || currentSiteActionable,
    otherSitesWithAlerts,
    primaryOtherSiteId: primaryOtherSite ? primaryOtherSite.siteId : null,
    primaryOtherSiteName: primaryOtherSite ? primaryOtherSite.siteName : null,
    packableCount,
    uncollectedCount,
    specialCount,
    highValueLeftCount: specialCount,
  };
}

export function settleReturnHome(state) {
  if (!state.stats) state.stats = createDefaultStats();
  const cont = getCurrentContainer(state);
  const maxBagCells = cont.cols * cont.rows;
  let packedCells = 0;
  let packedCount = 0;

  for (const bagIt of state.bagItems) {
    const cnt = bagIt.count || 1;
    packedCount += cnt;
    packedCells += Array.isArray(bagIt.shape) ? bagIt.shape.length : 1;
    const def = ITEMS[bagIt.itemId];
    if (def?.fakeProp) {
      state.stats.fakePropsLooted = (state.stats.fakePropsLooted || 0) + cnt;
    }
    if (def?.siteId === 'villa') {
      state.stats.lootedVillaEver = true;
    }
    pushUnitToHomeStorage(state, bagIt.itemId, cnt, true);
  }

  if (packedCount > 0) {
    state.stats.totalItemsLooted = (state.stats.totalItemsLooted || 0) + packedCount;
  }

  if (packedCells >= maxBagCells && maxBagCells > 0) {
    state.stats.fullBagTrips = (state.stats.fullBagTrips || 0) + 1;
  }

  if (packedCells > 0) {
    awardXp(state, Math.max(1, Math.round(packedCells * 0.5)));
  }
  evaluateHonors(state, false);

  state.bagItems = [];
  state.groundItems = [];
  state.siteGrounds = {};
  state.groundPage = 0;
  state.groundPageCount = 1;
  state.phase = 'evening';
  state.screen = 'home';
  state.buyerVisitedToday = false;
  ensureCourtyardCats(state, {
    buyerHere: false,
    overflowCompact: Array.isArray(state.overflowQueue) && state.overflowQueue.length > 0,
    forceRefresh: true,
  });
}

function hasStartedScratchState(slot) {
  return !!(slot && (slot.activeTicket || (Array.isArray(slot.scratchStrokes) && slot.scratchStrokes.length > 0)));
}

// Pure intra-zone stack compaction ONLY — NEVER auto-pulls items from overflowQueue into warehouse!
export function compactStorageStacks(state) {
  const mergeList = (list) => {
    if (!Array.isArray(list) || list.length <= 1) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const def = ITEMS[a?.itemId];
      if (!def || def.homeStackMax <= 1 || hasStartedScratchState(a)) continue;
      for (let j = list.length - 1; j > i; j--) {
        const b = list[j];
        if (b.itemId !== a.itemId || hasStartedScratchState(b)) continue;
        const space = def.homeStackMax - a.count;
        if (space <= 0) break;
        const move = Math.min(space, b.count);
        a.count += move;
        b.count -= move;
        if (b.count <= 0) {
          list.splice(j, 1);
        }
      }
    }
  };
  mergeList(state.warehouse);
  mergeList(state.overflowQueue);
}

export function hasWarehouseSpaceForOverflow(state) {
  if (!Array.isArray(state.overflowQueue) || state.overflowQueue.length === 0) return false;
  const cap = getWarehouseCapacity(state);
  if (state.warehouse.length < cap) return true;
  for (const ov of state.overflowQueue) {
    const def = ITEMS[ov?.itemId];
    if (!def || def.homeStackMax <= 1 || hasStartedScratchState(ov)) continue;
    if (
      state.warehouse.some(
        (sl) => sl.itemId === ov.itemId && sl.count < def.homeStackMax && !hasStartedScratchState(sl)
      )
    ) {
      return true;
    }
  }
  return false;
}

export function moveOverflowSlotToWarehouse(state, ovUid) {
  const idx = state.overflowQueue.findIndex((o) => o.uid === ovUid);
  if (idx === -1) return { moved: false, full: false };
  const ov = state.overflowQueue[idx];
  const def = ITEMS[ov?.itemId];
  if (!def) return { moved: false, full: false };

  let movedAny = false;
  if (def.homeStackMax > 1 && !hasStartedScratchState(ov)) {
    for (const slot of state.warehouse) {
      if (slot.itemId === ov.itemId && slot.count < def.homeStackMax && !hasStartedScratchState(slot)) {
        const add = Math.min(ov.count, def.homeStackMax - slot.count);
        slot.count += add;
        ov.count -= add;
        movedAny = true;
        if (ov.count <= 0) break;
      }
    }
  }
  if (ov.count <= 0) {
    state.overflowQueue.splice(idx, 1);
    return { moved: true, full: true };
  }
  if (state.warehouse.length < getWarehouseCapacity(state)) {
    state.overflowQueue.splice(idx, 1);
    state.warehouse.push(ov);
    return { moved: true, full: true };
  }
  return { moved: movedAny, full: false };
}

export function drainOverflowIntoWarehouse(state) {
  const cap = getWarehouseCapacity(state);
  for (let i = state.overflowQueue.length - 1; i >= 0; i--) {
    const ov = state.overflowQueue[i];
    const def = ITEMS[ov.itemId];
    if (def && def.homeStackMax > 1 && !hasStartedScratchState(ov)) {
      for (const slot of state.warehouse) {
        if (slot.itemId === ov.itemId && slot.count < def.homeStackMax && !hasStartedScratchState(slot)) {
          const add = Math.min(ov.count, def.homeStackMax - slot.count);
          slot.count += add;
          ov.count -= add;
          if (ov.count <= 0) break;
        }
      }
      if (ov.count <= 0) {
        state.overflowQueue.splice(i, 1);
      }
    }
  }
  while (state.overflowQueue.length > 0 && state.warehouse.length < cap) {
    const nextIt = state.overflowQueue.shift();
    state.warehouse.push(nextIt);
  }
}

// Pick weighted from candidate itemIds with 5.5x boost for uncollected blind-box compendium entries!
function pickBlindBoxItem(poolIds, compendiumUnlocked = {}) {
  const weighted = poolIds.map((id) => ({
    id,
    w: compendiumUnlocked[id] ? 1.0 : 5.5,
  }));
  const sum = weighted.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * sum;
  for (const e of weighted) {
    r -= e.w;
    if (r <= 0) return e.id;
  }
  return weighted[0].id;
}

export const MYSTERY_BOX_POOLS = {
  1: {
    dudBrickProb: 0.45,
    dudCut: 0.48,
    midCut: 0.86,
    jackCut: 0.975,
    midIds: ['bb_shrug_garlic', 'bb_chill_banana', 'bb_sleep_cabbage', 'bb_pinkbow_roach', 'bb_pine_pillow'],
    jackIds: ['bb_pork_trotter', 'bb_sax_cactus'],
    superIds: ['bb_flip_fish'],
    superPity: 22,
    bonusScratchId: null,
    bonusProb: 0,
  },
  2: {
    dudBrickProb: 0.60,
    dudCut: 0.48,
    midCut: 0.87,
    jackCut: 0.985,
    midIds: ['bb_enter_pillow', 'bb_sweat_pear', 'bb_cry_mug', 'bb_giant_spoon'],
    jackIds: ['bb_giant_nail', 'bb_ox_horse'],
    superIds: ['bb_gold_crab'],
    superPity: 24,
    bonusScratchId: 'scratch_t2',
    bonusProb: 0.30,
  },
  3: {
    dudBrickProb: 0.55,
    dudCut: 0.50,
    midCut: 0.935,
    jackCut: 0.985,
    midIds: ['bb_giant_nail', 'bb_ox_horse'],
    jackIds: ['bb_gold_crab'],
    superIds: ['bb_golden_poop'],
    superPity: 25,
    bonusScratchId: 'scratch_t3',
    bonusProb: 0.30,
  },
};

export const LUCK_BOX_JACKPOT_MULT = [1.0, 1.1, 1.22, 1.34, 1.46, 1.6];

export function getLuckBlindBoxMult(luckLv = 1) {
  const idx = Math.max(0, Math.min(LUCK_BOX_JACKPOT_MULT.length - 1, (luckLv || 1) - 1));
  return LUCK_BOX_JACKPOT_MULT[idx];
}

export function getBlindBoxLayerProbs(mysteryTier = 1, luckLv = 1) {
  const cfg = MYSTERY_BOX_POOLS[mysteryTier] || MYSTERY_BOX_POOLS[1];
  const mult = getLuckBlindBoxMult(luckLv);
  const baseMid = cfg.midCut - cfg.dudCut;
  const baseJack = (cfg.jackCut ?? 1) - cfg.midCut;
  const baseSuper = Math.max(0, 1 - (cfg.jackCut ?? 1));
  const jack = baseJack * mult;
  const sup = baseSuper * mult;
  const added = jack - baseJack + (sup - baseSuper);
  const dud = Math.max(0.25, cfg.dudCut - added);
  const mid = Math.max(0, 1 - dud - jack - sup);
  return { dud, mid, jack, sup, mult };
}

// 4-Layer High-Excitement Blind-Box Unboxing:
// 1) Independent one-time first-collect pity for rare super-jackpot treasures (22/24/25 boxes, never repeats once unlocked)
// 2) First-ever blind-box anti-dud protection + 3-consecutive-dud protection (4th box guaranteed non-dud!)
// 3) 6-box dry-streak compendium protection for mid & regular jackpot items (never hands out early super-jackpot!)
// 4) Upgrading 淘货眼力 (Lv.1..Lv.6) boosts jackpot & super odds (1.00x -> 1.60x), drawing cleanly from the dud tier!
export function rollMysteryBoxOutcome(
  mysteryTier = 1,
  compendiumUnlocked = {},
  tierDryStreak = 0,
  tierSuperStreak = 0,
  luckLv = 1,
  { forceFirstCollectible = false, forceNonDud = false } = {}
) {
  const cfg = MYSTERY_BOX_POOLS[mysteryTier] || MYSTERY_BOX_POOLS[1];
  const probs = getBlindBoxLayerProbs(mysteryTier, luckLv);

  // Independent one-time first-collect pity for the tier's hidden super-jackpot treasure
  // (after superPity - 1 consecutive non-super openings, the superPity-th box is guaranteed!)
  const superPool = Array.isArray(cfg.superIds) ? cfg.superIds : [];
  if (cfg.superPity > 0 && tierSuperStreak >= cfg.superPity - 1 && superPool.length > 0) {
    const missSuper = superPool.filter((id) => !compendiumUnlocked?.[id]);
    if (missSuper.length > 0) {
      return {
        tier: 'super',
        itemId: missSuper[Math.floor(Math.random() * missSuper.length)],
        bonusScratchId: null,
        pityTriggered: true,
      };
    }
  }

  // First-ever blind box opened by the player always yields a real collectible (never a dud foam brick / empty box!)
  if (forceFirstCollectible && Array.isArray(cfg.midIds) && cfg.midIds.length > 0) {
    return {
      tier: 'mid',
      itemId: pickBlindBoxItem(cfg.midIds, compendiumUnlocked),
      bonusScratchId: cfg.bonusScratchId && Math.random() < cfg.bonusProb ? cfg.bonusScratchId : null,
      pityTriggered: true,
    };
  }

  // Same-tier 6-box bad-luck protection for normal & regular jackpot collectibles (excludes hidden super tier)
  if (tierDryStreak >= 6) {
    const missMid = cfg.midIds.filter((id) => !compendiumUnlocked?.[id]);
    const missJack = cfg.jackIds.filter((id) => !compendiumUnlocked?.[id]);
    if (missMid.length > 0 || missJack.length > 0) {
      const pickJack =
        missMid.length === 0
          ? true
          : missJack.length === 0
          ? false
          : Math.random() < probs.jack / Math.max(1e-6, probs.mid + probs.jack);
      if (pickJack) {
        return {
          tier: 'jackpot',
          itemId: missJack[Math.floor(Math.random() * missJack.length)],
          bonusScratchId: null,
          pityTriggered: true,
        };
      }
      return {
        tier: 'mid',
        itemId: missMid[Math.floor(Math.random() * missMid.length)],
        bonusScratchId: cfg.bonusScratchId && Math.random() < cfg.bonusProb ? cfg.bonusScratchId : null,
        pityTriggered: true,
      };
    }
  }

  // If 3 consecutive boxes were duds, force the 4th roll strictly onto the non-dud range [probs.dud, 1.0)
  const r = forceNonDud ? probs.dud + Math.random() * Math.max(1e-6, 1 - probs.dud) : Math.random();
  if (!forceNonDud && r < probs.dud) {
    return {
      tier: 'dud',
      itemId: Math.random() < cfg.dudBrickProb ? 'foam_dud' : 'bb_nested_box',
      bonusScratchId: null,
      pityTriggered: false,
    };
  }
  if (r < probs.dud + probs.mid) {
    return {
      tier: 'mid',
      itemId: pickBlindBoxItem(cfg.midIds, compendiumUnlocked),
      bonusScratchId: cfg.bonusScratchId && Math.random() < cfg.bonusProb ? cfg.bonusScratchId : null,
      pityTriggered: !!forceNonDud,
    };
  }
  if (r < probs.dud + probs.mid + probs.jack || superPool.length === 0) {
    return {
      tier: 'jackpot',
      itemId: pickBlindBoxItem(cfg.jackIds, compendiumUnlocked),
      bonusScratchId: null,
      pityTriggered: !!forceNonDud,
    };
  }
  return {
    tier: 'super',
    itemId: pickBlindBoxItem(superPool, compendiumUnlocked),
    bonusScratchId: null,
    pityTriggered: !!forceNonDud,
  };
}

// 3 Nostalgic Street "撕撕乐" Direct-Reveal Ticket Generators (~42%-45% Controlled Win Rate & Stage-Matched EV!)
// Supports optional starterSmallWin (first-ever ticket positive onboarding) & guaranteedWin (after 3 consecutive blanks).
export function generateScratchCardTicket(
  scratchTier = 1,
  { guaranteedWin = false, starterSmallWin = false } = {}
) {
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Tier 1 (Style A): 《好运刮刮刮》 — Single Window Direct Red Ink Stamp (Win rate 45%, Empty 55%, EV ≈ ¥2.28)
  if (scratchTier === 1) {
    const r = starterSmallWin
      ? 0.55 + Math.random() * 0.36 // ¥2 (67%) or ¥5 (33%) starter win
      : guaranteedWin
      ? 0.55 + Math.random() * 0.45
      : Math.random();
    let stamp;
    if (!starterSmallWin && !guaranteedWin && r < 0.55) {
      stamp = { isWin: false, isJackpot: false, stampTop: '再接再厉', stampMain: '谢谢惠顾', winAmount: 0 };
    } else if (r < 0.79) {
      stamp = { isWin: true, isJackpot: false, stampTop: '★ 恭喜刮中 ★', stampMain: '得 2 元', winAmount: 2.0 };
    } else if (r < 0.91) {
      stamp = { isWin: true, isJackpot: false, stampTop: '★ 恭喜刮中 ★', stampMain: '得 5 元', winAmount: 5.0 };
    } else if (r < 0.97) {
      stamp = { isWin: true, isJackpot: true, stampTop: '★ 好手气 ★', stampMain: '得 10 元', winAmount: 10.0 };
    } else {
      stamp = { isWin: true, isJackpot: true, stampTop: '★ 超级惊喜 ★', stampMain: '得 20 元', winAmount: 20.0 };
    }
    return {
      tier: 1,
      style: 'single_stamp',
      theme: 't1',
      title: '★ 好 运 刮 刮 刮 ★',
      ruleText: '刮开红章 · 见额即得',
      zoneCount: 1,
      stamp,
      totalPrize: stamp.winAmount,
      isJackpot: stamp.isJackpot,
    };
  }

  // Tier 2 (Style B): 《幸运三连号》 — 3 Chances / 3 Number Triplets (Win rate 43%, Empty 57%, EV ≈ ¥5.30)
  if (scratchTier === 2) {
    const digitsPool = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const makeMissRow = () => {
      const picked = shuffle(digitsPool).slice(0, 3);
      return {
        kind: 'miss',
        isWin: false,
        digits: picked,
        matchMask: [false, false, false],
        tagText: '谢谢',
        winAmount: 0,
      };
    };
    const makePairRow = (amt) => {
      const [dMain, dOther] = shuffle(digitsPool).slice(0, 2);
      const oddIdx = Math.floor(Math.random() * 3);
      const digits = [0, 1, 2].map((idx) => (idx === oddIdx ? dOther : dMain));
      const matchMask = [0, 1, 2].map((idx) => idx !== oddIdx);
      return {
        kind: 'pair',
        isWin: true,
        digits,
        matchMask,
        tagText: `双同号·得 ${amt} 元`,
        winAmount: amt,
      };
    };
    const makeTripletRow = (amt, poolOverride = null) => {
      // Non-overlapping digit sets so every triplet number corresponds unambiguously to its prize tier!
      const luckySet =
        poolOverride || (amt >= 40 ? ['9'] : amt >= 35 ? ['6', '8'] : ['2', '3', '4', '5', '7']);
      const d = luckySet[Math.floor(Math.random() * luckySet.length)];
      return {
        kind: 'triplet',
        isWin: true,
        digits: [d, d, d],
        matchMask: [true, true, true],
        tagText: `${amt >= 35 ? '吉号三连' : '三连号'}·得 ${amt} 元`,
        winAmount: amt,
      };
    };

    const r = starterSmallWin
      ? 0.57 + Math.random() * 0.29 // ¥5 or ¥10 pair starter win
      : guaranteedWin
      ? 0.57 + Math.random() * 0.43
      : Math.random();
    let rows;
    if (!starterSmallWin && !guaranteedWin && r < 0.57) {
      rows = [makeMissRow(), makeMissRow(), makeMissRow()];
    } else if (r < 0.77) {
      rows = shuffle([makePairRow(5), makeMissRow(), makeMissRow()]);
    } else if (r < 0.86) {
      rows = shuffle([makePairRow(10), makeMissRow(), makeMissRow()]);
    } else if (r < 0.90) {
      rows = shuffle([makePairRow(5), makePairRow(5), makeMissRow()]);
    } else if (r < 0.96) {
      rows = shuffle([makeTripletRow(25), makeMissRow(), makeMissRow()]);
    } else if (r < 0.99) {
      rows = shuffle([makeTripletRow(35), makeMissRow(), makeMissRow()]);
    } else {
      rows = shuffle([makeTripletRow(40), makePairRow(5), makeMissRow()]);
    }

    const totalPrize = +rows.reduce((s, row) => s + row.winAmount, 0).toFixed(1);
    return {
      tier: 2,
      style: 'triple_numbers',
      theme: 't2',
      title: '幸运三连号',
      ruleText: '每行 3 同号大惊喜 · 2 同号小惊喜',
      zoneCount: 3,
      rows,
      totalPrize,
      isJackpot: totalPrize >= 25,
    };
  }

  // Tier 3 (Style C): 《开心六格刮》 — 6 Perforated Direct-Amount Windows (Win rate 42%, Empty 58%, EV ≈ ¥13.38)
  const makeMissCell = () => ({
    isWin: false,
    isBig: false,
    mainText: '谢谢',
    subText: '',
    winAmount: 0,
  });
  const makeWinCell = (amt) => ({
    isWin: true,
    isBig: amt >= 30,
    mainText: `得 ${amt} 元`,
    subText: amt >= 60 ? '超级惊喜' : amt >= 30 ? '好手气' : '小惊喜',
    winAmount: amt,
  });

  const r = starterSmallWin
    ? 0.58 + Math.random() * 0.17 // ¥15 starter win
    : guaranteedWin
    ? 0.58 + Math.random() * 0.42
    : Math.random();
  let rawCells;
  if (!starterSmallWin && !guaranteedWin && r < 0.58) {
    rawCells = [makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else if (r < 0.75) {
    rawCells = [makeWinCell(15), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else if (r < 0.83) {
    rawCells = [makeWinCell(15), makeWinCell(15), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else if (r < 0.89) {
    rawCells = [makeWinCell(30), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else if (r < 0.94) {
    rawCells = [makeWinCell(30), makeWinCell(15), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else if (r < 0.975) {
    rawCells = [makeWinCell(60), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else if (r < 0.993) {
    rawCells = [makeWinCell(60), makeWinCell(20), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  } else {
    rawCells = [makeWinCell(100), makeWinCell(20), makeMissCell(), makeMissCell(), makeMissCell(), makeMissCell()];
  }

  const cells = shuffle(rawCells);
  const totalPrize = +cells.reduce((s, c) => s + c.winAmount, 0).toFixed(1);
  return {
    tier: 3,
    style: 'six_grid',
    theme: 't3',
    title: '★ 开 心 六 格 刮 ★',
    ruleText: '刮开六格 · 金额累计',
    zoneCount: 6,
    cells,
    totalPrize,
    isJackpot: totalPrize >= 30,
  };
}

// Pure preview roller (reads pity state without mutating it, so closing an untouched ticket modal
// NEVER burns the first-ticket guarantee / 3-dry-streak pity and NEVER allows open-close streak farming!).
export function rollScratchCardTicketForState(state, scratchTier = 1) {
  const prevRaw = Number(state?.scratchDryStreak);
  const prevDry = Number.isFinite(prevRaw) && prevRaw > 0 ? Math.floor(prevRaw) : 0;
  if (state && !state.everScratched) {
    return generateScratchCardTicket(scratchTier, { starterSmallWin: true });
  }
  if (prevDry >= 3) {
    return generateScratchCardTicket(scratchTier, { guaranteedWin: true });
  }
  return generateScratchCardTicket(scratchTier);
}

// Idempotent one-time commit called when the player's finger actually touches the foil (or finalizes reveal).
export function commitScratchCardOutcomeToState(state, ticket) {
  if (!state || !ticket || ticket.pityCommitted) return false;
  ticket.pityCommitted = true;
  const prevRaw = Number(state.scratchDryStreak);
  const prevDry = Number.isFinite(prevRaw) && prevRaw > 0 ? Math.floor(prevRaw) : 0;
  state.everScratched = true;
  state.scratchDryStreak = ticket.totalPrize > 0 ? 0 : prevDry + 1;
  return true;
}

// Convenience single-step issuer for headless simulations & tests.
export function issueScratchCardTicketForState(state, scratchTier = 1) {
  const ticket = rollScratchCardTicketForState(state, scratchTier);
  commitScratchCardOutcomeToState(state, ticket);
  return ticket;
}

export function advanceToNextDay(state, { forceDiscardOverflow = false } = {}) {
  // Underlying engine safety invariant: NEVER silently wipe pending overflow items across day boundary!
  if (Array.isArray(state.overflowQueue) && state.overflowQueue.length > 0 && !forceDiscardOverflow) {
    return { ok: false, reason: 'overflow_not_cleared' };
  }

  if (state.buyerVisitedToday || state.day >= state.nextBuyerDay) {
    const gap = Math.random() < 0.6 ? 2 : 3;
    state.nextBuyerDay = state.day + gap;
  }
  preserveUnclaimedCourtyardGifts(state);
  state.day += 1;
  state.phase = 'morning';
  state.screen = 'home';
  state.buyerVisitedToday = state.day >= state.nextBuyerDay;
  state.lastBuyerHandledDay = 0;
  state.overflowQueue = [];
  state.trashBin = [];
  state.bagItems = [];
  state.groundItems = [];
  state.siteGrounds = {};
  state.groundPage = 0;
  state.groundPageCount = 1;

  state.activeDailyDigMax = PASSIVE_UPGRADES.digs.values[state.upgrades.digs - 1];
  state.activeDailyLuckBonus = PASSIVE_UPGRADES.luck.values[state.upgrades.luck - 1];
  state.digsLeft = state.activeDailyDigMax;

  // Advance market high-price rotation queue ONLY on actual buyer visit days so high-price pity NEVER wastes on non-buyer days!
  if (state.buyerVisitedToday) {
    state.visitSoldTenths = 0;
    state.visitHighGainTenths = 0;
    const { market, pity } = rollDailyMarket(state.pity, {
      playerLevel: state.level || 1,
      warehouse: state.warehouse,
      preferWarehouseHigh: !state.firstBuyerVisited,
    });
    state.market = market;
    state.pity = pity;
    state.firstBuyerVisited = true;
  }

  if (!state.seenEventIds || typeof state.seenEventIds !== 'object') state.seenEventIds = {};
  ensureCatState(state);
  const nextGap = (typeof state.daysSinceLastEvent === 'number' ? state.daysSinceLastEvent : 1) + 1;
  const evRoll = rollDailyLocationEvents(
    state.day,
    state.level || 1,
    nextGap,
    false,
    state.seenEventIds,
    state.eventsSinceT3 || 0
  );
  state.dailyEvents = evRoll.dailyEvents;
  state.eventDigProgress = {};
  state.daysSinceLastEvent = evRoll.daysSinceLastEvent;
  state.eventsSinceT3 = evRoll.eventsSinceT3;
  for (const ev of Object.values(state.dailyEvents)) {
    if (ev?.id) state.seenEventIds[ev.id] = true;
  }
  ensureCourtyardCats(state, {
    buyerHere: !!state.buyerVisitedToday,
    overflowCompact: false,
    forceRefresh: true,
  });
  return { ok: true };
}
