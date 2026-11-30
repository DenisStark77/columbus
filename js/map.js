/* Lot map: cadastral outlines from data/lots_geometry_public.geojson, everything about a lot
   from data/map_public.json, joined by the lot id as a string ("47", "53A", "63-64"). Status
   names and the long legend texts come from the `legend` block of map_public.json (en / es /
   ru); the few strings the data does not carry are keyed here and translated in i18n/*.json.
   Nothing is copied from the per-lot status_text strings. */
(function () {
  var CENTER = [9.57969, -84.53876];
  var COLORS = { green: '#4c8a5f', yellow: '#d9a441', orange: '#dd7622', red: '#c1272d' };
  var NEUTRAL = '#d6d2c9';   /* common land (the entrance) and a lot without a record */
  var LOCALES = { en: 'en-GB', es: 'es-CR', ru: 'ru-RU' };
  var SALE_INK = '#142821';
  /* for-sale layer (decision of 2026-11-30): colours stay the same for every lot, a lot with a sign gets a
     dark border and a white placard on a stem that grows with the zoom and carries "For sale" from zoom 17.
     Local comparison switches: ?mute=1 dims the other lots, ?mark=ring uses a ring marker. */
  var MUTE = false, MARK = 'sign';

  /* English strings for everything this script writes. ES/RU live in i18n/*.json under the same keys. */
  var EN = {
    'card.empty.title': 'Choose a lot on the map',
    'card.empty.text': 'Each lot shows the colour of the check on the date given, a price range from five comparable closed sales, the area, relief and cover.',
    'card.lot': 'Lot {n}',
    'card.area': '{a} m²',
    'card.plano': 'survey plan (plano) {p}',
    'card.details': 'Details in the lot report',
    'card.meaning': 'What this colour means',
    'card.fresh': 'Data as of {date}. Records may have changed. An up-to-date check of this lot is part of the paid report.',
    'card.company': 'Registered owner is a company; a company check is part of the report.',
    'card.sale': 'A for-sale sign stands on this lot. We saw it on {date}.',
    'card.sale.report': 'The seller\'s contact is in the lot report.',
    'card.contact.owner': 'Sold by the owner',
    'card.contact.agent': 'Sold by an agent',
    'card.contact.note': 'The contact is shown at the seller\'s request, for a fee. It does not affect the colour of the check.',
    'card.price.label': 'Price range · land only',
    'card.price.sub': 'median {median} · five comparable closed sales · calculated {date}',
    'card.price.note': 'Not estimated: the comparable-sales method is built for standard lots of about 5,000 m² and does not apply to this parcel.',
    'card.price.none': 'No price range calculated for this lot.',
    'origin.53A': 'Registered in 2024 as a separate parcel split from lot 53.',
    'origin.63-64': 'One registry parcel since 2007, formed by merging the former lots 63 and 64.',
    'card.approx': 'Approximate outline: the cadastral map has no separate outline for this lot.',
    'card.relief': 'Relief',
    'card.cover': 'Cover',
    'card.river': 'River',
    'card.river.yes': 'borders a river',
    'card.river.no': 'none on the boundary',
    'relief.flat': 'flat',
    'relief.slope': 'slope',
    'relief.hilltop': 'hilltop',
    'relief.low ground between hills': 'low ground between hills',
    'cover.open field': 'open field',
    'cover.forest': 'forest',
    'cover.mixed': 'mixed',
    'cover.unknown': '—',
    'card.link.method': 'How this estimate was made',
    'card.link.talk': 'Talk to us',
    'card.link.report': 'Order a lot report',
    /* legend names for green / yellow / orange / red come from the data; these are fallbacks */
    'legend.green': 'No findings',
    'legend.yellow': 'Findings',
    'legend.orange': 'Significant findings',
    'legend.red': 'Transfers blocked',
    'legend.red.text': 'The registry does not record transfers of this lot, by court order.',
    'legend.sale': 'For sale: a sign stands on the lot',
    'sale.sign': 'For sale',
    'map.entrance': 'Entrance',
    'legend.asof': 'Data as of {date}',
    'counts.title': '{n} lots as of {date}'
  };

  function lang() { return (window.I18N && window.I18N.lang) || 'en'; }
  function t(key, vars) {
    var s = null;
    if (window.I18N && window.I18N.dict && window.I18N.dict[key] != null) s = window.I18N.dict[key];
    if (s == null) s = EN[key] != null ? EN[key] : key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function locale() { return LOCALES[lang()] || 'en-GB'; }
  function fmtNum(n) { return new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(n); }
  function fmtMoney(n) { return '$' + fmtNum(n); }
  function parseIso(iso) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = parseIso(iso);
    if (lang() === 'ru') return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(d);
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
  }
  /* "30 November 2026" / "30 de noviembre de 2026" / "30 ноября 2026" */
  function fmtLongDate(iso) {
    if (!iso) return '';
    var s = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parseIso(iso));
    return s.replace(/\s*г\.$/, '');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var map, layers = {}, info = {}, approx = {}, legendData = {}, dataAsOf = '', selected = null, legendOpen = null,
      labelGroup, saleGroup, saleMarks = [], anySale = false, cardEl, legendEl;

  /* ---- status and legend wording ---- */
  function statusKey(rec) { return rec && COLORS[rec.status] ? rec.status : null; }
  function fillFor(key) { return key ? COLORS[key] : NEUTRAL; }
  function legendEntry(k) { return legendData && legendData[k] ? legendData[k] : null; }
  function legendName(k) {
    var e = legendEntry(k), l = lang();
    return (e && (e[l] || e.en)) || t('legend.' + k);
  }
  function legendFull(k) {
    var e = legendEntry(k), l = lang();
    return (e && (e['full_' + l] || e.full_en)) || legendName(k);
  }
  function legendText(k) {
    var e = legendEntry(k), l = lang();
    var s = e && (e['text_' + l] || e.text_en);
    if (s) return s;
    var fb = t('legend.' + k + '.text');
    return fb === 'legend.' + k + '.text' ? '' : fb;
  }
  /* the status line of the card */
  function statusLabel(key) {
    if (key === 'green') return legendText('green') || legendName('green');
    if (key === 'yellow') return legendName('yellow') + '. ' + t('card.details');
    if (key === 'orange') return legendFull('orange') + '. ' + t('card.details');
    if (key === 'red') return legendName('red');
    return t('status.' + key);
  }

  /* ---- for-sale layer: present only when a lot carries for_sale.seen_on ---- */
  function isForSale(lot) { var r = info[lot]; return !!(r && r.for_sale && r.for_sale.seen_on); }

  /* lot 41 has no outline of its own in the cadastre: dashed border on every state */
  function dash(lot) { return approx[lot] ? '5 4' : null; }
  function baseStyle(feature) {
    var lot = feature.properties.lot;
    var key = statusKey(info[lot]);
    var fill = fillFor(key);
    if (anySale && isForSale(lot)) return { fillColor: fill, fillOpacity: .9, color: SALE_INK, weight: 1.5, opacity: 1, dashArray: dash(lot) };
    var muted = anySale && MUTE;
    /* the two red lots are tiny at the overview zoom: denser fill so they read as red, not pink */
    var op = key === 'red' ? (muted ? .65 : .8) : (muted ? .45 : .55);
    return { fillColor: fill, fillOpacity: op, color: '#ffffff', weight: 1.2, opacity: .9, dashArray: dash(lot) };
  }
  function hoverStyle(lot) { return { weight: 2.2, fillOpacity: isForSale(lot) ? .95 : (anySale && MUTE ? .6 : .7), dashArray: dash(lot) }; }
  function selectedStyle(lot) { return { weight: 3, color: '#1f3a2e', fillOpacity: isForSale(lot) ? .92 : .78, dashArray: dash(lot) }; }
  /* the entrance: common land of the community, no status, not clickable */
  /* common land (the entrance): one neutral fill, no stroke, so that no line runs between its polygons */
  function commonStyle() { return { fillColor: NEUTRAL, fillOpacity: .5, stroke: false }; }

  /* A point inside the polygon (lots are narrow and bent, the bbox centre can fall outside):
     the midpoint of the longest horizontal chord among nine scanlines. */
  function interiorPoint(feature) {
    var g = feature.geometry, ring = null;
    if (g.type === 'Polygon') ring = g.coordinates[0];
    else if (g.type === 'MultiPolygon') g.coordinates.forEach(function (poly) { if (!ring || poly[0].length > ring.length) ring = poly[0]; });
    var fallback = function () { return L.geoJSON(feature).getBounds().getCenter(); };
    if (!ring || ring.length < 4) return fallback();
    var minY = Infinity, maxY = -Infinity;
    ring.forEach(function (c) { if (c[1] < minY) minY = c[1]; if (c[1] > maxY) maxY = c[1]; });
    var best = null, bestLen = 0;
    for (var i = 1; i < 10; i++) {
      var y = minY + (maxY - minY) * i / 10, xs = [];
      for (var j = 0; j + 1 < ring.length; j++) {
        var a = ring[j], b = ring[j + 1];
        if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
      xs.sort(function (p, q) { return p - q; });
      for (var k = 0; k + 1 < xs.length; k += 2) {
        var len = xs[k + 1] - xs[k];
        if (len > bestLen) { bestLen = len; best = [y, (xs[k] + xs[k + 1]) / 2]; }
      }
    }
    return best ? L.latLng(best[0], best[1]) : fallback();
  }

  /* ---- rendering ---- */
  function renderLegend() {
    if (!legendEl) return;
    var keys = ['green', 'yellow', 'orange', 'red'];
    var h = keys.map(function (k) {
      var inner = '<span class="legend-swatch" style="background:' + COLORS[k] + '"></span>' + esc(legendName(k));
      if (!legendText(k)) return '<span class="legend-item">' + inner + '</span>';
      return '<button type="button" class="legend-item" data-key="' + k + '" aria-expanded="' + (legendOpen === k ? 'true' : 'false') + '">' + inner + '</button>';
    }).join('');
    if (anySale) h += '<span class="legend-item"><span class="legend-mark"></span>' + esc(t('legend.sale')) + '</span>';
    h += '<span class="legend-asof">' + esc(t('legend.asof', { date: fmtDate(dataAsOf) })) + '</span>';
    legendEl.innerHTML = h;
    var box = document.getElementById('legend-text');
    if (box) {
      var tx = legendOpen ? legendText(legendOpen) : '';
      box.textContent = tx;
      box.hidden = !tx;
    }
  }

  /* the four numbers of the "counts" section and every [data-count] on the page */
  function renderCounts() {
    var c = { green: 0, yellow: 0, orange: 0, red: 0 };
    Object.keys(info).forEach(function (n) { var s = info[n].status; if (c[s] != null) c[s]++; });
    var total = c.green + c.yellow + c.orange + c.red;
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var k = el.getAttribute('data-count');
      el.textContent = fmtNum(k === 'total' ? total : (c[k] || 0));
    });
    var title = document.getElementById('counts-title');
    if (title) title.textContent = t('counts.title', { n: fmtNum(total), date: fmtLongDate(dataAsOf) });
  }

  function renderEmpty() {
    cardEl.innerHTML = '<div class="lot-empty"><h3>' + esc(t('card.empty.title')) + '</h3><p>' + esc(t('card.empty.text')) + '</p></div>';
  }

  /* one sentence on where a lot came from (53A, 63-64): keyed by lot id, the data's EN text as fallback */
  function originNote(lot, rec) {
    if (!rec || !rec.origin_note) return '';
    var s = t('origin.' + lot);
    return s === 'origin.' + lot ? rec.origin_note : s;
  }
  function lotLink(lot, service) { return 'request.html?lot=' + encodeURIComponent(lot) + '&service=' + service; }

  function renderCard(lot) {
    var rec = info[lot];
    var key = statusKey(rec);
    var h = '';

    h += '<div class="lot-head"><h3>' + esc(t('card.lot', { n: lot })) + '</h3><div class="lot-meta">';
    if (rec && rec.area_m2) h += esc(t('card.area', { a: fmtNum(rec.area_m2) }));
    if (rec && rec.plano) h += '<br>' + esc(t('card.plano', { p: rec.plano }));
    h += '</div></div>';
    var origin = originNote(lot, rec);
    if (origin) h += '<p class="lot-origin">' + esc(origin) + '</p>';

    if (!rec) {
      /* an outline without a record in the snapshot: should not happen, say so quietly */
      h += '<div class="lot-links"><a href="' + lotLink(lot, 'call') + '">' + esc(t('card.link.talk')) + '</a></div>';
      cardEl.innerHTML = h; return;
    }

    h += '<div class="lot-status s-' + key + '"><span class="dot"></span><span>' + esc(statusLabel(key)) + '</span></div>';
    if (rec.checked_on) h += '<p class="lot-fresh">' + esc(t('card.fresh', { date: fmtDate(rec.checked_on) })) + '</p>';
    if (key === 'yellow' || key === 'orange' || key === 'red') {
      var lt = legendText(key);
      if (lt) h += '<details class="lot-meaning"><summary>' + esc(t('card.meaning')) + '</summary><p>' + esc(lt) + '</p></details>';
    }
    if (approx[lot]) h += '<p class="lot-approx">' + esc(t('card.approx')) + '</p>';
    if (isForSale(lot)) {
      h += '<p class="lot-sale"><span class="legend-mark"></span><span>' + esc(t('card.sale', { date: fmtDate(rec.for_sale.seen_on) })) + '</span></p>';
      /* a contact appears only when the seller asked for it and paid; hidden once listed_until has passed */
      var c = rec.for_sale.contact, today = new Date().toISOString().slice(0, 10);
      if (c && c.phone && (!c.listed_until || c.listed_until >= today)) {
        h += '<div class="lot-contact"><div class="lot-contact-role">' + esc(t(c.role === 'agent' ? 'card.contact.agent' : 'card.contact.owner')) + '</div>';
        if (c.name) h += '<div class="lot-contact-name">' + esc(c.name) + '</div>';
        h += '<div class="lot-contact-phone">' + esc(c.phone) + '</div>';
        h += '<p class="lot-contact-note">' + esc(t('card.contact.note')) + '</p></div>';
      } else {
        h += '<p class="lot-sale-sub">' + esc(t('card.sale.report')) + '</p>';
      }
    }

    if (rec.owner_is_company) h += '<p class="lot-company">' + esc(t('card.company')) + '</p>';

    var pr = rec.price_range_usd;
    h += '<div class="lot-price"><div class="lot-price-label">' + esc(t('card.price.label')) + '</div>';
    if (pr && pr.min != null) {
      h += '<div class="lot-price-range">' + esc(fmtMoney(pr.min)) + ' – ' + esc(fmtMoney(pr.max)) + '</div>';
      h += '<div class="lot-price-sub">' + esc(t('card.price.sub', { median: fmtMoney(pr.median), date: fmtDate(dataAsOf) })) + '</div>';
    } else {
      h += '<div class="lot-price-sub">' + esc(t(rec.price_range_note ? 'card.price.note' : 'card.price.none')) + '</div>';
    }
    h += '</div>';

    var relief = rec.relief ? t('relief.' + rec.relief) : t('cover.unknown');
    var cover = rec.cover ? t('cover.' + rec.cover) : t('cover.unknown');
    h += '<dl class="lot-facts"><dt>' + esc(t('card.relief')) + '</dt><dd>' + esc(relief) + '</dd>';
    h += '<dt>' + esc(t('card.cover')) + '</dt><dd>' + esc(cover) + '</dd>';
    h += '<dt>' + esc(t('card.river')) + '</dt><dd>' + esc(t(rec.borders_river ? 'card.river.yes' : 'card.river.no')) + '</dd></dl>';

    h += '<div class="lot-links">';
    h += '<a href="how-we-count.html">' + esc(t('card.link.method')) + '</a>';
    h += '<a href="' + lotLink(lot, 'call') + '">' + esc(t('card.link.talk')) + '</a>';
    h += '<a href="' + lotLink(lot, 'report') + '">' + esc(t('card.link.report')) + '</a>';
    h += '</div>';
    cardEl.innerHTML = h;
  }

  function select(lot, opts) {
    opts = opts || {};
    lot = String(lot);
    var layer = layers[lot];
    if (!layer) return;
    if (selected && selected !== layer) selected.setStyle(baseStyle(selected.feature));
    selected = layer;
    layer.setStyle(selectedStyle(lot));
    layer.bringToFront();
    renderCard(lot);
    if (opts.pan) map.panTo(layer.getBounds().getCenter());
    if (location.hash !== '#lot=' + lot) history.replaceState(null, '', '#lot=' + lot);
    if (opts.scroll && window.innerWidth < 900) cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function lotFromHash() {
    var m = /^#lot=([0-9A-Za-z-]{1,8})$/.exec(location.hash);
    return m ? m[1] : null;
  }

  /* one word on the entrance, shown from zoom 16 like the lot numbers, in the current language */
  function addCommonLabel(data) {
    var main = data.features.filter(function (f) { return f.properties.lot === 'entrance-main'; })[0] || data.features[0];
    if (!main) return;
    function icon() {
      var s = t('map.entrance'), w = Math.max(22, s.length * 7 + 6);
      return L.divIcon({ className: 'lot-label lot-label-common', html: esc(s), iconSize: [w, 16], iconAnchor: [w / 2, 8] });
    }
    var mk = L.marker(interiorPoint(main), { icon: icon(), interactive: false, keyboard: false });
    function sync() { if (map.getZoom() >= 16) { if (!map.hasLayer(mk)) mk.addTo(map); } else if (map.hasLayer(mk)) map.removeLayer(mk); }
    document.addEventListener('langchange', function () { mk.setIcon(icon()); });
    map.on('zoomend', sync);
    sync();
  }

  /* lot numbers, shown from zoom 16; on a for-sale lot the number sits under the marker */
  function addLabels(data) {
    labelGroup = L.layerGroup();
    data.features.forEach(function (f) {
      var lot = f.properties.lot;
      var w = Math.max(22, lot.length * 7 + 4);
      L.marker(interiorPoint(f), {
        icon: L.divIcon({ className: 'lot-label', html: esc(lot), iconSize: [w, 16], iconAnchor: isForSale(lot) ? [w / 2, -8] : [w / 2, 8] }),
        interactive: true, keyboard: false
      }).on('click', function () { select(lot, { scroll: true }); }).addTo(labelGroup);
    });
    function sync() { if (map.getZoom() >= 16) { if (!map.hasLayer(labelGroup)) labelGroup.addTo(map); } else if (map.hasLayer(labelGroup)) map.removeLayer(labelGroup); }
    map.on('zoomend', sync);
    sync();
  }

  /* for-sale marker, two forms. 'ring': white disc, dark ring, dark dot. 'sign': a small white placard on
     a stem, like the sign on the lot. Same size on screen at any zoom, smaller at 15 and 14; not interactive,
     so a click lands on the lot underneath */
  /* small placard (no text) for the far zooms; the stem stands on the point */
  function signIcon(w) {
    var h = Math.round(w * 13 / 14);
    return L.divIcon({
      className: 'sale-sign',
      html: '<svg viewBox="0 0 14 13" width="' + w + '" height="' + h + '" aria-hidden="true"><rect x="1" y="1" width="12" height="8" rx="1.5" fill="#fff" stroke="' + SALE_INK + '" stroke-width="1.6"/><path d="M7 9v4" stroke="' + SALE_INK + '" stroke-width="1.6"/></svg>',
      iconSize: [w, h], iconAnchor: [w / 2, h]
    });
  }
  /* placard with the words, from zoom 17: a 0×0 icon at the point, the label hangs above it (css .sale-sign-text) */
  function signTextIcon(big) {
    return L.divIcon({
      className: 'sale-sign' + (big ? ' big' : ''),
      html: '<span class="sale-sign-text">' + esc(t('sale.sign')) + '</span>',
      iconSize: [0, 0], iconAnchor: [0, 0]
    });
  }
  function signFor(z) {
    if (z >= 17) return signTextIcon(z >= 18);
    return signIcon(z >= 16 ? 18 : (z >= 15 ? 10 : 7));
  }
  function addSaleMarks(data) {
    saleGroup = L.layerGroup();
    data.features.forEach(function (f) {
      var lot = f.properties.lot;
      if (!isForSale(lot)) return;
      var p = interiorPoint(f);
      if (MARK === 'sign') {
        var mk = L.marker(p, { pane: 'sale', icon: signIcon(18), interactive: false, keyboard: false });
        saleMarks.push([mk]);
        saleGroup.addLayer(mk);
        return;
      }
      var outer = L.circleMarker(p, { pane: 'sale', radius: 7, color: SALE_INK, weight: 1.5, fillColor: '#ffffff', fillOpacity: 1, interactive: false });
      var inner = L.circleMarker(p, { pane: 'sale', radius: 2.5, stroke: false, fillColor: SALE_INK, fillOpacity: 1, interactive: false });
      saleMarks.push([outer, inner]);
      saleGroup.addLayer(outer); saleGroup.addLayer(inner);
    });
    /* the mark grows with the zoom: a 7 px placard on the overview, the words from zoom 17 */
    function sync() {
      var z = map.getZoom();
      saleMarks.forEach(function (m) {
        if (MARK === 'sign') { m[0].setIcon(signFor(z)); return; }
        m[0].setRadius(z >= 16 ? 7 : (z >= 15 ? 4.5 : 3));
        m[1].setRadius(z >= 16 ? 2.5 : 1.5);
        m[1].setStyle({ fillOpacity: z >= 15 ? 1 : 0 });
      });
      if (!map.hasLayer(saleGroup)) saleGroup.addTo(map);
    }
    map.on('zoomend', sync);
    document.addEventListener('langchange', sync);
    sync();
  }

  function init() {
    cardEl = document.getElementById('lot-card');
    legendEl = document.getElementById('map-legend');
    if (!document.getElementById('map') || !cardEl) return;

    map = L.map('map', { center: CENTER, zoom: 16, minZoom: 14, maxZoom: 19, scrollWheelZoom: false });
    map.createPane('sale');
    map.getPane('sale').style.zIndex = 450;
    /* OSM tiles require the credit; the Leaflet prefix is dropped and the credit is styled small in css/site.css */
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    map.on('click', function () { /* keep selection; clicks on water/roads do nothing */ });

    renderEmpty();
    /* registered before the data arrives: the dictionary may load first */
    document.addEventListener('langchange', function () {
      renderLegend();
      renderCounts();
      Object.keys(layers).forEach(function (n) { layers[n].setTooltipContent(t('card.lot', { n: n })); });
      if (selected) renderCard(selected.feature.properties.lot); else renderEmpty();
    });
    if (legendEl) legendEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-key]');
      if (!b) return;
      var k = b.getAttribute('data-key');
      legendOpen = legendOpen === k ? null : k;
      renderLegend();
    });

    Promise.all([
      fetch('data/lots_geometry_public.geojson').then(function (r) { return r.json(); }),
      fetch('data/map_public.json').then(function (r) { return r.json(); })
    ]).then(function (res) {
      var geo = res[0], pub = res[1];
      dataAsOf = pub.data_as_of || '';
      legendData = pub.legend || {};
      (pub.lots || []).forEach(function (rec) { info[String(rec.lot)] = rec; });
      geo.features.forEach(function (f) { f.properties.lot = String(f.properties.lot); if (f.properties.source === 'approx') approx[f.properties.lot] = true; });
      var lotsGeo = { type: 'FeatureCollection', features: geo.features.filter(function (f) { return f.properties.kind !== 'common'; }) };
      var commonGeo = { type: 'FeatureCollection', features: geo.features.filter(function (f) { return f.properties.kind === 'common'; }) };

      /* local layout check only: http://localhost:8000/?sale=47,101 marks those lots as for sale.
         A trailing c (47c) adds a sample paid contact. Ignored on the live site. */
      var devQ = new URLSearchParams(location.search), isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
      var devSale = isLocal && devQ.get('sale');
      if (isLocal && devQ.get('mute') === '1') MUTE = true;
      if (isLocal && devQ.get('mark') === 'ring') MARK = 'ring';
      if (devSale) devSale.split(',').forEach(function (n) {
        n = n.trim();
        var withContact = /c$/.test(n) && !info[n];
        if (withContact) n = n.slice(0, -1);
        if (!info[n]) return;
        info[n].for_sale = { seen_on: dataAsOf };
        if (withContact) info[n].for_sale.contact = { role: 'owner', name: 'Sample contact', phone: '+506 0000-0000', listed_until: '2099-01-01' };
      });
      anySale = Object.keys(info).some(isForSale);

      /* the entrance: its polygons drawn as one shape, with one label */
      var commonRings = [];
      commonGeo.features.forEach(function (f) {
        var g = f.geometry || {};
        if (g.type === 'Polygon') commonRings.push(g.coordinates);
        else if (g.type === 'MultiPolygon') g.coordinates.forEach(function (p) { commonRings.push(p); });
      });
      if (commonRings.length) {
        L.geoJSON({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: commonRings } },
          { style: commonStyle, interactive: false }).addTo(map);
        addCommonLabel(commonGeo);
      }
      var gj = L.geoJSON(lotsGeo, {
        style: baseStyle,
        onEachFeature: function (feature, layer) {
          var lot = feature.properties.lot;
          layers[lot] = layer;
          /* hover label: at low zoom the lots are too small for the number labels */
          layer.bindTooltip(t('card.lot', { n: lot }), { sticky: true, direction: 'top', offset: [0, -6], className: 'lot-tip', opacity: 1 });
          layer.on({
            mouseover: function () { if (layer !== selected) layer.setStyle(hoverStyle(lot)); },
            mouseout: function () { if (layer !== selected) layer.setStyle(baseStyle(feature)); },
            click: function () { select(lot, { scroll: true }); }
          });
        }
      }).addTo(map);
      map.fitBounds(gj.getBounds(), { padding: [10, 10] });
      addSaleMarks(lotsGeo);
      addLabels(lotsGeo);
      renderLegend();
      renderCounts();
      renderEmpty();

      var fromHash = lotFromHash();
      if (fromHash && layers[fromHash]) select(fromHash, { pan: true });

      window.addEventListener('hashchange', function () {
        var n = lotFromHash();
        if (n && layers[n]) select(n, { pan: true });
      });
      cardEl.addEventListener('click', function (e) {
        var a = e.target.closest('a[data-lot]');
        if (a) { e.preventDefault(); select(a.getAttribute('data-lot'), { pan: true }); }
      });
    }).catch(function (err) {
      console.error('Map data failed to load', err);
      cardEl.innerHTML = '<div class="lot-empty"><p>The map data could not be loaded. Please reload the page.</p></div>';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.CHMap = {
    select: select,
    zoom: function () { return map ? map.getZoom() : null; },
    /* local checks: centre on a lot at a zoom level */
    focus: function (lot, z) { if (map && layers[lot]) map.setView(layers[lot].getBounds().getCenter(), z); }
  };
})();
