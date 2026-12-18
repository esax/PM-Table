/* Prime Minister's Table — Interactive RPG Map Application (v2: 16x16 portraits, map popup, favorites) */
(() => {
  const PM_ORDER = ["abe", "suga", "kishida", "ishiba", "takaichi"];
  const ROMAJI = window.PM_ROMAJI;
  const PIX = window.PM_PIXELS;
  const FAV_KEY = "pm_table_favorites_v1";
  const CUISINE_COLOR_KEY = {
    japanese: "japanese", sushi: "japanese", meat: "meat", chinese: "chinese",
    french: "western", italian: "western", western: "western", noodles: "noodles", cafe: "cafe", other: "other"
  };
  function cuisineDot(cat, size) {
    const key = CUISINE_COLOR_KEY[cat] || "other";
    return '<span class="cdot cdot-' + key + (size ? " cdot-" + size : "") + '" aria-hidden="true"></span>';
  }

  const RED_HEART_SVG = '<svg class="pixel-heart" viewBox="0 0 11 10" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><path fill="#000" d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1z"/><path fill="#e53935" d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1z"/><path fill="#ff8a80" d="M2 2h1v1H2z"/></svg>';
  const GOLD_HEART_SVG = '<svg class="pixel-heart" viewBox="0 0 11 10" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><path fill="#000" d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1z"/><path fill="#f5c542" d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1z"/><path fill="#fff8d6" d="M2 2h1v1H2z"/></svg>';

  function loadFavs() {
    try { const v = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); return new Set(Array.isArray(v) ? v : []); }
    catch (e) { return new Set(); }
  }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...state.favs])); } catch (e) { /* storage unavailable */ }
  }

  const state = {
    lang: "ja", pmFilter: "all", cuisineFilter: "all", search: "",
    allStarOnly: false, favOnly: false, selectedId: null,
    data: [], filtered: [], favs: loadFavs(), byId: new Map()
  };

  let map, clusterGroup;
  const markerById = new Map();

  const t = () => window.PM_I18N[state.lang] || window.PM_I18N.ja;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hearts = (n) => n <= 5 ? RED_HEART_SVG.repeat(n) : GOLD_HEART_SVG + '<span class="heart-mult">×' + n + "</span>";
  const portrait = (pm, cls) => '<span class="px16-wrap ' + (cls || "") + '" role="img" aria-label="' + ROMAJI[pm] + '">' + PIX[pm] + "</span>";

  function initMap() {
    map = L.map("map", { center: [35.6762, 139.745], zoom: 13 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Data: 官邸ログ',
      maxZoom: 19
    }).addTo(map);
    clusterGroup = L.markerClusterGroup({
      maxClusterRadius: 44, spiderfyOnMaxZoom: true, showCoverageOnHover: false,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        const sz = count >= 15 ? 38 : 32;
        return L.divIcon({ html: "<div>" + count + "</div>", className: count >= 15 ? "rpg-cluster rpg-cluster-lg" : "rpg-cluster", iconSize: [sz, sz] });
      }
    });
    map.addLayer(clusterGroup);
    map.on("popupopen", (e) => wirePopup(e.popup));
  }

  /* ---------- Shared RPG card (used by the map popup AND the side panel) ---------- */
  function starBtnHtml(r) {
    const L10N = t();
    const on = state.favs.has(r.id);
    return '<button type="button" class="star-btn' + (on ? " on" : "") + '" data-star-id="' + r.id + '" aria-pressed="' + on + '" title="' + esc(on ? L10N.starRemove : L10N.starAdd) + '" aria-label="' + esc(on ? L10N.starRemove : L10N.starAdd) + '">' + (on ? "★" : "☆") + "</button>";
  }

  function visitorsHtml(r) {
    const L10N = t();
    const pms = PM_ORDER.filter((pm) => (r.pm_counts[pm] || 0) > 0)
      .sort((a, b) => (r.pm_counts[b] || 0) - (r.pm_counts[a] || 0));
    return '<div class="visitor-list">' + pms.map((pm) => {
      const cnt = r.pm_counts[pm];
      const vs = r.visits.filter((v) => v.pm === pm);
      const shown = vs.slice(0, 6);
      const dates = shown.map((v) => '<span class="vdate" title="' + esc(v.companions || L10N.noCompanions) + '">' + esc(L10N.dateFmt(v.date)) + "</span>").join("");
      const more = vs.length > shown.length ? '<span class="vdate vmore">+' + (vs.length - shown.length) + "</span>" : "";
      return '<div class="visitor-row">' +
        portrait(pm) +
        '<div class="visitor-body">' +
          '<div class="visitor-top"><span class="visitor-name">' + ROMAJI[pm] + '</span><span class="visitor-hearts">' + hearts(cnt) + '<span class="visitor-count">(' + cnt + ")</span></span></div>" +
          '<div class="visitor-dates">' + dates + more + "</div>" +
        "</div></div>";
    }).join("") + "</div>";
  }

  function cardHtml(r) {
    const L10N = t();
    const name = r.hotel ? r.name + "（" + r.hotel + "）" : r.name;
    const genre = L10N.cuisines[r.category] || r.genre_ja || "";
    return '<div class="rpg-card" data-card-id="' + r.id + '">' +
      '<div class="card-head">' +
        '<div class="card-title"><span class="dialog-cursor">▶</span><span class="card-name">' + esc(name) + "</span>" + (r.closed ? '<span class="badge-closed">' + esc(L10N.closed) + "</span>" : "") + "</div>" +
        '<div class="card-actions">' + starBtnHtml(r) + '<button type="button" class="rpg-close-btn card-close" aria-label="Close">✕</button></div>' +
      "</div>" +
      '<div class="dialog-meta-bar">' +
        '<span class="meta-badge">' + cuisineDot(r.category, "badge") + " " + esc(L10N.cuisineWord) + "：" + esc(genre) + "</span>" +
        (r.tabelog_rating != null ? '<span class="meta-badge meta-rating">★ ' + esc(L10N.tabelogScore) + " " + r.tabelog_rating.toFixed(2) + "</span>" : "") +
        (r.tabelog_url ? '<a class="rpg-btn btn-tabelog" href="' + esc(r.tabelog_url) + '" target="_blank" rel="noopener noreferrer">' + esc(L10N.tabelogBtn) + "</a>" : "") +
      "</div>" +
      '<div class="dialog-address">' + esc(r.area || "") + (r.address && r.address !== r.area ? " · " + esc(r.address) : "") + (r.geo_precision === "area" ? " " + esc(L10N.areaApprox) : "") + "</div>" +
      '<div class="dialog-section-label">' + esc(L10N.partyLabel) + "</div>" +
      visitorsHtml(r) +
    "</div>";
  }

  function wirePopup(popup) {
    const el = popup.getElement();
    if (!el) return;
    const close = el.querySelector(".card-close");
    if (close) close.onclick = () => map.closePopup();
    L.DomEvent.disableClickPropagation(el);
  }

  function openSpot(r, opts) {
    opts = opts || {};
    state.selectedId = r.id;
    document.getElementById("map-hint").classList.add("hidden");
    const marker = markerById.get(r.id);
    const tryOpen = (tries) => {
      const mk = markerById.get(r.id);
      if (!mk) return;
      if (clusterGroup.hasLayer(mk) || tries <= 0) {
        clusterGroup.zoomToShowLayer(mk, () => setTimeout(() => { map.setView([r.lat, r.lng], Math.max(map.getZoom(), 16), { animate: false }); mk.openPopup(); }, 80));
      } else {
        setTimeout(() => tryOpen(tries - 1), 150);
      }
    };
    setTimeout(() => tryOpen(12), 50);
    renderLists();
  }

  function renderSidePanel() {
    const panel = document.getElementById("rpg-dialog");
    const r = state.selectedId ? state.byId.get(state.selectedId) : null;
    if (!r) { panel.classList.add("hidden"); return; }
    panel.innerHTML = cardHtml(r);
    panel.classList.remove("hidden");
    panel.querySelector(".card-close").onclick = () => { panel.classList.add("hidden"); state.selectedId = null; map.closePopup(); renderLists(); };
  }

  function refreshOpenCards() {
    // Re-render popup + side panel in place (after star toggle or language change)
    map.eachLayer(() => {});
    const pop = document.querySelector(".leaflet-popup .rpg-card");
    if (pop) {
      const r = state.byId.get(pop.dataset.cardId);
      if (r) { pop.outerHTML = cardHtml(r); const p = document.querySelector(".leaflet-popup"); if (p) { const c = p.querySelector(".card-close"); if (c) c.onclick = () => map.closePopup(); } }
    }
    if (!document.getElementById("rpg-dialog").classList.contains("hidden")) renderSidePanel();
  }

  function toggleFav(id) {
    if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
    saveFavs();
    refreshOpenCards();
    updateFavButtons();
    const m = markerById.get(id);
    const r = state.byId.get(id);
    if (m && r) {
      const el = m.getElement();
      const pin = el && el.querySelector(".rpg-pin");
      if (pin) {
        const on = state.favs.has(id);
        pin.classList.toggle("fav", on);
        const st = pin.querySelector(".rpg-pin-star");
        if (on && !st) pin.insertAdjacentHTML("beforeend", '<span class="rpg-pin-star">★</span>');
        if (!on && st) st.remove();
      }
    }
    if (state.favOnly) updateMarkers(); else renderLists();
  }

  function updateFavButtons() {
    const n = [...state.favs].filter((id) => state.byId.has(id)).length;
    document.getElementById("fav-count").textContent = n;
    document.getElementById("btn-fav-only").classList.toggle("active", state.favOnly);
  }

  /* ---------- HUD ---------- */
  function applyStaticText() {
    const L10N = t();
    document.documentElement.lang = state.lang;
    document.getElementById("ui-title").textContent = L10N.title;
    document.getElementById("ui-subtitle").textContent = L10N.subtitle;
    document.getElementById("ui-stat-spots").textContent = L10N.statSpots;
    document.getElementById("ui-stat-visits").textContent = L10N.statVisits;
    document.getElementById("search-input").placeholder = L10N.searchPlaceholder;
    document.getElementById("ui-ranking-btn").textContent = L10N.rankingBtn;
    document.getElementById("ui-ranking-title").textContent = L10N.rankingTitle;
    document.getElementById("ui-fav-btn").textContent = L10N.favBtn;
    document.getElementById("ui-fav-title").textContent = L10N.favTitle;
    document.getElementById("ui-fav-only").textContent = L10N.favOnly;
    document.getElementById("ui-hint-text").textContent = L10N.hintText;
    document.getElementById("ui-legend-title").textContent = L10N.legendTitle;
    document.querySelectorAll("#legend-body .rpg-pin").forEach((pin) => {
      Array.from(pin.childNodes).forEach((n) => {
        if (n.nodeType === 3 && n.nodeValue.trim().indexOf("CI_") === 0) {
          const tmp = document.createElement("span");
          tmp.innerHTML = cuisineDot(n.nodeValue.trim().slice(3));
          pin.replaceChild(tmp.firstChild, n);
        }
      });
    });
    document.querySelectorAll("#legend-body [data-cdot]").forEach((el) => {
      const k = el.getAttribute("data-cdot");
      el.textContent = (L10N.dotLabels && L10N.dotLabels[k]) || k;
    });
    const lgClosed = document.getElementById("lg-closed");
    if (lgClosed) lgClosed.textContent = L10N.legendClosed;
    document.getElementById("lg-normal").textContent = L10N.legendNormal;
    document.getElementById("lg-legendary").textContent = L10N.legendLegendary;
    document.getElementById("lg-badge").textContent = L10N.legendBadge;
    document.getElementById("lg-fav").textContent = L10N.legendFav;
    document.getElementById("lg-cluster").textContent = L10N.legendCluster;
    document.getElementById("lg-cluster-lg").textContent = L10N.legendClusterLg;
    document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === state.lang));
    renderPmFilters();
    renderCuisineSelect(); renderCuisineChips();
    refreshOpenCards();
    renderLists();
  }

  function renderPmFilters() {
    const L10N = t();
    const wrap = document.getElementById("pm-filters");
    wrap.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.className = "pm-chip" + (state.pmFilter === "all" ? " active" : "");
    allBtn.textContent = "★ " + L10N.allPms;
    allBtn.onclick = () => { state.pmFilter = "all"; renderPmFilters(); updateMarkers(); };
    wrap.appendChild(allBtn);
    PM_ORDER.forEach((pm) => {
      const visits = state.data.reduce((acc, r) => acc + (r.lat != null ? (r.pm_counts[pm] || 0) : 0), 0);
      const btn = document.createElement("button");
      btn.className = "pm-chip" + (state.pmFilter === pm ? " active" : "");
      btn.innerHTML = portrait(pm, "chip-px") + "<span>" + ROMAJI[pm] + '</span><span class="pm-chip-count">(' + visits + ")</span>";
      btn.onclick = () => { state.pmFilter = pm; renderPmFilters(); updateMarkers(); };
      wrap.appendChild(btn);
    });
  }

  function renderCuisineSelect() {
    const L10N = t();
    const sel = document.getElementById("cuisine-select");
    sel.innerHTML = '<option value="all">' + esc(L10N.allCuisines) + "</option>";
    Object.entries(L10N.cuisines).forEach(([k, label]) => {
      const opt = document.createElement("option");
      opt.value = k; opt.textContent = label;
      if (k === state.cuisineFilter) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function renderCuisineChips() {
    const L10N = t();
    const box = document.getElementById("cuisine-chips");
    if (!box) return;
    box.innerHTML = "";
    const mk = (k, label) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cuisine-chip" + (state.cuisineFilter === k ? " active" : "");
      b.dataset.cuisine = k;
      b.innerHTML = (k === "all" ? "" : cuisineDot(k, "chip")) + "<span>" + esc(label) + "</span>";
      b.addEventListener("click", () => {
        state.cuisineFilter = (state.cuisineFilter === k && k !== "all") ? "all" : k;
        document.getElementById("cuisine-select").value = state.cuisineFilter;
        renderCuisineChips();
        updateMarkers();
      });
      box.appendChild(b);
    };
    mk("all", L10N.allCuisines);
    Object.entries(L10N.cuisines).forEach(([k, label]) => mk(k, label));
  }

  function filterData() {
    const q = state.search.trim().toLowerCase();
    state.filtered = state.data.filter((r) => {
      if (r.lat == null || r.lng == null) return false;
      if (state.pmFilter !== "all" && !(r.pm_counts[state.pmFilter] > 0)) return false;
      if (state.cuisineFilter !== "all" && r.category !== state.cuisineFilter) return false;
      if (state.allStarOnly && Object.keys(r.pm_counts).length < 3) return false;
      if (state.favOnly && !state.favs.has(r.id)) return false;
      if (q) {
        const hay = (r.name + " " + r.hotel + " " + r.area + " " + r.address + " " + r.genre_ja + " " + r.visits.map((v) => v.companions).join(" ")).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updateMarkers() {
    filterData();
    clusterGroup.clearLayers();
    markerById.clear();
    let totalVisits = 0;
    const layers = [];
    state.filtered.forEach((r) => {
      const vCount = state.pmFilter === "all" ? r.total_visits : (r.pm_counts[state.pmFilter] || 0);
      totalVisits += vCount;
      const legendary = r.total_visits >= 10 || Object.keys(r.pm_counts).length >= 3;
      const fav = state.favs.has(r.id);
      const iconHtml = '<div class="rpg-pin' + (legendary ? " legendary" : "") + (fav ? " fav" : "") + (r.closed ? " closed" : "") + '">' + cuisineDot(r.category) +
        (vCount >= 3 ? '<span class="rpg-pin-badge">' + vCount + "</span>" : "") + (fav ? '<span class="rpg-pin-star">★</span>' : "") + "</div>";
      const marker = L.marker([r.lat, r.lng], {
        icon: L.divIcon({ html: iconHtml, className: "", iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] }),
        title: r.name
      });
      marker.bindPopup(() => cardHtml(r), { className: "rpg-popup", maxWidth: 360, minWidth: 290, maxHeight: 470, closeButton: false, autoPanPadding: [16, 16] });
      marker.on("click", () => {
        state.selectedId = r.id;
        document.getElementById("map-hint").classList.add("hidden");
        renderLists();
      });
      markerById.set(r.id, marker);
      layers.push(marker);
    });
    clusterGroup.addLayers(layers);
    document.getElementById("stat-spots").textContent = state.filtered.length;
    document.getElementById("stat-visits").textContent = totalVisits;
    renderLists();
    updateFavButtons();
  }

  function listItemHtml(r, i, withUnstar) {
    const pmCount = Object.keys(r.pm_counts).length;
    return '<div class="ranking-item' + (state.selectedId === r.id ? " sel" : "") + '" data-id="' + r.id + '">' +
      '<div class="ranking-item-top"><span class="ranking-name">' + (i + 1) + ". " + esc(r.name) + (r.hotel ? "（" + esc(r.hotel) + "）" : "") + '</span>' +
      (withUnstar ? '<button type="button" class="star-btn on small" data-star-id="' + r.id + '">★</button>' : '<span class="ranking-visits">♥ ' + r.total_visits + "</span>") + "</div>" +
      '<div class="ranking-sub"><span>' + esc(r.area || r.hotel || "") + "</span>" + (r.tabelog_rating ? "<span>★ " + r.tabelog_rating.toFixed(2) + "</span>" : "") + "<span>" + pmCount + " PM</span><span>♥ " + r.total_visits + "</span></div></div>";
  }

  function renderLists() {
    const L10N = t();
    const rank = document.getElementById("ranking-list");
    rank.innerHTML = state.filtered.slice(0, 60).map((r, i) => listItemHtml(r, i, false)).join("");
    const favList = document.getElementById("fav-list");
    const favs = [...state.favs].map((id) => state.byId.get(id)).filter((r) => r && r.lat != null);
    favList.innerHTML = favs.length ? favs.map((r, i) => listItemHtml(r, i, true)).join("") : '<div class="fav-empty">' + esc(L10N.favEmpty) + "</div>";
    document.querySelectorAll("#ranking-list .ranking-item, #fav-list .ranking-item").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-star-id]")) return;
        const r = state.byId.get(el.dataset.id);
        if (!r) return;
        if (!markerById.has(r.id)) { // hidden by current filters -> relax filters
          state.pmFilter = "all"; state.cuisineFilter = "all"; state.search = ""; state.allStarOnly = false; renderCuisineChips();
          document.getElementById("search-input").value = "";
          document.getElementById("btn-allstar").classList.remove("active");
          renderPmFilters(); renderCuisineSelect(); renderCuisineChips(); updateMarkers();
        }
        openSpot(r);
      });
    });
  }

  function bindEvents() {
    document.addEventListener("click", (e) => {
      const sb = e.target.closest("[data-star-id]");
      if (sb) { e.preventDefault(); e.stopPropagation(); toggleFav(sb.dataset.starId); }
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => btn.addEventListener("click", () => { state.lang = btn.dataset.lang; applyStaticText(); }));
    document.getElementById("cuisine-select").addEventListener("change", (e) => { state.cuisineFilter = e.target.value; renderCuisineChips(); updateMarkers(); });
    document.getElementById("search-input").addEventListener("input", (e) => { state.search = e.target.value; updateMarkers(); });
    document.getElementById("btn-allstar").addEventListener("click", (e) => { state.allStarOnly = !state.allStarOnly; e.currentTarget.classList.toggle("active", state.allStarOnly); updateMarkers(); });
    document.getElementById("btn-ranking").addEventListener("click", () => {
      document.getElementById("fav-drawer").classList.add("hidden");
      document.getElementById("ranking-drawer").classList.toggle("hidden");
    });
    document.getElementById("close-ranking").addEventListener("click", () => document.getElementById("ranking-drawer").classList.add("hidden"));
    document.getElementById("btn-fav").addEventListener("click", () => {
      document.getElementById("ranking-drawer").classList.add("hidden");
      document.getElementById("fav-drawer").classList.toggle("hidden");
      renderLists();
    });
    document.getElementById("legend-toggle").addEventListener("click", () => {
      const box = document.getElementById("map-legend");
      box.classList.toggle("collapsed");
      document.getElementById("legend-caret").textContent = box.classList.contains("collapsed") ? "▸" : "▾";
    });
    L.DomEvent.disableClickPropagation(document.getElementById("map-legend"));
    L.DomEvent.disableScrollPropagation(document.getElementById("map-legend"));
    document.getElementById("close-fav").addEventListener("click", () => document.getElementById("fav-drawer").classList.add("hidden"));
    document.getElementById("btn-fav-only").addEventListener("click", () => { state.favOnly = !state.favOnly; updateMarkers(); });
  }

  async function boot() {
    initMap();
    bindEvents();
    const res = await fetch("data/restaurants.json");
    state.data = await res.json();
    state.data.forEach((r) => state.byId.set(r.id, r));
    applyStaticText();
    updateMarkers();
  }

  boot().catch((err) => console.error("Boot error:", err));
})();
