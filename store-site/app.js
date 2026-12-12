/* DartPro Produktseite — interaktive Galerie, Lightbox & echter Checkout-Rechner (Port von src/checkout.js) */
(function () {
  'use strict';

  /* --- 1. Mobiles Menü --- */
  var burger = document.getElementById('burger');
  var mobnav = document.getElementById('mobnav');
  if (burger && mobnav) {
    burger.addEventListener('click', function () {
      var open = mobnav.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
    });
    mobnav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        mobnav.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* --- 2. Interaktive 6-Screens-Galerie + Lightbox --- */
  var SCREENS = [
    {
      src: '/img/screen-1-spielen.jpg',
      alt: 'DartPro Spiel-Ansicht: 501 Double Out mit zwei Spielern, Leg-Average und Ziffernfeld',
      title: '01 · Spielen wie im TV',
      cap: 'X01 (101–1001), Cricket, Cut-Throat, Halve-It & Killer'
    },
    {
      src: '/img/screen-2-checkout.jpg',
      alt: 'DartPro Live-Checkout: Rest 121 mit Hauptweg T20 11 Bull und zwei Alternativen',
      title: '02 · Live-Checkout direkt am Board',
      cap: 'Hauptweg + Alternativen ab Rest 170'
    },
    {
      src: '/img/screen-3-statistik.jpg',
      alt: 'DartPro Statistik: 3-Dart-Average 82, First 9, Doppel-Quote, Checkout-Quote und T20-Quote',
      title: '03 · Statistik, die zählt',
      cap: '3-Dart-Ø, First 9, Doppel-, Checkout- & T20-Quote'
    },
    {
      src: '/img/screen-4-training.jpg',
      alt: 'DartPro Training: Wochenplan mit 3 Sessions aus deinen Schwächen und 7 Drills',
      title: '04 · Gezielt besser werden',
      cap: 'Wochenplan aus deinen Schwächen + 7 Drills'
    },
    {
      src: '/img/screen-5-profil.jpg',
      alt: 'DartPro Profil & Einstellungen im Creme-Hellmodus mit bis zu 4 lokalen Spielerprofilen und Studio-Caller',
      title: '05 · Dein Stil, deine Stimme',
      cap: 'Dunkel- & Hell-Modus, bis zu 4 Profile, Studio-Caller'
    },
    {
      src: '/img/screen-6-start.jpg',
      alt: 'DartPro Startseite: 7-Tage-Schnitt, beste Aufnahme, 180er und laufendes Spiel fortsetzen',
      title: '06 · Sofort am Oche',
      cap: 'Dein Spieltag auf einen Blick'
    }
  ];

  var curIdx = 0;
  var stageImg = document.getElementById('stageImg');
  var stageTitle = document.getElementById('stageTitle');
  var stageCap = document.getElementById('stageCap');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.screen-tab'));
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.thumb-btn'));

  function selectScreen(idx) {
    if (idx < 0 || idx >= SCREENS.length) return;
    curIdx = idx;
    var s = SCREENS[idx];
    if (stageImg) {
      stageImg.src = s.src;
      stageImg.alt = s.alt;
    }
    if (stageTitle) stageTitle.textContent = s.title;
    if (stageCap) stageCap.textContent = s.cap;
    tabs.forEach(function (t, i) {
      t.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    thumbs.forEach(function (b, i) {
      b.classList.toggle('active', i === idx);
    });
  }

  tabs.forEach(function (btn, i) {
    btn.addEventListener('click', function () { selectScreen(i); });
  });
  thumbs.forEach(function (btn, i) {
    btn.addEventListener('click', function () { selectScreen(i); });
  });

  /* Lightbox */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var lbCap = document.getElementById('lbCap');
  var lbClose = document.getElementById('lbClose');
  var stageOpen = document.getElementById('stageOpen');
  var stageZoom = document.getElementById('stageZoom');

  function openLightbox() {
    if (!lb || !lbImg) return;
    var s = SCREENS[curIdx];
    lbImg.src = s.src;
    lbImg.alt = s.alt;
    if (lbCap) lbCap.textContent = s.title + ' — ' + s.cap;
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    if (lbClose) lbClose.focus();
  }
  function closeLightbox() {
    if (!lb) return;
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
  }
  if (stageOpen) stageOpen.addEventListener('click', openLightbox);
  if (stageZoom) stageZoom.addEventListener('click', openLightbox);
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lb) {
    lb.addEventListener('click', function (e) {
      if (e.target === lb) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
  });

  /* --- 3. Echter Checkout-Rechner (1:1 aus Raiserhead81/dart-app src/checkout.js) --- */
  var IMPOSSIBLE = { 159: 1, 162: 1, 163: 1, 165: 1, 166: 1, 168: 1, 169: 1 };
  var CLASSIC = {
    3: '1 D1', 5: '1 D2', 7: '3 D2', 9: '1 D4', 11: '3 D4', 13: '5 D4', 15: '7 D4',
    17: '9 D4', 19: '11 D4', 21: '13 D4', 23: '7 D8', 25: '9 D8', 27: '19 D4',
    29: '13 D8', 31: '15 D8', 33: '17 D8', 35: '3 D16', 37: '5 D16', 39: '7 D16',
    41: '9 D16', 42: '10 D16', 43: '11 D16', 44: '12 D16', 45: '13 D16', 46: '14 D16',
    47: '15 D16', 48: '16 D16', 49: '17 D16', 51: '11 D20', 52: '12 D20', 53: '13 D20',
    54: '14 D20', 55: '15 D20', 56: '16 D20', 57: '17 D20', 58: '18 D20', 59: '19 D20',
    61: '25 D18', 60: '20 D20', 65: '25 D20', 82: 'Bull D16', 99: 'T20 19 D10',
    102: 'T20 10 D16', 103: 'T20 3 D20', 105: 'T20 5 D20', 106: 'T20 6 D20',
    108: 'T20 8 D20', 109: 'T20 9 D20', 110: 'T20 Bull', 111: 'T20 11 D20',
    112: 'T20 12 D20', 113: 'T20 13 D20', 114: 'T20 14 D20', 115: 'T20 15 D20',
    116: 'T20 16 D20', 117: 'T20 17 D20', 118: 'T20 18 D20', 119: 'T20 19 D20',
    120: 'T20 20 D20', 121: 'T20 11 Bull', 122: 'T18 18 Bull', 123: 'T19 16 Bull',
    124: 'T20 14 Bull', 125: '25 T20 D20', 126: 'T19 19 Bull', 127: 'T20 17 Bull',
    128: 'T20 18 Bull', 129: 'T20 19 Bull', 130: 'T20 20 Bull', 131: 'T20 T19 D7',
    132: 'T20 T16 D12', 133: 'T20 T19 D8', 134: 'T20 T18 D10', 135: 'T20 25 Bull',
    136: 'T20 T20 D8', 137: 'T20 T19 D10', 138: 'T20 T18 D12', 139: 'T20 T17 D14',
    140: 'T20 T20 D10', 141: 'T20 T15 D18', 142: 'T20 T14 D20', 143: 'T20 T17 D16',
    144: 'T20 T20 D12', 145: 'T20 T19 D14', 146: 'T20 T18 D16', 147: 'T20 T17 D18',
    148: 'T20 T16 D20', 149: 'T20 T19 D16', 150: 'T20 T18 D18', 151: 'T20 T17 D20',
    152: 'T20 T20 D16', 153: 'T20 T19 D18', 154: 'T20 T18 D20', 155: 'T20 T19 D19',
    156: 'T20 T20 D18', 157: 'T20 T19 D20', 158: 'T20 T20 D19', 160: 'T20 T20 D20',
    161: 'T20 T17 Bull', 164: 'T20 T18 Bull', 167: 'T20 T19 Bull', 170: 'T20 T20 Bull'
  };
  var TRIPLES = [], SINGLES = [];
  for (var n = 20; n >= 1; n--) { TRIPLES.push('T' + n); SINGLES.push(String(n)); }

  function routeValue(code) {
    if (code === 'Bull') return 50;
    if (/^\d+$/.test(code)) return parseInt(code, 10);
    var m = code.match(/^([TD])(\d{1,2})$/);
    if (!m) return 0;
    return parseInt(m[2], 10) * (m[1] === 'T' ? 3 : 2);
  }
  function doubleFor(r) {
    if (r === 50) return 'Bull';
    if (r >= 2 && r <= 40 && r % 2 === 0) return 'D' + (r / 2);
    return null;
  }
  function validateRoute(route, rest) {
    if (!route || !route.length || route.length > 3) return false;
    var rem = rest;
    for (var i = 0; i < route.length; i++) {
      var v = routeValue(route[i]);
      if (v <= 0) return false;
      rem -= v;
      if (i < route.length - 1) { if (rem < 2) return false; }
      else { if (rem !== 0) return false; if (route[i] !== 'Bull' && !/^D\d+$/.test(route[i])) return false; }
    }
    return true;
  }
  function routeFor(rest) {
    if (IMPOSSIBLE[rest] || rest < 2 || rest > 170) return null;
    if (CLASSIC[rest]) return CLASSIC[rest].split(' ');
    var d1 = doubleFor(rest);
    if (d1) return [d1];
    var two = TRIPLES.concat(['25', 'Bull'], SINGLES);
    for (var i = 0; i < two.length; i++) {
      var c = doubleFor(rest - routeValue(two[i]));
      if (c) return [two[i], c];
    }
    var bOrder = TRIPLES.concat(['25', 'Bull'], SINGLES);
    for (var ti = 0; ti < TRIPLES.length; ti++) {
      var r1 = rest - routeValue(TRIPLES[ti]);
      if (r1 < 4) continue;
      for (var bi = 0; bi < bOrder.length; bi++) {
        var r2 = r1 - routeValue(bOrder[bi]);
        if (r2 < 2) continue;
        var c2 = doubleFor(r2);
        if (c2) return [TRIPLES[ti], bOrder[bi], c2];
      }
    }
    return null;
  }
  function checkoutAlternatives(rest) {
    var main = routeFor(rest);
    if (!main) return [];
    var res = [main];
    var seen = {};
    seen[main.join(' ')] = true;
    var cands = [];
    var setups = TRIPLES.concat(['25', 'Bull'], SINGLES);
    for (var i = 0; i < setups.length; i++) {
      var c = doubleFor(rest - routeValue(setups[i]));
      if (c) cands.push([setups[i], c]);
    }
    outer:
    for (var ti = 0; ti < TRIPLES.length; ti++) {
      var r1 = rest - routeValue(TRIPLES[ti]);
      if (r1 < 4) continue;
      for (var bi = 0; bi < setups.length; bi++) {
        var r2 = r1 - routeValue(setups[bi]);
        if (r2 < 2) continue;
        var c2 = doubleFor(r2);
        if (c2) {
          cands.push([TRIPLES[ti], setups[bi], c2]);
          if (cands.length >= 160) break outer;
        }
      }
    }
    for (var k = 0; k < cands.length && res.length < 3; k++) {
      var key = cands[k].join(' ');
      if (seen[key]) continue;
      if (!validateRoute(cands[k], rest)) continue;
      seen[key] = true;
      res.push(cands[k]);
    }
    return res;
  }

  var coInput = document.getElementById('coInput');
  var coRest = document.getElementById('coRest');
  var coStatus = document.getElementById('coStatus');
  var coDarts = document.getElementById('coDarts');
  var coAlts = document.getElementById('coAlts');
  var coPresets = Array.prototype.slice.call(document.querySelectorAll('.co-preset'));

  function renderCheckout(val) {
    var rest = Math.floor(Number(val));
    if (!rest || rest < 2) rest = 2;
    if (rest > 170) rest = 170;
    if (coRest) coRest.textContent = String(rest);
    coPresets.forEach(function (p) {
      p.classList.toggle('active', Number(p.getAttribute('data-rest')) === rest);
    });
    var routes = checkoutAlternatives(rest);
    if (!coDarts || !coAlts) return;
    if (!routes.length) {
      if (coStatus) coStatus.textContent = 'BOGEY-ZAHL · KEIN 3-DART-FINISH';
      coDarts.innerHTML = '<div class="co-dart co-dart--bogey">Kein Double-Out-Finish mit 3 Darts — zuerst sauber stellen (z. B. auf D20 oder D16).</div>';
      coAlts.innerHTML = '<span>Hinweis:</span> Alle 7 Bogey-Zahlen (159, 162, 163, 165, 166, 168, 169) übst du direkt im integrierten <strong>Bogey-Quiz</strong>.';
      return;
    }
    var main = routes[0];
    if (coStatus) coStatus.textContent = main.length + (main.length === 1 ? ' DART · DOUBLE OUT' : ' DARTS · DOUBLE OUT');
    coDarts.innerHTML = main.map(function (seg, idx) {
      var isEnd = idx === main.length - 1;
      return '<span class="co-dart' + (isEnd ? ' co-dart--finish' : '') + '">' + seg + '</span>';
    }).join('');
    if (routes.length > 1) {
      var alts = routes.slice(1).map(function (r) { return '<strong>' + r.join(' · ') + '</strong>'; }).join(' &nbsp;oder&nbsp; ');
      coAlts.innerHTML = '<span>Alternativen in DartPro:</span> ' + alts;
    } else {
      coAlts.innerHTML = '<span>Caller-Ansage:</span> <strong>„You require ' + rest + '!“</strong>';
    }
  }

  coPresets.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var r = Number(btn.getAttribute('data-rest'));
      if (coInput) coInput.value = String(r);
      renderCheckout(r);
    });
  });
  if (coInput) {
    coInput.addEventListener('input', function () {
      var v = parseInt(coInput.value, 10);
      if (!isNaN(v) && v >= 2 && v <= 170) renderCheckout(v);
    });
  }
  renderCheckout(121);
})();

/* --- 6. Sticky-Kaufleiste (mobil): erst nach dem Hero, nie am Seitenende --- */
(function () {
  var bar = document.getElementById('stickyCta');
  var hero = document.querySelector('.hero');
  var end = document.querySelector('.final-cta');
  if (!bar || !hero || !end || !('IntersectionObserver' in window)) return;
  var pastHero = false, atEnd = false;
  function update() {
    var show = pastHero && !atEnd;
    bar.classList.toggle('show', show);
    bar.setAttribute('aria-hidden', String(!show));
    bar.querySelector('a').tabIndex = show ? 0 : -1;
    document.body.classList.toggle('has-sticky', show);
  }
  new IntersectionObserver(function (e) { pastHero = !e[0].isIntersecting && e[0].boundingClientRect.top < 0; update(); }, { threshold: 0 }).observe(hero);
  new IntersectionObserver(function (e) { atEnd = e[0].isIntersecting; update(); }, { threshold: 0.12 }).observe(end);
})();
