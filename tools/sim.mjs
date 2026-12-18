// Headless balance sim + engine tests. Run: node tools/sim.mjs
import { CARDS } from "../game/src/cards.js";
import {
  makeRng, newCampaign, startDuel, playCard, endTurn, cardCost,
  counterBonus, coverState, rewardChoices, applyReward,
} from "../game/src/engine.js";

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; } else { failed++; console.log("FAIL:", name); }
}

// --- unit checks ---
check("counter lantern>gull", counterBonus("lantern", "gull") === 2);
check("counter tide>lantern", counterBonus("tide", "lantern") === 2);
check("counter storm>tide", counterBonus("storm", "tide") === 2);
check("counter gull>storm", counterBonus("gull", "storm") === 2);
check("no counter lantern>tide", counterBonus("lantern", "tide") === 0);
{
  const c = newCampaign(1); const rng = makeRng(1);
  const s = coverState(c, rng);
  check("cover rival hp 24", s.rival.hp === 24);
  check("cover player 18/30", s.player.hp === 18 && s.player.maxHp === 30);
  check("cover turn 3 energy 3/4", s.turn === 3 && s.energy === 3 && s.energyMax === 4);
  check("cover chain x3", s.chain.count === 3 && s.chain.complete);
  check("cover hand 5 exact", s.hand.join() === "tidalLure,harborsAnswer,lanternFlare,crackSquall,gullsPilgrimage");
  check("cover intent strike 6", s.intent.kind === "strike" && s.intent.amount === 6);
}
{
  // chain order: lantern -> tide -> storm completes; wrong order does not
  const c = newCampaign(2); const rng = makeRng(2);
  const s = startDuel(c, 0, rng);
  s.hand = ["emberWick", "tidalLure", "crackSquall"]; s.energy = 9; s.energyMax = 9;
  playCard(c, s, 0, "rival", rng); playCard(c, s, 0, "rival", rng); playCard(c, s, 0, "rival", rng);
  check("chain completes in order", s.chain.complete && s.chain.count === 3);
  check("chain bonus once", c.stats.chains === 1);
  const c2 = newCampaign(3); const rng2 = makeRng(3);
  const s2 = startDuel(c2, 0, rng2);
  s2.hand = ["crackSquall", "tidalLure", "emberWick"]; s2.energy = 9; s2.energyMax = 9;
  playCard(c2, s2, 0, "rival", rng2); playCard(c2, s2, 0, "rival", rng2); playCard(c2, s2, 0, "rival", rng2);
  check("chain does not complete out of order", !s2.chain.complete);
}
{
  // stun delays intent; tide shift cancels conditional summon
  const c = newCampaign(4); const rng = makeRng(4);
  const s = startDuel(c, 2, rng);
  s.tide = "High"; s.intent = { kind: "summon", amount: 0, condition: "High" };
  s.hand = ["slackwater"]; s.energy = 3;
  playCard(c, s, 0, "rival", rng);
  check("slackwater lowers tide", s.tide === "Low");
  endTurn(c, s, rng);
  check("conditional summon cancelled by tide shift", s.squalls.length === 0);
  const c3 = newCampaign(5); const rng3 = makeRng(5);
  const s3 = startDuel(c3, 0, rng3);
  s3.intent = { kind: "strike", amount: 9 }; s3.hand = ["thunderhead"]; s3.energy = 9; s3.energyMax = 9;
  const hpBefore = s3.player.hp;
  playCard(c3, s3, 0, "rival", rng3); endTurn(c3, s3, rng3);
  check("stun prevents strike", s3.player.hp === hpBefore);
}

// --- greedy bot ---
function botTurn(c, s, rng) {
  let guard = 0;
  while (!s.over && guard++ < 12) {
    // pick playable card: prefer chain order, then damage, then shield if threatened
    const playable = s.hand.map((id, i) => ({ id, i, card: CARDS[id], cost: cardCost(c, s, id) }))
      .filter((x) => x.cost <= s.energy);
    if (!playable.length) break;
    const chainWant = !s.chain.lantern ? "lantern" : !s.chain.tide ? "tide" : !s.chain.storm ? "storm" : null;
    const threatened = s.intent && s.intent.kind === "strike" && s.intent.amount >= 6;
    playable.sort((a, b) => score(b) - score(a));
    function score(x) {
      let v = (x.card.fx.dmg || 0) * 2 + (x.card.fx.draw || 0) * 2 + (x.card.fx.shield || 0) * (threatened ? 1.6 : 0.7)
        + (x.card.fx.heal || 0) + (x.card.fx.charge || 0);
      if (chainWant && x.card.suit === chainWant) v += 6;
      if (x.card.suit === "gull") v += 1;
      return v - x.cost * 0.4;
    }
    const pick = playable[0];
    if (score(pick) <= 0) break;
    const target = s.squalls.length && s.squalls[0].atk >= 3 && (pick.card.fx.dmg || 0) >= 3 ? 0 : "rival";
    const r = playCard(c, s, pick.i, target, rng);
    if (!r.ok) break;
  }
  if (!s.over) endTurn(c, s, rng);
}

function simHarbor(harbor, n, seedBase) {
  let wins = 0, turns = 0, chains = 0, long = 0;
  for (let i = 0; i < n; i++) {
    const rng = makeRng(seedBase + i * 7919);
    const c = newCampaign(seedBase + i);
    // realistic deck growth: one random unlock per cleared harbor
    for (let h = 0; h < harbor; h++) applyReward(c, rewardChoices(c, rng)[0]);
    if (harbor >= 2) c.relics = ["everlit", "tideglass"];
    const s = startDuel(c, harbor, rng);
    let guard = 0;
    while (!s.over && guard++ < 40) botTurn(c, s, rng);
    if (s.over === "win") wins++;
    turns += s.turn; chains += c.stats.chains;
    if (s.turn > 12) long++;
    if (s.energy < 0 || s.charge > 5 || s.hand.length > 7) { failed++; console.log("FAIL invariant", harbor, i); }
  }
  return { winRate: wins / n, avgTurns: turns / n, chainsPerDuel: chains / n, longRate: long / n };
}

const N = 1000;
const targets = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];
const names = ["Gull Rock", "Saltspire", "Squall Reef", "Gale Point", "Drowned Bell", "Rival Light"];
console.log(`Balance sim: greedy bot, ${N} duels per harbor`);
for (let h = 0; h < 6; h++) {
  const r = simHarbor(h, N, 1000 + h * 100000);
  console.log(`${names[h].padEnd(13)} win ${(r.winRate * 100).toFixed(1)}% (target >=${targets[h] * 100}%) · avg turns ${r.avgTurns.toFixed(1)} · chains/duel ${r.chainsPerDuel.toFixed(2)} · >12 turns ${(r.longRate * 100).toFixed(1)}%`);
}
// full campaign clear rate
{
  let clears = 0; const M = 500;
  for (let i = 0; i < M; i++) {
    const rng = makeRng(555000 + i * 104729);
    const c = newCampaign(555000 + i);
    let alive = true;
    for (let h = 0; h < 6 && alive; h++) {
      const s = startDuel(c, h, rng);
      let guard = 0;
      while (!s.over && guard++ < 40) botTurn(c, s, rng);
      if (s.over !== "win") alive = false;
      else if (h < 5) applyReward(c, rewardChoices(c, rng)[Math.floor(rng() * 3)]);
    }
    if (alive) clears++;
  }
  console.log(`Campaign clear rate (bot): ${(clears / M * 100).toFixed(1)}% of ${M} (target 15-30%)`);
}
console.log(`Unit checks: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
