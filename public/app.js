"use strict";
/* noctis remix — free pilot wandering.
   names are your layer: nothing in the universe arrives labeled
   with anyone else's name for it. you observe, you identify, you
   assign. the guide is claims by other travelers, applied by hand. */
const G = window.NoctisGen;
const $ = (id) => document.getElementById(id);
const canvas = $("stage");
const ctx = canvas.getContext("2d");

// ---------- persistent notebook (local) ----------
const LS_KEY = "noctis-remix-v1";
function loadLocal() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch { return {}; }
}
const local = Object.assign({
  pilotId: "pilot-" + Math.random().toString(36).slice(2, 12),
  selfName: "",
  names: {},          // entityId -> name you assigned
  classes: [],        // {id,name,features,tags,members:[entityId]}
  starId: "s0",
  planetId: null,
  localGuide: [],     // published while offline
  localMemorials: [],
}, loadLocal());
function saveLocal() { localStorage.setItem(LS_KEY, JSON.stringify(local)); }
saveLocal();

// ---------- world state ----------
const stars = G.galaxy();
const starById = Object.fromEntries(stars.map((s) => [s.id, s]));
let view = local.planetId ? "surface" : "galaxy";
let currentStar = starById[local.starId] || stars[0];
let currentSystem = G.system(currentStar);
let currentPlanet = null;
let surfaceData = null;
let selected = null; // {id, kind, code, cues, ref}
let avatar = { x: 0.5, y: 0.78, tx: 0.5, ty: 0.78 };
let server = { guide: [], memorials: [], transmissions: [], presence: [] };
let online = false;

function planetById(id) {
  for (const s of stars) {
    const sys = G.system(s);
    const p = sys.planets.find((pl) => pl.id === id);
    if (p) return { star: s, planet: p };
  }
  return null;
}
if (local.planetId) {
  const found = planetById(local.planetId);
  if (found) {
    currentStar = found.star;
    currentSystem = G.system(currentStar);
    currentPlanet = found.planet;
    surfaceData = G.surface(currentPlanet);
  } else view = "galaxy";
}

function myName(entityId) { return local.names[entityId] || null; }
function displayName(entityId, code) {
  const n = myName(entityId);
  return n ? n + " (" + code + ")" : code;
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- api ----------
async function api(path, body) {
  const res = await fetch(path, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : undefined);
  if (!res.ok) throw new Error(path + " " + res.status);
  return res.json();
}
async function refreshServer() {
  try {
    server = await api("/api/state");
    online = true;
  } catch { online = false; }
  renderGuide(); renderTransmissions(); renderPresence();
}
async function heartbeat() {
  if (!online && !local.selfName) { /* still try */ }
  try {
    await api("/api/presence", {
      pilot_id: local.pilotId,
      self_name: local.selfName || "unnamed traveler",
      system_id: currentStar.id,
      planet_id: currentPlanet ? currentPlanet.id : "",
      x: avatar.x, y: avatar.y,
    });
    online = true;
  } catch { online = false; }
}

// ---------- selection & naming ----------
function selectEntity(ent) {
  selected = ent;
  renderEntityCard();
  renderContextList();
}
function assignName(entityId, name) {
  name = name.trim();
  if (!name) { delete local.names[entityId]; }
  else local.names[entityId] = name;
  saveLocal();
  renderEntityCard(); renderContextList(); renderNameList(); renderGuide(); renderPresence();
}

function entityForStar(star) {
  return { id: star.id, kind: "star", code: star.code, ref: star,
    cues: [star.planets + (star.planets === 1 ? " planet" : " planets") + " in this system"] };
}
function entityForPlanet(planet) {
  return { id: planet.id, kind: "planet", code: planet.code, ref: planet,
    cues: [planet.kind + " world", "gravity " + planet.gravity.toFixed(2) + "g",
      "day length about " + Math.round(planet.dayLength / 60) + " minutes"] };
}
function entityForCritter(critter) {
  const sp = surfaceData.species.find((s) => s.id === critter.speciesId);
  return { id: critter.id, kind: "critter", code: "wild critter", ref: critter,
    speciesId: sp.id, cues: G.observeSpecies(sp) };
}
function entityForPlant(plant) {
  const fl = surfaceData.flora.find((f) => f.id === plant.floraId);
  return { id: plant.id, kind: "plant", code: "wild growth", ref: plant,
    speciesId: fl.id, cues: G.observeFlora(fl) };
}
function entityForRock(rock) {
  return { id: rock.id, kind: "rock", code: "rock", ref: rock,
    cues: [rock.facets + " visible facets", rock.size > 1.1 ? "bigger than you" : "knee-high, roughly"] };
}
function entityForMemorial(m) {
  return { id: "memorial:" + m.id, kind: "memorial", code: "memorial", ref: m,
    cues: ["built by a traveler broadcasting as " + (m.builder_name || "unnamed"),
      m.inscription ? "inscription: " + m.inscription : "no inscription"] };
}
function entityForPilot(p) {
  return { id: "pilot:" + p.pilot_id, kind: "pilot", code: "traveler", ref: p,
    cues: ["broadcasts as " + (p.self_name || "unnamed traveler"),
      p.planet_id ? "on this planet" : "in this system"] };
}

// ---------- wander pane ----------
function whereText() {
  if (view === "surface" && currentPlanet)
    return displayName(currentPlanet.id, currentPlanet.code) + " · " + G.weather(currentPlanet, Date.now() / 1000);
  if (view === "system") return displayName(currentStar.id, currentStar.code) + " system";
  return "galaxy · you are at " + displayName(currentStar.id, currentStar.code);
}

function renderContextList() {
  const el = $("context-list");
  $("where").textContent = whereText();
  $("stage-hint").textContent =
    view === "galaxy" ? "click a star. travel when ready." :
    view === "system" ? "click a planet. land when ready." :
    "click to walk. click a critter to observe it. wasd works too.";
  let html = "";
  if (view === "galaxy") {
    const near = [...stars].sort((a, b) =>
      ((a.x - currentStar.x) ** 2 + (a.y - currentStar.y) ** 2) -
      ((b.x - currentStar.x) ** 2 + (b.y - currentStar.y) ** 2)).slice(0, 9);
    html = near.map((s) =>
      `<button data-star="${s.id}" class="${s.id === currentStar.id ? "current" : ""}">
         <span>${esc(myName(s.id) || "unnamed star")}</span><span class="code">${s.code}${s.id === currentStar.id ? " · you are here" : ""}</span>
       </button>`).join("");
  } else if (view === "system") {
    html = currentSystem.planets.map((p) =>
      `<button data-planet="${p.id}" class="${currentPlanet && p.id === currentPlanet.id ? "current" : ""}">
         <span>${esc(myName(p.id) || "unnamed planet")}</span><span class="code">${p.code} · ${p.kind}</span>
       </button>`).join("");
  } else if (surfaceData) {
    const counts = {};
    surfaceData.critters.forEach((c) => { counts[c.speciesId] = (counts[c.speciesId] || 0) + 1; });
    html = `<button data-action="leave"><span>return to ship</span><span class="code">leave surface</span></button>` +
      surfaceData.species.map((sp) => {
        const named = surfaceData.critters.filter((c) => c.speciesId === sp.id && myName(c.id)).length;
        return `<button data-species="${sp.id}"><span>${named ? "critters you have named" : "wild critters"}</span>
          <span class="code">${counts[sp.id]} nearby · observe one</span></button>`;
      }).join("") +
      `<button data-action="memorial"><span>build a memorial here</span><span class="code">passive structure</span></button>`;
  }
  el.innerHTML = html;
  el.querySelectorAll("[data-star]").forEach((b) => b.onclick = () => selectEntity(entityForStar(starById[b.dataset.star])));
  el.querySelectorAll("[data-planet]").forEach((b) => b.onclick = () =>
    selectEntity(entityForPlanet(currentSystem.planets.find((p) => p.id === b.dataset.planet))));
  el.querySelectorAll("[data-species]").forEach((b) => b.onclick = () => {
    const c = surfaceData.critters.find((cr) => cr.speciesId === b.dataset.species);
    if (c) selectEntity(entityForCritter(c));
  });
  el.querySelectorAll("[data-action]").forEach((b) => b.onclick = () => {
    if (b.dataset.action === "leave") leaveSurface();
    if (b.dataset.action === "memorial") buildMemorial();
  });
}

function renderEntityCard() {
  const el = $("entity-card");
  if (!selected) {
    el.innerHTML = `<p class="quiet">nothing selected. observe something.</p>`;
    return;
  }
  const name = myName(selected.id);
  const classOptions = local.classes.map((c) =>
    `<option value="${c.id}" ${c.members.includes(selected.id) ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  const inClasses = local.classes.filter((c) => c.members.includes(selected.id)).map((c) => c.name);
  let actions = "";
  if (selected.kind === "star" && selected.id !== currentStar.id)
    actions += `<button class="primary" id="act-travel">travel to ${selected.code}</button>`;
  if (selected.kind === "star" && selected.id === currentStar.id)
    actions += `<button class="primary" id="act-enter">enter system</button>`;
  if (selected.kind === "planet")
    actions += `<button class="primary" id="act-land">land</button>`;
  el.innerHTML = `
    <h2>${esc(name || "unnamed " + selected.kind)}</h2>
    <div class="code">${esc(selected.code)} · ${selected.kind}${inClasses.length ? " · in your class: " + esc(inClasses.join(", ")) : ""}</div>
    <ul class="cues">${selected.cues.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
    <div class="row">
      <input id="assign-name" maxlength="80" placeholder="your name for this ${selected.kind}" value="${esc(name || "")}">
      <button id="act-name">assign</button>
    </div>
    ${local.classes.length ? `<div class="row">
      <select id="assign-class"><option value="">assign to your class…</option>${classOptions}</select>
      <button id="act-class">assert</button>
    </div>` : `<p class="quiet">define a class in your notebook to start a taxonomy.</p>`}
    <div class="row">${actions}</div>`;
  $("act-name").onclick = () => assignName(selected.id, $("assign-name").value);
  const classBtn = $("act-class");
  if (classBtn) classBtn.onclick = () => {
    const cid = $("assign-class").value;
    if (!cid) return;
    const cls = local.classes.find((c) => c.id === cid);
    if (cls && !cls.members.includes(selected.id)) cls.members.push(selected.id);
    saveLocal(); renderEntityCard(); renderClasses();
  };
  const travel = $("act-travel");
  if (travel) travel.onclick = () => travelTo(selected.ref);
  const enter = $("act-enter");
  if (enter) enter.onclick = () => { view = "system"; renderContextList(); };
  const land = $("act-land");
  if (land) land.onclick = () => landOn(selected.ref);
}

// ---------- movement between scales ----------
function travelTo(star) {
  currentStar = star;
  currentSystem = G.system(star);
  currentPlanet = null; surfaceData = null;
  local.starId = star.id; local.planetId = null; saveLocal();
  view = "system";
  selectEntity(entityForStar(star));
  heartbeat();
}
function landOn(planet) {
  currentPlanet = planet;
  surfaceData = G.surface(planet);
  local.planetId = planet.id; saveLocal();
  avatar = { x: 0.5, y: 0.8, tx: 0.5, ty: 0.8 };
  view = "surface";
  selectEntity(entityForPlanet(planet));
  heartbeat();
}
function leaveSurface() {
  currentPlanet = null; surfaceData = null;
  local.planetId = null; saveLocal();
  view = "system";
  selectEntity(entityForStar(currentStar));
  heartbeat();
}
async function buildMemorial() {
  if (!currentPlanet) return;
  const inscription = prompt("inscription for the memorial (optional):", "") || "";
  const m = {
    builder_id: local.pilotId,
    builder_name: local.selfName || "unnamed traveler",
    planet_id: currentPlanet.id,
    x: avatar.x, y: avatar.y,
    inscription: inscription.slice(0, 240),
  };
  try {
    const saved = await api("/api/memorial", m);
    server.memorials.push(saved);
    selectEntity(entityForMemorial(saved));
  } catch {
    const localM = { ...m, id: "local-" + Date.now() };
    local.localMemorials.push(localM); saveLocal();
    selectEntity(entityForMemorial(localM));
  }
}
function memorialsHere() {
  if (!currentPlanet) return [];
  return [...server.memorials, ...local.localMemorials].filter((m) => m.planet_id === currentPlanet.id);
}
function pilotsHere() {
  return server.presence.filter((p) => p.pilot_id !== local.pilotId &&
    p.system_id === currentStar.id &&
    (view !== "surface" || p.planet_id === (currentPlanet && currentPlanet.id)));
}

// ---------- notebook / guide / sub-etha panes ----------
function renderClasses() {
  const el = $("class-list");
  if (!local.classes.length) {
    el.innerHTML = `<p class="quiet">no classes yet. observe a critter, write down what defines it, name the class.</p>`;
    return;
  }
  el.innerHTML = local.classes.map((c) => `
    <div class="card">
      <h3>${esc(c.name)}</h3>
      <p>${esc(c.features || "")}</p>
      <div>${(c.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      <div class="by">${c.members.length} specimen${c.members.length === 1 ? "" : "s"} asserted by you</div>
      <div class="row"><button data-publish-class="${c.id}">publish taxonomy to guide</button></div>
    </div>`).join("");
  el.querySelectorAll("[data-publish-class]").forEach((b) => b.onclick = async () => {
    const c = local.classes.find((x) => x.id === b.dataset.publishClass);
    if (!c) return;
    await publishEntry(c.name,
      c.features + (c.tags.length ? "\ntags: " + c.tags.join(", ") : "") +
      "\n\nidentify it by these features. if you agree, assign the name yourself.",
      selected && selected.speciesId ? selected.speciesId : "");
  });
}
function renderNameList() {
  const el = $("name-list");
  const entries = Object.entries(local.names);
  if (!entries.length) { el.textContent = "nothing named yet. the universe is patient."; return; }
  el.innerHTML = entries.map(([id, name]) =>
    `<div>${esc(name)} <span class="code">· ${esc(id)}</span></div>`).join("");
}
async function publishEntry(title, body, entityId) {
  const entry = {
    author_id: local.pilotId,
    author_name: local.selfName || "unnamed traveler",
    title, body, entity_id: entityId || "",
  };
  try {
    const saved = await api("/api/guide", entry);
    server.guide.unshift(saved);
    $("entry-status").textContent = "published.";
  } catch {
    local.localGuide.unshift({ ...entry, id: "local-" + Date.now(), created_at: Math.floor(Date.now() / 1000) });
    saveLocal();
    $("entry-status").textContent = "kept in your notebook; the guide is unreachable right now.";
  }
  renderGuide();
}
function renderGuide() {
  const el = $("guide-list");
  const entries = [...local.localGuide, ...server.guide];
  if (!entries.length) {
    el.innerHTML = `<p class="quiet">the guide is empty. whoever writes first starts the record.</p>`;
    return;
  }
  el.innerHTML = entries.map((e) => `
    <div class="card">
      <h3>${esc(e.title)}</h3>
      <div class="by">by a traveler broadcasting as ${esc(e.author_name || "unnamed")}${myName("pilot:" + e.author_id) ? " · you call them " + esc(myName("pilot:" + e.author_id)) : ""} · ${new Date(e.created_at * 1000).toLocaleString()}</div>
      <p>${esc(e.body)}</p>
      ${selected && (selected.kind === "critter" || selected.kind === "plant")
        ? `<div class="row"><button data-identify="${esc(e.id)}">i identify the selected ${selected.kind} as “${esc(e.title)}”</button></div>`
        : `<p class="quiet">select a critter in wander to test this taxonomy against it.</p>`}
    </div>`).join("");
  el.querySelectorAll("[data-identify]").forEach((b) => b.onclick = () => {
    const entry = entries.find((e) => e.id === b.dataset.identify);
    if (entry && selected) assignName(selected.id, entry.title);
  });
}
function renderTransmissions() {
  const el = $("trans-list");
  if (!server.transmissions.length) {
    el.textContent = "nothing yet. space is big and propagation is slow.";
    return;
  }
  el.innerHTML = [...server.transmissions].reverse().map((t) => `
    <div class="card">
      <div class="by">from a traveler broadcasting as ${esc(t.from_name || "unnamed")}${myName("pilot:" + t.from_id) ? " · you call them " + esc(myName("pilot:" + t.from_id)) : ""} · sent ${new Date(t.sent_at * 1000).toLocaleTimeString()}</div>
      <p>${esc(t.body)}</p>
    </div>`).join("");
}
function renderPresence() {
  const el = $("presence-list");
  const here = pilotsHere();
  if (!here.length) {
    el.textContent = "no one else here. in theory, someone could be.";
    return;
  }
  el.innerHTML = here.map((p) => `
    <div class="card">
      <h3>${esc(myName("pilot:" + p.pilot_id) || "unnamed traveler")}</h3>
      <div class="by">broadcasts as ${esc(p.self_name || "unnamed")} · ${p.planet_id ? "on this planet" : "in this system"}</div>
      <div class="row"><button data-meet="${esc(p.pilot_id)}">observe</button></div>
    </div>`).join("");
  el.querySelectorAll("[data-meet]").forEach((b) => b.onclick = () => {
    const p = here.find((x) => x.pilot_id === b.dataset.meet);
    if (p) { selectEntity(entityForPilot(p)); switchTab("wander"); }
  });
}

// ---------- tabs & forms ----------
function switchTab(name) {
  document.querySelectorAll(".tabs button").forEach((b) =>
    b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  ["wander", "notebook", "guide", "subetha"].forEach((t) =>
    $("pane-" + t).hidden = t !== name);
}
document.querySelectorAll(".tabs button").forEach((b) => b.onclick = () => switchTab(b.dataset.tab));
$("btn-galaxy").onclick = () => { view = "galaxy"; renderContextList(); };
$("btn-system").onclick = () => { if (view !== "surface") { view = "system"; renderContextList(); } };
$("self-name").value = local.selfName;
$("self-name").addEventListener("change", (e) => {
  local.selfName = e.target.value.trim().slice(0, 60);
  saveLocal(); heartbeat();
});
$("class-form").addEventListener("submit", (e) => {
  e.preventDefault();
  local.classes.push({
    id: "class-" + Math.random().toString(36).slice(2, 9),
    name: $("class-name").value.trim(),
    features: $("class-features").value.trim(),
    tags: $("class-tags").value.split(",").map((t) => t.trim()).filter(Boolean),
    members: [],
  });
  saveLocal();
  e.target.reset();
  renderClasses(); renderEntityCard();
});
$("entry-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const link = $("entry-link").checked && selected
    ? (selected.speciesId || selected.id) : "";
  await publishEntry($("entry-title").value.trim(), $("entry-body").value.trim(), link);
  e.target.reset();
});
$("trans-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await api("/api/transmission", {
      from_id: local.pilotId,
      from_name: local.selfName || "unnamed traveler",
      system_id: currentStar.id,
      body: $("trans-body").value.trim(),
    });
    $("trans-status").textContent = "transmitted. it propagates now; whether anyone receives it is not yours to know.";
    e.target.reset();
  } catch {
    $("trans-status").textContent = "the sub-etha is unreachable right now.";
  }
});

// ---------- canvas ----------
function resize() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(300, r.width * dpr);
  canvas.height = Math.max(300, r.height * dpr);
}
window.addEventListener("resize", resize);

function critterPos(c, t) {
  const sp = surfaceData.species.find((s) => s.id === c.speciesId);
  const speed = { amble: 0.008, hop: 0.012, skitter: 0.02, glide: 0.01, lumber: 0.005 }[sp.traits.gait];
  let x = c.homeX + Math.sin(t * speed * 10 + c.phase) * 0.05;
  let y = c.homeY + Math.cos(t * speed * 7 + c.phase * 1.7) * 0.025;
  const dx = x - avatar.x, dy = (y - avatar.y) * 1.6;
  const dist = Math.hypot(dx, dy);
  if (sp.traits.temper === "shy" && dist < 0.16) { x += (dx / (dist || 1)) * (0.16 - dist); }
  if (sp.traits.temper === "wary" && dist < 0.09) { x += (dx / (dist || 1)) * (0.09 - dist) * 0.7; }
  if (sp.traits.temper === "curious" && dist < 0.22 && dist > 0.07) { x -= dx * 0.25; y -= (y - avatar.y) * 0.25; }
  return { x: Math.min(0.99, Math.max(0.01, x)), y: Math.min(0.97, Math.max(0.5, y)) };
}

function drawCritter(c, px, py, unit, t) {
  const sp = surfaceData.species.find((s) => s.id === c.speciesId);
  const tr = sp.traits;
  const s = unit * 0.028 * tr.scale;
  const hop = tr.gait === "hop" ? Math.abs(Math.sin(t * 4 + c.phase)) * s * 0.5 : 0;
  const bob = tr.gait === "lumber" ? Math.sin(t * 2 + c.phase) * s * 0.08 : 0;
  const y = py - hop + bob;
  const bodyW = { long: 2.2, round: 1.5, tall: 1.0, low: 1.9, segmented: 2.0 }[tr.body] * s;
  const bodyH = { long: 0.8, round: 1.3, tall: 1.7, low: 0.65, segmented: 0.9 }[tr.body] * s;
  ctx.save();
  ctx.translate(px, y);
  // legs
  ctx.strokeStyle = `hsl(${tr.hue} 30% 32%)`;
  ctx.lineWidth = Math.max(1.5, s * 0.12);
  for (let i = 0; i < tr.legs; i++) {
    const lx = tr.legs === 1 ? 0 : -bodyW / 2 + (bodyW / (tr.legs - 1 || 1)) * i;
    const swing = Math.sin(t * 6 + c.phase + i * 1.3) * s * 0.25;
    ctx.beginPath(); ctx.moveTo(lx, bodyH * 0.3);
    ctx.lineTo(lx + swing, bodyH * 0.3 + s * 0.9); ctx.stroke();
  }
  // tail
  if (tr.tail !== "none") {
    ctx.strokeStyle = `hsl(${tr.hue} 40% 45%)`;
    ctx.lineWidth = Math.max(1.5, s * 0.16);
    ctx.beginPath(); ctx.moveTo(-bodyW / 2, 0);
    if (tr.tail === "fan") { ctx.lineTo(-bodyW / 2 - s * 0.9, -s * 0.7); ctx.lineTo(-bodyW / 2 - s * 0.9, s * 0.5); }
    else ctx.quadraticCurveTo(-bodyW / 2 - s * 0.6, -s * 0.4, -bodyW / 2 - s * (tr.tail === "long" ? 1.4 : 0.6), tr.tail === "long" ? -s * 0.8 : 0);
    ctx.stroke();
  }
  // body
  ctx.fillStyle = `hsl(${tr.hue} 42% 52%)`;
  ctx.beginPath(); ctx.ellipse(0, 0, bodyW / 2, bodyH / 2, 0, 0, Math.PI * 2); ctx.fill();
  // covering patterns: shape, not color alone
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, bodyW / 2, bodyH / 2, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = `hsl(${tr.hue} 45% 30%)`; ctx.fillStyle = `hsl(${tr.hue} 45% 30%)`;
  ctx.lineWidth = Math.max(1.5, s * 0.18);
  if (tr.covering === "striped") for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * s * 0.45, -bodyH / 2); ctx.lineTo(i * s * 0.45 + s * 0.3, bodyH / 2); ctx.stroke(); }
  if (tr.covering === "banded") for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-bodyW / 2, i * s * 0.35); ctx.lineTo(bodyW / 2, i * s * 0.35); ctx.stroke(); }
  if (tr.covering === "spotted") for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(Math.sin(i * 2.4 + c.phase) * bodyW * 0.32, Math.cos(i * 1.9) * bodyH * 0.28, s * 0.16, 0, Math.PI * 2); ctx.fill(); }
  if (tr.covering === "fringed") for (let i = 0; i < 9; i++) { const fx = -bodyW / 2 + (bodyW / 8) * i; ctx.beginPath(); ctx.moveTo(fx, bodyH * 0.3); ctx.lineTo(fx + Math.sin(t * 3 + i) * s * 0.15, bodyH * 0.3 + s * 0.55); ctx.stroke(); }
  ctx.restore();
  if (tr.covering === "crested") {
    ctx.fillStyle = `hsl(${tr.hue} 55% 62%)`;
    for (let i = 0; i < 5; i++) {
      const cx = -bodyW / 2 + (bodyW / 4) * i;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.18, -bodyH * 0.42);
      ctx.lineTo(cx, -bodyH * 0.42 - s * 0.55); ctx.lineTo(cx + s * 0.18, -bodyH * 0.42); ctx.fill();
    }
  }
  if (tr.body === "segmented") {
    ctx.strokeStyle = `hsl(${tr.hue} 40% 34%)`; ctx.lineWidth = Math.max(1.5, s * 0.14);
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * bodyW * 0.24, -bodyH / 2); ctx.lineTo(i * bodyW * 0.24, bodyH / 2); ctx.stroke(); }
  }
  // head + antennae + eye
  ctx.fillStyle = `hsl(${tr.hue} 42% 58%)`;
  ctx.beginPath(); ctx.arc(bodyW / 2, -bodyH * 0.25, s * 0.42, 0, Math.PI * 2); ctx.fill();
  if (tr.antennae) {
    ctx.strokeStyle = `hsl(${tr.hue} 40% 40%)`; ctx.lineWidth = Math.max(1.2, s * 0.1);
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(bodyW / 2, -bodyH * 0.25 - s * 0.35);
      ctx.quadraticCurveTo(bodyW / 2 + dir * s * 0.4, -bodyH * 0.25 - s * 1.0,
        bodyW / 2 + dir * s * 0.7 + Math.sin(t * 2.5 + c.phase) * s * 0.15, -bodyH * 0.25 - s * 1.25);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#10151a";
  ctx.beginPath(); ctx.arc(bodyW / 2 + s * 0.16, -bodyH * 0.32, Math.max(1.6, s * 0.1), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  const name = myName(c.id);
  if (name) {
    ctx.fillStyle = "#e8e4d8"; ctx.font = `${Math.max(11, unit * 0.016)}px ui-monospace, monospace`;
    ctx.textAlign = "center"; ctx.fillText(name, px, y - bodyH - s * 0.9);
  }
  if (selected && selected.id === c.id) {
    ctx.strokeStyle = "#9fe870"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(px, y, bodyW * 0.75, bodyH * 0.95 + s * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawPlant(p, px, py, unit, t) {
  const fl = surfaceData.flora.find((f) => f.id === p.floraId);
  const tr = fl.traits;
  const s = unit * 0.03 * tr.scale;
  const sway = Math.sin(t * tr.sway + p.phase) * s * 0.18;
  ctx.save(); ctx.translate(px, py);
  ctx.strokeStyle = `hsl(${tr.hue} 38% 42%)`; ctx.fillStyle = `hsl(${tr.hue} 42% 50%)`;
  ctx.lineWidth = Math.max(1.5, s * 0.14);
  if (tr.glow) { ctx.shadowColor = `hsl(${tr.hue} 80% 70%)`; ctx.shadowBlur = 12; }
  if (tr.form === "spike") for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * s * 0.22, 0);
    ctx.lineTo(i * s * 0.4 + sway, -s * (1.6 - Math.abs(i) * 0.3)); ctx.stroke();
  }
  else if (tr.form === "fan") for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.42;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * s * 1.5 + sway, Math.sin(a) * s * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(Math.cos(a) * s * 1.5 + sway, Math.sin(a) * s * 1.5, s * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  else if (tr.form === "bulb") {
    ctx.beginPath(); ctx.ellipse(0, -s * 0.4, s * 0.62, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.85); ctx.quadraticCurveTo(sway, -s * 1.5, sway * 1.6, -s * 1.9); ctx.stroke();
  }
  else if (tr.form === "creeper") {
    ctx.beginPath(); ctx.moveTo(-s * 1.2, 0);
    ctx.quadraticCurveTo(-s * 0.4, -s * 0.5, s * 0.3, -s * 0.15);
    ctx.quadraticCurveTo(s * 0.9, s * 0.1, s * 1.3, -s * 0.3); ctx.stroke();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-s + i * s * 0.65, -s * 0.28, s * 0.2, 0, Math.PI * 2); ctx.fill(); }
  }
  else if (tr.form === "umbrella") {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway, -s * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(sway, -s * 1.55, s * 0.95, s * 0.34, 0, Math.PI, 0); ctx.fill();
  }
  else { // tower
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(sway * (i / 3), -s * (0.35 + i * 0.55), s * (0.55 - i * 0.09), s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  const name = myName(p.id);
  if (name) {
    ctx.fillStyle = "#e8e4d8"; ctx.font = `${Math.max(11, unit * 0.016)}px ui-monospace, monospace`;
    ctx.textAlign = "center"; ctx.fillText(name, px, py - s * 2.3);
  }
}

function drawGalaxy(w, h, t) {
  ctx.fillStyle = "#070b10"; ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w, h) / 1080;
  const cx = w / 2, cy = h / 2;
  for (const s of stars) {
    const px = cx + s.x * scale, py = cy + s.y * scale;
    const tw = 0.75 + 0.25 * Math.sin(t * 1.7 + s.x);
    ctx.fillStyle = `hsla(${s.hue} 70% 78% / ${tw})`;
    ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, s.size * scale * 1.6), 0, Math.PI * 2); ctx.fill();
    if (myName(s.id)) {
      ctx.fillStyle = "#9aa79b"; ctx.font = `${Math.max(10, h * 0.018)}px ui-monospace, monospace`;
      ctx.textAlign = "left"; ctx.fillText(myName(s.id), px + 6, py - 5);
    }
  }
  const cur = { x: cx + currentStar.x * scale, y: cy + currentStar.y * scale };
  ctx.strokeStyle = "#6fd3e7"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cur.x, cur.y, 11 + Math.sin(t * 2.4) * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#6fd3e7"; ctx.font = `${Math.max(11, h * 0.02)}px ui-monospace, monospace`;
  ctx.textAlign = "center"; ctx.fillText("you", cur.x, cur.y - 18);
  if (selected && selected.kind === "star") {
    const px = cx + selected.ref.x * scale, py = cy + selected.ref.y * scale;
    ctx.strokeStyle = "#9fe870"; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(px, py, 15, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#e8e4d8"; ctx.fillText(displayName(selected.id, selected.code), px, py + 30);
  }
}

function drawSystem(w, h, t) {
  ctx.fillStyle = "#070b10"; ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const R = Math.min(w, h) * 0.46;
  const bg = G.rng("bg:" + currentStar.id);
  ctx.fillStyle = "rgba(232,228,216,0.55)";
  for (let i = 0; i < 140; i++) ctx.fillRect(bg() * w, bg() * h, 1.4, 1.4);
  ctx.fillStyle = `hsl(${currentStar.hue} 80% 72%)`;
  ctx.shadowColor = `hsl(${currentStar.hue} 90% 65%)`; ctx.shadowBlur = 34;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e8e4d8"; ctx.font = `${Math.max(11, h * 0.02)}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.fillText(displayName(currentStar.id, currentStar.code), cx, cy + R * 0.075 + 20);
  for (const p of currentSystem.planets) {
    const orbitR = p.orbit * R;
    ctx.strokeStyle = "rgba(154,167,155,0.28)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, orbitR, orbitR * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    const a = p.angle + t * (0.014 / Math.max(0.2, p.orbit));
    const px = cx + Math.cos(a) * orbitR, py = cy + Math.sin(a) * orbitR * 0.72;
    p._px = px; p._py = py;
    ctx.fillStyle = p.accent;
    ctx.beginPath(); ctx.arc(px, py, p.size * (h / 700 + 0.55), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(7,11,16,0.45)";
    ctx.beginPath(); ctx.arc(px + p.size * 0.32, py - p.size * 0.2, p.size * (h / 700 + 0.4), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8e4d8";
    ctx.fillText(displayName(p.id, p.code), px, py + p.size + 18);
    if (selected && selected.id === p.id) {
      ctx.strokeStyle = "#9fe870"; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(px, py, p.size + 9, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
}

function drawSurface(w, h, t) {
  const p = currentPlanet;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, p.sky[0]); grad.addColorStop(0.52, p.sky[1]); grad.addColorStop(0.53, p.ground); grad.addColorStop(1, p.ground);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  const bg = G.rng("sky:" + p.id);
  ctx.fillStyle = "rgba(232,228,216,0.7)";
  for (let i = 0; i < 110; i++) { const y = bg() * h * 0.46; ctx.fillRect(bg() * w, y, 1.5, 1.5); }
  // companion moon / parent star disc
  ctx.fillStyle = p.accent; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, h * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // distant ridge
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.moveTo(0, h * 0.53);
  const ridge = G.rng("ridge:" + p.id);
  for (let x = 0; x <= 10; x++) ctx.lineTo((w / 10) * x, h * (0.44 + ridge() * 0.08));
  ctx.lineTo(w, h * 0.53); ctx.closePath(); ctx.fill();
  // ground texture marks
  ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 1;
  const gt = G.rng("ground:" + p.id);
  for (let i = 0; i < 70; i++) {
    const x = gt() * w, y = h * (0.55 + gt() * 0.43);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8 + gt() * 22, y); ctx.stroke();
  }
  const unit = Math.min(w, h);
  const drawables = [];
  surfaceData.plants.forEach((pl) => drawables.push({ y: pl.y, fn: () => drawPlant(pl, pl.x * w, pl.y * h, unit, t) }));
  surfaceData.rocks.forEach((r) => drawables.push({ y: r.y, fn: () => {
    ctx.fillStyle = "rgba(20,24,28,0.75)"; ctx.strokeStyle = p.accent; ctx.lineWidth = 1;
    const s = unit * 0.026 * r.size;
    ctx.beginPath();
    for (let i = 0; i < r.facets; i++) {
      const a = (i / r.facets) * Math.PI * 2;
      const px = r.x * w + Math.cos(a) * s, py = r.y * h + Math.sin(a) * s * 0.62 - s * 0.3;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    const name = myName(r.id);
    if (name) { ctx.fillStyle = "#e8e4d8"; ctx.font = `${Math.max(11, unit * 0.016)}px ui-monospace, monospace`; ctx.textAlign = "center"; ctx.fillText(name, r.x * w, r.y * h - s * 1.4); }
  } }));
  memorialsHere().forEach((m) => drawables.push({ y: m.y, fn: () => {
    const s = unit * 0.045;
    ctx.fillStyle = "#1b242e"; ctx.strokeStyle = "#e8b45a"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(m.x * w - s * 0.5, m.y * h); ctx.lineTo(m.x * w - s * 0.34, m.y * h - s * 1.5);
    ctx.lineTo(m.x * w + s * 0.34, m.y * h - s * 1.5); ctx.lineTo(m.x * w + s * 0.5, m.y * h);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e8b45a";
    ctx.beginPath(); ctx.moveTo(m.x * w - s * 0.22, m.y * h - s * 0.95); ctx.lineTo(m.x * w + s * 0.22, m.y * h - s * 0.95); ctx.stroke();
    const name = myName("memorial:" + m.id);
    ctx.fillStyle = "#e8e4d8"; ctx.font = `${Math.max(11, unit * 0.016)}px ui-monospace, monospace`; ctx.textAlign = "center";
    ctx.fillText(name || "memorial", m.x * w, m.y * h - s * 1.75);
  } }));
  surfaceData.critters.forEach((c) => {
    const pos = critterPos(c, t);
    c._pos = pos;
    drawables.push({ y: pos.y, fn: () => drawCritter(c, pos.x * w, pos.y * h, unit, t) });
  });
  pilotsHere().filter((pl) => pl.planet_id === p.id).forEach((pl) => drawables.push({ y: pl.y || 0.75, fn: () => {
    drawPilot((pl.x || 0.3) * w, (pl.y || 0.75) * h, unit, "#e8b45a",
      myName("pilot:" + pl.pilot_id) || "traveler");
  } }));
  drawables.push({ y: avatar.y, fn: () => drawPilot(avatar.x * w, avatar.y * h, unit, "#9fe870", local.selfName || "you") });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
  // weather
  const wx = G.weather(p, Date.now() / 1000);
  if (wx === "rain" || wx === "snow") {
    ctx.strokeStyle = wx === "snow" ? "rgba(240,246,252,0.8)" : "rgba(150,200,230,0.55)";
    ctx.lineWidth = wx === "snow" ? 2 : 1;
    const wr = G.rng("wx" + Math.floor(t * 8));
    for (let i = 0; i < 90; i++) {
      const x = wr() * w, y = wr() * h;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + (wx === "snow" ? Math.sin(t + i) * 3 : 3), y + (wx === "snow" ? 3 : 11)); ctx.stroke();
    }
  } else if (wx === "wind" || wx === "dust haze") {
    ctx.fillStyle = wx === "wind" ? "rgba(232,228,216,0.05)" : "rgba(201,154,91,0.13)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(232,228,216,0.35)";
    for (let i = 0; i < 14; i++) {
      const y = ((i * 67 + t * 90) % h);
      ctx.beginPath(); ctx.moveTo((i * 131 + t * 160) % w, y);
      ctx.lineTo(((i * 131 + t * 160) % w) + 46, y); ctx.stroke();
    }
  }
}
function drawPilot(px, py, unit, color, label) {
  const s = unit * 0.034;
  ctx.save(); ctx.translate(px, py);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, s * 0.14);
  ctx.beginPath(); ctx.arc(0, -s * 1.35, s * 0.42, 0, Math.PI * 2); ctx.stroke(); // helmet
  ctx.beginPath(); ctx.moveTo(0, -s * 0.95); ctx.lineTo(0, -s * 0.1); ctx.stroke(); // torso
  ctx.beginPath(); ctx.moveTo(0, -s * 0.75); ctx.lineTo(-s * 0.55, -s * 0.25);
  ctx.moveTo(0, -s * 0.75); ctx.lineTo(s * 0.55, -s * 0.25); ctx.stroke(); // arms
  ctx.beginPath(); ctx.moveTo(0, -s * 0.1); ctx.lineTo(-s * 0.4, s * 0.75);
  ctx.moveTo(0, -s * 0.1); ctx.lineTo(s * 0.4, s * 0.75); ctx.stroke(); // legs
  ctx.restore();
  ctx.fillStyle = "#e8e4d8"; ctx.font = `${Math.max(11, unit * 0.016)}px ui-monospace, monospace`;
  ctx.textAlign = "center"; ctx.fillText(label, px, py - s * 2.05);
}

function frame(now) {
  const t = now / 1000;
  const w = canvas.width, h = canvas.height;
  if (view === "surface") {
    // avatar eases toward target
    avatar.x += (avatar.tx - avatar.x) * 0.045;
    avatar.y += (avatar.ty - avatar.y) * 0.045;
    drawSurface(w, h, t);
  } else if (view === "system") drawSystem(w, h, t);
  else drawGalaxy(w, h, t);
  requestAnimationFrame(frame);
}

// ---------- canvas input ----------
canvas.addEventListener("click", (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  const w = canvas.width, h = canvas.height;
  if (view === "galaxy") {
    const scale = Math.min(w, h) / 1080;
    let best = null, bestD = 1e9;
    for (const s of stars) {
      const px = 0.5 + (s.x * scale) / w, py = 0.5 + (s.y * scale) / h;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best && bestD < 0.06) {
      if (selected && selected.id === best.id && best.id !== currentStar.id) travelTo(best);
      else if (best.id === currentStar.id) { view = "system"; renderContextList(); }
      else selectEntity(entityForStar(best));
    }
  } else if (view === "system") {
    let best = null, bestD = 1e9;
    for (const p of currentSystem.planets) {
      if (p._px === undefined) continue;
      const d = Math.hypot(p._px / w - x, p._py / h - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && bestD < 0.09) {
      if (selected && selected.id === best.id) landOn(best);
      else selectEntity(entityForPlanet(best));
    }
  } else if (view === "surface" && surfaceData) {
    let best = null, bestD = 0.055;
    const consider = (ent, ex, ey) => {
      const d = Math.hypot(ex - x, (ey - y) * 1.4);
      if (d < bestD) { bestD = d; best = ent; }
    };
    surfaceData.critters.forEach((c) => { if (c._pos) consider(entityForCritter(c), c._pos.x, c._pos.y); });
    surfaceData.plants.forEach((pl) => consider(entityForPlant(pl), pl.x, pl.y));
    surfaceData.rocks.forEach((rk) => consider(entityForRock(rk), rk.x, rk.y));
    memorialsHere().forEach((m) => consider(entityForMemorial(m), m.x, m.y));
    pilotsHere().forEach((pl) => consider(entityForPilot(pl), pl.x || 0.3, pl.y || 0.75));
    if (best) selectEntity(best);
    else if (y > 0.5) { avatar.tx = Math.min(0.98, Math.max(0.02, x)); avatar.ty = Math.min(0.96, Math.max(0.54, y)); }
  }
});
window.addEventListener("keydown", (e) => {
  if (view !== "surface") return;
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const step = 0.045;
  const k = e.key.toLowerCase();
  if (k === "w" || k === "arrowup") avatar.ty = Math.max(0.54, avatar.ty - step);
  else if (k === "s" || k === "arrowdown") avatar.ty = Math.min(0.96, avatar.ty + step);
  else if (k === "a" || k === "arrowleft") avatar.tx = Math.max(0.02, avatar.tx - step);
  else if (k === "d" || k === "arrowright") avatar.tx = Math.min(0.98, avatar.tx + step);
  else return;
  e.preventDefault();
});

// ---------- boot ----------
resize();
renderContextList();
renderEntityCard();
renderClasses();
renderNameList();
refreshServer().then(heartbeat);
setInterval(refreshServer, 12000);
setInterval(heartbeat, 15000);
setInterval(() => {
  $("clock").textContent = new Date().toLocaleString();
  if (view === "surface") $("where").textContent = whereText();
}, 1000);
requestAnimationFrame(frame);
