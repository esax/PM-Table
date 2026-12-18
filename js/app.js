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
  /* North-to-south. Used to match addresses and to break count ties. */
  const PREFECTURES = [
    "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県",
    "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県",
    "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県",
    "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県",
    "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"
  ];
  const SHORT_PREFECTURES = [["神奈川", "神奈川県"], ["東京", "東京都"], ["大阪", "大阪府"], ["京都", "京都府"]];
  const OVERSEAS = "overseas";

  function matchFullPrefecture(text) {
    if (!text) return null;
    for (let i = 0; i < PREFECTURES.length; i++) {
      if (text.indexOf(PREFECTURES[i]) !== -1) return PREFECTURES[i];
    }
    return null;
  }

  function matchShortPrefecture(text) {
    if (!text) return null;
    for (let i = 0; i < SHORT_PREFECTURES.length; i++) {
      if (text.indexOf(SHORT_PREFECTURES[i][0]) !== -1) return SHORT_PREFECTURES[i][1];
    }
    return null;
  }

  function detectPrefecture(r) {
    const address = (r.address || "").trim();
    const area = (r.area || "").trim();
    if (address) return matchFullPrefecture(address) || matchShortPrefecture(address);
    return matchFullPrefecture(area) || matchShortPrefecture(area);
  }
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
    lang: "ja", pmFilter: "all", cuisineFilter: "all", prefectureFilter: "all",
    allStarOnly: false, favOnly: false, hideClosed: false, selectedId: null,
    data: [], filtered: [], favs: loadFavs(), byId: new Map()
  };

  let map, clusterGroup;

  function attributionText(L10N) {
    const credit = (L10N && L10N.mapCredit) || "首相動静2012-2026";
    return '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | ' + credit;
  }
  const markerById = new Map();
  const mobileQuery = window.matchMedia("(max-width: 768px)");
  let layoutMobile = mobileQuery.matches;
  let mapResizeTimer = 0;
  let legendStateBeforeMobile = null;

  function setLegendCollapsed(collapsed) {
    const legend = document.getElementById("map-legend");
    legend.classList.toggle("collapsed", collapsed);
    const caret = document.getElementById("legend-caret");
    if (caret) caret.textContent = collapsed ? "▸" : "▾";
  }

  function isMobile() { return mobileQuery.matches; }

  function refreshMapSize() {
    if (!map) return;
    map.invalidateSize({ animate: false });
  }

  function scheduleMapSize() {
    clearTimeout(mapResizeTimer);
    mapResizeTimer = setTimeout(refreshMapSize, 50);
  }

  function popupOptions() {
    const mobile = isMobile();
    const vw = window.innerWidth || 390;
    const maxW = mobile ? Math.min(300, Math.max(180, vw - 32)) : 360;
    const minW = mobile ? Math.min(maxW, Math.max(180, vw - 48)) : 290;
    return {
      className: "rpg-popup",
      maxWidth: maxW,
      minWidth: minW,
      maxHeight: mobile ? Math.max(180, Math.round((window.innerHeight || 700) * 0.52)) : 470,
      closeButton: false,
      autoPanPaddingTopLeft: mobile ? [8, 12] : [16, 16],
      autoPanPaddingBottomRight: mobile ? [8, 28] : [16, 16]
    };
  }

  function activeFilterCount() {
    let n = 0;
    if (state.pmFilter !== "all") n++;
    if (state.cuisineFilter !== "all") n++;
    if (state.prefectureFilter !== "all") n++;
    if (state.allStarOnly) n++;
    if (state.favOnly) n++;
    if (state.hideClosed) n++;
    return n;
  }

  function updateFilterBadge() {
    const n = activeFilterCount();
    const badge = document.getElementById("filter-badge");
    const btn = document.getElementById("btn-filters");
    if (!badge || !btn) return;
    const L10N = t();
    badge.textContent = n ? String(n) : "";
    badge.hidden = n === 0;
    btn.classList.toggle("has-filters", n > 0);
    btn.setAttribute("aria-label", n ? L10N.filterBtn + " (" + n + ")" : L10N.filterBtn);
  }

  function setFiltersOpen(open) {
    const panel = document.getElementById("filter-panel");
    const backdrop = document.getElementById("filter-backdrop");
    const btn = document.getElementById("btn-filters");
    if (!isMobile()) open = false;
    document.body.classList.toggle("filters-open", open);
    panel.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    backdrop.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.classList.toggle("active", open);
    panel.inert = isMobile() && !open;
    if (isMobile()) panel.setAttribute("aria-hidden", open ? "false" : "true");
    else panel.removeAttribute("aria-hidden");
    if (open) {
      document.getElementById("ranking-drawer").classList.add("hidden");
      document.getElementById("fav-drawer").classList.add("hidden");
    }
    scheduleMapSize();
    setTimeout(refreshMapSize, 280);
  }

  function syncChrome() {
    const mobile = isMobile();
    const stats = document.getElementById("hud-stats");
    const panel = document.getElementById("filter-panel");
    const legend = document.getElementById("map-legend");
    const slot = document.getElementById("filter-legend-slot");
    const stage = document.querySelector(".map-stage");
    const hint = document.getElementById("map-hint");
    const brand = document.querySelector(".hud-brand");
    const bar = panel.querySelector(".filter-sheet-bar");
    if (mobile) {
      if (stats.parentElement !== panel) panel.insertBefore(stats, bar.nextSibling);
      if (legend.parentElement !== slot) {
        if (legendStateBeforeMobile === null) {
          legendStateBeforeMobile = legend.classList.contains("collapsed");
          setLegendCollapsed(true);
        }
        slot.appendChild(legend);
      }
    } else {
      const top = document.querySelector(".hud-top-row");
      if (stats.parentElement !== top) brand.insertAdjacentElement("afterend", stats);
      if (legend.parentElement !== stage) stage.insertBefore(legend, hint);
      if (legendStateBeforeMobile !== null) {
        setLegendCollapsed(legendStateBeforeMobile);
        legendStateBeforeMobile = null;
      }
      if (document.body.classList.contains("filters-open")) {
        document.body.classList.remove("filters-open");
        panel.classList.remove("is-open");
        const backdrop = document.getElementById("filter-backdrop");
        backdrop.classList.remove("is-open");
        backdrop.hidden = true;
        const btn = document.getElementById("btn-filters");
        btn.setAttribute("aria-expanded", "false");
        btn.classList.remove("active");
      }
    }
    const open = panel.classList.contains("is-open");
    panel.inert = mobile && !open;
    if (mobile) panel.setAttribute("aria-hidden", open ? "false" : "true");
    else panel.removeAttribute("aria-hidden");
  }

  function refreshPopupOptions() {
    const opts = popupOptions();
    markerById.forEach((marker) => {
      const popup = marker.getPopup();
      if (popup) Object.assign(popup.options, opts);
    });
  }

  function onLayoutChange() {
    const mobile = isMobile();
    if (!mobile && state.hideClosed) {
      state.hideClosed = false;
      const hideBtn = document.getElementById("btn-hide-closed");
      hideBtn.classList.remove("active");
      hideBtn.setAttribute("aria-pressed", "false");
    }
    syncChrome();
    if (state.data.length && mobile !== layoutMobile) updateMarkers();
    else {
      if (state.data.length) refreshPopupOptions();
      scheduleMapSize();
    }
    layoutMobile = mobile;
  }

  function enableTouchScroll(scroller) {
    if (!scroller || scroller.dataset.touchScroll) return;
    scroller.dataset.touchScroll = "1";
    let lastY = 0;
    let tracking = false;
    scroller.addEventListener("touchstart", (e) => {
      tracking = e.touches.length === 1;
      if (tracking) lastY = e.touches[0].clientY;
    }, { passive: true });
    scroller.addEventListener("touchmove", (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const dy = lastY - y;
      lastY = y;
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (max <= 1) return;
      scroller.scrollTop = Math.max(0, Math.min(max, scroller.scrollTop + dy));
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false });
    scroller.addEventListener("touchend", () => { tracking = false; }, { passive: true });
    scroller.addEventListener("touchcancel", () => { tracking = false; }, { passive: true });
  }

  const t = () => window.PM_I18N[state.lang] || window.PM_I18N.ja;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hearts = (n) => n <= 5 ? RED_HEART_SVG.repeat(n) : GOLD_HEART_SVG + '<span class="heart-mult">×' + n + "</span>";
  const portrait = (pm, cls) => '<span class="px16-wrap ' + (cls || "") + '" role="img" aria-label="' + ROMAJI[pm] + '">' + PIX[pm] + "</span>";

  function initMap() {
    map = L.map("map", { center: [35.6762, 139.745], zoom: 13 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: attributionText(t()),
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

  function priceMeterHtml(r) {
    const level = r.price_level;
    if (level !== 1 && level !== 2 && level !== 3 && level !== 4) return "";
    const L10N = t();
    const parts = [];
    if (r.budget_dinner) parts.push(L10N.budgetDinner + " " + r.budget_dinner);
    if (r.budget_lunch) parts.push(L10N.budgetLunch + " " + r.budget_lunch);
    const label = parts.join(" / ");
    let slots = "";
    for (let i = 1; i <= 4; i++) {
      slots += '<span class="price-slot ' + (i <= level ? "is-on" : "is-off") + '" aria-hidden="true">$</span>';
    }
    const tip = label ? ' title="' + esc(label) + '"' : "";
    const spoken = "Price: " + (label || "$".repeat(level));
    return '<span class="price-meter" data-level="' + level + '" role="img"' + tip + ' aria-label="' + esc(spoken) + '">' +
      '<span class="price-label">Price:</span>' +
      '<span class="price-slots">' + slots + "</span></span>";
  }

  function tabelogHtml(r) {
    const L10N = t();
    const hasRating = r.tabelog_rating != null;
    const hasUrl = !!r.tabelog_url;
    if (!hasRating && !hasUrl) return "";
    const name = esc(L10N.tabelogScore);
    const score = hasRating ? Number(r.tabelog_rating).toFixed(2) : "";
    if (hasUrl) {
      const linkIco = '<span class="tabelog-link-ico" aria-hidden="true">🔗</span>';
      const star = hasRating ? '<span class="tabelog-star" aria-hidden="true">★</span> ' : "";
      const body = star + name + (hasRating ? " " + score + " " : " ") + linkIco;
      return '<a class="rpg-btn btn-tabelog popup-tabelog-btn" href="' + esc(r.tabelog_url) + '" target="_blank" rel="noopener noreferrer">' + body + "</a>";
    }
    return '<span class="meta-badge meta-rating">★ ' + name + " " + score + "</span>";
  }

  function cardHtml(r) {
    const L10N = t();
    const name = r.hotel ? r.name + "（" + r.hotel + "）" : r.name;
    const genre = L10N.cuisines[r.category] || r.genre_ja || "";
    const cuisinePrefix = L10N.cuisineWord ? esc(L10N.cuisineWord) + "：" : "";
    return '<div class="rpg-card" data-card-id="' + r.id + '">' +
      '<div class="card-head">' +
        '<div class="card-title"><span class="dialog-cursor">▶</span><span class="card-name">' + esc(name) + "</span>" + (r.closed ? '<span class="badge-closed">' + esc(L10N.closed) + "</span>" : "") + "</div>" +
        '<div class="card-actions">' + starBtnHtml(r) + '<button type="button" class="rpg-close-btn card-close" aria-label="Close">✕</button></div>' +
      "</div>" +
      '<div class="dialog-meta-bar">' +
        '<div class="meta-cuisine-row">' +
          '<span class="meta-badge">' + cuisineDot(r.category, "badge") + " " + cuisinePrefix + esc(genre) + "</span>" +
          priceMeterHtml(r) +
        "</div>" +
        tabelogHtml(r) +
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
    L.DomEvent.disableScrollPropagation(el);
    const scroller = el.querySelector(".leaflet-popup-content");
    enableTouchScroll(scroller);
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
    const mobileCount = document.getElementById("fav-count-mobile");
    if (mobileCount) mobileCount.textContent = n;
    document.getElementById("btn-fav-only").classList.toggle("active", state.favOnly);
  }

  /* ---------- HUD ---------- */
  function applyStaticText() {
    const L10N = t();
    document.documentElement.lang = state.lang;
    document.getElementById("ui-title").textContent = L10N.title;
    document.getElementById("ui-subtitle").textContent = L10N.subtitle;
    const splashTitle = document.getElementById("splash-title");
    if (splashTitle) {
      splashTitle.textContent = L10N.splashTitle || L10N.title;
      splashTitle.classList.toggle("is-latin", state.lang === "en");
    }
    document.querySelectorAll(".splash-lang-btn").forEach((b) => {
      const on = b.dataset.lang === state.lang;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.getElementById("ui-stat-spots").textContent = L10N.statSpots;
    document.getElementById("ui-stat-visits").textContent = L10N.statVisits;
    renderPrefectureSelect();
    document.getElementById("ui-ranking-btn").textContent = L10N.rankingBtn;
    document.getElementById("ui-ranking-title").textContent = L10N.rankingTitle;
    document.getElementById("ui-fav-btn").textContent = L10N.favBtn;
    document.getElementById("ui-fav-title").textContent = L10N.favTitle;
    document.getElementById("ui-fav-only").textContent = L10N.favOnly;
    document.getElementById("ui-hint-text").textContent = L10N.hintText;
    document.getElementById("ui-filter-btn").textContent = L10N.filterBtn;
    document.getElementById("ui-filter-heading").textContent = L10N.filterBtn;
    document.getElementById("ui-filter-done").textContent = L10N.filterDone;
    document.getElementById("btn-filter-done").setAttribute("aria-label", L10N.filterDone);
    document.getElementById("ui-hide-closed").textContent = L10N.hideClosed;
    document.getElementById("btn-hide-closed").classList.toggle("active", state.hideClosed);
    document.getElementById("btn-hide-closed").setAttribute("aria-pressed", state.hideClosed ? "true" : "false");
    document.getElementById("btn-fav-mobile").setAttribute("aria-label", L10N.favBtn);
    document.getElementById("btn-ranking-mobile").setAttribute("aria-label", L10N.rankingBtn);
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
    updateFilterBadge();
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

  function renderPrefectureSelect() {
    const L10N = t();
    const sel = document.getElementById("prefecture-select");
    if (!sel) return;
    const counts = new Map();
    let overseas = 0;
    state.data.forEach((r) => {
      if (r.prefecture) counts.set(r.prefecture, (counts.get(r.prefecture) || 0) + 1);
      else overseas++;
    });
    const names = [...counts.keys()].sort((a, b) => {
      if (a === "東京都" && b !== "東京都") return -1;
      if (b === "東京都" && a !== "東京都") return 1;
      const byCount = counts.get(b) - counts.get(a);
      if (byCount) return byCount;
      return PREFECTURES.indexOf(a) - PREFECTURES.indexOf(b);
    });
    sel.innerHTML = "";
    const add = (value, label) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      if (value === state.prefectureFilter) opt.selected = true;
      sel.appendChild(opt);
    };
    add("all", L10N.allPrefectures);
    names.forEach((name) => add(name, name + " (" + counts.get(name) + ")"));
    if (overseas) add(OVERSEAS, L10N.overseasOther + " (" + overseas + ")");
    sel.setAttribute("aria-label", L10N.allPrefectures);
  }

  function filterData() {
    state.filtered = state.data.filter((r) => {
      if (r.lat == null || r.lng == null) return false;
      if (state.pmFilter !== "all" && !(r.pm_counts[state.pmFilter] > 0)) return false;
      if (state.cuisineFilter !== "all" && r.category !== state.cuisineFilter) return false;
      if (state.prefectureFilter === OVERSEAS) {
        if (r.prefecture) return false;
      } else if (state.prefectureFilter !== "all" && r.prefecture !== state.prefectureFilter) return false;
      if (state.hideClosed && r.closed) return false;
      if (state.allStarOnly && Object.keys(r.pm_counts).length < 3) return false;
      if (state.favOnly && !state.favs.has(r.id)) return false;
      return true;
    });
  }

  function fitFilteredBounds() {
    if (!map || state.prefectureFilter === "all") return;
    const pts = state.filtered.filter((r) => r.lat != null && r.lng != null);
    if (!pts.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = isMobile();
    const padding = mobile ? [28, 36] : [48, 48];
    if (pts.length === 1) {
      const zoom = 14;
      if (reduce) map.setView([pts[0].lat, pts[0].lng], zoom, { animate: false });
      else map.flyTo([pts[0].lat, pts[0].lng], zoom, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(pts.map((r) => [r.lat, r.lng]));
    const opts = { padding: padding, maxZoom: 13 };
    if (reduce) map.fitBounds(bounds, opts);
    else map.flyToBounds(bounds, Object.assign({ duration: 0.7 }, opts));
  }

  function updateMarkers(opts) {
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
      marker.bindPopup(() => cardHtml(r), popupOptions());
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
    updateFilterBadge();
    if (opts && opts.fit) fitFilteredBounds();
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
          state.pmFilter = "all"; state.cuisineFilter = "all"; state.prefectureFilter = "all"; state.allStarOnly = false; state.hideClosed = false;
          document.getElementById("btn-allstar").classList.remove("active");
          document.getElementById("btn-hide-closed").classList.remove("active");
          document.getElementById("btn-hide-closed").setAttribute("aria-pressed", "false");
          renderPmFilters(); renderCuisineSelect(); renderCuisineChips(); renderPrefectureSelect(); updateMarkers();
        }
        openSpot(r);
        if (isMobile()) {
          document.getElementById("ranking-drawer").classList.add("hidden");
          document.getElementById("fav-drawer").classList.add("hidden");
          if (document.body.classList.contains("filters-open")) setFiltersOpen(false);
          scheduleMapSize();
        }
      });
    });
  }

  function showDrawer(which) {
    const ranking = document.getElementById("ranking-drawer");
    const fav = document.getElementById("fav-drawer");
    if (which === "ranking") {
      fav.classList.add("hidden");
      ranking.classList.toggle("hidden");
    } else {
      ranking.classList.add("hidden");
      const opening = fav.classList.contains("hidden");
      fav.classList.toggle("hidden");
      if (opening) renderLists();
    }
    if (isMobile() && document.body.classList.contains("filters-open")) setFiltersOpen(false);
    else scheduleMapSize();
  }

  function bindEvents() {
    document.addEventListener("click", (e) => {
      const sb = e.target.closest("[data-star-id]");
      if (sb) { e.preventDefault(); e.stopPropagation(); toggleFav(sb.dataset.starId); }
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => btn.addEventListener("click", () => { state.lang = btn.dataset.lang; applyStaticText(); }));
    document.getElementById("cuisine-select").addEventListener("change", (e) => { state.cuisineFilter = e.target.value; renderCuisineChips(); updateMarkers(); });
    document.getElementById("prefecture-select").addEventListener("change", (e) => {
      state.prefectureFilter = e.target.value;
      updateMarkers({ fit: state.prefectureFilter !== "all" });
    });
    document.getElementById("btn-allstar").addEventListener("click", (e) => { state.allStarOnly = !state.allStarOnly; e.currentTarget.classList.toggle("active", state.allStarOnly); updateMarkers(); });
    document.getElementById("btn-hide-closed").addEventListener("click", (e) => {
      state.hideClosed = !state.hideClosed;
      e.currentTarget.classList.toggle("active", state.hideClosed);
      e.currentTarget.setAttribute("aria-pressed", state.hideClosed ? "true" : "false");
      updateMarkers();
    });
    document.getElementById("btn-ranking").addEventListener("click", () => showDrawer("ranking"));
    document.getElementById("btn-ranking-mobile").addEventListener("click", () => showDrawer("ranking"));
    document.getElementById("close-ranking").addEventListener("click", () => {
      document.getElementById("ranking-drawer").classList.add("hidden");
      scheduleMapSize();
    });
    document.getElementById("btn-fav").addEventListener("click", () => showDrawer("fav"));
    document.getElementById("btn-fav-mobile").addEventListener("click", () => showDrawer("fav"));
    document.getElementById("close-fav").addEventListener("click", () => {
      document.getElementById("fav-drawer").classList.add("hidden");
      scheduleMapSize();
    });
    document.getElementById("btn-fav-only").addEventListener("click", () => { state.favOnly = !state.favOnly; updateMarkers(); });
    document.getElementById("btn-filters").addEventListener("click", () => {
      setFiltersOpen(!document.body.classList.contains("filters-open"));
    });
    document.getElementById("btn-filter-done").addEventListener("click", () => setFiltersOpen(false));
    document.getElementById("filter-backdrop").addEventListener("click", () => setFiltersOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.body.classList.contains("filters-open")) setFiltersOpen(false);
    });
    document.getElementById("legend-toggle").addEventListener("click", () => {
      const box = document.getElementById("map-legend");
      setLegendCollapsed(!box.classList.contains("collapsed"));
    });
    const legend = document.getElementById("map-legend");
    L.DomEvent.disableClickPropagation(legend);
    L.DomEvent.disableScrollPropagation(legend);
    ["ranking-drawer", "fav-drawer"].forEach((id) => {
      const el = document.getElementById(id);
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
    });
    window.addEventListener("resize", onLayoutChange);
    window.addEventListener("orientationchange", onLayoutChange);
    if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", onLayoutChange);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleMapSize);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => scheduleMapSize());
      ro.observe(document.getElementById("map"));
    }
  }

  window.addEventListener("pm-set-lang", (e) => {
    const lang = e.detail && e.detail.lang;
    if (!lang || !window.PM_I18N[lang] || lang === state.lang) return;
    state.lang = lang;
    applyStaticText();
  });

  window.addEventListener("pm-splash-dismiss", () => {
    if (!map) return;
    map.invalidateSize();
    setTimeout(() => { if (map) map.invalidateSize(); }, 80);
    setTimeout(() => { if (map) map.invalidateSize(); }, 620);
  });

  async function boot() {
    if (window.PM_SPLASH_LANG && window.PM_I18N[window.PM_SPLASH_LANG]) state.lang = window.PM_SPLASH_LANG;
    initMap();
    bindEvents();
    syncChrome();
    const res = await fetch("data/restaurants.json");
    state.data = await res.json();
    state.data.forEach((r) => { r.prefecture = detectPrefecture(r); state.byId.set(r.id, r); });
    applyStaticText();
    updateMarkers();
    scheduleMapSize();
    setTimeout(refreshMapSize, 400);
  }

  boot().catch((err) => console.error("Boot error:", err));
})();
