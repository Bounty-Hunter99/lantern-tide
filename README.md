# Lantern Tide — Duel of Rival Light Keepers

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Bounty-Hunter99/lantern-tide/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Bounty-Hunter99/lantern-tide/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Every harbor has a keeper, and every keeper wants your light out. Duel five
named rival keepers harbor by harbor — Gull Rock, Saltspire, The Squall Reef,
Gale Point, Drowned Bell — to the Rival Light, where the last keeper wears
your face. The campaign map sits on the duel table itself: lit nodes, the
node you are fighting for, and the locked lights ahead.

## The game

- **Combo chain, not same-suit matching**: play **Lantern → Tide → Storm**
  in one turn (Gull may slip between) to light COMBO CHAIN ×3 — +2 to every
  attack that turn, draw 1, gain Lantern Charge. Lantern finishers burn
  Charge for +1 damage each.
- **The tide moves the numbers**: High tide feeds Wave cards (+1) and lets
  rivals summon Squalls; Low tide brightens Lantern cards (+1). Shift the
  tide to cancel a conditional intent before it lands.
- **Intents you can answer**: the rival's next move is always face-up —
  strike, summon, shift, shield, extinguish, charge-up. Stun it with
  Thunderhead, veil against it, weaken it with Gale Hook, or kill the
  Squall first (you choose the target).
- **Four suits, one counter cycle**: 🔥 Lantern beats 🪶 Gull beats
  ⚡ Storm beats 🌊 Tide beats 🔥 Lantern. Counter hits deal +2.
- **A campaign that grows**: 23-card pool, a 15-card starter deck, a
  1-of-3 reward after every harbor (unlock card, relic, or rest), 6 relics
  that change visible numbers, persistent Vitality between duels, and a
  final mirror duel against Ash Vale, your twin.
- Two resources (Tide Energy + Lantern Charge), Veiled Light shielding,
  deck/discard/fatigue, a keeper's log, synthesized sound, keyboard
  (1–7 play, E end turn, H help) and mouse. No network, no build step.

Open `game/index.html` in a desktop browser, or run `node serve.ts`.
Balance: `node tools/sim.mjs` — greedy-bot sim, 1,000 duels per harbor,
plus engine unit checks (chain order, counters, tide-cancel, stun).
