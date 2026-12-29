/* Prime Minister's Table — Interactive RPG Map Application (v2: 16x16 portraits, map popup, favorites) */
(() => {
  const PM_ORDER = ["noda", "abe", "suga", "kishida", "ishiba", "takaichi"];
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
  const YEAR_MIN = 2011;
  const YEAR_MAX = 2026;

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
    lang: "ja", pmFilters: new Set(), cuisineFilter: "all", prefectureFilter: "all",
    allStarOnly: false, favOnly: false, hideClosed: false, selectedId: null,
    searchQuery: "", yearFrom: YEAR_MIN, yearTo: YEAR_MAX, statusPm: "kishida",
    data: [], filtered: [], favs: loadFavs(), byId: new Map()
  };

  let map, clusterGroup;
  let searchTimer = 0;
  let searchComposing = false;
  const expandedVisitKeys = new Set();

  function attributionText(L10N) {
    const credit = (L10N && L10N.mapCredit) || "官邸ログ / 各社首相動静 2011-2026";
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
    // Leaflet applies maxWidth/minWidth to .leaflet-popup-content, then writes width+1.
    // Keep those values viewport-aware so the gold wrapper (content + 14px chrome) still fits.
    const maxW = mobile ? Math.max(200, Math.min(340, vw - 28)) : 360;
    const minW = mobile ? Math.max(180, Math.min(280, vw - 36, maxW)) : 290;
    return {
      className: "rpg-popup",
      maxWidth: maxW,
      minWidth: minW,
      maxHeight: mobile ? Math.max(180, Math.round((window.innerHeight || 700) * 0.52)) : 470,
      closeButton: false,
      autoPanPaddingTopLeft: mobile ? [12, 72] : [16, 24],
      autoPanPaddingBottomRight: mobile ? [8, 36] : [16, 24]
    };
  }

  function yearRangeActive() {
    return state.yearFrom > YEAR_MIN || state.yearTo < YEAR_MAX;
  }

  function visitYear(v) {
    const y = parseInt(String((v && v.date) || "").slice(0, 4), 10);
    return Number.isFinite(y) ? y : 0;
  }

  function visitsForPeriod(r) {
    const visits = (r && r.visits) || [];
    if (!yearRangeActive()) return visits;
    return visits.filter((v) => {
      const y = visitYear(v);
      return y >= state.yearFrom && y <= state.yearTo;
    });
  }

  function pmCountsForPeriod(r) {
    if (!yearRangeActive()) return (r && r.pm_counts) || {};
    const counts = {};
    visitsForPeriod(r).forEach((v) => {
      if (!v || !v.pm) return;
      counts[v.pm] = (counts[v.pm] || 0) + 1;
    });
    return counts;
  }

  function totalVisitsForPeriod(r) {
    if (!yearRangeActive()) return (r && r.total_visits) || 0;
    return visitsForPeriod(r).length;
  }

  function pmCountForPeriod(r) {
    return Object.keys(pmCountsForPeriod(r)).filter((pm) => (pmCountsForPeriod(r)[pm] || 0) > 0).length;
  }

  function selectedVisitCount(r) {
    const counts = pmCountsForPeriod(r);
    if (!state.pmFilters.size) return totalVisitsForPeriod(r);
    let n = 0;
    state.pmFilters.forEach((pm) => { n += counts[pm] || 0; });
    return n;
  }

  function restaurantMatchesPmFilters(r) {
    if (!state.pmFilters.size) return true;
    const counts = pmCountsForPeriod(r);
    for (const pm of state.pmFilters) {
      if ((counts[pm] || 0) > 0) return true;
    }
    return false;
  }

  function buildSearchKey(r) {
    return [r.name, r.hotel, r.area, r.address, r.tabelog_name, r.prefecture]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }

  function restaurantPassesFilters(r, skip) {
    skip = skip || {};
    if (r.lat == null || r.lng == null) return false;
    if (!skip.year && yearRangeActive() && visitsForPeriod(r).length === 0) return false;
    if (!skip.pm && !restaurantMatchesPmFilters(r)) return false;
    if (!skip.cuisine && state.cuisineFilter !== "all" && r.category !== state.cuisineFilter) return false;
    if (!skip.prefecture) {
      if (state.prefectureFilter === OVERSEAS) {
        if (r.prefecture) return false;
      } else if (state.prefectureFilter !== "all" && r.prefecture !== state.prefectureFilter) return false;
    }
    if (!skip.hideClosed && state.hideClosed && r.closed) return false;
    if (!skip.allStar && state.allStarOnly && pmCountForPeriod(r) < 3) return false;
    if (!skip.fav && state.favOnly && !state.favs.has(r.id)) return false;
    if (!skip.search) {
      const q = (state.searchQuery || "").trim().toLowerCase();
      if (q && !(r._searchKey || "").includes(q)) return false;
    }
    return true;
  }

  function compareRanking(a, b) {
    const visitDiff = totalVisitsForPeriod(b) - totalVisitsForPeriod(a);
    if (visitDiff) return visitDiff;
    const pmDiff = pmCountForPeriod(b) - pmCountForPeriod(a);
    if (pmDiff) return pmDiff;
    const ratingDiff = (b.tabelog_rating || 0) - (a.tabelog_rating || 0);
    if (ratingDiff) return ratingDiff;
    return String(a.name || "").localeCompare(String(b.name || ""), "ja");
  }

  function activeFilterCount() {
    let n = 0;
    if (state.pmFilters.size) n++;
    if (state.cuisineFilter !== "all") n++;
    if (state.prefectureFilter !== "all") n++;
    if (state.allStarOnly) n++;
    if (state.favOnly) n++;
    if (state.hideClosed) n++;
    if (state.searchQuery) n++;
    if (yearRangeActive()) n++;
    return n;
  }

  function anyFilterActive() {
    return activeFilterCount() > 0;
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

  function hideDrawers() {
    ["ranking-drawer", "fav-drawer"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    closeStatusCard();
  }

  function isStatusCardOpen() {
    const el = document.getElementById("status-drawer");
    return !!(el && !el.classList.contains("hidden"));
  }

  function closeStatusCard() {
    const status = document.getElementById("status-drawer");
    const backdrop = document.getElementById("status-backdrop");
    if (status) status.classList.add("hidden");
    if (backdrop) {
      backdrop.classList.add("hidden");
      backdrop.hidden = true;
    }
    document.body.classList.remove("status-open");
  }

  function openStatusModal(pm) {
    if (pm && PM_ORDER.includes(pm)) state.statusPm = pm;
    hideDrawers();
    const status = document.getElementById("status-drawer");
    const backdrop = document.getElementById("status-backdrop");
    if (!status) return;
    if (backdrop) {
      backdrop.hidden = false;
      backdrop.classList.remove("hidden");
    }
    status.classList.remove("hidden");
    document.body.classList.add("status-open");
    renderStatus();
    if (isMobile() && document.body.classList.contains("filters-open")) setFiltersOpen(false);
    else scheduleMapSize();
  }

  function openStatusCard(pm) {
    openStatusModal(pm);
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
      hideDrawers();
      const dialog = document.getElementById("rpg-dialog");
      if (dialog && !dialog.classList.contains("hidden")) closeDetailView();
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
    if (state.data.length && mobile !== layoutMobile) {
      updateMarkers();
      if (state.selectedId) {
        if (mobile) {
          if (map) map.closePopup();
          renderSidePanel();
        } else {
          const panel = document.getElementById("rpg-dialog");
          if (panel) panel.classList.add("hidden");
          const backdrop = document.getElementById("dialog-backdrop");
          if (backdrop) {
            backdrop.classList.add("hidden");
            backdrop.hidden = true;
          }
          document.body.classList.remove("detail-open");
          const mk = markerById.get(state.selectedId);
          if (mk) mk.openPopup();
        }
      }
    } else {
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

  const SUPPORTED_LANGS = window.PM_SUPPORTED_LANGS || ["ja", "en", "zh-Hant"];
  function normalizeLang(raw) {
    if (window.PM_normalizeLang) return window.PM_normalizeLang(raw) || "";
    if (SUPPORTED_LANGS.indexOf(raw) !== -1) return raw;
    return "";
  }
  function currentLang() {
    return normalizeLang(state.lang) || "ja";
  }
  const t = () => window.PM_I18N[currentLang()] || window.PM_I18N.ja;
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
    map.on("popupopen", (e) => {
      if (isMobile()) {
        map.closePopup();
        renderSidePanel();
        return;
      }
      wirePopup(e.popup);
      const mapEl = document.getElementById("map");
      if (mapEl && isMobile()) mapEl.classList.add("popup-open");
    });
    map.on("popupclose", () => {
      const mapEl = document.getElementById("map");
      if (mapEl) mapEl.classList.remove("popup-open");
    });
  }

  /* ---------- Shared RPG card (used by the map popup AND the side panel) ---------- */
  function starBtnHtml(r) {
    const L10N = t();
    const on = state.favs.has(r.id);
    return '<button type="button" class="star-btn' + (on ? " on" : "") + '" data-star-id="' + r.id + '" aria-pressed="' + on + '" title="' + esc(on ? L10N.starRemove : L10N.starAdd) + '" aria-label="' + esc(on ? L10N.starRemove : L10N.starAdd) + '">' + (on ? "★" : "☆") + "</button>";
  }

  function shownVisitDates(vs) {
    return vs.length <= 6 ? vs : vs.slice(0, 6);
  }

  function pmStatusOpenLabel(pm) {
    return fillTaste(t().statusOpenPm || "{pm}", { pm: ROMAJI[pm] });
  }

  function pmStatusTriggerHtml(pm, inner, extraClass) {
    const label = pmStatusOpenLabel(pm);
    return '<button type="button" class="pm-status-trigger' + (extraClass ? " " + extraClass : "") + '" data-status-pm="' + pm + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' + inner + "</button>";
  }

  function visitExpandKey(rid, pm) {
    return rid + ":" + pm;
  }

  function visitorsHtml(r) {
    const L10N = t();
    const counts = pmCountsForPeriod(r);
    const periodVisits = visitsForPeriod(r);
    const pms = PM_ORDER.filter((pm) => (counts[pm] || 0) > 0)
      .sort((a, b) => (counts[b] || 0) - (counts[a] || 0));
    return '<div class="visitor-list">' + pms.map((pm) => {
      const cnt = counts[pm];
      const vs = periodVisits.filter((v) => v.pm === pm);
      const expanded = expandedVisitKeys.has(visitExpandKey(r.id, pm));
      const shown = expanded ? vs : shownVisitDates(vs);
      const dates = shown.map((v) => {
        return '<span class="vdate">' + esc(L10N.dateFmt(v.date)) + "</span>";
      }).join("");
      const more = (!expanded && vs.length > shown.length)
        ? '<button type="button" class="vdate vmore" data-expand-visits="' + esc(r.id) + '" data-expand-pm="' + pm + '" aria-expanded="false" aria-label="+' + (vs.length - shown.length) + '">+' + (vs.length - shown.length) + "</button>"
        : "";
      const nameHtml = ROMAJI[pm] + '<span class="pm-status-info" aria-hidden="true">ⓘ</span>';
      return '<div class="visitor-row popup-pm-row popup-pm-card">' +
        pmStatusTriggerHtml(pm, portrait(pm), "pm-status-portrait") +
        '<div class="visitor-body">' +
          '<div class="visitor-top">' + pmStatusTriggerHtml(pm, nameHtml, "pm-status-name visitor-name") + '<span class="visitor-hearts">' + hearts(cnt) + '<span class="visitor-count">(' + cnt + ")</span></span></div>" +
          '<div class="visitor-dates">' + dates + more + "</div>" +
        "</div></div>";
    }).join("") + "</div>";
  }

  function bindVisitExpand(root) {
    if (!root) return;
    root.querySelectorAll("[data-expand-visits]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        expandedVisitKeys.add(visitExpandKey(btn.getAttribute("data-expand-visits"), btn.getAttribute("data-expand-pm")));
        refreshOpenCards();
      };
    });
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
    el.querySelectorAll(".star-btn, .card-fav").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.getAttribute("data-star-id");
        if (id) toggleFav(id);
      };
    });
    el.querySelectorAll("[data-status-pm]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openStatusModal(btn.getAttribute("data-status-pm"));
      };
    });
    bindVisitExpand(el);
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    const scroller = el.querySelector(".leaflet-popup-content");
    enableTouchScroll(scroller);
  }

  function resetDiscoveryFilters() {
    state.pmFilters.clear();
    state.cuisineFilter = "all";
    state.prefectureFilter = "all";
    state.allStarOnly = false;
    state.hideClosed = false;
    state.favOnly = false;
    state.searchQuery = "";
    state.yearFrom = YEAR_MIN;
    state.yearTo = YEAR_MAX;
    const search = document.getElementById("search-input");
    if (search) search.value = "";
    syncSearchClear();
    syncYearControls();
    document.getElementById("btn-allstar").classList.remove("active");
    document.getElementById("btn-hide-closed").classList.remove("active");
    document.getElementById("btn-hide-closed").setAttribute("aria-pressed", "false");
    renderPmFilters();
    renderCuisineSelect();
    renderCuisineChips();
    renderPrefectureSelect();
    updateMarkers();
  }

  function openSpot(r, opts) {
    opts = opts || {};
    state.selectedId = r.id;
    document.getElementById("map-hint").classList.add("hidden");
    const tryOpen = (tries) => {
      const mk = markerById.get(r.id);
      if (!mk) return;
      if (clusterGroup.hasLayer(mk) || tries <= 0) {
        clusterGroup.zoomToShowLayer(mk, () => setTimeout(() => {
          map.setView([r.lat, r.lng], Math.max(map.getZoom(), 16), { animate: false });
          if (isMobile()) renderSidePanel();
          else mk.openPopup();
        }, 80));
      } else {
        setTimeout(() => tryOpen(tries - 1), 150);
      }
    };
    setTimeout(() => tryOpen(12), 50);
    renderLists();
  }

  function openSpotMaybeReset(r) {
    if (!r) return;
    if (!markerById.has(r.id)) resetDiscoveryFilters();
    openSpot(r);
  }

  function closeDetailView() {
    const panel = document.getElementById("rpg-dialog");
    const backdrop = document.getElementById("dialog-backdrop");
    if (panel) panel.classList.add("hidden");
    if (backdrop) {
      backdrop.classList.add("hidden");
      backdrop.hidden = true;
    }
    document.body.classList.remove("detail-open");
    state.selectedId = null;
    if (map) map.closePopup();
    renderLists();
  }

  function renderSidePanel() {
    const panel = document.getElementById("rpg-dialog");
    const backdrop = document.getElementById("dialog-backdrop");
    const r = state.selectedId ? state.byId.get(state.selectedId) : null;
    if (!panel) return;
    if (!r) {
      panel.classList.add("hidden");
      if (backdrop) {
        backdrop.classList.add("hidden");
        backdrop.hidden = true;
      }
      document.body.classList.remove("detail-open");
      return;
    }
    panel.innerHTML = cardHtml(r);
    panel.classList.remove("hidden");
    if (isMobile() && backdrop) {
      backdrop.hidden = false;
      backdrop.classList.remove("hidden");
      document.body.classList.add("detail-open");
    }
    panel.querySelector(".card-close").onclick = () => { closeDetailView(); };
    panel.querySelectorAll(".star-btn, .card-fav").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.getAttribute("data-star-id");
        if (id) toggleFav(id);
      };
    });
    panel.querySelectorAll("[data-status-pm]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openStatusModal(btn.getAttribute("data-status-pm"));
      };
    });
    bindVisitExpand(panel);
    const scroller = panel.querySelector(".rpg-card");
    enableTouchScroll(scroller);
  }

  function refreshOpenCards() {
    const r = state.selectedId ? state.byId.get(state.selectedId) : null;
    if (r) {
      const marker = markerById.get(r.id);
      const popup = marker && marker.getPopup();
      if (popup && popup.isOpen()) {
        popup.setContent(() => cardHtml(r));
        popup.update();
        wirePopup(popup);
      }
    }
    if (!document.getElementById("rpg-dialog").classList.contains("hidden")) renderSidePanel();
    const status = document.getElementById("status-drawer");
    if (status && !status.classList.contains("hidden")) renderStatus();
  }

  function toggleFav(id) {
    if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
    saveFavs();
    refreshOpenCards();
    updateFavButtons();
    const m = markerById.get(id);
    const r = state.byId.get(id);
    if (m && r) m.setIcon(buildPinIcon(r));
    if (state.favOnly) updateMarkers(); else renderLists();
  }

  function updateFavButtons() {
    const n = [...state.favs].filter((id) => state.byId.has(id)).length;
    document.getElementById("fav-count").textContent = n;
    const mobileCount = document.getElementById("fav-count-mobile");
    if (mobileCount) mobileCount.textContent = n;
    document.getElementById("btn-fav-only").classList.toggle("active", state.favOnly);
  }

  function buildPinIcon(r) {
    const vCount = selectedVisitCount(r);
    const legendary = totalVisitsForPeriod(r) >= 10 || pmCountForPeriod(r) >= 3;
    const fav = state.favs.has(r.id);
    const iconHtml = '<div class="rpg-pin' + (legendary ? " legendary" : "") + (fav ? " fav" : "") + (r.closed ? " closed" : "") + '">' + cuisineDot(r.category) +
      (vCount >= 3 ? '<span class="rpg-pin-badge">' + vCount + "</span>" : "") + (fav ? '<span class="rpg-pin-star">★</span>' : "") + "</div>";
    return L.divIcon({ html: iconHtml, className: "", iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] });
  }

  /* ---------- HUD ---------- */
  function applyStaticText() {
    state.lang = currentLang();
    const L10N = t();
    document.documentElement.lang = state.lang;
    if (window.PM_saveLang) window.PM_saveLang(state.lang);
    document.getElementById("ui-title").textContent = L10N.title;
    document.getElementById("ui-subtitle").textContent = L10N.subtitle;
    const splashTitle = document.getElementById("splash-title");
    if (splashTitle) {
      splashTitle.textContent = L10N.splashTitle || L10N.title;
      splashTitle.classList.toggle("is-latin", state.lang === "en");
    }
    if (window.PM_applyI18n) window.PM_applyI18n(state.lang);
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
    const rankingSort = document.getElementById("ui-ranking-sort");
    if (rankingSort) rankingSort.textContent = L10N.rankingSortNote;
    const search = document.getElementById("search-input");
    if (search) {
      search.placeholder = L10N.searchPlaceholder;
      search.setAttribute("aria-label", L10N.searchPlaceholder);
    }
    const searchClear = document.getElementById("search-clear");
    if (searchClear) searchClear.setAttribute("aria-label", L10N.searchClear);
    const yearLabel = document.getElementById("ui-year-label");
    if (yearLabel) yearLabel.textContent = L10N.yearLabel;
    const yearAll = document.getElementById("ui-year-all");
    if (yearAll) yearAll.textContent = L10N.yearAll;
    const yearFrom = document.getElementById("ui-year-from");
    if (yearFrom) yearFrom.textContent = L10N.yearFrom;
    const yearTo = document.getElementById("ui-year-to");
    if (yearTo) yearTo.textContent = L10N.yearTo;
    const countsNote = document.getElementById("filter-counts-note");
    if (countsNote) countsNote.textContent = L10N.filterCountsNote;
    syncYearControls();
    updateFilterCountsNote();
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
    const statusTitle = document.getElementById("ui-status-title");
    if (statusTitle) statusTitle.textContent = L10N.statusTitle;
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
    const allOn = state.pmFilters.size === 0;
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "pm-chip" + (allOn ? " active" : "");
    allBtn.setAttribute("aria-pressed", allOn ? "true" : "false");
    allBtn.textContent = "★ " + L10N.allPms;
    allBtn.onclick = () => { state.pmFilters.clear(); renderPmFilters(); updateMarkers(); };
    wrap.appendChild(allBtn);
    PM_ORDER.forEach((pm) => {
      const visits = state.data.reduce((acc, r) => {
        if (!restaurantPassesFilters(r, { pm: true })) return acc;
        return acc + (pmCountsForPeriod(r)[pm] || 0);
      }, 0);
      const on = state.pmFilters.has(pm);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pm-chip" + (on ? " active" : "");
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.innerHTML = portrait(pm, "chip-px") + "<span>" + ROMAJI[pm] + '</span><span class="pm-chip-count">(' + visits + ")</span>";
      btn.onclick = () => {
        if (state.pmFilters.has(pm)) state.pmFilters.delete(pm);
        else state.pmFilters.add(pm);
        renderPmFilters();
        updateMarkers();
      };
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
      if (!restaurantPassesFilters(r, { prefecture: true })) return;
      if (r.prefecture) counts.set(r.prefecture, (counts.get(r.prefecture) || 0) + 1);
      else overseas++;
    });
    if (state.prefectureFilter !== "all" && state.prefectureFilter !== OVERSEAS && !counts.has(state.prefectureFilter)) {
      counts.set(state.prefectureFilter, 0);
    }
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
    state.filtered = state.data.filter((r) => restaurantPassesFilters(r));
  }

  function updateFilterCountsNote() {
    const note = document.getElementById("filter-counts-note");
    if (!note) return;
    note.hidden = !anyFilterActive();
  }

  function syncSearchClear() {
    const input = document.getElementById("search-input");
    const clear = document.getElementById("search-clear");
    if (!clear) return;
    clear.hidden = !(input && input.value);
  }

  function syncYearControls() {
    const from = document.getElementById("year-from");
    const to = document.getElementById("year-to");
    const fromVal = document.getElementById("year-from-value");
    const toVal = document.getElementById("year-to-value");
    const label = document.getElementById("year-range-label");
    const allBtn = document.getElementById("btn-year-all");
    if (from) from.value = String(state.yearFrom);
    if (to) to.value = String(state.yearTo);
    if (fromVal) fromVal.textContent = String(state.yearFrom);
    if (toVal) toVal.textContent = String(state.yearTo);
    if (label) label.textContent = state.yearFrom + "–" + state.yearTo;
    if (allBtn) allBtn.classList.toggle("active", !yearRangeActive());
  }

  function applyYearRange(from, to, refresh) {
    let a = Math.max(YEAR_MIN, Math.min(YEAR_MAX, Number(from) || YEAR_MIN));
    let b = Math.max(YEAR_MIN, Math.min(YEAR_MAX, Number(to) || YEAR_MAX));
    if (a > b) {
      const tmp = a; a = b; b = tmp;
    }
    state.yearFrom = a;
    state.yearTo = b;
    syncYearControls();
    if (refresh !== false) updateMarkers();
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
      const vCount = selectedVisitCount(r);
      totalVisits += vCount;
      const marker = L.marker([r.lat, r.lng], {
        icon: buildPinIcon(r),
        title: r.name
      });
      if (!isMobile()) marker.bindPopup(() => cardHtml(r), popupOptions());
      marker.on("click", () => {
        state.selectedId = r.id;
        document.getElementById("map-hint").classList.add("hidden");
        if (isMobile()) renderSidePanel();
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
    renderPmFilters();
    renderPrefectureSelect();
    updateFilterCountsNote();
    syncSearchClear();
    syncYearControls();
    if (state.selectedId) {
      const stillVisible = state.filtered.some((r) => r.id === state.selectedId);
      if (!stillVisible) closeDetailView();
      else refreshOpenCards();
    }
    if (opts && opts.fit) fitFilteredBounds();
  }

  function listItemHtml(r, i, withUnstar) {
    const L10N = t();
    const pmCount = pmCountForPeriod(r);
    const visits = totalVisitsForPeriod(r);
    const closedBadge = r.closed ? '<span class="badge-closed list-closed">' + esc(L10N.closed) + "</span>" : "";
    return '<div class="ranking-item' + (state.selectedId === r.id ? " sel" : "") + '" data-id="' + r.id + '">' +
      '<div class="ranking-item-top"><span class="ranking-name">' + (i + 1) + ". " + esc(r.name) + (r.hotel ? "（" + esc(r.hotel) + "）" : "") + closedBadge + '</span>' +
      (withUnstar ? '<button type="button" class="star-btn on small" data-star-id="' + r.id + '">★</button>' : '<span class="ranking-visits">♥ ' + visits + "</span>") + "</div>" +
      '<div class="ranking-sub"><span>' + esc(r.area || r.hotel || "") + "</span>" + (r.tabelog_rating ? "<span>★ " + r.tabelog_rating.toFixed(2) + "</span>" : "") + "<span>" + pmCount + " PM</span><span>♥ " + visits + "</span></div></div>";
  }

  function fillTaste(template, values) {
    return String(template || "").replace(/\{(\w+)\}/g, (_, key) => (values[key] == null ? "" : String(values[key])));
  }

  function renderTasteTwin(favs) {
    const banner = document.getElementById("taste-twin");
    if (!banner) return;
    if (!favs.length) {
      banner.innerHTML = "";
      banner.classList.add("hidden");
      banner.hidden = true;
      return;
    }
    const L10N = t();
    const rows = PM_ORDER.map((pm) => {
      let matchedShops = 0;
      let matchedVisits = 0;
      favs.forEach((r) => {
        const n = (r.pm_counts && r.pm_counts[pm]) || 0;
        if (n > 0) matchedShops += 1;
        matchedVisits += n;
      });
      return { pm: pm, matchedShops: matchedShops, matchedVisits: matchedVisits };
    });
    rows.sort((a, b) => b.matchedShops - a.matchedShops || b.matchedVisits - a.matchedVisits || PM_ORDER.indexOf(a.pm) - PM_ORDER.indexOf(b.pm));
    const top = rows[0];
    const tied = rows.filter((row) => row.matchedShops === top.matchedShops && row.matchedVisits === top.matchedVisits);
    const joiner = state.lang === "en" ? ", " : "・";
    const names = tied.map((row) => pmStatusTriggerHtml(row.pm, esc(ROMAJI[row.pm]), "pm-status-name taste-twin-pm")).join('<span class="taste-twin-join">' + joiner + "</span>");
    const labelParts = String(L10N.tasteTwin || "").split("{pm}");
    banner.hidden = false;
    banner.classList.remove("hidden");
    banner.innerHTML =
      pmStatusTriggerHtml(top.pm, portrait(top.pm, "chip-px"), "pm-status-portrait") +
      '<div class="taste-twin-body">' +
        '<div class="taste-twin-label">' + esc(labelParts[0] || "") + "</div>" +
        '<div class="taste-twin-name">' + names + esc(labelParts[1] || "") + "</div>" +
        '<div class="taste-twin-stat">' + esc(fillTaste(L10N.tasteTwinStat, { n: top.matchedShops, total: favs.length })) + "</div>" +
      "</div>";
  }

  function renderLists() {
    const L10N = t();
    const rank = document.getElementById("ranking-list");
    rank.innerHTML = state.filtered.slice().sort(compareRanking).slice(0, 50).map((r, i) => listItemHtml(r, i, false)).join("");
    const favList = document.getElementById("fav-list");
    const favs = [...state.favs].map((id) => state.byId.get(id)).filter((r) => r && r.lat != null);
    renderTasteTwin(favs);
    const favToolbar = document.querySelector("#fav-drawer .fav-toolbar");
    const favOnlyBtn = document.getElementById("btn-fav-only");
    if (favToolbar) favToolbar.hidden = favs.length === 0;
    if (favOnlyBtn) favOnlyBtn.hidden = favs.length === 0;
    if (!favs.length && state.favOnly) {
      state.favOnly = false;
      updateMarkers();
      return;
    }
    favList.innerHTML = favs.length
      ? favs.map((r, i) => listItemHtml(r, i, true)).join("")
      : '<div class="fav-empty"><p>' + esc(L10N.favEmpty) + '</p><button type="button" class="rpg-btn fav-view-map" id="btn-fav-view-map">' + esc(L10N.favViewMap) + "</button></div>";
    const viewMapBtn = document.getElementById("btn-fav-view-map");
    if (viewMapBtn) {
      viewMapBtn.onclick = () => {
        hideDrawers();
        scheduleMapSize();
      };
    }
    document.querySelectorAll("#ranking-list .ranking-item, #fav-list .ranking-item").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-star-id]")) return;
        const r = state.byId.get(el.dataset.id);
        if (!r) return;
        if (!markerById.has(r.id)) resetDiscoveryFilters();
        openSpot(r);
        if (isMobile()) {
          hideDrawers();
          if (document.body.classList.contains("filters-open")) setFiltersOpen(false);
          scheduleMapSize();
        }
      });
    });
  }

  function shortPrefectureLabel(pref) {
    if (pref === "東京都") return "東京";
    if (pref === "大阪府") return "大阪";
    if (pref === "京都府") return "京都";
    return pref;
  }

  function municipalityFromAddressRest(rest) {
    if (!rest) return "";
    const gun = rest.match(/^(.+?郡)(.+?[町村])/);
    if (gun) return gun[1] + gun[2];
    const muni = rest.match(/^(.+?[市区町村])/);
    return muni ? muni[1] : "";
  }

  function deriveAreaFromAddress(address) {
    const addr = (address || "").trim();
    if (!addr) return "";
    for (let i = 0; i < PREFECTURES.length; i++) {
      const pref = PREFECTURES[i];
      if (addr.indexOf(pref) !== 0) continue;
      const city = municipalityFromAddressRest(addr.slice(pref.length));
      if (city) return shortPrefectureLabel(pref) + "・" + city;
      return "";
    }
    const m = addr.match(/^(.+?[都道府県])([^郡\s]+?[市区町村]|.+?郡.+?[町村])/);
    if (!m) return "";
    return shortPrefectureLabel(m[1]) + "・" + m[2];
  }

  function pmAreaLabel(r) {
    const area = (r.area || "").trim();
    if (area && area !== "-" && area !== "—") return area;
    return deriveAreaFromAddress(r.address);
  }

  function computePmStats(pm) {
    const visited = state.data.filter((r) => (r.pm_counts[pm] || 0) > 0);
    const totalVisits = visited.reduce((acc, r) => acc + (r.pm_counts[pm] || 0), 0);
    let home = null;
    visited.forEach((r) => {
      const cnt = r.pm_counts[pm] || 0;
      if (!home) { home = r; return; }
      const best = home.pm_counts[pm] || 0;
      if (cnt > best || (cnt === best && (r.total_visits || 0) > (home.total_visits || 0))) home = r;
    });
    const areaCounts = new Map();
    visited.forEach((r) => {
      const area = pmAreaLabel(r);
      if (!area) return;
      areaCounts.set(area, (areaCounts.get(area) || 0) + (r.pm_counts[pm] || 0));
    });
    const areas = [...areaCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
    const cuisineCounts = new Map();
    visited.forEach((r) => {
      const key = CUISINE_COLOR_KEY[r.category] || "other";
      cuisineCounts.set(key, (cuisineCounts.get(key) || 0) + (r.pm_counts[pm] || 0));
    });
    const cuisines = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
    return { visited, totalVisits, unique: visited.length, home, areas, cuisines };
  }

  const PM_BASIC = {
    noda: {
      birth: { ja: "1957年5月20日", en: "May 20, 1957", "zh-Hant": "1957年5月20日" },
      zodiac: { ja: "牡牛座", en: "Taurus", "zh-Hant": "金牛座" },
      from: { ja: "千葉県船橋市", en: "Funabashi, Chiba", "zh-Hant": "千葉縣船橋市" },
      term: ["2011.09.02–2012.12.26"],
      days: 482
    },
    abe: {
      birth: { ja: "1954年9月21日", en: "Sep 21, 1954", "zh-Hant": "1954年9月21日" },
      zodiac: { ja: "乙女座", en: "Virgo", "zh-Hant": "處女座" },
      from: { ja: "山口県", en: "Yamaguchi", "zh-Hant": "山口縣" },
      term: ["2006.09.26–2007.09.26", "2012.12.26–2020.09.16"],
      days: 3188
    },
    suga: {
      birth: { ja: "1948年12月6日", en: "Dec 6, 1948", "zh-Hant": "1948年12月6日" },
      zodiac: { ja: "射手座", en: "Sagittarius", "zh-Hant": "射手座" },
      from: { ja: "秋田県", en: "Akita", "zh-Hant": "秋田縣" },
      term: ["2020.09.16–2021.10.04"],
      days: 384
    },
    kishida: {
      birth: { ja: "1957年7月29日", en: "Jul 29, 1957", "zh-Hant": "1957年7月29日" },
      zodiac: { ja: "獅子座", en: "Leo", "zh-Hant": "獅子座" },
      from: { ja: "東京都", en: "Tokyo", "zh-Hant": "東京都" },
      term: ["2021.10.04–2024.10.01"],
      days: 1094
    },
    ishiba: {
      birth: { ja: "1957年2月4日", en: "Feb 4, 1957", "zh-Hant": "1957年2月4日" },
      zodiac: { ja: "水瓶座", en: "Aquarius", "zh-Hant": "水瓶座" },
      from: { ja: "鳥取県", en: "Tottori", "zh-Hant": "鳥取縣" },
      term: ["2024.10.01–2025.10.21"],
      days: 386
    },
    takaichi: {
      birth: { ja: "1961年3月7日", en: "Mar 7, 1961", "zh-Hant": "1961年3月7日" },
      zodiac: { ja: "魚座", en: "Pisces", "zh-Hant": "雙魚座" },
      from: { ja: "奈良県", en: "Nara", "zh-Hant": "奈良縣" },
      term: { ja: ["2025.10.21–現在"], en: ["2025.10.21–Present"], "zh-Hant": ["2025.10.21–現在"] },
      days: null
    }
  };

  function localizedBasic(value, lang) {
    if (!value) return "";
    if (typeof value === "string") return value;
    return value[lang] || value.ja || "";
  }

  function jstTodayUtcMs() {
    const stamp = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
    const parts = stamp.split("-").map(Number);
    return Date.UTC(parts[0], parts[1] - 1, parts[2]);
  }

  function takaichiTotalDays() {
    return Math.floor((jstTodayUtcMs() - Date.UTC(2025, 9, 21)) / 86400000) + 1;
  }

  function formatTotalDays(n, lang) {
    const num = Number(n).toLocaleString("en-US");
    if (lang === "en") return num + " days";
    if (lang === "zh-Hant") return num + " 天";
    return num + "日";
  }

  function basicInfoHtml(pm, L10N) {
    const info = PM_BASIC[pm];
    if (!info) return "";
    const lang = currentLang();
    const termLines = Array.isArray(info.term) ? info.term : localizedBasic(info.term, lang);
    const days = info.days == null ? takaichiTotalDays() : info.days;
    const rows = [
      [L10N.statusBirth, localizedBasic(info.birth, lang)],
      [L10N.statusZodiac, localizedBasic(info.zodiac, lang)],
      [L10N.statusFrom, localizedBasic(info.from, lang)],
      [L10N.statusTerm, (termLines || []).map((line) => esc(line)).join("<br>")],
      [L10N.statusDays, formatTotalDays(days, lang)]
    ];
    return '<dl class="status-basic">' + rows.map((row, i) => {
      const value = i === 3 ? row[1] : esc(row[1]);
      return '<div class="status-basic-row"><dt>' + esc(row[0]) + "</dt><dd>" + value + "</dd></div>";
    }).join("") + "</dl>";
  }

  function renderStatus() {
    const L10N = t();
    const tabs = document.getElementById("status-tabs");
    const body = document.getElementById("status-body");
    if (!tabs || !body) return;
    if (!PM_ORDER.includes(state.statusPm)) state.statusPm = "noda";
    tabs.innerHTML = "";
    PM_ORDER.forEach((pm) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "status-tab" + (state.statusPm === pm ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", state.statusPm === pm ? "true" : "false");
      btn.innerHTML = portrait(pm, "chip-px") + "<span>" + ROMAJI[pm].split(" ").slice(-1)[0] + "</span>";
      btn.onclick = () => { state.statusPm = pm; renderStatus(); };
      tabs.appendChild(btn);
    });
    const stats = computePmStats(state.statusPm);
    const home = stats.home;
    const homeHtml = state.statusPm === "takaichi"
      ? '<div class="status-home status-home-static"><span class="status-home-name">' + esc(L10N.statusHomeResidence) + "</span></div>"
      : home
        ? '<button type="button" class="status-home" data-home-id="' + esc(home.id) + '"><span class="status-home-name">' + esc(home.hotel ? home.name + "（" + home.hotel + "）" : home.name) + '</span><span class="status-home-hearts">♥ ' + (home.pm_counts[state.statusPm] || 0) + "</span></button>"
        : '<div class="status-note">' + esc(L10N.statusHomeEmpty) + "</div>";
    const areaHtml = stats.areas.map(([area, n]) =>
      '<div class="status-area-row"><div class="status-area-top"><span>' + esc(area) + "</span><span>♥ " + n + "</span></div></div>"
    ).join("") || '<div class="status-note">—</div>';
    const cuisineHtml = stats.cuisines.map(([key, n]) => {
      const pct = stats.totalVisits ? Math.round((n / stats.totalVisits) * 100) : 0;
      const label = (L10N.dotLabels && L10N.dotLabels[key]) || key;
      return '<div class="status-cuisine-row"><div class="status-cuisine-top"><span>' + cuisineDot(key, "chip") + " " + esc(label) + "</span><span>" + pct + "%</span></div>" +
        '<div class="status-bar-track"><div class="status-bar-fill cdot-' + key + '" style="width:' + pct + '%"></div></div></div>';
    }).join("") || '<div class="status-note">—</div>';
    const statusNoteText = state.statusPm === "takaichi"
      ? L10N.statusDiningNote
      : state.statusPm === "abe"
        ? L10N.statusAbeNote
        : "";
    const diningNote = statusNoteText
      ? '<p class="status-dining-note">' + esc(statusNoteText) + "</p>"
      : "";
    body.innerHTML =
      '<div class="status-hero">' + portrait(state.statusPm) +
        '<div><div class="status-hero-name">' + ROMAJI[state.statusPm] + '</div>' +
        '<div class="status-hero-meta">♥ ' + stats.totalVisits + " " + esc(L10N.statusVisits) + " · " + stats.unique + " " + esc(L10N.statusSpots) + "</div></div></div>" +
      '<div class="status-block"><div class="status-label">' + esc(L10N.statusHomeBase) + "</div>" + homeHtml + "</div>" +
      '<div class="status-block"><div class="status-label">' + esc(L10N.statusBasic) + "</div>" + basicInfoHtml(state.statusPm, L10N) + diningNote + "</div>" +
      '<div class="status-block"><div class="status-label">' + esc(L10N.statusAreas) + "</div>" + areaHtml + "</div>" +
      '<div class="status-block"><div class="status-label">' + esc(L10N.statusCuisine) + "</div>" + cuisineHtml + "</div>";
    body.scrollTop = 0;
    const homeBtn = body.querySelector("[data-home-id]");
    if (homeBtn) {
      homeBtn.onclick = () => {
        const r = state.byId.get(homeBtn.getAttribute("data-home-id"));
        closeStatusCard();
        openSpotMaybeReset(r);
        scheduleMapSize();
      };
    }
  }

  function showDrawer(which) {
    const ranking = document.getElementById("ranking-drawer");
    const fav = document.getElementById("fav-drawer");
    const mapWhich = { ranking: ranking, fav: fav };
    const target = mapWhich[which];
    if (!target) return;
    const opening = target.classList.contains("hidden");
    hideDrawers();
    if (opening) {
      target.classList.remove("hidden");
      if (which === "fav") renderLists();
    }
    if (isMobile() && document.body.classList.contains("filters-open")) setFiltersOpen(false);
    else scheduleMapSize();
  }

  function bindSearchInput() {
    const input = document.getElementById("search-input");
    const clear = document.getElementById("search-clear");
    if (!input) return;
    const apply = () => {
      state.searchQuery = input.value || "";
      syncSearchClear();
      updateMarkers();
    };
    input.addEventListener("compositionstart", () => { searchComposing = true; });
    input.addEventListener("compositionend", () => {
      searchComposing = false;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(apply, 180);
    });
    input.addEventListener("input", () => {
      syncSearchClear();
      if (searchComposing) return;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(apply, 180);
    });
    if (clear) {
      clear.addEventListener("click", () => {
        input.value = "";
        apply();
        input.focus();
      });
    }
  }

  function bindYearFilter() {
    const from = document.getElementById("year-from");
    const to = document.getElementById("year-to");
    const allBtn = document.getElementById("btn-year-all");
    if (from) from.addEventListener("input", () => applyYearRange(from.value, state.yearTo));
    if (to) to.addEventListener("input", () => applyYearRange(state.yearFrom, to.value));
    if (allBtn) allBtn.addEventListener("click", () => applyYearRange(YEAR_MIN, YEAR_MAX));
  }

  function bindEvents() {
    document.addEventListener("click", (e) => {
      const sb = e.target.closest("[data-star-id]");
      if (sb) { e.preventDefault(); e.stopPropagation(); toggleFav(sb.dataset.starId); return; }
      const statusTrigger = e.target.closest("[data-status-pm]");
      if (statusTrigger) {
        e.preventDefault();
        e.stopPropagation();
        openStatusModal(statusTrigger.getAttribute("data-status-pm"));
      }
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => btn.addEventListener("click", () => { state.lang = normalizeLang(btn.dataset.lang) || "ja"; applyStaticText(); }));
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
    const closeStatus = document.getElementById("close-status");
    if (closeStatus) closeStatus.addEventListener("click", () => {
      closeStatusCard();
      scheduleMapSize();
    });
    const statusBackdrop = document.getElementById("status-backdrop");
    if (statusBackdrop) statusBackdrop.addEventListener("click", () => {
      closeStatusCard();
      scheduleMapSize();
    });
    document.getElementById("btn-fav-only").addEventListener("click", () => { state.favOnly = !state.favOnly; updateMarkers(); });
    document.getElementById("btn-filters").addEventListener("click", () => {
      setFiltersOpen(!document.body.classList.contains("filters-open"));
    });
    document.getElementById("btn-filter-done").addEventListener("click", () => setFiltersOpen(false));
    document.getElementById("filter-backdrop").addEventListener("click", () => setFiltersOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (isStatusCardOpen()) {
        closeStatusCard();
        scheduleMapSize();
        return;
      }
      const dialog = document.getElementById("rpg-dialog");
      if (dialog && !dialog.classList.contains("hidden")) {
        closeDetailView();
        return;
      }
      if (document.body.classList.contains("filters-open")) setFiltersOpen(false);
    });
    const dialogBackdrop = document.getElementById("dialog-backdrop");
    if (dialogBackdrop) dialogBackdrop.addEventListener("click", () => closeDetailView());
    document.getElementById("legend-toggle").addEventListener("click", () => {
      const box = document.getElementById("map-legend");
      setLegendCollapsed(!box.classList.contains("collapsed"));
    });
    const legend = document.getElementById("map-legend");
    L.DomEvent.disableClickPropagation(legend);
    L.DomEvent.disableScrollPropagation(legend);
    ["ranking-drawer", "fav-drawer", "status-drawer"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
      const scroller = el.querySelector(".ranking-list, .status-body");
      enableTouchScroll(scroller);
    });
    const statusBackdropEl = document.getElementById("status-backdrop");
    if (statusBackdropEl) {
      L.DomEvent.disableClickPropagation(statusBackdropEl);
      L.DomEvent.disableScrollPropagation(statusBackdropEl);
    }
    bindSearchInput();
    bindYearFilter();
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
    const lang = normalizeLang(e.detail && e.detail.lang);
    if (!lang || !window.PM_I18N[lang] || lang === state.lang) return;
    state.lang = lang;
    applyStaticText();
  });

  function openSplashDrawer() {
    const action = window.PM_SPLASH_ACTION;
    if (action !== "ranking" && action !== "fav") return;
    const which = action === "ranking" ? "ranking" : "fav";
    const drawer = document.getElementById(which === "ranking" ? "ranking-drawer" : "fav-drawer");
    if (drawer && drawer.classList.contains("hidden")) showDrawer(which);
    if (which === "ranking") renderLists();
  }

  window.addEventListener("pm-splash-dismiss", () => {
    openSplashDrawer();
    if (!map) return;
    map.invalidateSize();
    setTimeout(() => { if (map) map.invalidateSize(); }, 80);
    setTimeout(() => { if (map) map.invalidateSize(); }, 620);
  });

  async function boot() {
    const splashLang = normalizeLang(window.PM_SPLASH_LANG) || (window.PM_detectLang && window.PM_detectLang()) || "ja";
    if (window.PM_I18N[splashLang]) state.lang = splashLang;
    initMap();
    bindEvents();
    syncChrome();
    const res = await fetch("data/restaurants.json?v=20261229-1");
    state.data = await res.json();
    state.data.forEach((r) => {
      r.prefecture = detectPrefecture(r);
      r._searchKey = buildSearchKey(r);
      state.byId.set(r.id, r);
    });
    applyStaticText();
    updateMarkers();
    scheduleMapSize();
    setTimeout(refreshMapSize, 400);
  }

  boot().catch((err) => console.error("Boot error:", err));
})();
