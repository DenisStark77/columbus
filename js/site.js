/* Small shared behaviours: reveal on scroll, FAQ accordion, current page in the nav, prices. */
(function () {
  /* Every price on the site in one place. The markup carries the same numbers inside
     <span data-p="key"> for readers without JavaScript; this fills them from here. */
  window.PRICES = {
    report1: 250,      /* lot report, one lot; a price for several lots is agreed in the reply, never shown (2026-12-10) */
    onsite: 250        /* the visit to the lot (height map, cross-section, photographs), per lot, on top of the report */
  };
  /* The one public contact (decision of 2026-12-09): a WhatsApp button and the project address.
     The number lives here only. Links opt in with data-wa="report|contact" (+ data-lot) or data-mail[="contact"] (+ data-lot). */
  var WA_EN = {
    'wa.btn': 'Order a report for {price}',   /* {price} = $ + PRICES.report1, filled by fillContacts and the card */
    'wa.report.lot': 'Hello! I would like to order a report for lot {lot}.',
    'wa.report.nolot': 'Hello! I would like to order a report for a lot in Columbus Heights.',
    'wa.contact.btn': 'Contact us on WhatsApp',
    'wa.terms': 'By contacting us you agree to <a href="terms.html">the terms</a>.',
    'wa.contact.nolot': 'Hello! I have a question about Columbus Heights.',
    'wa.contact.lot': 'Hello! I have a question about lot {lot} in Columbus Heights.',
    'mail.subject.contact': 'Columbus Heights',
    'mail.subject.lot': 'Report request: lot {lot}',
    'mail.subject.nolot': 'Report request'
  };
  function label(key, vars) {
    var d = (window.I18N && window.I18N.dict) || {};
    var s = d[key] || WA_EN[key] || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function waUrl(kind, lot) {
    var text = label('wa.' + (kind || 'report') + (lot ? '.lot' : '.nolot'), { lot: lot || '' });
    return 'https://wa.me/' + window.CONTACT.whatsapp + '?text=' + encodeURIComponent(text);
  }
  function mailUrl(lot, kind) {
    var subject = label(kind === 'contact' ? 'mail.subject.contact' : (lot ? 'mail.subject.lot' : 'mail.subject.nolot'), { lot: lot || '' });
    return 'mailto:' + window.CONTACT.email + '?subject=' + encodeURIComponent(subject);
  }
  /* <time data-date="YYYY-MM-DD"> is shown in the page language (the terms page) */
  function fillDates() {
    var lang = (window.I18N && window.I18N.lang) || 'en';
    var loc = { en: 'en-US', es: 'es-CR', ru: 'ru-RU' }[lang] || 'en-US';
    document.querySelectorAll('time[data-date]').forEach(function (el) {
      var p = el.getAttribute('data-date').split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
      el.textContent = lang === 'ru'
        ? new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(d)
        : new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
    });
  }
  function fillContacts(root) {
    (root || document).querySelectorAll('a[data-wa]').forEach(function (a) {
      a.href = waUrl(a.getAttribute('data-wa'), a.getAttribute('data-lot') || '');
      a.target = '_blank'; a.rel = 'noopener';
      /* the order button names the price (2026-12-10); i18n has just set the raw label, this fills {price} */
      if (a.getAttribute('data-i18n') === 'wa.btn') a.textContent = label('wa.btn', { price: '$' + window.PRICES.report1 });
    });
    (root || document).querySelectorAll('a[data-mail]').forEach(function (a) {
      a.href = mailUrl(a.getAttribute('data-lot') || '', a.getAttribute('data-mail') || '');
    });
  }
  window.CONTACT = { whatsapp: '50663042667', email: 'info@columbusheights.estate', waUrl: waUrl, mailUrl: mailUrl, label: label, fill: fillContacts };
  document.addEventListener('langchange', function () { fillContacts(); fillDates(); });
  function fillPrices() {
    document.querySelectorAll('[data-p]').forEach(function (el) {
      var v = window.PRICES[el.getAttribute('data-p')];
      if (v != null) el.textContent = v;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    fillContacts(); fillDates();
    var items = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
        });
      }, { threshold: .12 });
      items.forEach(function (el) { io.observe(el); });
    } else {
      items.forEach(function (el) { el.classList.add('visible'); });
    }

    document.querySelectorAll('.faq-item').forEach(function (item) {
      item.addEventListener('click', function () { item.classList.toggle('open'); });
    });

    var here = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-links a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      var file = href.split('#')[0] || 'index.html';
      if (file === here && href.indexOf('#') < 0) a.classList.add('active');
    });

    fillPrices();
  });
  /* the dictionary replaces the markup, spans included */
  document.addEventListener('langchange', fillPrices);

  /* The sample report: #sample carries data-pages (how many) and data-src (the path with {lang} and {n}).
     The pages are built on every language change (i18n fires it on load too), lazily loaded, snapped one by
     one; the arrows move by one page; each page links to its full-size image. */
  function sampleViewer() {
    var box = document.getElementById('sample'), strip = document.getElementById('sample-strip'), count = document.getElementById('sample-count');
    if (!box || box.hidden || !strip) return;
    var n = parseInt(box.getAttribute('data-pages'), 10) || 0, src = box.getAttribute('data-src') || '';
    if (!n) return;
    var btns = box.querySelectorAll('.sample-btn'), pages = strip.children, idx = 0, built = '';
    function current() {
      var x = strip.scrollLeft, best = 0, d = Infinity;
      if (x >= strip.scrollWidth - strip.clientWidth - 2) return pages.length - 1;
      for (var i = 0; i < pages.length; i++) { var dd = Math.abs(pages[i].offsetLeft - strip.offsetLeft - x); if (dd < d) { d = dd; best = i; } }
      return best;
    }
    function show(c) { if (count) count.textContent = (c + 1) + ' / ' + n; btns[0].disabled = c === 0; btns[1].disabled = c >= n - 1; }
    function update() { idx = current(); show(idx); }
    function go(dir) { idx = Math.max(0, Math.min(n - 1, idx + dir)); show(idx); strip.scrollTo({ left: pages[idx].offsetLeft - strip.offsetLeft, behavior: 'smooth' }); }
    function build() {
      var L = (window.I18N && window.I18N.lang) || 'en';
      if (L === built) return;
      built = L;
      var html = '';
      for (var i = 1; i <= n; i++) {
        var u = src.replace('{lang}', L).replace('{n}', (i < 10 ? '0' : '') + i);
        html += '<figure class="sample-page"><a href="' + u + '" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="' + u + '" alt="Sample report, page ' + i + ' of ' + n + '"></a></figure>';
      }
      strip.innerHTML = html;
      if (idx) strip.scrollTo({ left: pages[idx].offsetLeft - strip.offsetLeft, behavior: 'auto' });
      show(idx);
    }
    Array.prototype.forEach.call(btns, function (b) { b.addEventListener('click', function () { go(parseInt(b.getAttribute('data-dir'), 10)); }); });
    strip.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { go(1); e.preventDefault(); } if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); } });
    var t = null; strip.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(update, 80); });
    document.addEventListener('langchange', build);
    window.addEventListener('load', build);
  }
  document.addEventListener('DOMContentLoaded', sampleViewer);

  /* Visit statistics (Umami, decision of 2026-12-11). window.track does nothing when the counter is blocked or absent
     (localhost, an ad blocker). The funnel: lot (map.js) → inside → order; plus the sample, listings, contacts, language. */
  window.track = function (name, data) { try { if (window.umami && window.umami.track) window.umami.track(name, data); } catch (e) {} };
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button');
    if (!el) return;
    var box = el.closest('[data-lot]'), lot = box ? box.getAttribute('data-lot') : undefined;
    if (el.matches('.lot-order .btn-wa')) window.track('order', { where: 'card', lot: lot });
    else if (el.matches('a[data-wa="report"]')) window.track('order', { where: 'report' });
    else if (el.matches('.order-links a[href="#report"]')) window.track('inside', { lot: lot });
    else if (el.matches('a[data-pdf-en]')) window.track('sample-pdf');
    else if (el.matches('.sample-page a')) window.track('sample-page', { page: (el.getAttribute('href').match(/page-(\d+)/) || [])[1] });
    else if (el.matches('a.lot-listing')) window.track('listing', { lot: (location.hash.match(/^#lot=(.+)$/) || [])[1] });
    else if (el.matches('a[data-wa="contact"]')) window.track('contact', { via: 'whatsapp' });
    else if (el.matches('a[data-mail]')) window.track('contact', { via: 'email' });
    else if (el.matches('button[data-lang]')) window.track('lang', { to: el.getAttribute('data-lang') });
  }, true);

  /* The sample report as a PDF: a[data-pdf-en] carries one file per language in data-pdf-<lang>; the href follows the page language. */
  function fillSamplePdf() {
    var L = (window.I18N && window.I18N.lang) || 'en';
    Array.prototype.forEach.call(document.querySelectorAll('a[data-pdf-en]'), function (a) {
      a.setAttribute('href', a.getAttribute('data-pdf-' + L) || a.getAttribute('data-pdf-en'));
    });
  }
  document.addEventListener('langchange', fillSamplePdf);
})();
