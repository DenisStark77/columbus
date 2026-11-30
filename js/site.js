/* Small shared behaviours: reveal on scroll, FAQ accordion, current page in the nav, prices. */
(function () {
  /* Every price on the site in one place. The markup carries the same numbers inside
     <span data-p="key"> for readers without JavaScript; this fills them from here. */
  window.PRICES = {
    call: 50,          /* 15-minute orientation call */
    visitHalf: 150,    /* half-day visit, from */
    visitFull: 250,    /* full day with a meal, from */
    report1: 250,      /* lot report, one lot */
    reportNext: 50,    /* each further lot in the same order */
    reportMax: 5,      /* lots per order, at most */
    reportFive: 450,   /* five lots in one order */
    contactMonth: 20   /* seller's contact in the lot card, per month (guide, not yet approved) */
  };
  function fillPrices() {
    document.querySelectorAll('[data-p]').forEach(function (el) {
      var v = window.PRICES[el.getAttribute('data-p')];
      if (v != null) el.textContent = v;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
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
})();
