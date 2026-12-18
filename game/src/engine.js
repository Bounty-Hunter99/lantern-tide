// Lantern Tide — pure duel engine. No DOM here: the same module runs in
// the browser and in the headless balance simulator (tools/sim.mjs).
import { CARDS, SUITS, HARBORS, STARTER_DECK, UNLOCK_POOL, RELICS } from "./cards.js";

export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const energyForTurn = (turn) => Math.min(6, 3 + Math.floor((turn - 1) / 2));
export const counterBonus = (attackerSuit, defenderSuit) =>
  SUITS[attackerSuit] && SUITS[attackerSuit].beats === defenderSuit ? 2 : 0;

function log(state, msg) { state.log.unshift(msg); state.log = state.log.slice(0, 6); }

export function newCampaign(seed = 7) {
  return {
    seed, harbor: 0, cleared: [], deck: [...STARTER_DECK],
    playerHp: 30, playerMaxHp: 30, relics: ["everlit"],
    stats: { chains: 0, damage: 0, duelsWon: 0, turns: 0 },
    screen: "duel", duel: null, rewardChoices: null,
  };
}

export function startDuel(campaign, harborIdx, rng) {
  const h = HARBORS[harborIdx];
  const deck = shuffle(campaign.deck, rng);
  const state = {
    harbor: harborIdx, turn: 1, tide: campaign.relics.includes("tideglass") ? "High" : "Low",
    tideFlipIn: 3,
    player: { hp: campaign.playerHp, maxHp: campaign.playerMaxHp, shield: 0 },
    rival: { hp: h.hp, maxHp: h.hp, shield: 0, suit: h.suit, name: h.rival },
    energy: energyForTurn(1), energyMax: energyForTurn(1), charge: 0,
    hand: [], deck, discard: [], exhausted: [], squalls: [],
    chain: { lantern: false, tide: false, storm: false, complete: false, spent: false, count: 0 },
    playedThisTurn: [], discountNext: 0, freeSuit: null, discountSuit: null,
    gullDiscountUsed: false, stormJarArmed: false, bellUsed: false,
    intent: null, intentIdx: 0, stunned: false, weaken: 0, negateConditional: false,
    over: null, log: [], lastEvent: "", cardsPlayedThisTurn: 0,
  };
  drawCards(campaign, state, 5 + (campaign.relics.includes("compass") ? 1 : 0), rng);
  state.intent = nextIntent(state);
  log(state, `${h.rival}: “${h.taunt}”`);
  campaign.duel = state; campaign.screen = "duel";
  return state;
}

export function drawCards(campaign, state, n, rng) {
  for (let i = 0; i < n; i++) {
    if (state.hand.length >= 7) return;
    if (!state.deck.length) {
      if (!state.discard.length) return;
      state.deck = shuffle(state.discard, rng); state.discard = [];
      state.player.hp -= 1; // fatigue: reshuffle costs 1 Vitality, anti-stall
      log(state, "Deck reshuffled — fatigue −1 Vitality");
    }
    state.hand.push(state.deck.pop());
  }
}

function nextIntent(state) {
  const h = HARBORS[state.harbor];
  const base = h.pattern[state.intentIdx % h.pattern.length];
  state.intentIdx++;
  const it = { ...base }; if (it.kind === "strike" || it.kind === "chain") it.amount += Math.floor((state.turn - 1) / 3); return it;
}

export function intentText(intent) {
  if (!intent) return "—";
  const cond = intent.condition ? ` if Tide is ${intent.condition}` : "";
  switch (intent.kind) {
    case "strike": return `Will strike for ${intent.amount}${intent.bonus ? ` (+${intent.bonus} if Tide is ${intent.condition})` : ""} next turn`;
    case "summon": return `Summons a Squall${cond}`;
    case "shift": return "Will shift the Tide next turn";
    case "shield": return `Will gain ${intent.amount} Veiled Light`;
    case "charge": return "Charging up — a heavy strike is coming";
    case "extinguish": return `Extinguish — you lose ${intent.amount} Lantern Charge`;
    case "heal": return `Heals ${intent.amount}${cond}`;
    case "chain": return `Completes a rival chain: strike ${intent.amount}`;
    default: return intent.kind;
  }
}

export function cardCost(campaign, state, cardId) {
  const c = CARDS[cardId];
  let cost = c.cost;
  if (state.freeSuit === c.suit) cost = 0;
  if (state.discountSuit === c.suit) cost -= 1;
  if (c.suit === "gull" && campaign.relics.includes("gullfeather") && !state.gullDiscountUsed) cost -= 1;
  cost -= state.discountNext;
  return Math.max(0, cost);
}

function damageRival(campaign, state, amount, suit, label) {
  let dmg = amount;
  const counter = counterBonus(suit, state.rival.suit);
  if (counter && amount > 0) { dmg += counter; log(state, `Counter! +${counter} (${SUITS[suit].name} beats ${SUITS[state.rival.suit].name})`); }
  if (suit === "tide" && state.tide === "High" && amount > 0) dmg += 1;
  if (suit === "lantern" && state.tide === "Low" && amount > 0) dmg += 1;
  if (state.chain.complete && amount > 0) dmg += 2;
  if (suit === "storm" && state.stormJarArmed && amount > 0) { dmg += 2; state.stormJarArmed = false; log(state, "Storm Jar +2"); }
  const absorbed = Math.min(state.rival.shield, dmg);
  state.rival.shield -= absorbed; state.rival.hp -= (dmg - absorbed);
  campaign.stats.damage += dmg;
  state.lastEvent = `${label} hits ${state.rival.name} for ${dmg}`;
  log(state, state.lastEvent);
  return dmg;
}

function damageSquall(state, idx, amount, suit, label) {
  const sq = state.squalls[idx]; if (!sq) return 0;
  let dmg = amount + counterBonus(suit, "storm");
  if (state.chain.complete && amount > 0) dmg += 2;
  sq.hp -= dmg;
  state.lastEvent = `${label} hits Squall for ${dmg}`;
  log(state, state.lastEvent);
  if (sq.hp <= 0) { state.squalls.splice(idx, 1); log(state, "Squall scattered!"); }
  return dmg;
}

function damagePlayer(campaign, state, amount, label) {
  const absorbed = Math.min(state.player.shield, amount);
  state.player.shield -= absorbed; state.player.hp -= (amount - absorbed);
  log(state, `${label}: you take ${amount - absorbed}${absorbed ? ` (${absorbed} veiled)` : ""}`);
  if (state.player.hp <= 5 && state.player.hp > 0 && campaign.relics.includes("drownedBell") && !state.bellUsed) {
    state.bellUsed = true; state.player.shield += 6; log(state, "Drowned Bell tolls: +6 Veiled Light");
  }
}

// Chain order Lantern -> Tide -> Storm in one turn. Gull may interleave.
function advanceChain(campaign, state, suit, rng) {
  const ch = state.chain;
  if (ch.spent || ch.complete) return;
  if (suit === "lantern" && !ch.lantern) {
    ch.lantern = true; ch.count = 1;
    state.charge = Math.min(5, state.charge + 1);
    log(state, "🔥 Lantern Ignites — +1 Charge");
  } else if (suit === "tide" && ch.lantern && !ch.tide) {
    ch.tide = true; ch.count = 2;
    if (state.tide !== "High") { state.tide = "High"; log(state, "🌊 Tide Swells — Tide is High"); }
    else { state.energy += 1; log(state, "🌊 Tide Swells — +1 Tide Energy"); }
  } else if (suit === "storm" && ch.lantern && ch.tide && !ch.storm) {
    ch.storm = true; ch.count = 3; ch.complete = true; ch.spent = true;
    state.charge = Math.min(5, state.charge + 1 + (campaign.relics.includes("everlit") ? 1 : 0));
    if (campaign.relics.includes("stormJar")) state.stormJarArmed = true;
    campaign.stats.chains++;
    drawCards(campaign, state, 1, rng);
    log(state, "⚡ COMBO CHAIN ×3 — +2 damage, draw 1, +Charge");
    state.lastEvent = "COMBO CHAIN ×3 complete!";
  }
}

// target: "rival" or squall index (number). Returns {ok, error?}
export function playCard(campaign, state, handIdx, target, rng) {
  if (state.over) return { ok: false, error: "duel over" };
  const cardId = state.hand[handIdx];
  if (!cardId) return { ok: false, error: "no card" };
  const card = CARDS[cardId];
  const cost = cardCost(campaign, state, cardId);
  if (cost > state.energy) return { ok: false, error: "not enough Tide Energy" };
  state.energy -= cost;
  state.hand.splice(handIdx, 1);
  state.cardsPlayedThisTurn++;
  if (card.suit === "gull") state.gullDiscountUsed = true;
  if (state.freeSuit === card.suit) state.freeSuit = null;
  if (state.discountSuit === card.suit) state.discountSuit = null;
  state.discountNext = 0;
  const fx = card.fx;
  const lanternPlayedBefore = state.playedThisTurn.includes("lantern");
  state.playedThisTurn.push(card.suit);
  log(state, `You played ${card.name}`);

  let dmg = fx.dmg || 0;
  if (fx.dmgLowHp && state.player.hp <= 10) dmg = fx.dmgLowHp;
  if (fx.dmgIfLanternPlayed && lanternPlayedBefore) dmg += fx.dmgIfLanternPlayed;
  if (fx.dmgIfHigh && state.tide === "High") dmg += fx.dmgIfHigh;
  if (fx.burnCharge && state.charge > 0) { dmg += state.charge; log(state, `Burned ${state.charge} Charge for +${state.charge}`); state.charge = 0; }

  if (dmg > 0) {
    if (typeof target === "number" && state.squalls[target] && !fx.hitsRivalOnly) {
      damageSquall(state, target, dmg + (fx.dmgVsSquall || 0), card.suit, card.name);
    } else {
      damageRival(campaign, state, dmg, card.suit, card.name);
    }
  }
  if (fx.dmgAllSqualls) {
    for (let i = state.squalls.length - 1; i >= 0; i--) damageSquall(state, i, fx.dmgAllSqualls, card.suit, card.name);
  }
  if (fx.shield) state.player.shield = Math.min(12, state.player.shield + fx.shield);
  if (fx.heal) state.player.hp = Math.min(state.player.maxHp, state.player.hp + fx.heal);
  if (fx.charge) state.charge = Math.min(5, state.charge + fx.charge);
  if (fx.energy) state.energy += fx.energy;
  if (fx.energyIfHigh && state.tide === "High") state.energy += fx.energyIfHigh;
  if (fx.setTide) { state.tide = fx.setTide; log(state, `Tide shifted to ${fx.setTide}`); }
  if (fx.weakenIntent) state.weaken += fx.weakenIntent;
  if (fx.stun) { state.stunned = true; log(state, "Rival stunned — intent delayed"); }
  if (fx.negateConditional) state.negateConditional = true;
  if (fx.discountNext) state.discountNext = fx.discountNext;
  if (fx.discountSuit) state.discountSuit = fx.discountSuit;
  if (fx.freeSuit) state.freeSuit = fx.freeSuit;
  if (fx.draw) drawCards(campaign, state, fx.draw, rng);
  if (fx.drawIfHigh && state.tide === "High") drawCards(campaign, state, fx.drawIfHigh, rng);

  advanceChain(campaign, state, card.suit, rng);
  (fx.exhaust ? state.exhausted : state.discard).push(cardId);
  checkOver(campaign, state);
  return { ok: true };
}

function checkOver(campaign, state) {
  if (state.rival.hp <= 0 && !state.over) {
    state.over = "win"; campaign.stats.duelsWon++;
    campaign.playerHp = Math.min(campaign.playerMaxHp, state.player.hp + Math.ceil(campaign.playerMaxHp * 0.25));
    if (!campaign.cleared.includes(state.harbor)) campaign.cleared.push(state.harbor);
    log(state, `${state.rival.name} yields. Harbor cleared!`);
  } else if (state.player.hp <= 0 && !state.over) {
    state.over = "loss";
    log(state, "Your light goes out…");
  }
}

export function endTurn(campaign, state, rng) {
  if (state.over) return state;
  campaign.stats.turns++;
  const h = HARBORS[state.harbor];
  // Squalls strike first.
  for (const sq of state.squalls) damagePlayer(campaign, state, sq.atk, "Squall strikes");
  checkOver(campaign, state);
  if (state.over) return state;

  if (state.stunned) {
    log(state, `${h.rival} is stunned — intent held`);
    state.stunned = false;
  } else if (state.intent) {
    const it = state.intent;
    const condMet = !it.condition || state.tide === it.condition;
    log(state, `${h.rival} acts: ${intentText(it)}`);
    if (it.kind === "strike" || it.kind === "chain") {
      let amount = it.amount;
      if (it.bonus && condMet && !state.negateConditional) amount += it.bonus;
      amount = Math.max(0, amount - state.weaken);
      damagePlayer(campaign, state, amount, h.rival);
    } else if (it.kind === "summon") {
      if (condMet && !state.negateConditional) {
        const big = it.amount === 1;
        state.squalls.push({ atk: big ? 5 : 4, hp: big ? 6 : 5, maxHp: big ? 6 : 5 });
        log(state, `${h.rival} played Squallcaller — a ${big ? "5/6" : "4/5"} Squall rises`);
      } else log(state, "The Squall fizzles — tide was wrong");
    } else if (it.kind === "shift") {
      state.tide = state.tide === "High" ? "Low" : "High";
      log(state, `Tide shifted to ${state.tide}`);
    } else if (it.kind === "shield") {
      state.rival.shield = Math.min(12, state.rival.shield + it.amount);
    } else if (it.kind === "extinguish") {
      state.charge = Math.max(0, state.charge - it.amount);
      log(state, `Extinguished — Charge falls to ${state.charge}`);
    } else if (it.kind === "heal") {
      if (condMet) state.rival.hp = Math.min(state.rival.maxHp, state.rival.hp + it.amount);
    }
    state.intent = nextIntent(state);
  }
  state.weaken = 0; state.negateConditional = false;
  checkOver(campaign, state);
  if (state.over) return state;

  // Tide flips on its own every 3 turns if nobody shifts it.
  state.tideFlipIn--;
  if (state.tideFlipIn <= 0) {
    state.tide = state.tide === "High" ? "Low" : "High";
    state.tideFlipIn = 3;
    log(state, `The tide turns — now ${state.tide}`);
  }
  state.turn++;
  state.energyMax = energyForTurn(state.turn);
  state.energy = state.energyMax;
  state.chain = { lantern: false, tide: false, storm: false, complete: false, spent: false, count: 0 };
  state.playedThisTurn = []; state.cardsPlayedThisTurn = 0; state.gullDiscountUsed = false;
  state.discountNext = 0; state.freeSuit = null; state.discountSuit = null;
  drawCards(campaign, state, Math.max(0, 5 - state.hand.length), rng);
  return state;
}

export function rewardChoices(campaign, rng) {
  const cards = shuffle(UNLOCK_POOL.filter((c) => !campaign.deck.includes(c)), rng).slice(0, 2);
  const relicPool = Object.keys(RELICS).filter((r) => !campaign.relics.includes(r));
  const relic = relicPool.length && campaign.relics.length < 3 ? shuffle(relicPool, rng)[0] : null;
  return [
    ...cards.map((id) => ({ type: "card", id })),
    relic ? { type: "relic", id: relic } : { type: "heal", id: "heal8" },
  ];
}

export function applyReward(campaign, choice) {
  if (choice.type === "card") campaign.deck.push(choice.id);
  else if (choice.type === "relic") campaign.relics.push(choice.id);
  else campaign.playerHp = Math.min(campaign.playerMaxHp, campaign.playerHp + 8);
}

// The exact cover state from the design spec: Squall Reef, turn 3,
// Silvane at 24, Elian 18/30, energy 3/4, chain x3 lit, 5-card fan.
export function coverState(campaign, rng) {
  const state = startDuel(campaign, 2, rng);
  state.turn = 3; state.tide = "High"; state.tideFlipIn = 2;
  state.player.hp = 18; state.player.shield = 1;
  state.rival.hp = 24; state.rival.shield = 1;
  state.energy = 3; state.energyMax = 4; state.charge = 2;
  state.hand = ["tidalLure", "harborsAnswer", "lanternFlare", "crackSquall", "gullsPilgrimage"];
  state.deck = shuffle(STARTER_DECK, rng).slice(0, 14);
  state.discard = ["emberWick", "saltPrayer", "galeHook", "tidalLure", "crackSquall"];
  state.squalls = [{ atk: 3, hp: 4, maxHp: 4 }];
  state.chain = { lantern: true, tide: true, storm: true, complete: true, spent: true, count: 3 };
  state.intent = { kind: "strike", amount: 6 };
  state.intentIdx = 2; state.gullDiscountUsed = true;
  state.log = ["Tide shifted to High", "SILVANE played Squallcaller", "COMBO CHAIN ×3 — +2 damage"];
  campaign.harbor = 2; campaign.cleared = [0, 1];
  campaign.relics = ["everlit", "tideglass", "gullfeather"];
  return state;
}
