// Lantern Tide — rendering and input. Engine lives in engine.js.
import { CARDS, SUITS, HARBORS, RELICS } from "./cards.js";
import {
  makeRng, newCampaign, startDuel, playCard, endTurn, cardCost,
  intentText, coverState, rewardChoices, applyReward,
} from "./engine.js";
import { sfx } from "./audio.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 18);
let rng = makeRng(seed);
let campaign = newCampaign(seed);
let lastPlayed = "lanternWarden";
let pendingTarget = null; // hand index awaiting target choice
let overlayKind = null;

// Fit the 1280x720 stage into the window.
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $("stage").style.transform = `scale(${s})`;
}
addEventListener("resize", fit); fit();

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.style.opacity = 1;
  clearTimeout(t._h); t._h = setTimeout(() => (t.style.opacity = 0), 2200);
}

function cardHtml(cardId, opts = {}) {
  const c = CARDS[cardId];
  const suit = SUITS[c.suit];
  const power = c.fx.dmg || c.fx.shield || c.fx.draw || "";
  return `<img class="art" src="assets/art-${c.art}.jpg" alt="">
    <div class="shade"></div>
    <div class="cost">${opts.cost ?? c.cost}</div>
    <div class="suit" title="${suit.name}">${suit.icon}</div>
    <div class="cname">${c.name}</div>
    <div class="ctext">${c.text}</div>
    ${opts.key ? `<div class="key">${opts.key}</div>` : ""}
    <div class="cfoot"><span style="color:${suit.color}">${suit.name}</span><span class="power">${power}</span></div>`;
}

function render() {
  const s = campaign.duel;
  if (!s) return;
  const h = HARBORS[s.harbor];
  $("hud").innerHTML = `
    <div class="hudbox panel"><b>🌊 TURN ${s.turn}</b><span>${h.name.toUpperCase()}</span></div>
    <div class="hudbox panel"><b>💧 ${s.energy} / ${s.energyMax}</b><span>TIDE ENERGY</span></div>`;

  $("rival").innerHTML = `
    <img class="portrait" src="assets/rival.jpg" alt="${h.rival}">
    <div style="flex:1">
      <h2>${h.rival.toUpperCase()}</h2>
      <div class="rtitle">${h.title} · ${SUITS[h.suit].icon} ${SUITS[h.suit].name}</div>
      <div class="hpnum">♥ ${s.rival.hp} VITALITY ${s.rival.shield ? `· 🛡 ${s.rival.shield}` : ""}</div>
      <div class="hpbar"><i style="width:${Math.max(0, s.rival.hp / s.rival.maxHp * 100)}%"></i></div>
    </div>`;
  const cond = s.intent && s.intent.condition
    ? `<div class="cond">🌊 Summons a Squall if Tide is ${s.intent.condition} — shift the tide to cancel it</div>` : "";
  $("intent").innerHTML = `
    <div class="eye">👁 INTENT — NEXT TURN</div>
    <div class="what">${s.stunned ? "Stunned — intent delayed" : intentText(s.intent)}</div>
    ${s.intent && s.intent.kind !== "summon" ? cond : (s.intent && s.intent.kind === "summon" ? `<div class="cond">Shift the tide to ${s.intent.condition === "High" ? "Low" : "High"} to cancel it</div>` : "")}
    <div class="chips"><span class="chip">🌊 Tide ${s.tide} · flips in ${s.tideFlipIn}</span>
    <span class="chip">🛡 Veiled Light ${s.rival.shield}</span>
    ${s.squalls.length ? `<span class="chip">🌀 Squall ${s.squalls.map((q) => `${q.atk}/${q.hp}`).join(", ")}</span>` : ""}</div>`;

  const nodeIcons = ["🗼", "🗼", "🌀", "🌩", "🔔", "🏮"];
  $("campaign").innerHTML = `
    <div class="cap"><b>⚓ CAMPAIGN — 5 HARBORS + THE RIVAL LIGHT</b>
    <span>Chapter ${["I", "II", "III"][Math.min(2, Math.floor(s.harbor / 2))]} · ${campaign.cleared.length} / 6 nodes lit</span></div>
    <div id="nodes">${HARBORS.map((hh, i) => {
      const done = campaign.cleared.includes(i), here = i === s.harbor;
      return `<div class="node ${done ? "done" : ""} ${here ? "here" : ""} ${!done && !here ? "locked" : ""}">
        <div class="orb">${done && !here ? "✓" : nodeIcons[i]}</div>
        <div class="nname">${hh.name}</div>
        <div class="nstate">${here ? "YOU ARE HERE" : done ? "LIT ✓" : "🔒 " + hh.rival.split(" ").pop().toUpperCase()}</div></div>`;
    }).join("")}</div>`;

  $("rail").innerHTML = `
    <div class="pile"><span>🂠 DECK</span><b>${s.deck.length}</b></div>
    <div class="pile"><span>♻ DISCARD</span><b>${s.discard.length}</b></div>
    <div id="relics"><div class="small">Relics</div>
    ${campaign.relics.map((r) => `<div class="relic">${RELICS[r].icon} ${RELICS[r].name}<span>${RELICS[r].text}</span></div>`).join("")}</div>`;

  $("rivalPlayed").innerHTML = s.squalls.length
    ? `<div class="card mini" style="border-color:#b9a7ff">${cardHtml("squallcaller")}</div>`
    : `<div class="card mini" style="opacity:.55">${cardHtml("squallcaller")}</div>`;
  $("playerPlayed").innerHTML = `<div class="card mini">${cardHtml(lastPlayed)}</div>`;

  const ch = s.chain;
  const node = (suit, lit, label) =>
    `<div class="cnode ${suit} ${lit ? "lit" : ""}"><div class="orb">${SUITS[suit].icon}</div><div class="clabel">${label}</div></div>`;
  $("chain").innerHTML = `
    <div class="float">${ch.complete ? "+2 Damage" : ""}</div>
    <h3>COMBO CHAIN <span class="x3">×${ch.count}</span></h3>
    <div id="chainNodes">
      ${node("lantern", ch.lantern, "LANTERN IGNITES")}<div class="carrow">→</div>
      ${node("tide", ch.tide, "TIDE SWELLS")}<div class="carrow">→</div>
      ${node("storm", ch.storm, "STRIKE LANTERN")}
    </div>
    <div class="ready">${ch.complete
      ? "🔗 Chain complete — every attack this turn +2, draw 1, +Charge"
      : "🔗 Combo Ready — Chain: Lantern → Tide → Strike in one turn"}</div>`;

  $("log").innerHTML = `<div class="small">⚓ Keeper's Log</div>` +
    s.log.slice(0, 4).map((l) => `<div>${l}</div>`).join("");

  $("player").innerHTML = `
    <img class="portrait" src="assets/player.jpg" alt="Elian Vale">
    <div style="flex:1">
      <h2>YOU — ELIAN VALE</h2>
      <div class="ptitle">Keeper of Lowtide Light</div>
      <div class="hpnum">♥ ${s.player.hp} VITALITY · ${s.player.hp}/${s.player.maxHp}</div>
      <div class="hpbar"><i style="width:${Math.max(0, s.player.hp / s.player.maxHp * 100)}%;background:linear-gradient(90deg,#ffb84d,#ffd98a)"></i></div>
      <div id="resources">💧 ENERGY <b>${s.energy}/${s.energyMax}</b> · 🔥 CHARGE <b>${s.charge}</b><br>🛡 VEILED LIGHT <b>${s.player.shield}</b> · keys 1–7 play</div>
    </div>`;

  const n = s.hand.length;
  $("hand").innerHTML = s.hand.map((id, i) => {
    const cost = cardCost(campaign, s, id);
    const rot = n > 1 ? -6 + (12 * i) / (n - 1) : 0;
    const lift = i === Math.floor(n / 2) ? -14 : 0;
    return `<button class="card ${cost > s.energy ? "unaffordable" : ""} ${pendingTarget === i ? "sel" : ""}"
      data-i="${i}" style="transform:rotate(${rot}deg) translateY(${lift}px)"
      aria-label="${CARDS[id].name}, cost ${cost}">${cardHtml(id, { cost })}</button>`;
  }).join("");
  document.querySelectorAll("#hand .card").forEach((el) =>
    el.addEventListener("click", () => chooseCard(Number(el.dataset.i))));

  $("tideBox").innerHTML = s.tide === "High"
    ? `<b>🌊 Tide is High</b><div>Next Wave card +1 · Squalls can rise</div><div>Lowtide Light — Turn ${s.turn}</div>`
    : `<b>🔥 Tide is Low</b><div>Lantern cards +1 · no Squalls rise</div><div>Lowtide Light — Turn ${s.turn}</div>`;

  const tb = $("targetBar");
  if (pendingTarget !== null && s.squalls.length) {
    tb.className = "panel show";
    tb.innerHTML = `<span style="font-size:16px">Strike whom?</span>
      <button data-t="rival">♥ ${h.rival} (${s.rival.hp})</button>
      ${s.squalls.map((q, i) => `<button data-t="${i}">🌀 Squall ${q.atk}/${q.hp}</button>`).join("")}
      <button data-t="cancel">✕</button>`;
    tb.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      const t = b.dataset.t;
      const idx = pendingTarget; pendingTarget = null;
      if (t !== "cancel") doPlay(idx, t === "rival" ? "rival" : Number(t));
      render();
    }));
  } else tb.className = "panel";
}

function chooseCard(i) {
  const s = campaign.duel;
  if (!s || s.over || overlayKind) return;
  const id = s.hand[i]; if (!id) return;
  const card = CARDS[id];
  if (cardCost(campaign, s, id) > s.energy) { toast("Not enough Tide Energy 💧"); return; }
  if ((card.fx.dmg || 0) > 0 && s.squalls.length && !card.fx.hitsRivalOnly) {
    pendingTarget = i; render(); return;
  }
  doPlay(i, "rival");
}

function doPlay(i, target) {
  const s = campaign.duel;
  const id = s.hand[i];
  const chainsBefore = campaign.stats.chains;
  const r = playCard(campaign, s, i, target, rng);
  if (!r.ok) { toast(r.error); return; }
  lastPlayed = id;
  if (campaign.stats.chains > chainsBefore) { sfx.chain(); toast("⚡ COMBO CHAIN ×3 — +2 damage!"); }
  else if (CARDS[id].fx.dmg) sfx.hit();
  else if (CARDS[id].fx.shield) sfx.shield();
  else sfx.card();
  if (s.lastEvent) toast(s.lastEvent);
  render();
  afterDuelCheck();
}

function doEndTurn() {
  const s = campaign.duel;
  if (!s || s.over || overlayKind) return;
  pendingTarget = null;
  const hpBefore = s.player.hp;
  endTurn(campaign, s, rng);
  if (s.player.hp < hpBefore) sfx.hurt();
  toast(s.log[0] || "");
  render();
  afterDuelCheck();
}

function afterDuelCheck() {
  const s = campaign.duel;
  if (!s || !s.over) return;
  if (s.over === "win") {
    sfx.win();
    if (s.harbor >= HARBORS.length - 1) showOverlay("win");
    else { campaign.rewardChoices = rewardChoices(campaign, rng); showOverlay("reward"); }
  } else { sfx.lose(); showOverlay("loss"); }
}

function statsHtml() {
  const st = campaign.stats;
  return `<div class="stats">
    <div><b>${campaign.cleared.length}/6</b><span>Harbors lit</span></div>
    <div><b>${st.chains}</b><span>Chains ×3</span></div>
    <div><b>${st.damage}</b><span>Damage dealt</span></div>
    <div><b>${st.duelsWon}</b><span>Duels won</span></div></div>`;
}

function showOverlay(kind) {
  overlayKind = kind;
  const ov = $("overlay");
  const s = campaign.duel;
  if (kind === "title") {
    ov.innerHTML = `<div class="sheet panel">
      <h1>LANTERN TIDE</h1>
      <div class="sub">DUEL OF RIVAL LIGHT KEEPERS · 5 HARBORS · CHAIN THE LIGHT</div>
      <p>Every harbor has a keeper, and every keeper wants your light out.
      Duel them harbor by harbor to the Rival Light — where the last keeper wears your face.</p>
      <div class="rules">
        <div class="rule"><b>🔗 Chain the light</b><div>Play Lantern → Tide → Storm in one turn: COMBO CHAIN ×3, +2 damage, draw 1, gain Charge.</div></div>
        <div class="rule"><b>🌊 Mind the tide</b><div>High tide feeds Wave cards and lets Squalls rise. Low tide brightens Lanterns. Shift it to cancel rival intents.</div></div>
        <div class="rule"><b>👁 Read the intent</b><div>Your rival's next move is always shown. Stun it, veil against it, or kill the Squall first.</div></div>
      </div>
      <p style="font-size:14.5px;color:#b9d9cf">Suits counter: 🔥 Lantern beats 🪶 Gull beats ⚡ Storm beats 🌊 Tide beats 🔥 Lantern (+2). Keys 1–7 play cards, E ends turn.</p>
      <button class="bigbtn" id="startBtn">⚓ SAIL TO GULL ROCK</button>
      <button class="bigbtn alt" id="coverBtn">▶ JUMP INTO THE SQUALL REEF DUEL</button>
    </div>`;
    ov.className = "overlay show";
    $("startBtn").onclick = () => { hideOverlay(); campaign = newCampaign(seed); rng = makeRng(seed); startDuel(campaign, 0, rng); render(); toast(HARBORS[0].taunt); };
    $("coverBtn").onclick = () => { hideOverlay(); campaign = newCampaign(seed); rng = makeRng(seed); coverState(campaign, rng); render(); };
  } else if (kind === "reward") {
    const h = HARBORS[s.harbor];
    ov.innerHTML = `<div class="sheet panel" style="width:820px">
      <h1 style="font-size:44px">✦ ${h.name.toUpperCase()} IS LIT</h1>
      <div class="sub">${h.rival.toUpperCase()} YIELDS · CHOOSE YOUR REWARD</div>
      <p>“${h.defeat}” &nbsp;·&nbsp; Your Vitality is now ${campaign.playerHp}/${campaign.playerMaxHp}. Next: ${HARBORS[s.harbor + 1].name} — ${HARBORS[s.harbor + 1].rival}.</p>
      <div id="rewardCards">${campaign.rewardChoices.map((ch, i) => {
        if (ch.type === "card") return `<button class="card" data-r="${i}">${cardHtml(ch.id)}</button>`;
        if (ch.type === "relic") return `<button class="rewardTile" data-r="${i}"><div class="ricon">${RELICS[ch.id].icon}</div><h3>${RELICS[ch.id].name}</h3><div>${RELICS[ch.id].text}</div><div style="margin-top:10px;color:#ffd98a">RELIC</div></button>`;
        return `<button class="rewardTile" data-r="${i}"><div class="ricon">♥</div><h3>Harbor Rest</h3><div>Heal 8 Vitality before the next duel.</div><div style="margin-top:10px;color:#ffd98a">REST</div></button>`;
      }).join("")}</div>
    </div>`;
    ov.className = "overlay show";
    ov.querySelectorAll("[data-r]").forEach((el) => el.addEventListener("click", () => {
      applyReward(campaign, campaign.rewardChoices[Number(el.dataset.r)]);
      hideOverlay();
      campaign.harbor = s.harbor + 1;
      startDuel(campaign, campaign.harbor, rng);
      render(); toast(HARBORS[campaign.harbor].taunt);
    }));
  } else if (kind === "win") {
    ov.innerHTML = `<div class="sheet panel">
      <h1 style="font-size:56px">✦ THE LIGHT IS YOURS</h1>
      <div class="sub">ASH VALE YIELDS · ALL 6 LIGHTS BURN FOR ELIAN VALE</div>
      <p>“Then… keep both lights lit for us.” The Rival Light turns, and for the first
      time in years every harbor on the coast answers with the same amber glow.</p>
      ${statsHtml()}
      <button class="bigbtn" id="againBtn">⚓ SAIL AGAIN</button>
    </div>`;
    ov.className = "overlay show";
    $("againBtn").onclick = () => showOverlay("title");
  } else if (kind === "loss") {
    const h = HARBORS[s.harbor];
    ov.innerHTML = `<div class="sheet panel">
      <h1 style="font-size:56px">YOUR LIGHT GOES OUT</h1>
      <div class="sub">${h.rival.toUpperCase()} KEEPS ${h.name.toUpperCase()}</div>
      <p>The harbor darkens behind you, but a keeper's work is relighting.
      Chain Lantern → Tide → Storm, veil before the big intent, and mind the tide.</p>
      ${statsHtml()}
      <button class="bigbtn" id="againBtn">⚓ SAIL AGAIN</button>
      <button class="bigbtn alt" id="retryBtn">↻ RETRY ${h.name.toUpperCase()}</button>
    </div>`;
    ov.className = "overlay show";
    $("againBtn").onclick = () => showOverlay("title");
    $("retryBtn").onclick = () => {
      hideOverlay();
      campaign.playerHp = campaign.playerMaxHp;
      startDuel(campaign, s.harbor, rng); render();
    };
  } else if (kind === "help") {
    ov.innerHTML = `<div class="sheet panel">
      <h1 style="font-size:42px">HOW TO KEEP THE LIGHT</h1>
      <div class="rules" style="flex-direction:column;gap:10px">
        <div class="rule"><b>🔗 Combo chain</b><div>Play a Lantern card, then Tide, then Storm in the same turn (Gull may slip between). Chain ×3: +2 to every attack that turn, draw 1, gain Lantern Charge. Lantern cards with a burn effect spend Charge for +1 damage each.</div></div>
        <div class="rule"><b>🌊 Tide &amp; intent</b><div>High tide: Wave cards +1 and Squalls can be summoned. Low tide: Lantern cards +1. The rival's intent is always visible — shift the tide, stun with Thunderhead, or raise Veiled Light before it lands.</div></div>
        <div class="rule"><b>🂠 Suits &amp; counters</b><div>🔥 Lantern beats 🪶 Gull beats ⚡ Storm beats 🌊 Tide beats 🔥 Lantern. Counter hits deal +2. Click a damage card, then choose rival or Squall. Keys 1–7 play, E ends turn, H help.</div></div>
      </div>
      <button class="bigbtn" id="closeHelp">BACK TO THE DUEL</button>
    </div>`;
    ov.className = "overlay show";
    $("closeHelp").onclick = hideOverlay;
  }
}
function hideOverlay() { overlayKind = null; $("overlay").className = "overlay"; $("overlay").innerHTML = ""; }

$("endTurn").addEventListener("click", doEndTurn);
$("helpBtn").addEventListener("click", () => showOverlay("help"));
addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "7") chooseCard(Number(e.key) - 1);
  else if (e.key === "e" || e.key === "E" || e.key === " ") { e.preventDefault(); doEndTurn(); }
  else if (e.key === "h" || e.key === "H") overlayKind === "help" ? hideOverlay() : showOverlay("help");
  else if (e.key === "Escape") { pendingTarget = null; if (overlayKind === "help") hideOverlay(); render(); }
});

// Boot: default is the Squall Reef cover duel, mid-campaign, ready to play.
// ?shot=title|reward|win|loss renders those screens for screenshots.
const shot = params.get("shot");
coverState(campaign, rng);
if (shot === "title") { render(); showOverlay("title"); }
else if (shot === "reward") {
  campaign.duel.over = "win"; campaign.cleared = [0, 1, 2];
  campaign.rewardChoices = [{ type: "card", id: "whitefireLens" }, { type: "card", id: "thunderhead" }, { type: "relic", id: "stormJar" }];
  render(); showOverlay("reward");
} else if (shot === "win") {
  campaign.cleared = [0, 1, 2, 3, 4, 5];
  campaign.stats = { chains: 9, damage: 214, duelsWon: 6, turns: 41 };
  render(); showOverlay("win");
} else if (shot === "loss") {
  campaign.duel.player.hp = 0; campaign.duel.over = "loss";
  render(); showOverlay("loss");
} else render();
