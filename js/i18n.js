/* Modular i18n dictionary — add locales by copying one block; app.js never hardcodes UI text. */
window.PM_I18N = {
  ja: {
    title: "総理の食卓",
    splashTitle: "総理の食卓",
    splashEnter: "▶ 地図 / MAP",
    splashTop50: "名店TOP50",
    splashMyList: "★ お気に入り",
    mapCredit: "官邸ログ / 各社首相動静 2011-2026",
    subtitle: "歴代首相の会食マップ (2011.09–2026.12)",
    statSpots: "店舗", statVisits: "回訪問",
    allPms: "全員", allCuisines: "全ジャンル",
    allPrefectures: "都道府県で探す", overseasOther: "海外・その他",
    dotLabels: { chinese: "中華", japanese: "和食・寿司", western: "洋食（フレンチ・イタリアン含む）", noodles: "麺類", meat: "焼肉・ステーキ", cafe: "カフェ", other: "その他" }, legendTitle: "凡例", legendNormal: "通常の店舗（中央の丸の色＝料理ジャンル）", legendClosed: "灰色の丸・破線の枠＝閉店した店舗", legendLegendary: "名店：10回以上訪問、または3名以上の首相が訪問", legendBadge: "右上の赤い数字＝訪問回数（3回以上）", legendCluster: "数字付きの四角＝複数店舗のまとまり（クリックで拡大）", legendClusterLg: "赤いまとまり＝15店舗以上", legendFav: "金色の枠＋★＝お気に入り",
    rankingBtn: "名店リスト", rankingTitle: "📜 歴代首相の常連店Top 50",
    rankingSortNote: "※ 総訪問回数順（同数の場合は訪問首相数・食べログ評価順）",
    searchPlaceholder: "店名・ホテル・エリアで探す", searchClear: "検索をクリア",
    yearLabel: "期間", yearAll: "全期間", yearFrom: "開始", yearTo: "終了",
    filterCountsNote: "※ 件数は現在の絞り込みを反映",
    favBtn: "お気に入り", favTitle: "★ お気に入りの店",
    favOnly: "★のみ表示", favEmpty: "まだお気に入りはありません。ポップアップ右上の ☆ を押して登録できます。",
    favViewMap: "地図を見る",
    starAdd: "お気に入りに追加", starRemove: "お気に入りから外す",
    partyLabel: "▼ 訪問した首相", closed: "閉店",
    tabelogBtn: "食べログ ↗", tabelogScore: "食べログ",
    budgetDinner: "夜", budgetLunch: "昼",
    hintText: "地図上のアイコンをクリックすると、首相の訪問回数や食べログ評価を確認できます。星マークを押すとお気に入りに登録できます。首相の顔・名前を押すとステータスが見られます。",
    filterBtn: "絞り込み", filterDone: "閉じる", hideClosed: "閉店を隠す",
    noCompanions: "会食・食事", areaApprox: "（エリア代表座標）", moreVisits: "ほか",
    dateFmt: (ym) => ym,
    cuisineWord: "", // cuisine pills show the name only (no 「ジャンル：」 prefix)
    cuisines: { japanese: "日本料理・和食", sushi: "寿司", meat: "焼肉・ステーキ・鉄板焼", chinese: "中華料理", french: "フランス料理", italian: "イタリア料理", western: "洋食・レストラン", noodles: "麺類・そば・ラーメン", cafe: "カフェ・バー", other: "その他" },
    statusBtn: "ステータス", statusTitle: "ステータス",
    statusOpenPm: "{pm}のステータスを開く",
    statusVisits: "回訪問", statusSpots: "店舗",
    statusHomeBase: "本拠地", statusHomeEmpty: "訪問記録がありません",
    statusHomeResidence: "官邸",
    statusBasic: "基本情報",
    statusBirth: "生年月日", statusZodiac: "星座", statusFrom: "出身地", statusTerm: "在任期間", statusDays: "合計日数",
    statusDiningNote: "※ 高市首相は公邸での会食が中心で外食が少ない傾向",
    statusAbeNote: "※ 地図の記録は2012年12月以降",
    statusAreas: "よく行くエリア", statusCuisine: "料理の好み",
    tasteTwin: "あなたと一番好みが近い首相：{pm}",
    tasteTwinStat: "{n}/{total}軒共通"
  },
  "zh-Hant": {
    title: "首相的餐桌",
    splashTitle: "首相的餐桌",
    splashEnter: "▶ 地圖 / MAP",
    splashTop50: "名店TOP50",
    splashMyList: "★ 我的收藏",
    mapCredit: "官邸日誌 / 各社首相動静 2011-2026",
    subtitle: "日本歷任首相會食地圖 (2011.09–2026.12)",
    statSpots: "間餐廳", statVisits: "次造訪",
    allPms: "全部首相", allCuisines: "全部料理",
    allPrefectures: "按地區篩選", overseasOther: "海外・其他",
    dotLabels: { chinese: "中華", japanese: "日餐・壽司", western: "西餐（含法式・義式）", noodles: "麵食", meat: "烤肉・牛排", cafe: "咖啡", other: "其他" }, legendTitle: "圖例", legendNormal: "一般餐廳（中央圓點顏色＝料理種類）", legendClosed: "灰色圓點・虛線框＝已歇業的餐廳", legendLegendary: "名店：造訪 10 次以上，或 3 位以上首相造訪", legendBadge: "右上紅色數字＝造訪次數（3 次以上）", legendCluster: "帶數字的方塊＝多間餐廳聚合（點擊放大）", legendClusterLg: "紅色聚合＝15 間以上", legendFav: "金色外框＋★＝已收藏",
    rankingBtn: "常訪名店", rankingTitle: "📜 歷任首相常訪餐廳Top 50",
    rankingSortNote: "※ 依總訪問次數排序（同次數則依訪問首相數、食べログ評分排序）",
    searchPlaceholder: "以店名、飯店或地區搜尋", searchClear: "清除搜尋",
    yearLabel: "期間", yearAll: "全期間", yearFrom: "開始", yearTo: "結束",
    filterCountsNote: "※ 件數反映目前的篩選",
    favBtn: "收藏", favTitle: "★ 收藏的餐廳",
    favOnly: "只看收藏", favEmpty: "還沒有收藏。點擊彈窗右上角的 ☆ 即可收藏。",
    favViewMap: "查看地圖",
    starAdd: "加入收藏", starRemove: "取消收藏",
    partyLabel: "▼ 造訪過的首相", closed: "歇業",
    tabelogBtn: "Tabelog ↗", tabelogScore: "Tabelog",
    budgetDinner: "晚", budgetLunch: "午",
    hintText: "點擊地圖上的圖標，即可查看首相造訪的次數、Tabelog評分。點擊 ☆ 可加入收藏；點擊首相頭像/名字可查看屬性。",
    filterBtn: "篩選", filterDone: "關閉", hideClosed: "隱藏歇業",
    noCompanions: "會食／用餐", areaApprox: "（區域代表座標）", moreVisits: "另有",
    dateFmt: (ym) => ym,
    cuisineWord: "",
    cuisines: { japanese: "日本料理・和食", sushi: "壽司", meat: "燒肉・牛排・鐵板燒", chinese: "中華料理", french: "法式料理", italian: "義式料理", western: "洋食・西餐", noodles: "麵食・蕎麥・拉麵", cafe: "咖啡廳・酒吧", other: "其他" },
    statusBtn: "首相屬性", statusTitle: "首相屬性",
    statusOpenPm: "開啟{pm}的首相屬性",
    statusVisits: "次造訪", statusSpots: "間餐廳",
    statusHomeBase: "根據地", statusHomeEmpty: "尚無造訪紀錄",
    statusHomeResidence: "官邸",
    statusBasic: "基本資訊",
    statusBirth: "出生日期", statusZodiac: "星座", statusFrom: "出身地", statusTerm: "在任期間", statusDays: "合計天數",
    statusDiningNote: "※ 高市首相多於公邸會食，外出用餐相對較少",
    statusAbeNote: "※ 地圖紀錄自2012年12月起",
    statusAreas: "常去區域", statusCuisine: "料理偏好",
    tasteTwin: "和你品味最接近的首相：{pm}",
    tasteTwinStat: "{n}/{total} 家相同"
  },
  en: {
    title: "Prime Minister's Table",
    splashTitle: "PM'S TABLE",
    splashEnter: "▶ MAP",
    splashTop50: "TOP 50",
    splashMyList: "★ MY LIST",
    mapCredit: "Kantei Log / published PM daily logs 2011-2026",
    subtitle: "Japanese PM Dining Quest Map (2011.09–2026.12)",
    statSpots: "Spots", statVisits: "Visits",
    allPms: "All PMs", allCuisines: "All Cuisines",
    allPrefectures: "Filter by Prefecture", overseasOther: "Overseas / Other",
    dotLabels: { chinese: "Chinese", japanese: "Japanese / Sushi", western: "Western (French, Italian)", noodles: "Noodles", meat: "Yakiniku / Steak", cafe: "Cafe", other: "Other" }, legendTitle: "Legend", legendNormal: "Regular restaurant (dot color = cuisine)", legendClosed: "Gray dot with dashed border = closed", legendLegendary: "Famous spot: 10+ visits, or visited by 3+ PMs", legendBadge: "Red number top-right = visit count (3+)", legendCluster: "Numbered square = cluster of restaurants (click to zoom)", legendClusterLg: "Red cluster = 15+ restaurants", legendFav: "Gold outline + ★ = starred",
    rankingBtn: "Top Spots", rankingTitle: "📜 PMs' Top 50 Regulars",
    rankingSortNote: "Sorted by total visits (ties broken by PM count, then rating)",
    searchPlaceholder: "Search shop, hotel, or area", searchClear: "Clear search",
    yearLabel: "Years", yearAll: "All", yearFrom: "From", yearTo: "To",
    filterCountsNote: "Counts reflect the active filters",
    favBtn: "Favorites", favTitle: "★ Starred Restaurants",
    favOnly: "Starred only", favEmpty: "No starred restaurants yet. Tap the ☆ in a popup's top-right corner.",
    favViewMap: "View Map",
    starAdd: "Add to favorites", starRemove: "Remove from favorites",
    partyLabel: "▼ Visited by", closed: "CLOSED",
    tabelogBtn: "Tabelog ↗", tabelogScore: "Tabelog",
    budgetDinner: "Dinner", budgetLunch: "Lunch",
    hintText: "Click a map icon to view PM visit counts and Tabelog ratings. Press the star to save favorites. Press a PM's face or name to open the Status Card.",
    filterBtn: "Filter", filterDone: "Done", hideClosed: "Hide closed",
    noCompanions: "Dining / Meeting", areaApprox: "(Area center)", moreVisits: "more",
    dateFmt: (ym) => ym,
    cuisineWord: "",
    cuisines: { japanese: "Japanese", sushi: "Sushi", meat: "Yakiniku / Steak", chinese: "Chinese", french: "French", italian: "Italian", western: "Western", noodles: "Noodles", cafe: "Cafe / Bar", other: "Other" },
    statusBtn: "Status", statusTitle: "Status",
    statusOpenPm: "Open {pm}'s status card",
    statusVisits: "Visits", statusSpots: "Spots",
    statusHomeBase: "Home Base", statusHomeEmpty: "No visits recorded",
    statusHomeResidence: "Official Residence",
    statusBasic: "Basic Info",
    statusBirth: "Born", statusZodiac: "Zodiac", statusFrom: "From", statusTerm: "In Office", statusDays: "Total Days",
    statusDiningNote: "Note: PM Takaichi tends to dine out rarely, hosting most dinners at the Official Residence.",
    statusAbeNote: "Note: Map records start from Dec 2012.",
    statusAreas: "Top Areas", statusCuisine: "Cuisine Preferences",
    tasteTwin: "PM closest to your taste: {pm}",
    tasteTwinStat: "{n}/{total} spots in common"
  }
};

/* PM names are always shown in uppercase Romaji, in every language. */
window.PM_ROMAJI = { noda: "YOSHIHIKO NODA", abe: "SHINZO ABE", suga: "YOSHIHIDE SUGA", kishida: "FUMIO KISHIDA", ishiba: "SHIGERU ISHIBA", takaichi: "SANAE TAKAICHI" };

window.PM_SUPPORTED_LANGS = ["ja", "en", "zh-Hant"];
window.PM_LANG_KEY = "pm_table_lang";

window.PM_normalizeLang = function (raw) {
  if (raw == null) return "";
  var s = String(raw).trim();
  if (!s) return "";
  var lower = s.toLowerCase().replace(/_/g, "-");
  if (lower === "ja" || lower.indexOf("ja-") === 0) return "ja";
  if (lower === "en" || lower.indexOf("en-") === 0) return "en";
  if (
    lower === "zh-hant" ||
    lower.indexOf("zh-hant-") === 0 ||
    lower === "zh-tw" ||
    lower === "zh-hk" ||
    lower === "zh-mo"
  ) return "zh-Hant";
  if (
    lower === "zh-hans" ||
    lower.indexOf("zh-hans-") === 0 ||
    lower === "zh-cn" ||
    lower === "zh-sg" ||
    lower === "zh" ||
    lower.indexOf("zh-") === 0 ||
    lower.indexOf("zh") === 0
  ) return "zh-Hant";
  if (window.PM_SUPPORTED_LANGS.indexOf(s) !== -1) return s;
  return "";
};

window.PM_detectLang = function () {
  var stored = "";
  try {
    stored = localStorage.getItem(window.PM_LANG_KEY) || localStorage.getItem("lang") || "";
  } catch (e) {
    stored = "";
  }
  var fromStore = window.PM_normalizeLang(stored);
  if (fromStore) return fromStore;
  return "ja";
};

window.PM_applyI18n = function (lang) {
  var normalized = window.PM_normalizeLang(lang) || "ja";
  var pack = (window.PM_I18N && (window.PM_I18N[normalized] || window.PM_I18N.ja)) || {};
  var nodes = document.querySelectorAll("[data-i18n]");
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    var key = el.getAttribute("data-i18n");
    if (key && pack[key] != null) el.textContent = pack[key];
  }
  return normalized;
};

window.PM_saveLang = function (lang) {
  var normalized = window.PM_normalizeLang(lang) || "ja";
  try { localStorage.setItem(window.PM_LANG_KEY, normalized); } catch (e) { /* storage unavailable */ }
  return normalized;
};
