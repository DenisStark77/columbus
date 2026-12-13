/* Market page: charts drawn as inline SVG from data/stats_public.json and data/market_asking_and_declared.json.
   One hue, thin bars, the number of purchases next to every figure, tables beside charts, no libraries.
   The texts of the page carry {as_of}, {asking.seen_on} and the summary's figures; elements marked data-vars get them filled here. */
(function () {
  var LOCALES = { en: 'en-US', es: 'es-CR', ru: 'ru-RU' };
  /* Purchases per year start here: earlier years are few and the history gets less complete the further back it goes. */
  var SALES_FROM = 2019;
  var FEW_FROM = 2025;      /* years with fewer than ten purchases: labelled "few purchases" in every year chart */
  var PARTIAL_YEAR = 2026;  /* labelled "partial year" */
  var EN = {
    'mk.band.nogrid': 'No grid electricity',
    'mk.few': 'few purchases',
    'mk.partial': 'partial year',
    'mk.tip.sales': '{year}: {n} purchases, {o} other transfers',
    'mk.tip.price': '{year}: median {median} from {n} purchases ({min} – {max})',
    'mk.tip.share': '{year}: {k} of {n} purchases with a known price are $20,000 or more ({pct}%)',
    'mk.tip.count': '{label}: {n} lots',
    'mk.tip.listings': '{label}: {n} listings',
    'mk.n': 'n = {n}',
    'mk.own.juridica': 'Companies',
    'mk.own.fisica_cr': 'Costa Rican individuals',
    'mk.own.extranjero': 'Foreign individuals',
    'mk.own.mixto': 'Mixed',
    'mk.own.unknown': 'Not identified',
    'mk.ask.under_80k': 'Under $80,000',
    'mk.ask.80k_to_99k': '$80,000 – 99,000',
    'mk.ask.from_100k': '$100,000 and up',
    'legend.green': 'No findings',
    'legend.yellow': 'Findings',
    'legend.orange': 'Significant findings',
    'legend.red': 'Transfers blocked'
  };
  function lang() { return (window.I18N && window.I18N.lang) || 'en'; }
  function t(key, vars) {
    var s = null;
    if (window.I18N && window.I18N.dict && window.I18N.dict[key] != null) s = window.I18N.dict[key];
    if (s == null) s = EN[key] != null ? EN[key] : key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function locale() { return LOCALES[lang()] || 'en-US'; }
  function fmtNum(n, d) { return new Intl.NumberFormat(locale(), { maximumFractionDigits: d || 0 }).format(n); }
  function fmtMoney(n) { return '$' + fmtNum(n); }
  function fmtDate(iso) {
    if (!iso) return '';
    var p = iso.split('-'), d = new Date(Date.UTC(+p[0], (+p[1] || 1) - 1, +p[2] || 1));
    if (lang() === 'ru') return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(d);
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function barPath(x, y, w, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, w / 2, h);
    var y0 = y + h;
    return 'M' + x + ',' + y0 + ' V' + (y + r) + ' a' + r + ',' + r + ' 0 0 1 ' + r + ',-' + r + ' h' + (w - 2 * r) + ' a' + r + ',' + r + ' 0 0 1 ' + r + ',' + r + ' V' + y0 + ' Z';
  }
  function hbarPath(x, y, w, h, r) {
    if (w <= 0) return '';
    r = Math.min(r, h / 2, w);
    return 'M' + x + ',' + y + ' h' + (w - r) + ' a' + r + ',' + r + ' 0 0 1 ' + r + ',' + r + ' v' + (h - 2 * r) + ' a' + r + ',' + r + ' 0 0 1 -' + r + ',' + r + ' h-' + (w - r) + ' Z';
  }
  function niceMax(v, step) { return Math.ceil(v / step) * step; }
  /* the year label with its notes under it: "few purchases" for 2025–2026, "partial year" for 2026 */
  function yearLabel(x, y, yr) {
    var s = '<text x="' + x + '" y="' + y + '" text-anchor="middle">' + yr + '</text>';
    var notes = [];
    if (yr >= FEW_FROM) notes.push(t('mk.few'));
    if (yr === PARTIAL_YEAR) notes.push(t('mk.partial'));
    notes.forEach(function (n, i) { s += '<text class="note" x="' + x + '" y="' + (y + 13 + i * 12) + '" text-anchor="middle">' + esc(n) + '</text>'; });
    return s;
  }

  /* tooltip: one element per chart container */
  function attachTips(container) {
    var tip = container.querySelector('.chart-tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; container.appendChild(tip); }
    container.querySelectorAll('[data-tip]').forEach(function (el) {
      el.addEventListener('mouseenter', function () { tip.textContent = el.getAttribute('data-tip'); tip.style.display = 'block'; });
      el.addEventListener('mousemove', function (e) {
        var r = container.getBoundingClientRect();
        tip.style.left = Math.min(e.clientX - r.left + 12, r.width - tip.offsetWidth - 4) + 'px';
        tip.style.top = (e.clientY - r.top - 34) + 'px';
      });
      el.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
    });
  }

  var stats = null, pub = null, market = null;

  /* 3. purchases per year; the period without grid electricity comes from context_events (from "YYYY-MM" to "YYYY-MM") */
  function salesChart() {
    var el = document.getElementById('chart-sales');
    if (!el || !stats) return;
    var rows = stats.sales_per_year.filter(function (r) { return r.year >= SALES_FROM; });
    var byYear = {}; rows.forEach(function (r) { byYear[r.year] = r; });
    var y0 = rows[0].year, y1 = rows[rows.length - 1].year;
    var years = []; for (var y = y0; y <= y1; y++) years.push(y);
    var W = 720, H = 320, mL = 34, mR = 10, mT = 34, mB = 54;
    var pw = W - mL - mR, ph = H - mT - mB;
    var gap = 10, bw = Math.min(56, pw / years.length - gap);
    var maxV = niceMax(Math.max.apply(null, rows.map(function (r) { return r.compraventas; })), 20);
    var sy = function (v) { return mT + ph - (v / maxV) * ph; };
    var slot = pw / years.length;
    var sx = function (i) { return mL + i * slot + (slot - bw) / 2; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Purchases per year">';
    var ev = (stats.context_events || []).filter(function (e) { return /electricity/i.test(e.event || '') && /^\d{4}-\d{2}/.test(e.from || ''); })[0];
    if (ev) {
      var fy = +ev.from.slice(0, 4), fm = +ev.from.slice(5, 7);
      var i0 = years.indexOf(fy);
      if (i0 >= 0) {
        var x0 = mL + i0 * slot + ((fm - 1) / 12) * slot, x1 = W - mR;
        if (/^\d{4}-\d{2}/.test(ev.to || '')) {   /* the period ended (December 2026): the band stops at its last month */
          var ty = +ev.to.slice(0, 4), tm = +ev.to.slice(5, 7), i1 = years.indexOf(ty);
          if (i1 >= 0) x1 = mL + i1 * slot + (tm / 12) * slot;
        }
        s += '<rect class="band" x="' + x0 + '" y="' + (mT - 18) + '" width="' + (x1 - x0) + '" height="' + (ph + 18) + '"/>';
        s += '<text x="' + ((x0 + x1) / 2) + '" y="' + (mT - 6) + '" text-anchor="middle" font-size="10">' + esc(t('mk.band.nogrid')) + '</text>';
      }
    }
    for (var g = 0; g <= maxV; g += 20) {
      s += '<line class="axis" x1="' + mL + '" x2="' + (W - mR) + '" y1="' + sy(g) + '" y2="' + sy(g) + '"/>';
      s += '<text x="' + (mL - 6) + '" y="' + (sy(g) + 4) + '" text-anchor="end">' + g + '</text>';
    }
    years.forEach(function (yr, i) {
      var r = byYear[yr] || { year: yr, compraventas: 0, other_transfers: 0 };
      var h = (r.compraventas / maxV) * ph;
      var tip = t('mk.tip.sales', { year: yr, n: r.compraventas, o: r.other_transfers });
      s += '<g data-tip="' + esc(tip) + '">';
      s += '<rect x="' + sx(i) + '" y="' + mT + '" width="' + bw + '" height="' + ph + '" fill="transparent"/>';
      s += '<path class="bar' + (yr >= FEW_FROM ? ' light' : '') + '" d="' + barPath(sx(i), sy(r.compraventas), bw, h, 4) + '"/>';
      if (r.compraventas > 0) s += '<text class="val" x="' + (sx(i) + bw / 2) + '" y="' + (sy(r.compraventas) - 5) + '" text-anchor="middle">' + r.compraventas + '</text>';
      s += '</g>';
      s += yearLabel(sx(i) + bw / 2, H - 36, yr);
    });
    s += '</svg>';
    el.innerHTML = s;
    attachTips(el);
  }

  /* 5. deed prices by year: median (dot) and the spread (line), purchases of $20,000 or more */
  function priceChart() {
    var el = document.getElementById('chart-prices');
    if (!el || !stats) return;
    var rows = stats.purchase_prices_by_year_usd;
    var W = 720, H = 340, mL = 52, mR = 16, mT = 24, mB = 64;
    var pw = W - mL - mR, ph = H - mT - mB;
    var maxV = niceMax(Math.max.apply(null, rows.map(function (r) { return r.max_usd; })), 20000);
    var sy = function (v) { return mT + ph - (v / maxV) * ph; };
    var step = pw / rows.length;
    var sx = function (i) { return mL + step * (i + .5); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Deed prices by year">';
    for (var g = 0; g <= maxV; g += 20000) {
      s += '<line class="axis" x1="' + mL + '" x2="' + (W - mR) + '" y1="' + sy(g) + '" y2="' + sy(g) + '"/>';
      s += '<text x="' + (mL - 8) + '" y="' + (sy(g) + 4) + '" text-anchor="end">' + (g / 1000) + 'k</text>';
    }
    rows.forEach(function (r, i) {
      var x = sx(i), few = r.year >= FEW_FROM;
      var tip = t('mk.tip.price', { year: r.year, median: fmtMoney(r.median_usd), n: r.n, min: fmtMoney(r.min_usd), max: fmtMoney(r.max_usd) });
      s += '<g data-tip="' + esc(tip) + '"' + (few ? ' class="light"' : '') + '>';
      s += '<rect x="' + (x - step / 2) + '" y="' + mT + '" width="' + step + '" height="' + ph + '" fill="transparent"/>';
      s += '<line class="range" x1="' + x + '" x2="' + x + '" y1="' + sy(r.min_usd) + '" y2="' + sy(r.max_usd) + '" stroke-linecap="round"/>';
      s += '<circle cx="' + x + '" cy="' + sy(r.median_usd) + '" r="7" fill="#fff"/>';
      s += '<circle class="median" cx="' + x + '" cy="' + sy(r.median_usd) + '" r="5"/>';
      s += '<text class="val" x="' + (x + 10) + '" y="' + (sy(r.median_usd) + 4) + '">' + esc(fmtMoney(r.median_usd)) + '</text>';
      s += '</g>';
      s += yearLabel(x, H - 46, r.year);
      s += '<text x="' + x + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10">' + esc(t('mk.n', { n: r.n })) + '</text>';
    });
    s += '</svg>';
    el.innerHTML = s;
    attachTips(el);
  }

  /* 7. share of purchases with a deed price of $20,000 or more, by year */
  function shareChart() {
    var el = document.getElementById('chart-share');
    if (!el || !market || !market.declared_share) return;
    var rows = market.declared_share.rows;
    var W = 720, H = 320, mL = 42, mR = 10, mT = 24, mB = 54;
    var pw = W - mL - mR, ph = H - mT - mB;
    var gap = 10, bw = Math.min(56, pw / rows.length - gap);
    var sy = function (v) { return mT + ph - (v / 100) * ph; };
    var slot = pw / rows.length;
    var sx = function (i) { return mL + i * slot + (slot - bw) / 2; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Share of purchases of $20,000 or more">';
    for (var g = 0; g <= 100; g += 25) {
      s += '<line class="axis" x1="' + mL + '" x2="' + (W - mR) + '" y1="' + sy(g) + '" y2="' + sy(g) + '"/>';
      s += '<text x="' + (mL - 6) + '" y="' + (sy(g) + 4) + '" text-anchor="end">' + g + ' %</text>';
    }
    rows.forEach(function (r, i) {
      var pct = Math.round(r.share_from_20k * 100), known = r.from_20k + r.below_20k;
      var h = (pct / 100) * ph;
      var tip = t('mk.tip.share', { year: r.year, k: r.from_20k, n: known, pct: pct });
      s += '<g data-tip="' + esc(tip) + '">';
      s += '<rect x="' + sx(i) + '" y="' + mT + '" width="' + bw + '" height="' + ph + '" fill="transparent"/>';
      s += '<path class="bar' + (r.year >= FEW_FROM ? ' light' : '') + '" d="' + barPath(sx(i), sy(pct), bw, h, 4) + '"/>';
      s += '<text class="val" x="' + (sx(i) + bw / 2) + '" y="' + (sy(pct) - 5) + '" text-anchor="middle">' + pct + ' %</text>';
      s += '</g>';
      s += yearLabel(sx(i) + bw / 2, H - 36, r.year);
    });
    s += '</svg>';
    el.innerHTML = s;
    attachTips(el);
  }

  function hbarChart(id, items, ariaLabel, tipKey) {
    var el = document.getElementById(id);
    if (!el) return;
    var W = 720, rowH = 30, mL = 200, mR = 60, mT = 6;
    var H = mT + items.length * rowH + 6;
    var pw = W - mL - mR;
    var maxV = Math.max.apply(null, items.map(function (i) { return i.value; }));
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(ariaLabel) + '">';
    items.forEach(function (it, i) {
      var y = mT + i * rowH;
      var w = (it.value / maxV) * pw;
      var tip = t(tipKey || 'mk.tip.count', { label: it.label, n: it.value });
      s += '<g data-tip="' + esc(tip) + '">';
      s += '<rect x="0" y="' + y + '" width="' + W + '" height="' + rowH + '" fill="transparent"/>';
      s += '<text x="' + (mL - 10) + '" y="' + (y + rowH / 2 + 4) + '" text-anchor="end">' + esc(it.label) + '</text>';
      s += '<path class="bar' + (it.cls ? ' ' + it.cls : '') + '" d="' + hbarPath(mL, y + 7, w, rowH - 14, 4) + '"/>';
      s += '<text class="val" x="' + (mL + w + 8) + '" y="' + (y + rowH / 2 + 4) + '">' + it.value + '</text>';
      s += '</g>';
    });
    s += '</svg>';
    el.innerHTML = s;
    attachTips(el);
  }

  /* 2. registered owners by type, counted from map_public.json like the colours: the one file whose 211 lots are the site's
     count (the handoff's stats_public.json totals and ownership also hold the entrance parcel; the site does not read them) */
  function ownershipChart() {
    if (!pub) return;
    var c = {};
    (pub.lots || []).forEach(function (r) { var k = r.owner_type || 'unknown'; c[k] = (c[k] || 0) + 1; });
    var order = ['juridica', 'fisica_cr', 'extranjero', 'mixto', 'unknown'];
    hbarChart('chart-ownership', order.filter(function (k) { return c[k] != null; }).map(function (k) { return { label: t('mk.own.' + k), value: c[k] }; }), 'Registered owners by type');
  }
  /* 1. the four colours, counted from map_public.json like the home page; names from its legend block; bars in the map's own colours */
  function statusChart() {
    if (!pub) return;
    var c = { green: 0, yellow: 0, orange: 0, red: 0 };
    (pub.lots || []).forEach(function (r) { if (c[r.status] != null) c[r.status]++; });
    var lg = pub.legend || {}, l = lang();
    var name = function (k) { var e = lg[k]; return (e && (e[l] || e.en)) || t('legend.' + k); };
    hbarChart('chart-status', ['green', 'yellow', 'orange', 'red'].map(function (k) { return { label: name(k), value: c[k], cls: 's-' + k }; }), 'Lots by the colour of the check');
  }
  /* 4. public listings by asking-price band */
  function askingChart() {
    if (!market || !market.asking || !market.asking.bands) return;
    var b = market.asking.bands;
    hbarChart('chart-asking', ['under_80k', '80k_to_99k', 'from_100k'].filter(function (k) { return b[k] != null; }).map(function (k) { return { label: t('mk.ask.' + k), value: b[k] }; }), 'Listings by asking-price band', 'mk.tip.listings');
  }

  function fillTables() {
    if (!stats) return;
    var tb = document.getElementById('table-sales');
    if (tb) tb.innerHTML = stats.sales_per_year.filter(function (r) { return r.year >= SALES_FROM; }).map(function (r) {
      return '<tr><td>' + r.year + '</td><td class="num">' + r.compraventas + '</td><td class="num">' + r.other_transfers + '</td></tr>';
    }).join('');
    var tp = document.getElementById('table-prices');
    if (tp) tp.innerHTML = stats.purchase_prices_by_year_usd.map(function (r) {
      return '<tr><td>' + r.year + '</td><td class="num">' + r.n + '</td><td class="num">' + esc(fmtMoney(r.median_usd)) + '</td><td class="num">' + esc(fmtMoney(r.min_usd)) + '</td><td class="num">' + esc(fmtMoney(r.max_usd)) + '</td></tr>';
    }).join('');
    var ts = document.getElementById('table-share');
    if (ts && market && market.declared_share) ts.innerHTML = market.declared_share.rows.map(function (r) {
      return '<tr><td>' + r.year + '</td><td class="num">' + r.purchases + '</td><td class="num">' + r.from_20k + '</td><td class="num">' + Math.round(r.share_from_20k * 100) + ' %</td></tr>';
    }).join('');
    var set = function (id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
    var tt = lotTotals();
    set('v-fincas', fmtNum(tt.lots));
    set('v-area', fmtNum(tt.area_ha, 1));
    set('v-median-lot', fmtNum(Math.round(tt.median_m2)));
  }

  /* {as_of}, {asking.seen_on} and the figures of the closing summary inside the texts; i18n has already put the
     current language in place. The summary compares the first year of each series with the latest year in the
     data, partial as it may be (decision of 2026-12-10); {partial} says so after a partial year. */
  /* the community in numbers, from the map file: the number of lots, their area, the median lot and the 5,000–6,000 m² band */
  function lotTotals() {
    var a = (pub && pub.lots || []).map(function (r) { return r.area_m2; }).filter(function (x) { return x > 0; }).sort(function (x, y) { return x - y; });
    var n = a.length, med = n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : 0;
    return { lots: (pub && pub.lots || []).length, area_ha: a.reduce(function (s, x) { return s + x; }, 0) / 1e4, median_m2: med,
             band: a.filter(function (x) { return x >= 5000 && x <= 6000; }).length };
  }
  function fillVars() {
    if (!market || !stats) return;
    var tt = lotTotals();
    var vars = { 'as_of': fmtDate(market.as_of), 'asking.seen_on': fmtDate(market.asking && market.asking.seen_on),
                 lots: tt.lots, area: fmtNum(tt.area_ha, 1), band: tt.band };
    var pct = function (r) { return Math.round(r.share_from_20k * 100) + ' %'; };
    var last = function (rows) { return rows[rows.length - 1]; };
    var pr = stats.purchase_prices_by_year_usd || [], p0 = pr[0], p1 = last(pr);
    var sl = stats.sales_per_year || [], s0 = sl.filter(function (r) { return r.year === SALES_FROM; })[0], s1 = last(sl);
    var sh = (market.declared_share && market.declared_share.rows) || [], h0 = sh[0], h1 = last(sh);
    var a = market.asking || {};
    if (p0 && p1) { vars.y_price0 = p0.year; vars.price0 = fmtMoney(p0.median_usd); vars.n_price0 = p0.n; vars.y_price1 = p1.year; vars.price1 = fmtMoney(p1.median_usd); vars.n_price1 = p1.n; }
    if (s0 && s1) { vars.y_sales0 = s0.year; vars.sales0 = s0.compraventas; vars.y_sales1 = s1.year; vars.sales1 = s1.compraventas; vars.partial = s1.year === PARTIAL_YEAR ? ' (' + t('mk.partial') + ')' : ''; }
    if (h0 && h1) { vars.y_share0 = h0.year; vars.share0 = pct(h0); vars.y_share1 = h1.year; vars.share1 = pct(h1); }
    if (a.ratio) { vars.ratio = fmtNum(a.ratio, 1); vars.n_ask = a.median_n; vars.n_deed = a.declared_n; }
    document.querySelectorAll('[data-vars]').forEach(function (el) {
      /* texts under data-i18n are re-set by i18n on every language change; the bare number cells keep their template */
      var tpl = el.textContent;
      if (!el.hasAttribute('data-i18n')) { if (!el.hasAttribute('data-tpl')) el.setAttribute('data-tpl', tpl); tpl = el.getAttribute('data-tpl'); }
      var s = tpl;
      Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k])); });
      if (s !== el.textContent) el.textContent = s;
    });
  }

  function renderAll() { statusChart(); ownershipChart(); salesChart(); askingChart(); priceChart(); shareChart(); fillTables(); fillVars(); }

  document.addEventListener('DOMContentLoaded', function () {
    Promise.all([
      fetch('/data/stats_public.json').then(function (r) { return r.json(); }),
      fetch('/data/map_public.json').then(function (r) { return r.json(); }),
      fetch('/data/market_asking_and_declared.json').then(function (r) { return r.json(); })
    ]).then(function (res) {
      stats = res[0]; pub = res[1]; market = res[2]; renderAll();
      document.addEventListener('langchange', renderAll);
    }).catch(function (e) { console.error('market data failed', e); });
  });
})();
