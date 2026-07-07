/* ============================================================
   Forge de Cartes — app hors-ligne (localStorage only)
   ============================================================ */

const RARITIES = [
  { key: "commune",    letter: "c", label: "Commune",    weight: 60, color: "#8B8FA3", dim: "#3A3846", glow: false, gradient: "linear-gradient(160deg,#2A2836 0%,#201E29 100%)" },
  { key: "rare",       letter: "r", label: "Rare",       weight: 25, color: "#7C5CFF", dim: "#3B3163", glow: true,  gradient: "linear-gradient(160deg,#2E2A57 0%,#1E1B33 100%)" },
  { key: "epique",     letter: "e", label: "Épique",     weight: 12, color: "#C44FD9", dim: "#4A2455", glow: true,  gradient: "linear-gradient(160deg,#4A1F57 0%,#241531 100%)" },
  { key: "legendaire", letter: "l", label: "Légendaire", weight: 3,  color: "#D4AF37", dim: "#5B4A1B", glow: true,  gradient: "linear-gradient(160deg,#4A3A14 0%,#2A2013 100%)" },
];
const TYPES = [
  { key: "Personnage", letter: "P", emoji: "🧙" },
  { key: "Artefact",   letter: "A", emoji: "💎" },
  { key: "Sortilège",  letter: "S", emoji: "🪄" },
  { key: "Lieu",       letter: "L", emoji: "🏔️" },
];

const rarityInfo = (key) => RARITIES.find(r => r.key === key) || RARITIES[0];
const typeInfo = (key) => TYPES.find(t => t.key === key) || TYPES[0];

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(36).slice(2));

const weightedRarityRoll = () => {
  const total = RARITIES.reduce((s, r) => s + r.weight, 0);
  let roll = Math.random() * total;
  for (const r of RARITIES) { if (roll < r.weight) return r.key; roll -= r.weight; }
  return RARITIES[0].key;
};
const pickCardForRarity = (pool, rarityKey) => {
  const candidates = pool.filter(c => c.rarity === rarityKey);
  const source = candidates.length ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
};

function resizeImage(file, maxDim = 320, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) { height = Math.round(height * maxDim / width); width = maxDim; }
        else if (height > maxDim) { width = Math.round(width * maxDim / height); height = maxDim; }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------------- persistence ---------------- */
const STARTER_POOL = [
  { id: uid(), name: "Garde du Seuil", description: "Un veilleur muet posté à la lisière du monde connu.", type: "Personnage", rarity: "commune", image: null, stats: { force: 5, defense: 6, vitesse: 3 } },
  { id: uid(), name: "Lame de Verre Noir", description: "Forgée dans l'obsidienne, elle ne rouille jamais.", type: "Artefact", rarity: "rare", image: null, stats: { force: 7, defense: 2, vitesse: 6 } },
  { id: uid(), name: "Murmure des Cendres", description: "Un sortilège qui réveille ce qui dormait sous la terre brûlée.", type: "Sortilège", rarity: "epique", image: null, stats: { force: 8, defense: 3, vitesse: 5 } },
  { id: uid(), name: "Citadelle Suspendue", description: "Une cité qui flotte au-dessus des tempêtes.", type: "Lieu", rarity: "legendaire", image: null, stats: { force: 4, defense: 9, vitesse: 1 } },
];

function loadJSON(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch { return fallback; }
}
function saveJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error(e); } }

const state = {
  tab: "booster",
  pool: loadJSON("tcg_pool", STARTER_POOL),
  collection: loadJSON("tcg_collection", []),
  profile: loadJSON("tcg_profile", { name: "Toi", pfp: null, showcase: null }),
  boosterPhase: "idle",
  revealed: [],
  flipped: [],
  collectionFilters: { type: "Tous", rarity: "Tous" },
  creationForm: { name: "", description: "", type: "Personnage", rarity: "commune", image: null, stats: { force: 5, defense: 5, vitesse: 5 } },
};

const persistPool = () => saveJSON("tcg_pool", state.pool);
const persistCollection = () => saveJSON("tcg_collection", state.collection);
const persistProfile = () => saveJSON("tcg_profile", state.profile);

/* ---------------- toast ---------------- */
let toastTimer;
function toast(msg) {
  clearTimeout(toastTimer);
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg;
  el.style.display = "block";
  toastTimer = setTimeout(() => { el.style.display = "none"; }, 2600);
}

/* ---------------- card rendering ---------------- */
function statRow(label, value, color) {
  return `<div class="stat-row">
    <span class="stat-label">${label}</span>
    <div class="stat-track"><div class="stat-fill" style="width:${value * 10}%;background:${color}"></div></div>
    <span class="stat-value" style="color:${color}">${value}</span>
  </div>`;
}

function cardFaceHTML(card, { size = "md", badge = null, source = null } = {}) {
  const info = rarityInfo(card.rarity);
  const t = typeInfo(card.type);
  const border = `1.5px solid ${info.color}`;
  const glow = info.glow ? `box-shadow:0 0 20px ${info.color}55;` : "";
  const img = card.image ? `<img src="${card.image}" alt="">` : t.emoji;
  const shimmer = card.rarity === "legendaire" ? `<div class="legend-shimmer"></div>` : "";
  const desc = size !== "sm" ? `<div class="card-desc">${escapeHTML(card.description || "Aucune description.")}</div>` : "";
  const src = source && size !== "sm" ? `<div class="card-source">reçu de @${escapeHTML(source)}</div>` : "";
  const stats = size !== "sm"
    ? `<div class="card-stats">${statRow("Force", card.stats.force, info.color)}${statRow("Défense", card.stats.defense, info.color)}${statRow("Vitesse", card.stats.vitesse, info.color)}</div>`
    : `<div class="card-type-footer">${t.key}</div>`;
  const badgeHTML = badge ? `<div class="card-badge" style="border:1px solid ${info.color};color:${info.color}">×${badge}</div>` : "";

  return `<div class="card-face size-${size}" style="background:${info.gradient};border:${border};${glow}">
    ${badgeHTML}
    <div class="card-ribbon">
      <span class="card-rarity-label" style="color:${info.color}">${info.label}</span>
      <span style="font-size:13px">${t.emoji}</span>
    </div>
    <div class="card-image">${img}${shimmer}</div>
    <div class="card-name">${escapeHTML(card.name || "Sans titre")}</div>
    ${desc}${src}${stats}
  </div>`;
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

/* ============================================================
   BOOSTER TAB
   ============================================================ */
function renderBooster() {
  const canOpen = state.pool.length > 0;
  let inner = "";

  if (state.boosterPhase === "idle") {
    inner = `
      <button id="pack-btn" class="pack-btn" ${canOpen ? "" : "disabled"}>
        <div class="pack-inner">
          <div style="font-size:42px">📦</div>
          <div style="text-align:center">
            <div style="font-family:'Cinzel',serif;font-size:14px;font-weight:600">Booster Standard</div>
            <div style="font-size:10px;color:#A79FC0;margin-top:2px">5 cartes</div>
          </div>
        </div>
      </button>
      <button id="open-btn" class="btn-primary" style="width:220px;margin:28px auto 0;display:block" ${canOpen ? "" : "disabled"}>Ouvrir le booster</button>
      ${!canOpen ? `<p class="page-sub" style="text-align:center;margin:16px auto 0">Crée au moins une carte dans l'onglet Création avant d'ouvrir un booster.</p>` : ""}
    `;
  } else if (state.boosterPhase === "shaking") {
    inner = `<div class="pack-btn pack-shake" style="margin:0 auto"></div>`;
  } else if (state.boosterPhase === "revealing") {
    const cards = state.revealed.map((card, i) => `
      <div class="flip-scene">
        <div class="flip-inner ${state.flipped.includes(i) ? "flipped" : ""}">
          <div class="flip-front">✨</div>
          <div class="flip-back">${cardFaceHTML(card, { size: "sm", source: card.creator })}</div>
        </div>
      </div>`).join("");
    const allFlipped = state.flipped.length === state.revealed.length;
    inner = `
      <div class="grid-2" style="max-width:360px;margin:0 auto">${cards}</div>
      ${allFlipped ? `<button id="reset-btn" class="btn-primary" style="width:220px;margin:28px auto 0;display:block">Ouvrir un autre booster</button>` : ""}
    `;
  }

  return `
    <h1 class="page-title" style="text-align:center">Ouverture de booster</h1>
    <p class="page-sub" style="text-align:center;margin-left:auto;margin-right:auto">Chaque booster tire 5 cartes parmi celles que tu as créées ou reçues.</p>
    ${inner}
  `;
}

function attachBoosterEvents() {
  const packBtn = document.getElementById("pack-btn");
  const openBtn = document.getElementById("open-btn");
  const resetBtn = document.getElementById("reset-btn");
  const startOpening = () => {
    if (state.pool.length === 0 || state.boosterPhase !== "idle") return;
    state.boosterPhase = "shaking";
    render();
    setTimeout(() => {
      const picks = Array.from({ length: 5 }).map(() => {
        const rarity = weightedRarityRoll();
        const card = pickCardForRarity(state.pool, rarity);
        return { ...card, pulledId: uid() };
      });
      state.collection = [...state.collection, ...picks];
      persistCollection();
      state.revealed = picks;
      state.flipped = [];
      state.boosterPhase = "revealing";
      render();
      picks.forEach((_, i) => {
        setTimeout(() => {
          state.flipped = [...state.flipped, i];
          render();
        }, 320 + i * 220);
      });
    }, 650);
  };
  if (packBtn) packBtn.onclick = startOpening;
  if (openBtn) openBtn.onclick = startOpening;
  if (resetBtn) resetBtn.onclick = () => { state.boosterPhase = "idle"; state.revealed = []; state.flipped = []; render(); };
}

/* ============================================================
   COLLECTION TAB
   ============================================================ */
function groupedCollection() {
  const map = new Map();
  state.collection.forEach(card => {
    if (map.has(card.id)) map.get(card.id).count += 1;
    else map.set(card.id, { card, count: 1 });
  });
  return Array.from(map.values());
}

function renderCollection() {
  const grouped = groupedCollection();
  const filtered = grouped.filter(({ card }) => {
    const typeOk = state.collectionFilters.type === "Tous" || card.type === state.collectionFilters.type;
    const rarityOk = state.collectionFilters.rarity === "Tous" || card.rarity === state.collectionFilters.rarity;
    return typeOk && rarityOk;
  });

  const typeChips = ["Tous", ...TYPES.map(t => t.key)].map(t =>
    `<button class="chip ${state.collectionFilters.type === t ? "active" : ""}" data-type-filter="${t}">${t}</button>`).join("");
  const rarityChips = ["Tous", ...RARITIES.map(r => r.label)].map(r => {
    const robj = RARITIES.find(x => x.label === r);
    const active = r === "Tous" ? state.collectionFilters.rarity === "Tous" : state.collectionFilters.rarity === robj.key;
    return `<button class="chip rarity ${active ? "active" : ""}" data-rarity-filter="${robj ? robj.key : "Tous"}">${r}</button>`;
  }).join("");

  let body;
  if (filtered.length === 0) {
    body = `<div class="empty-state">🗂️<br/><br/>${state.collection.length === 0 ? "Ta collection est vide. Ouvre un booster pour commencer." : "Aucune carte ne correspond à ces filtres."}</div>`;
  } else {
    body = `<div class="grid-2">${filtered.map(({ card, count }) =>
      `<div data-open-card="${card.pulledId}">${cardFaceHTML(card, { size: "sm", badge: count > 1 ? count : null })}</div>`).join("")}</div>`;
  }

  return `
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h1 class="page-title">Collection</h1>
      <span style="font-size:11px;color:#A79FC0;font-family:'JetBrains Mono',monospace">${grouped.length} carte${grouped.length > 1 ? "s" : ""} · ${state.collection.length} copie${state.collection.length > 1 ? "s" : ""}</span>
    </div>
    <div class="chip-row">${typeChips}</div>
    <div class="chip-row" style="margin-bottom:20px">${rarityChips}</div>
    ${body}
  `;
}

function attachCollectionEvents() {
  document.querySelectorAll("[data-type-filter]").forEach(btn => {
    btn.onclick = () => { state.collectionFilters.type = btn.dataset.typeFilter; render(); };
  });
  document.querySelectorAll("[data-rarity-filter]").forEach(btn => {
    btn.onclick = () => { state.collectionFilters.rarity = btn.dataset.rarityFilter; render(); };
  });
  document.querySelectorAll("[data-open-card]").forEach(el => {
    el.onclick = () => {
      const card = state.collection.find(c => c.pulledId === el.dataset.openCard);
      if (card) openCardDetailModal(card);
    };
  });
}

function openCardDetailModal(card) {
  const overlay = document.createElement("div");
  overlay.className = "overlay center";
  overlay.innerHTML = `
    <div style="width:100%;max-width:280px">
      ${cardFaceHTML(card, { size: "lg", source: card.receivedFrom })}
      <div style="display:flex;gap:8px;margin-top:14px">
        <button class="btn-ghost" style="flex:1" id="modal-close">Fermer</button>
        <button class="btn-ghost" style="flex:1" id="modal-share">Partager</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelector("#modal-close").onclick = () => overlay.remove();
  overlay.querySelector("#modal-share").onclick = () => { overlay.remove(); openShareSheet(card); };
}

/* ============================================================
   CREATION TAB
   ============================================================ */
function renderCreation() {
  const f = state.creationForm;
  const typeButtons = TYPES.map(t => `
    <button class="type-opt ${f.type === t.key ? "active" : ""}" data-type-opt="${t.key}">
      <span class="em">${t.emoji}</span>${t.key}
    </button>`).join("");
  const rarityButtons = RARITIES.map(r => `
    <button class="rarity-opt ${f.rarity === r.key ? "active" : ""}" data-rarity-opt="${r.key}"
      style="border-color:${r.color};background:${f.rarity === r.key ? r.color : "rgba(255,255,255,0.05)"};color:${f.rarity === r.key ? "#14121F" : r.color}">
      ${r.label}
    </button>`).join("");

  const poolList = state.pool.length === 0
    ? `<p style="font-size:12px;color:#8B8FA3">Aucune carte créée pour l'instant.</p>`
    : state.pool.map(card => {
        const info = rarityInfo(card.rarity);
        const t = typeInfo(card.type);
        return `<div class="rounded-list-item">
          <div class="thumb" style="background:${info.gradient};border:1px solid ${info.color}">${card.image ? `<img src="${card.image}">` : t.emoji}</div>
          <div class="grow">
            <div class="truncate" style="font-size:13px">${escapeHTML(card.name)}</div>
            <div style="font-size:10px;color:${info.color}">${info.label} · ${card.type}</div>
          </div>
          <button class="icon-btn" data-share-pool="${card.id}">🔗</button>
          <button class="icon-btn" data-delete-pool="${card.id}">🗑️</button>
        </div>`;
      }).join("");

  return `
    <h1 class="page-title">Création de carte</h1>
    <p class="page-sub">Les cartes créées ici composent le contenu de tes boosters.</p>

    <div id="creation-preview" style="width:160px;margin:0 auto 24px"></div>

    <div style="display:flex;flex-direction:column;gap:16px">
      <div>
        <label class="field-label">Nom</label>
        <input id="f-name" class="field-input" placeholder="Ex : Sentinelle de Cendre" value="${escapeHTML(f.name)}" />
      </div>
      <div>
        <label class="field-label">Description</label>
        <textarea id="f-desc" class="field-input" rows="2" style="resize:none" placeholder="Quelques mots sur cette carte...">${escapeHTML(f.description)}</textarea>
      </div>
      <div>
        <label class="field-label">Image</label>
        <input type="file" accept="image/*" id="f-image" style="display:none" />
        <label for="f-image" class="field-input" style="display:flex;align-items:center;gap:8px;cursor:pointer">
          <span id="f-image-label">${f.image ? "🖼️ Image sélectionnée" : "⬆️ Choisir une image"}</span>
        </label>
      </div>
      <div>
        <label class="field-label">Type</label>
        <div class="type-grid" id="type-grid">${typeButtons}</div>
      </div>
      <div>
        <label class="field-label">Rareté</label>
        <div class="rarity-grid" id="rarity-grid">${rarityButtons}</div>
      </div>
      <div>
        ${["force", "defense", "vitesse"].map(s => `
          <div class="slider-row">
            <div class="slider-head"><span class="lab">${s}</span><span class="val" id="val-${s}">${f.stats[s]}</span></div>
            <input type="range" min="0" max="10" value="${f.stats[s]}" id="slider-${s}" />
          </div>`).join("")}
      </div>
      <button id="submit-card" class="btn-primary" ${f.name.trim() ? "" : "disabled"}>Ajouter au pool de cartes</button>
    </div>

    <div style="margin-top:36px">
      <h2 style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#A79FC0;margin-bottom:12px">Cartes créées (${state.pool.length})</h2>
      ${poolList}
    </div>
  `;
}

function updateCreationPreview() {
  const el = document.getElementById("creation-preview");
  if (el) el.innerHTML = cardFaceHTML({ ...state.creationForm, id: "preview" }, { size: "sm" });
}

function attachCreationEvents() {
  updateCreationPreview();
  const f = state.creationForm;

  document.getElementById("f-name").oninput = (e) => { f.name = e.target.value; updateCreationPreview(); document.getElementById("submit-card").disabled = !f.name.trim(); };
  document.getElementById("f-desc").oninput = (e) => { f.description = e.target.value; updateCreationPreview(); };
  document.getElementById("f-image").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    f.image = await resizeImage(file);
    document.getElementById("f-image-label").textContent = "🖼️ Image sélectionnée";
    updateCreationPreview();
  };

  document.querySelectorAll("[data-type-opt]").forEach(btn => {
    btn.onclick = () => {
      f.type = btn.dataset.typeOpt;
      document.querySelectorAll("[data-type-opt]").forEach(b => b.classList.toggle("active", b.dataset.typeOpt === f.type));
      updateCreationPreview();
    };
  });
  document.querySelectorAll("[data-rarity-opt]").forEach(btn => {
    btn.onclick = () => {
      f.rarity = btn.dataset.rarityOpt;
      document.querySelectorAll("[data-rarity-opt]").forEach(b => {
        const r = rarityInfo(b.dataset.rarityOpt);
        const active = b.dataset.rarityOpt === f.rarity;
        b.classList.toggle("active", active);
        b.style.background = active ? r.color : "rgba(255,255,255,0.05)";
        b.style.color = active ? "#14121F" : r.color;
      });
      updateCreationPreview();
    };
  });
  ["force", "defense", "vitesse"].forEach(s => {
    document.getElementById(`slider-${s}`).oninput = (e) => {
      f.stats[s] = Number(e.target.value);
      document.getElementById(`val-${s}`).textContent = f.stats[s];
      updateCreationPreview();
    };
  });

  document.getElementById("submit-card").onclick = () => {
    if (!f.name.trim()) return;
    const card = { id: uid(), name: f.name.trim(), description: f.description, type: f.type, rarity: f.rarity, image: f.image, stats: { ...f.stats } };
    state.pool = [card, ...state.pool];
    persistPool();
    state.creationForm = { name: "", description: "", type: "Personnage", rarity: "commune", image: null, stats: { force: 5, defense: 5, vitesse: 5 } };
    render();
    toast("Carte ajoutée au pool ✨");
  };

  document.querySelectorAll("[data-delete-pool]").forEach(btn => {
    btn.onclick = () => {
      state.pool = state.pool.filter(c => c.id !== btn.dataset.deletePool);
      persistPool();
      render();
    };
  });
  document.querySelectorAll("[data-share-pool]").forEach(btn => {
    btn.onclick = () => {
      const card = state.pool.find(c => c.id === btn.dataset.sharePool);
      if (card) openShareSheet(card);
    };
  });
}

/* ============================================================
   PROFILE TAB
   ============================================================ */
function avatarInitial(name) { return (name || "?").trim()[0]?.toUpperCase() || "?"; }
function avatarColor(name = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const hues = ["#7C5CFF", "#C44FD9", "#D4AF37", "#4FA3D9", "#4FD9A3"];
  return hues[Math.abs(hash) % hues.length];
}

function renderProfile() {
  const p = state.profile;
  const uniquePool = groupedCollection();
  const showcase = state.collection.find(c => c.pulledId === p.showcase);

  return `
    <h1 class="page-title">Profil</h1>
    <p class="page-sub">Ton identité locale. Le partage avec tes amis se fait par QR code ou par fichier (AirDrop / iMessage), sans connexion internet.</p>

    <div style="display:flex;align-items:center;gap:16px;margin-bottom:24px">
      <input type="file" accept="image/*" id="pfp-input" style="display:none" />
      <label for="pfp-input" class="avatar" id="pfp-preview" style="background:${p.pfp ? "transparent" : avatarColor(p.name)};cursor:pointer">
        ${p.pfp ? `<img src="${p.pfp}">` : avatarInitial(p.name)}
      </label>
      <div style="flex:1">
        <input id="name-input" class="field-input" value="${escapeHTML(p.name)}" placeholder="Ton nom" style="margin-bottom:6px" />
        <div style="font-size:11px;color:#A79FC0">${uniquePool.length} cartes en collection</div>
      </div>
    </div>

    <div style="margin-bottom:28px">
      <h2 style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#A79FC0;margin-bottom:10px">⭐ Carte phare</h2>
      ${showcase
        ? `<div style="width:140px" id="showcase-open">${cardFaceHTML(showcase, { size: "sm" })}</div>`
        : `<button id="showcase-open" class="btn-ghost" style="width:140px;aspect-ratio:3/4.2;border:1.5px dashed rgba(255,255,255,0.2);background:none;color:#8B8FA3;font-size:11px">Choisir une carte</button>`}
    </div>

    <div style="margin-bottom:28px">
      <h2 style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#A79FC0;margin-bottom:10px">📤 Partager mes cartes</h2>
      <button id="export-pool" class="btn-ghost" style="width:100%;margin-bottom:8px">Exporter tout mon pool (fichier)</button>
      <p style="font-size:11px;color:#6B7280">Envoie le fichier obtenu par AirDrop ou iMessage — ton ami l'importe ci-dessous.</p>
    </div>

    <div style="margin-bottom:12px">
      <h2 style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#A79FC0;margin-bottom:10px">📥 Recevoir une carte</h2>
      <div style="display:flex;gap:8px">
        <button id="scan-qr" class="btn-ghost" style="flex:1">📷 Scanner un QR</button>
        <button id="import-file" class="btn-ghost" style="flex:1">📁 Importer un fichier</button>
      </div>
    </div>
  `;
}

function attachProfileEvents() {
  const p = state.profile;
  document.getElementById("name-input").oninput = (e) => { p.name = e.target.value; persistProfile(); };
  document.getElementById("pfp-input").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    p.pfp = await resizeImage(file, 220, 0.75);
    persistProfile();
    render();
  };
  document.getElementById("showcase-open").onclick = openShowcasePicker;
  document.getElementById("export-pool").onclick = exportPool;
  document.getElementById("scan-qr").onclick = openQRScanner;
  document.getElementById("import-file").onclick = () => document.getElementById("file-import-input").click();
}

function openShowcasePicker() {
  const cards = groupedCollection();
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `
    <div class="sheet">
      <div class="sheet-title">Choisir une carte phare</div>
      <div class="sheet-sub">Elle représente ton profil.</div>
      ${cards.length === 0
        ? `<p style="font-size:12px;color:#8B8FA3">Ouvre un booster pour avoir des cartes.</p>`
        : `<div class="grid-3">${cards.map(({ card }) => `<div data-pick="${card.pulledId}">${cardFaceHTML(card, { size: "sm" })}</div>`).join("")}</div>`}
    </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelectorAll("[data-pick]").forEach(el => {
    el.onclick = () => { state.profile.showcase = el.dataset.pick; persistProfile(); overlay.remove(); render(); };
  });
}

/* ============================================================
   SHARE (QR + file export) / IMPORT
   ============================================================ */
function compactCard(card) {
  const t = typeInfo(card.type), r = rarityInfo(card.rarity);
  return { n: card.name, d: (card.description || "").slice(0, 90), t: t.letter, r: r.letter, s: [card.stats.force, card.stats.defense, card.stats.vitesse] };
}
function expandCompactCard(c) {
  const t = TYPES.find(x => x.letter === c.t) || TYPES[0];
  const r = RARITIES.find(x => x.letter === c.r) || RARITIES[0];
  return { id: uid(), name: c.n, description: c.d, type: t.key, rarity: r.key, image: null, stats: { force: c.s[0], defense: c.s[1], vitesse: c.s[2] } };
}

function openShareSheet(card) {
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `
    <div class="sheet">
      <div class="sheet-title">Partager "${escapeHTML(card.name)}"</div>
      <div class="sheet-sub">Par QR (sans image, à scanner en vrai) ou par fichier (avec image, via AirDrop).</div>
      <button id="share-qr" class="btn-ghost" style="width:100%;margin-bottom:8px">📱 Générer le QR code</button>
      <button id="share-file" class="btn-ghost" style="width:100%">📁 Exporter en fichier</button>
    </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelector("#share-qr").onclick = () => { overlay.remove(); showQRCode(card); };
  overlay.querySelector("#share-file").onclick = () => { overlay.remove(); exportSingleCard(card); };
}

function showQRCode(card) {
  const payload = JSON.stringify({ app: "tcgforge", card: compactCard(card) });
  const overlay = document.createElement("div");
  overlay.className = "overlay center";
  overlay.innerHTML = `
    <div style="text-align:center">
      <div class="qr-box" id="qr-target" style="width:220px;height:220px"></div>
      <p style="font-size:11px;color:#A79FC0;margin-top:14px;max-width:240px">Ton ami ouvre son app → Profil → Scanner un QR, et pointe sa caméra ici. L'image ne se transmet pas par ce moyen.</p>
      <button class="btn-ghost" id="qr-close" style="margin-top:14px">Fermer</button>
    </div>`;
  document.body.appendChild(overlay);
  new QRCode(overlay.querySelector("#qr-target"), { text: payload, width: 200, height: 200, colorDark: "#14121F", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
  overlay.querySelector("#qr-close").onclick = () => overlay.remove();
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
}

function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
function slug(str) { return (str || "carte").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

function exportSingleCard(card) {
  downloadJSON({ app: "tcgforge", type: "single", from: state.profile.name, card }, `${slug(card.name)}.tcgcard.json`);
  toast("Fichier exporté — envoie-le par AirDrop ou iMessage");
}
function exportPool() {
  if (state.pool.length === 0) { toast("Ton pool est vide."); return; }
  downloadJSON({ app: "tcgforge", type: "pool", from: state.profile.name, cards: state.pool }, `pool-${slug(state.profile.name)}.tcgcard.json`);
  toast("Pool exporté — envoie-le par AirDrop ou iMessage");
}

function importPayload(payload, sourceName) {
  if (!payload || payload.app !== "tcgforge") { toast("Fichier non reconnu."); return; }
  if (payload.type === "single" && payload.card) {
    const card = { ...payload.card, id: payload.card.id || uid() };
    const pulled = { ...card, pulledId: uid(), receivedFrom: payload.from || sourceName || "un ami" };
    state.collection = [...state.collection, pulled];
    state.pool = [{ ...card }, ...state.pool];
    persistCollection(); persistPool();
    toast(`Carte "${card.name}" reçue — ajoutée à ta collection et à ton pool`);
    render();
  } else if (payload.type === "pool" && Array.isArray(payload.cards)) {
    const withNewIds = payload.cards.map(c => ({ ...c, id: uid() }));
    state.pool = [...withNewIds, ...state.pool];
    persistPool();
    toast(`${withNewIds.length} cartes ajoutées à ton pool`);
    render();
  } else {
    toast("Format de fichier non reconnu.");
  }
}

document.getElementById("file-import-input").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try { importPayload(JSON.parse(reader.result)); }
    catch { toast("Impossible de lire ce fichier."); }
  };
  reader.readAsText(file);
});

/* ---------------- QR scanner ---------------- */
function openQRScanner() {
  const overlay = document.createElement("div");
  overlay.className = "overlay center";
  overlay.innerHTML = `
    <div style="width:100%">
      <video id="qr-video" autoplay playsinline muted></video>
      <p style="font-size:11px;color:#A79FC0;margin-top:12px;text-align:center">Pointe la caméra vers le QR de ton ami.</p>
      <button class="btn-ghost" id="qr-scan-close" style="width:100%;margin-top:10px">Annuler</button>
    </div>`;
  document.body.appendChild(overlay);
  const video = overlay.querySelector("#qr-video");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let stream, raf, stopped = false;

  const stop = () => {
    stopped = true;
    if (raf) cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach(t => t.stop());
    overlay.remove();
  };
  overlay.querySelector("#qr-scan-close").onclick = stop;

  navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
    .then(s => {
      stream = s;
      video.srcObject = s;
      const tick = () => {
        if (stopped) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth; canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code) {
            try {
              const payload = JSON.parse(code.data);
              if (payload.app === "tcgforge" && payload.card) {
                const card = expandCompactCard(payload.card);
                const pulled = { ...card, pulledId: uid(), receivedFrom: "un ami (QR)" };
                state.collection = [...state.collection, pulled];
                state.pool = [{ ...card }, ...state.pool];
                persistCollection(); persistPool();
                toast(`Carte "${card.name}" reçue par QR ✨`);
                stop();
                render();
                return;
              }
            } catch { /* not our format, keep scanning */ }
          }
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    })
    .catch(() => { toast("Caméra indisponible ou refusée."); stop(); });
}

/* ============================================================
   ROUTER / RENDER
   ============================================================ */
function render() {
  const screen = document.getElementById("screen");
  if (state.tab === "booster") { screen.innerHTML = renderBooster(); attachBoosterEvents(); }
  else if (state.tab === "collection") { screen.innerHTML = renderCollection(); attachCollectionEvents(); }
  else if (state.tab === "creation") { screen.innerHTML = renderCreation(); attachCreationEvents(); }
  else if (state.tab === "profil") { screen.innerHTML = renderProfile(); attachProfileEvents(); }

  document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === state.tab));
}

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.onclick = () => { state.tab = btn.dataset.tab; render(); };
});

render();
