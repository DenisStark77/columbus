/* Language switching: EN is baked into the HTML; ES and RU come from i18n/<lang>.json.
   Elements opt in with data-i18n="key" (text) or data-i18n-html="key" (markup, e.g. <em>).
   Scripts that build their own strings read window.I18N.dict and listen for 'langchange'.
   The five pages also exist as static copies in /es/ and /ru/ (tools/build_lang.py, decision of 2026-12-11), so that
   search engines see each language at its own address: there the language comes from the path, and the language
   buttons lead to the same page in the other language. */
(function () {
  var SUPPORTED = ['en', 'es', 'ru'];
  var originals = new Map();
  var m = /^\/(es|ru)\//.exec(location.pathname);
  var PATH_LANG = m ? m[1] : null;
  var FILE = location.pathname.replace(/^\/(es|ru)\//, '/');            /* '/', '/market.html', ... */
  var HAS_COPIES = /^\/((index|market|how-we-count|how-we-earn|terms)\.html)?$/.test(FILE);
  var PAGE = (FILE.slice(1) || 'index.html').replace(/\.html$/, '');
  var head = { title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content };

  function urlFor(lang) { return (lang === 'en' ? '' : '/' + lang) + FILE + location.hash; }

  function detect() {
    if (PATH_LANG) return PATH_LANG;
    var q = new URLSearchParams(location.search).get('lang');
    if (q && SUPPORTED.indexOf(q) >= 0) return q;
    var saved = null;
    try { saved = localStorage.getItem('lang'); } catch (e) {}
    if (saved && SUPPORTED.indexOf(saved) >= 0) return saved;
    var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return SUPPORTED.indexOf(nav) >= 0 ? nav : 'en';
  }

  function snapshot() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (!originals.has(el)) originals.set(el, { kind: 'text', value: el.textContent });
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      if (!originals.has(el)) originals.set(el, { kind: 'html', value: el.innerHTML });
    });
  }

  function apply(dict) {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var o = originals.get(el);
      if (dict && dict[k] != null) el.textContent = dict[k];
      else if (o) el.textContent = o.value;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-html');
      var o = originals.get(el);
      if (dict && dict[k] != null) el.innerHTML = dict[k];
      else if (o) el.innerHTML = o.value;
    });
  }

  function t(key, vars) {
    var d = window.I18N.dict || {};
    var s = d[key];
    if (s == null) return null;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function markButtons(lang) {
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-lang') === lang);
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
  }

  function finish(lang, dict) {
    window.I18N.lang = lang;
    window.I18N.dict = dict || {};
    document.documentElement.lang = lang;
    /* the tab title and the description follow the language (meta.<page>.title / .desc) */
    document.title = (dict && dict['meta.' + PAGE + '.title']) || head.title;
    var md = document.querySelector('meta[name="description"]');
    if (md && head.desc) md.setAttribute('content', (dict && dict['meta.' + PAGE + '.desc']) || head.desc);
    try { localStorage.setItem('lang', lang); } catch (e) {}
    snapshot();
    apply(window.I18N.dict);
    markButtons(lang);
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  function setLang(lang) {
    if (SUPPORTED.indexOf(lang) < 0) lang = 'en';
    if (lang === 'en') { finish('en', {}); return Promise.resolve(); }
    return fetch('/i18n/' + lang + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (dict) { finish(lang, dict); })
      .catch(function () { finish('en', {}); });
  }

  window.I18N = { lang: 'en', dict: {}, t: t, setLang: setLang, supported: SUPPORTED };

  document.addEventListener('DOMContentLoaded', function () {
    snapshot();
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.addEventListener('click', function () {
        var lang = b.getAttribute('data-lang');
        if (!HAS_COPIES) { setLang(lang); return; }
        var url = urlFor(lang);
        if (url.split('#')[0] === location.pathname) { setLang(lang); return; }
        try { localStorage.setItem('lang', lang); } catch (e) {}
        location.href = url;
      });
    });
    setLang(detect());
  });
})();
