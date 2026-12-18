// Lantern Tide — card pool, suits, rivals and campaign data.
// Four suits in a counter cycle: Lantern -> Gull -> Storm -> Tide -> Lantern.
export const SUITS = {
  lantern: { name: "Lantern", icon: "🔥", color: "#ffb84d", beats: "gull" },
  tide:    { name: "Tide",    icon: "🌊", color: "#4de3ff", beats: "lantern" },
  storm:   { name: "Storm",   icon: "⚡", color: "#b9a7ff", beats: "tide" },
  gull:    { name: "Gull",    icon: "🪶", color: "#b7e3a8", beats: "storm" },
};

// fx codes are interpreted by engine.js. dmg = damage to chosen target.
export const CARDS = {
  emberWick:      { name: "Ember Wick",       suit: "lantern", cost: 1, art: "lantern",  text: "Deal 3. Gain 1 Lantern Charge.", fx: { dmg: 3, charge: 1 } },
  lanternFlare:   { name: "Lantern Flare",    suit: "lantern", cost: 3, art: "lantern2", text: "Deal 2 to all Squalls, 4 to rival. Burns Charge: +1 each.", fx: { dmg: 4, dmgAllSqualls: 2, burnCharge: true } },
  keepersBrand:   { name: "Keeper's Brand",   suit: "lantern", cost: 2, art: "lantern",  text: "Deal 5. Counter vs Gull: +2.", fx: { dmg: 5 } },
  sunkenBeacon:   { name: "Sunken Beacon",    suit: "lantern", cost: 2, art: "lantern2", text: "Deal 3. Gain 2 Lantern Charge.", fx: { dmg: 3, charge: 2 } },
  whitefireLens:  { name: "Whitefire Lens",   suit: "lantern", cost: 4, art: "lantern",  text: "Deal 8. Burn all Charge: +1 each.", fx: { dmg: 8, burnCharge: true } },
  lastLight:      { name: "Last Light",       suit: "lantern", cost: 1, art: "lantern2", text: "Deal 2 — or 6 if your Vitality is 10 or less.", fx: { dmg: 2, dmgLowHp: 6 } },

  tidalLure:      { name: "Tidal Lure",       suit: "tide", cost: 1, art: "tide",  text: "Draw 2. If Tide is High, gain 1 Tide Energy.", fx: { draw: 2, energyIfHigh: 1 } },
  harborsAnswer:  { name: "Harbor's Answer",  suit: "tide", cost: 2, art: "tide2", text: "Deal 3. Combo: +2 if you played Lantern this turn.", fx: { dmg: 3, dmgIfLanternPlayed: 2 } },
  raiseTide:      { name: "Raise the Tide",   suit: "tide", cost: 1, art: "tide",  text: "Tide becomes High. Gain 3 Veiled Light.", fx: { setTide: "High", shield: 3 } },
  undertow:       { name: "Undertow",         suit: "tide", cost: 2, art: "tide2", text: "Deal 4. If Tide is High: +2 and draw 1.", fx: { dmg: 4, dmgIfHigh: 2, drawIfHigh: 1 } },
  slackwater:     { name: "Slackwater",       suit: "tide", cost: 0, art: "tide",  text: "Tide becomes Low. Draw 1.", fx: { setTide: "Low", draw: 1 } },
  nineFathoms:    { name: "Nine Fathoms",     suit: "tide", cost: 3, art: "tide2", text: "Draw 3. Gain 1 Tide Energy. Exhaust.", fx: { draw: 3, energy: 1, exhaust: true } },

  crackSquall:    { name: "Crack the Squall", suit: "storm", cost: 2, art: "storm",  text: "Deal 4. If target is a Squall, deal +2.", fx: { dmg: 4, dmgVsSquall: 2 } },
  galeHook:       { name: "Gale Hook",        suit: "storm", cost: 1, art: "storm2", text: "Deal 2. Rival's Strike intent −2 next turn.", fx: { dmg: 2, weakenIntent: 2 } },
  thunderhead:    { name: "Thunderhead",      suit: "storm", cost: 3, art: "storm",  text: "Deal 6. Stun: rival intent delayed 1 turn.", fx: { dmg: 6, stun: true } },
  chainLightning: { name: "Chain Lightning",  suit: "storm", cost: 2, art: "storm2", text: "Deal 3 to rival and 3 to each Squall.", fx: { dmg: 3, dmgAllSqualls: 3, hitsRivalOnly: true } },
  eyeOfStorm:     { name: "Eye of the Storm", suit: "storm", cost: 2, art: "storm",  text: "Gain 5 Veiled Light. Next Storm costs −1.", fx: { shield: 5, discountSuit: "storm" } },

  gullsPilgrimage:{ name: "Gull's Pilgrimage",suit: "gull", cost: 1, art: "gull",  text: "Gain 2 Veiled Light. Draw 1. Next card costs −1.", fx: { shield: 2, draw: 1, discountNext: 1 } },
  lanternWarden:  { name: "Lantern Warden",   suit: "gull", cost: 3, art: "gull2", text: "Gain 4 Veiled Light. Draw 1.", fx: { shield: 4, draw: 1 } },
  saltPrayer:     { name: "Salt Prayer",      suit: "gull", cost: 1, art: "gull",  text: "Heal 3. Gain 2 Veiled Light.", fx: { heal: 3, shield: 2 } },
  featherVeil:    { name: "Feather Veil",     suit: "gull", cost: 2, art: "gull2", text: "Gain 7 Veiled Light. Negate rival's conditional intent bonus.", fx: { shield: 7, negateConditional: true } },
  pilgrimFlock:   { name: "Pilgrim Flock",    suit: "gull", cost: 2, art: "gull",  text: "Draw 2. Gain 1 Charge. Next Gull costs 0.", fx: { draw: 2, charge: 1, freeSuit: "gull" } },
  harborSaint:    { name: "Harbor Saint",     suit: "gull", cost: 4, art: "gull2", text: "Heal 6. Gain 6 Veiled Light. Exhaust.", fx: { heal: 6, shield: 6, exhaust: true } },

  squallcaller:   { name: "Squallcaller",     suit: "storm", cost: 2, art: "storm2", text: "Summon a 3/4 Squall. It strikes first.", fx: { summon: [3, 4] }, rivalOnly: true },
};

export const STARTER_DECK = [
  "emberWick", "emberWick", "lanternFlare", "keepersBrand",
  "tidalLure", "tidalLure", "harborsAnswer", "raiseTide",
  "crackSquall", "crackSquall", "galeHook",
  "gullsPilgrimage", "gullsPilgrimage", "lanternWarden", "saltPrayer",
];

export const UNLOCK_POOL = [
  "sunkenBeacon", "whitefireLens", "lastLight", "undertow", "slackwater",
  "nineFathoms", "thunderhead", "chainLightning", "eyeOfStorm",
  "featherVeil", "pilgrimFlock", "harborSaint",
];

export const RELICS = {
  everlit:    { name: "Everlit Lantern", icon: "🏮", text: "Chain complete: +1 extra Charge." },
  tideglass:  { name: "Tideglass",       icon: "🔭", text: "Begin each duel at High tide." },
  gullfeather:{ name: "Gullfeather",     icon: "🪶", text: "First Gull card each turn costs −1." },
  compass:    { name: "Brass Compass",   icon: "🧭", text: "Draw +1 on turn 1 of each duel." },
  drownedBell:{ name: "Drowned Bell",    icon: "🔔", text: "Once per duel at 5 Vitality or less: gain 6 Veiled Light." },
  stormJar:   { name: "Storm Jar",       icon: "🫙", text: "First Storm after a complete chain deals +2." },
};

// intent pattern entries: {kind, amount, condition?} cycled per rival turn.
export const HARBORS = [
  { name: "Gull Rock", rival: "Pell Marrow", title: "Keeper of Gull Rock", hp: 24, suit: "gull",
    taunt: "Mind the gulls, Elian. They mind you.", defeat: "The rock is yours. The gulls approve.",
    pattern: [ { kind: "strike", amount: 5 }, { kind: "shield", amount: 4 }, { kind: "strike", amount: 6 }, { kind: "shield", amount: 3 } ] },
  { name: "Saltspire", rival: "Odessa Salt", title: "the Saltspire Widow", hp: 30, suit: "tide",
    taunt: "The tide does my arguing, dear.", defeat: "Salt in my eyes, light in yours.",
    pattern: [ { kind: "shift", amount: 0 }, { kind: "strike", amount: 6, condition: "High", bonus: 3 }, { kind: "shield", amount: 5 }, { kind: "strike", amount: 10 } ] },
  { name: "The Squall Reef", rival: "Silvane Correll", title: "Rival Keeper — Stormwatch", hp: 44, suit: "storm",
    taunt: "Your light flickers, Elian. Mine answers storms.", defeat: "The reef… keeps your name now.",
    pattern: [ { kind: "summon", amount: 0, condition: "High" }, { kind: "strike", amount: 8 }, { kind: "shield", amount: 6 }, { kind: "strike", amount: 10 }, { kind: "summon", amount: 0, condition: "High" } ] },
  { name: "Gale Point", rival: "Captain Ivo Gale", title: "Keeper Who Never Docks", hp: 54, suit: "storm",
    taunt: "Brace, keeper. The gale is loading.", defeat: "Anchored… at last. Well lit.",
    pattern: [ { kind: "charge", amount: 0 }, { kind: "strike", amount: 14 }, { kind: "summon", amount: 1, condition: "High" }, { kind: "strike", amount: 9 } ] },
  { name: "Drowned Bell", rival: "Mother Vess", title: "Keeper of the Drowned Bell", hp: 62, suit: "lantern",
    taunt: "Ring, little keeper. The deep is listening.", defeat: "The bell tolls for my light now.",
    pattern: [ { kind: "extinguish", amount: 3 }, { kind: "strike", amount: 12 }, { kind: "heal", amount: 8, condition: "Low" }, { kind: "strike", amount: 13 } ] },
  { name: "Rival Light", rival: "Ash Vale", title: "the Rival Keeper — your twin", hp: 76, suit: "lantern",
    taunt: "Same hands, Elian. Brighter fire.", defeat: "Then… keep both lights lit for us.",
    pattern: [ { kind: "strike", amount: 9 }, { kind: "summon", amount: 0, condition: "High" }, { kind: "chain", amount: 11 }, { kind: "shield", amount: 8 }, { kind: "strike", amount: 12 } ] },
];
