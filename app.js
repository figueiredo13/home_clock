/* Phase — smart dashboard para iPad mini 3
   JavaScript ES2017 puro, compatível com Safari 12 (iOS 12.5). */
(function () {
  'use strict';
  var VERSION = '7';

  // ---------- Utilidades ----------
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage');
  var Q = {};
  location.search.replace(/^\?/, '').split('&').forEach(function (p) {
    if (!p) return; var kv = p.split('='); Q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
  });
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem('ph_' + k); if (v === null) localStorage.removeItem('ph_' + k); else localStorage.setItem('ph_' + k, v); } catch (e) { return null; } }
  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.className = 'on';
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.className = ''; }, ms || 3500);
  }
  // Datas locais no formato "YYYY-MM-DDTHH:MM" (o Safari 12 interpretaria como UTC)
  function parseLocal(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null;
  }

  var DIAS = ['DOMINGO', 'SEGUNDA-FEIRA', 'TERÇA-FEIRA', 'QUARTA-FEIRA', 'QUINTA-FEIRA', 'SEXTA-FEIRA', 'SÁBADO'];
  var DIAS3 = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  var MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];

  // ---------- Configuração ----------
  var cfg = {
    client: store('client') || 'a4d8fa0ad76e49ed87ca072bb433e379',
    city: store('city') || 'São Paulo',
    lat: store('lat') || '-23.55',
    lon: store('lon') || '-46.63',
    idle: store('idle') !== null ? +store('idle') : 20,
    amb: store('amb') || 'auto',
    h24: store('h24') !== '12',
    cam: store('cam') === '1',
    demo: store('demo') === '1' || Q.demo === '1',
    theme: Q.theme || store('theme') || 'dark',
    bDay: +(store('bDay') || 100),
    bNight: +(store('bNight') || 50)
  };

  // ---------- Palco escalável e orientação ----------
  var scale = 1, orient = 'land';
  // No iOS 12, ao girar o app da Tela de Início, innerWidth/innerHeight chegam desatualizados.
  // A orientação real vem de window.orientation + screen, que são confiáveis.
  var IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  var statusGap = 0; // quanto a viewport perde para a barra do iOS (0 ou 20)
  function viewport() {
    var iw = window.innerWidth, ih = window.innerHeight, o = window.orientation;
    if (IS_IOS && typeof o === 'number' && screen.width && screen.height) {
      var land = Math.abs(o) === 90;
      var sMin = Math.min(screen.width, screen.height), sMax = Math.max(screen.width, screen.height);
      var fw = land ? sMax : sMin, fh = land ? sMin : sMax;
      var stale = ((iw > ih) !== land) || Math.abs(iw - fw) > 2;
      if (!stale) { statusGap = Math.max(0, fh - ih); return { w: iw, h: ih, full: fh }; }
      return { w: fw, h: fh - statusGap, full: fh };
    }
    return { w: iw, h: ih, full: ih };
  }
  function layout() {
    var v = viewport(), vw = v.w, vh = v.h;
    orient = vh > vw ? 'port' : 'land';
    var W = orient === 'land' ? 1024 : 768, H = orient === 'land' ? 768 : 1024;
    // Só reserva 20 pt se a página ocupa a tela toda por baixo da barra do iOS.
    var top = (window.navigator.standalone && vh >= v.full - 1) ? 20 : 0;
    scale = Math.min(vw / W, (vh - top) / H);
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    var x = Math.round((vw - W * scale) / 2), y = top + Math.round((vh - top - H * scale) / 2);
    var tf = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    stage.style.webkitTransform = tf; stage.style.transform = tf;
    stage.classList.toggle('land', orient === 'land');
    stage.classList.toggle('port', orient === 'port');
    document.body.style.background = getComputedStyle(stage).getPropertyValue('--outer') || '#0A0A09';
    buildTape();
    fitDigits();
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function () {
    layout(); [80, 300, 700, 1200].forEach(function (t) { setTimeout(layout, t); });
  });
  // Impede rolagem elástica
  document.addEventListener('touchmove', function (e) {
    if (!e.target.closest || !e.target.closest('.shBody')) e.preventDefault();
  }, { passive: false });

  if (window.navigator.standalone) stage.classList.add('standalone');

  // ---------- Relógio flip ----------
  // Tamanho dos dígitos calculado pelo espaço de cada placa (Inter Tight 500, tnum, -0.05em).
  // Par mais largo = 1.14em, altura do dígito = 0.74em.
  var PLATES = {
    'land-active': [439, 408], 'land-rest': [471, 624],
    'port-active': [636, 287], 'port-rest': [700, 417]
  };
  function fitDigits() {
    var d = PLATES[orient + '-' + (typeof mode === 'string' ? mode : 'active')];
    var fs = Math.floor(Math.min(d[0] * 0.95 / 1.14, d[1] * 0.80 / 0.74));
    $('plH').style.fontSize = fs + 'px'; $('plM').style.fontSize = fs + 'px';
  }

  function makePlate(el) {
    el.innerHTML = '<div class="half t"><span></span></div><div class="half b"><span></span></div>' +
      '<div class="leaf t"><span></span></div><div class="leaf b"><span></span></div>' +
      '<i class="pin" style="left:30%"></i><i class="pin" style="left:70%"></i>';
    return {
      el: el, val: null,
      ht: el.querySelector('.half.t span'), hb: el.querySelector('.half.b span'),
      lt: el.querySelector('.leaf.t span'), lb: el.querySelector('.leaf.b span'), timer: 0
    };
  }
  var plH = makePlate($('plH')), plM = makePlate($('plM'));

  function setPlate(p, v, animate) {
    if (p.val === v) return;
    var old = p.val;
    p.val = v;
    clearTimeout(p.timer);
    p.el.classList.remove('flip');
    if (!animate || old === null) {
      p.ht.textContent = p.hb.textContent = v;
      return;
    }
    // Metade de cima nova fica por baixo; folha antiga cai; folha nova assenta.
    p.ht.textContent = v; p.hb.textContent = old;
    p.lt.textContent = old; p.lb.textContent = v;
    void p.el.offsetWidth; // reinicia a animação
    p.el.classList.add('flip');
    p.timer = setTimeout(function () {
      p.hb.textContent = v;
      p.el.classList.remove('flip');
    }, 620);
  }

  var lastMin = -1, lastDay = -1;
  function tick() {
    var d = new Date();
    if (Q.time) { var tm = Q.time.split(':'); d.setHours(+tm[0], +tm[1]); }
    var m = d.getMinutes();
    if (m !== lastMin) {
      var h = d.getHours();
      if (!cfg.h24) { h = h % 12; if (h === 0) h = 12; }
      var first = lastMin === -1;
      setPlate(plH, cfg.h24 ? pad2(h) : String(h), !first);
      setTimeout(function () { setPlate(plM, pad2(m), !first); }, first ? 0 : 80);
      lastMin = m;
      updateNight();
    }
    if (d.getDate() !== lastDay) {
      lastDay = d.getDate();
      $('dateLong').textContent = DIAS[d.getDay()] + ', ' + d.getDate() + ' DE ' + MESES[d.getMonth()];
      $('sDate').textContent = DIAS3[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3);
    }
  }

  // ---------- Estados: ativo / repouso, dia / noite ----------
  var mode = 'active', idleT = 0, night = false;
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    stage.classList.toggle('st-active', m === 'active');
    stage.classList.toggle('st-rest', m === 'rest');
    closePop();
    fitDigits();
    if (m === 'active') resetIdle();
    pixelShift();
    schedulePoll(300);
  }
  function resetIdle() {
    clearTimeout(idleT);
    if (cfg.idle > 0 && Q.state !== 'active') idleT = setTimeout(function () {
      if (!$('sheet').classList.contains('on') && !$('pair').classList.contains('on')) setMode('rest'); else resetIdle();
    }, cfg.idle * 1000);
  }
  ['touchstart', 'mousedown'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (mode === 'active') resetIdle(); }, true);
  });
  function wake(e) { e.preventDefault(); e.stopPropagation(); setMode('active'); }
  $('wake').addEventListener('touchstart', wake, { passive: false });
  $('wake').addEventListener('mousedown', wake);

  var sun = { rise: null, set: null, riseNext: null };
  function isNightNow() {
    if (Q.night === '1') return true;
    if (Q.night === '0') return false;
    if (cfg.amb === 'always') return true;
    if (cfg.amb === 'never') return false;
    var now = new Date();
    if (sun.rise && sun.set) return now < sun.rise || now >= sun.set;
    var h = now.getHours(); return h >= 19 || h < 6;
  }
  function updateNight() {
    var n = isNightNow() && cfg.theme === 'dark';
    if (n !== night) {
      night = n;
      stage.classList.toggle('night', n);
      setBrightness(n ? cfg.bNight : cfg.bDay, true);
      setTimeout(function () { document.body.style.background = getComputedStyle(stage).getPropertyValue('--outer'); }, 50);
    }
  }
  function pixelShift() {
    var x = 0, y = 0;
    if (mode === 'rest') { x = Math.round(Math.random() * 6 - 3); y = Math.round(Math.random() * 6 - 3); }
    var tf = 'translate(' + x + 'px,' + y + 'px)';
    $('house').style.webkitTransform = tf; $('house').style.transform = tf;
  }
  setInterval(function () { if (mode === 'rest') pixelShift(); }, 90000);

  // ---------- Tema ----------
  function applyTheme(t) {
    cfg.theme = t; store('theme', t);
    stage.classList.toggle('light', t === 'light');
    var bs = document.querySelectorAll('#themeTg button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-theme') === t);
    night = null; updateNight();
    setTimeout(function () { document.body.style.background = getComputedStyle(stage).getPropertyValue('--outer'); }, 50);
  }
  $('themeTg').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) applyTheme(b.getAttribute('data-theme'));
  });

  // ---------- Tela cheia ----------
  var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('bFull').addEventListener('click', function () {
    // No iPad o fullscreen do Safari mantém a barra de status e um botão X. O modo certo é o app da Tela de Início.
    if (IOS) { fsHint(); return; }
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen;
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (req) {
      try { var r = req.call(el); if (r && r.catch) r.catch(fsHint); } catch (e) { fsHint(); }
    } else fsHint();
  });
  function fsHint() { toast('Para tela cheia de verdade: toque em Compartilhar › Adicionar à Tela de Início e abra pelo ícone. O modo tela cheia do Safari mantém a barra do iPad e o botão X.', 8000); }

  // ---------- Tambor de brilho ----------
  var UNIT = 4, bVal = 100, drumH = 0;
  function buildTape() {
    var drum = $('drum'); drumH = drum.offsetHeight || (orient === 'land' ? 376 : 600);
    var html = '';
    for (var k = 100; k >= 0; k -= 5) {
      var y = (100 - k) * UNIT;
      html += '<i class="tk' + (k % 10 === 0 ? ' m' : '') + '" style="top:' + y + 'px"></i>';
      if (k % 20 === 0 && k > 0) html += '<span class="tkl" style="top:' + y + 'px">' + k + '</span>';
    }
    $('tape').innerHTML = html;
    $('tape').style.height = (100 * UNIT + 1) + 'px';
    positionTape();
  }
  function positionTape() {
    var y = drumH / 2 - (100 - bVal) * UNIT;
    var tf = 'translateY(' + y + 'px)';
    $('tape').style.webkitTransform = tf; $('tape').style.transform = tf;
  }
  function setBrightness(v, silent) {
    bVal = clamp(Math.round(v), 5, 100);
    positionTape();
    $('dim').style.opacity = ((100 - bVal) / 100 * 0.85).toFixed(3);
    if (!silent) {
      if (night) { cfg.bNight = bVal; store('bNight', bVal); } else { cfg.bDay = bVal; store('bDay', bVal); }
    }
  }
  (function () {
    var drum = $('drum'), y0 = 0, v0 = 0, active = false;
    function start(y) { active = true; y0 = y; v0 = bVal; drum.classList.add('drag'); }
    function move(y) { if (active) setBrightness(v0 + (y - y0) / scale / UNIT); }
    function end() {
      if (!active) return; active = false; drum.classList.remove('drag');
      setBrightness(Math.round(bVal / 5) * 5);
    }
    drum.addEventListener('touchstart', function (e) { e.preventDefault(); start(e.touches[0].clientY); }, { passive: false });
    drum.addEventListener('touchmove', function (e) { e.preventDefault(); move(e.touches[0].clientY); }, { passive: false });
    drum.addEventListener('touchend', end);
    drum.addEventListener('touchcancel', end);
    drum.addEventListener('mousedown', function (e) { start(e.clientY); });
    window.addEventListener('mousemove', function (e) { move(e.clientY); });
    window.addEventListener('mouseup', end);
  })();

  // Brilho pela câmera (só no Safari em aba no iOS 12)
  var camStream = null, camT = 0;
  function camStart() {
    if (!cfg.cam) return;
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { toast('A câmera não está disponível neste modo. No iOS 12 ela só funciona no Safari em aba.', 6000); cfg.cam = false; store('cam', '0'); $('iCam').checked = false; return; }
    md.getUserMedia({ video: { facingMode: 'user', width: 160, height: 120 }, audio: false }).then(function (s) {
      camStream = s; var v = $('camVid'); v.srcObject = s; v.play();
      clearInterval(camT); camT = setInterval(camSample, 60000); setTimeout(camSample, 2500);
    }).catch(function () { toast('Não foi possível acessar a câmera.'); });
  }
  function camStop() {
    clearInterval(camT);
    if (camStream) { camStream.getTracks().forEach(function (t) { t.stop(); }); camStream = null; }
  }
  function camSample() {
    var v = $('camVid'); if (!v.videoWidth) return;
    var c = document.createElement('canvas'); c.width = 32; c.height = 24;
    var x = c.getContext('2d'); x.drawImage(v, 0, 0, 32, 24);
    var d = x.getImageData(0, 0, 32, 24).data, sum = 0;
    for (var i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    var luma = sum / (d.length / 4);
    setBrightness(15 + clamp((luma - 10) / 150, 0, 1) * 85);
  }

  // ---------- Clima (Open-Meteo) ----------
  var IC = {
    sun: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/></svg>',
    moon: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M38 28A15 15 0 1 1 20 10a12 12 0 0 0 18 18z"/></svg>',
    pday: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="30" cy="16" r="6"/><path d="M30 4v3M41 16h3M38 8l2-2M38 24l2 2"/><path d="M12 40h19a7 7 0 0 0 0-14 10 10 0 0 0-19-1 7.5 7.5 0 0 0 0 15z"/></svg>',
    pnight: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M28 7a10 10 0 0 0 12 13"/><path d="M13 39h21a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0 0 18z"/></svg>',
    cloud: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M13 37h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/></svg>',
    fog: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 26h21a7 7 0 0 0 0-14 10 10 0 0 0-19-1 7 7 0 0 0-2 15z"/><path d="M8 33h32M12 39h24"/></svg>',
    drizzle: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M13 30h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/><path d="M17 36v2M24 36v2M31 36v2"/></svg>',
    rain: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M13 28h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/><path d="M17 33l-2 6M25 33l-2 6M33 33l-2 6"/></svg>',
    storm: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 28h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/><path d="M25 30l-5 8h6l-4 7"/></svg>',
    snow: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M13 28h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/><path d="M17 35h.01M24 38h.01M31 35h.01"/></svg>',
    drop: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/></svg>'
  };
  function wmo(code, day) {
    if (code === 0) return [day ? 'sun' : 'moon', 'Céu limpo', 'Limpo'];
    if (code === 1) return [day ? 'pday' : 'pnight', 'Poucas nuvens', 'Poucas nuvens'];
    if (code === 2) return [day ? 'pday' : 'pnight', 'Parcialmente nublado', 'Parc. nublado'];
    if (code === 3) return ['cloud', 'Nublado', 'Nublado'];
    if (code === 45 || code === 48) return ['fog', 'Neblina', 'Neblina'];
    if (code >= 51 && code <= 57) return ['drizzle', 'Garoa', 'Garoa'];
    if ((code >= 61 && code <= 67)) return ['rain', 'Chuva', 'Chuva'];
    if (code >= 80 && code <= 82) return ['rain', 'Pancadas de chuva', 'Pancadas'];
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['snow', 'Neve', 'Neve'];
    if (code >= 95) return ['storm', 'Tempestade', 'Tempestade'];
    return ['cloud', '—', '—'];
  }
  function isDayAt(d) {
    if (!sun.rise || !sun.set) { var h = d.getHours(); return h >= 6 && h < 19; }
    var r = new Date(d); r.setHours(sun.rise.getHours(), sun.rise.getMinutes());
    var s = new Date(d); s.setHours(sun.set.getHours(), sun.set.getMinutes());
    return d >= r && d < s;
  }
  function loadWeather() {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(cfg.lat) + '&longitude=' + encodeURIComponent(cfg.lon) +
      '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability' +
      '&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto&forecast_days=2';
    fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(renderWeather).catch(function () {
      $('wCond').textContent = 'Sem conexão';
      setTimeout(loadWeather, 120000);
    });
  }
  function renderWeather(j) {
    var c = j.current || {}, dl = j.daily || {}, hr = j.hourly || {};
    if (typeof c.temperature_2m !== 'number' || !dl.temperature_2m_max) { $('wCond').textContent = 'Sem dados'; setTimeout(loadWeather, 120000); return; }
    sun.rise = parseLocal(dl.sunrise && dl.sunrise[0]);
    sun.set = parseLocal(dl.sunset && dl.sunset[0]);
    var w = wmo(c.weather_code, c.is_day === 1);
    var t = Math.round(c.temperature_2m);
    $('wCity').textContent = cfg.city;
    $('wIcon').innerHTML = IC[w[0]]; $('sIcon').innerHTML = IC[w[0]];
    $('wTemp').textContent = t + '°'; $('sTemp').textContent = t + '°';
    $('wCond').textContent = w[1]; $('sCond').textContent = w[2];
    $('wMax').textContent = Math.round(dl.temperature_2m_max[0]) + '°';
    $('wMin').textContent = Math.round(dl.temperature_2m_min[0]) + '°';
    var rp = dl.precipitation_probability_max ? dl.precipitation_probability_max[0] : null;
    $('wRain').innerHTML = rp === null ? '' : IC.drop + rp + '%';
    $('wRain2').textContent = rp === null ? '' : ' · chuva ' + rp + '%';
    // Próximas 4 horas
    var now = new Date(), key = now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()) + 'T' + pad2(now.getHours()) + ':00';
    var idx = (hr.time || []).indexOf(key), html = '';
    for (var i = 1; i <= 4 && idx >= 0 && idx + i < hr.time.length; i++) {
      var d = parseLocal(hr.time[idx + i]), hw = wmo(hr.weather_code[idx + i], isDayAt(d));
      html += '<div class="wh"><div class="h">' + pad2(d.getHours()) + 'h</div><div class="i">' + IC[hw[0]] + '</div><div class="v">' + Math.round(hr.temperature_2m[idx + i]) + '°</div></div>';
    }
    $('wHours').innerHTML = html;
    night = null; updateNight();
    clearTimeout(loadWeather._t); loadWeather._t = setTimeout(loadWeather, 15 * 60000);
  }

  // ---------- Spotify (Web API + PKCE) ----------
  var SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';
  var basePath = /\/[^\/.]+$/.test(location.pathname) ? location.pathname + '/' : location.pathname.replace(/[^\/]*$/, '');
  var redirectUri = location.origin + basePath;
  var tok = { access: store('sp_access'), refresh: store('sp_refresh'), exp: +(store('sp_exp') || 0) };
  var pb = null, pbAt = 0, pollT = 0, demo = null;

  function b64url(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function randStr(n) {
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~', a = new Uint8Array(n), s = '';
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < n; i++) s += chars[a[i] % chars.length];
    return s;
  }
  function utf8(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    var s = unescape(encodeURIComponent(str)), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a;
  }
  // SHA-256 de reserva caso crypto.subtle não exista
  function sha256js(bytes) {
    var K = [], H = [], i, j;
    function frac(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
    for (var n = 2, c = 0; c < 64; n++) {
      var p = true; for (j = 2; j * j <= n; j++) if (n % j === 0) { p = false; break; }
      if (p) { if (c < 8) H[c] = frac(Math.pow(n, 1 / 2)); K[c] = frac(Math.pow(n, 1 / 3)); c++; }
    }
    var l = bytes.length, wl = ((l + 9 + 63) >> 6) << 4, W = new Array(wl).fill(0);
    for (i = 0; i < l; i++) W[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
    W[l >> 2] |= 0x80 << (24 - (l % 4) * 8); W[wl - 1] = l * 8;
    function r(x, b) { return (x >>> b) | (x << (32 - b)); }
    for (i = 0; i < wl; i += 16) {
      var w = W.slice(i, i + 16), a = H.slice(0);
      for (j = 0; j < 64; j++) {
        if (j >= 16) {
          var s0 = r(w[j - 15], 7) ^ r(w[j - 15], 18) ^ (w[j - 15] >>> 3), s1 = r(w[j - 2], 17) ^ r(w[j - 2], 19) ^ (w[j - 2] >>> 10);
          w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
        }
        var t1 = (a[7] + (r(a[4], 6) ^ r(a[4], 11) ^ r(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[j] + w[j]) | 0;
        var t2 = ((r(a[0], 2) ^ r(a[0], 13) ^ r(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0].concat(a); a[4] = (a[4] + t1) | 0; a.pop();
      }
      for (j = 0; j < 8; j++) H[j] = (H[j] + a[j]) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 32; i++) out[i] = (H[i >> 2] >>> (24 - (i % 4) * 8)) & 255;
    return out;
  }
  function sha256(str) {
    var data = utf8(str), sub = window.crypto && window.crypto.subtle;
    if (sub && sub.digest) return sub.digest('SHA-256', data).then(function (b) { return new Uint8Array(b); }).catch(function () { return sha256js(data); });
    return Promise.resolve(sha256js(data));
  }
  function form(o) { return Object.keys(o).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); }

  var STANDALONE = !!window.navigator.standalone;
  function spLogin(pairMode) {
    if (!cfg.client) { toast('Cole o Client ID do seu app do Spotify nos ajustes.'); openSheet(); return; }
    // No app da Tela de Início do iOS 12 o login não volta para o app: usa o pareamento pelo Safari.
    if (STANDALONE) { openPair('app'); return; }
    store('sp_pair', pairMode === true ? '1' : null);
    var verifier = randStr(64), state = randStr(16);
    store('sp_verifier', verifier); store('sp_state', state);
    sha256(verifier).then(function (h) {
      location.href = 'https://accounts.spotify.com/authorize?' + form({
        response_type: 'code', client_id: cfg.client, scope: SCOPES, redirect_uri: redirectUri,
        code_challenge_method: 'S256', code_challenge: b64url(h), state: state
      });
    });
  }
  function saveTok(j) {
    tok.access = j.access_token; tok.exp = Date.now() + (j.expires_in - 60) * 1000;
    if (j.refresh_token) tok.refresh = j.refresh_token;
    store('sp_access', tok.access); store('sp_exp', tok.exp); store('sp_refresh', tok.refresh);
  }
  function tokenReq(body) {
    return fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(body)
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error_description || j.error || r.status); return j; }); });
  }
  function handleCallback() {
    if (!Q.code && !Q.error) return Promise.resolve();
    history.replaceState(null, '', redirectUri);
    if (Q.error) { toast('Login do Spotify cancelado.'); return Promise.resolve(); }
    if (Q.state !== store('sp_state')) { toast('Falha de segurança no retorno do login. Tente de novo.'); return Promise.resolve(); }
    return tokenReq({ grant_type: 'authorization_code', code: Q.code, redirect_uri: redirectUri, client_id: cfg.client, code_verifier: store('sp_verifier') })
      .then(function (j) {
        if (store('sp_pair') === '1') {
          // Modo pareamento: o Safari só entrega o código e não guarda nem usa o token,
          // para não girar o refresh token que o app vai usar.
          store('sp_pair', null);
          openPair('safari', j.refresh_token);
          return;
        }
        saveTok(j); toast('Spotify conectado.');
      })
      .catch(function (e) { toast('Erro ao conectar: ' + e.message, 6000); });
  }
  var refreshing = null;
  function getToken() {
    if (tok.access && Date.now() < tok.exp) return Promise.resolve(tok.access);
    if (!tok.refresh || !cfg.client) return Promise.reject(new Error('noauth'));
    if (!refreshing) refreshing = tokenReq({ grant_type: 'refresh_token', refresh_token: tok.refresh, client_id: cfg.client })
      .then(function (j) { saveTok(j); refreshing = null; return tok.access; })
      .catch(function (e) { refreshing = null; if (/invalid_grant|revoked/i.test(e.message)) spLogout(true); throw e; });
    return refreshing;
  }
  function api(method, path, body, retry) {
    return getToken().then(function (t) {
      var o = { method: method, headers: { Authorization: 'Bearer ' + t } };
      if (body) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
      return fetch('https://api.spotify.com/v1' + path, o);
    }).then(function (r) {
      if (r.status === 401 && !retry) { tok.exp = 0; return api(method, path, body, true); }
      if (r.status === 204 || r.status === 202) return null;
      if (r.status === 429) { var ra = +(r.headers.get('Retry-After') || 30); throw { rate: ra }; }
      return r.text().then(function (txt) {
        var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
        if (!r.ok) {
          var msg = j && j.error && j.error.message ? j.error.message : ('Erro ' + r.status);
          if (r.status === 403 && /premium/i.test(msg)) msg = 'Essa ação exige Spotify Premium.';
          if (r.status === 404) msg = 'Nenhum dispositivo ativo. Escolha uma saída ou comece a tocar no celular.';
          throw new Error(msg);
        }
        return j;
      });
    });
  }
  function spLogout(silent) {
    tok = { access: null, refresh: null, exp: 0 };
    ['sp_access', 'sp_refresh', 'sp_exp'].forEach(function (k) { store(k, null); });
    pb = null; renderPlayer();
    if (!silent) toast('Spotify desconectado.'); else toast('A sessão do Spotify expirou. Conecte de novo nos ajustes.', 6000);
  }
  function connected() { return !!(tok.refresh || tok.access) || cfg.demo; }

  function poll() {
    clearTimeout(pollT);
    if (cfg.demo) { demoTick(); renderPlayer(); return schedulePoll(); }
    if (!connected()) { renderPlayer(); return; }
    api('GET', '/me/player?additional_types=episode').then(function (j) {
      pb = j; pbAt = Date.now(); renderPlayer(); schedulePoll();
    }).catch(function (e) {
      if (e && e.rate) return schedulePoll(e.rate * 1000);
      if (e && e.message === 'noauth') { renderPlayer(); return; }
      schedulePoll(20000);
    });
  }
  function schedulePoll(ms) {
    clearTimeout(pollT);
    pollT = setTimeout(poll, ms !== undefined ? ms : (mode === 'rest' ? (night ? 15000 : 8000) : 4000));
  }

  var lastImg = '';
  function setArt(url) {
    if (url === lastImg) return; lastImg = url;
    var a = $('pImg'), b = $('sImg');
    a.classList.remove('on'); b.classList.remove('on');
    if (!url) return;
    var im = new Image();
    im.onload = function () { a.src = url; b.src = url; a.classList.add('on'); b.classList.add('on'); };
    im.src = url;
  }
  function renderPlayer() {
    var P = $('player'), it = pb && pb.item, playing = !!(pb && pb.is_playing);
    P.classList.toggle('off', !connected());
    P.classList.toggle('idle', connected() && !it);
    $('bPlay').innerHTML = playing
      ? '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>'
      : '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
    $('sEq').classList.toggle('on', playing);
    if (!connected()) {
      $('pStatus').textContent = 'SPOTIFY'; $('pTitle').textContent = 'Spotify';
      $('pArtist').textContent = cfg.client ? 'Toque em conectar para entrar' : 'Configure o Client ID nos ajustes';
      $('sTitle').textContent = ''; $('sArtist').textContent = ''; setArt(''); return;
    }
    if (!it) {
      $('pStatus').textContent = 'SPOTIFY'; $('pTitle').textContent = 'Nada tocando';
      $('pArtist').textContent = 'Escolha uma saída e toque play';
      $('sTitle').textContent = ''; $('sArtist').textContent = ''; setArt('');
    } else {
      var artist = it.artists ? it.artists.map(function (a) { return a.name; }).join(', ') : (it.show ? it.show.name : '');
      var imgs = (it.album && it.album.images) || (it.images) || [];
      var img = imgs.length ? (imgs[1] || imgs[0]).url : '';
      $('pStatus').textContent = playing ? 'TOCANDO' : 'PAUSADO';
      $('pTitle').textContent = it.name; $('pArtist').textContent = artist;
      $('sTitle').textContent = it.name; $('sArtist').textContent = artist;
      setArt(img);
    }
    $('devName').textContent = pb && pb.device ? pb.device.name : 'Escolher saída';
    updateProgress();
  }
  function updateProgress() {
    var it = pb && pb.item; if (!it) { $('pBar').style.width = '0'; return; }
    var p = pb.progress_ms + (pb.is_playing ? Date.now() - pbAt : 0);
    $('pBar').style.width = clamp(p / it.duration_ms * 100, 0, 100).toFixed(2) + '%';
    if (pb.is_playing && p >= it.duration_ms + 1500) schedulePoll(200);
  }
  setInterval(function () { if (mode === 'active') updateProgress(); }, 1000);

  function act(method, path, body, optimistic) {
    if (cfg.demo) { demoAct(path); return; }
    if (optimistic) { optimistic(); renderPlayer(); }
    api(method, path, body).then(function () { schedulePoll(700); }).catch(function (e) {
      toast(e && e.message ? e.message : 'Não foi possível executar.'); schedulePoll(300);
    });
  }
  $('bPlay').addEventListener('click', function () {
    var playing = pb && pb.is_playing;
    act('PUT', playing ? '/me/player/pause' : '/me/player/play', null, function () {
      if (pb) { pb.progress_ms = pb.progress_ms + (pb.is_playing ? Date.now() - pbAt : 0); pbAt = Date.now(); pb.is_playing = !playing; }
    });
  });
  $('bNext').addEventListener('click', function () { act('POST', '/me/player/next'); });
  $('bPrev').addEventListener('click', function () { act('POST', '/me/player/previous'); });
  $('pConnect').addEventListener('click', function () { spLogin(); });

  // ---------- Pareamento ----------
  function openPair(kind, code) {
    var p = $('pair');
    p.className = 'on ' + kind;
    $('pMsg').textContent = ''; $('pMsg').className = 'tx2 pMsg';
    if (kind === 'app') $('pCode').value = '';
    if (kind === 'safari') $('pOut').value = code || '';
    clearTimeout(idleT);
  }
  function closePair() { $('pair').className = ''; resetIdle(); }
  $('pClose').addEventListener('click', closePair);
  $('pOpen').addEventListener('click', function () {
    // Em app da Tela de Início, target _blank abre no Safari de verdade.
    var a = document.createElement('a');
    a.href = redirectUri + '?pair=1'; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  });
  function tryCode() {
    var raw = $('pCode').value.replace(/\s/g, ''), m = $('pMsg');
    if (!raw) return;
    var parts = raw.split('|'), rt = parts[parts.length - 1], cid = parts.length > 1 ? parts[0] : cfg.client;
    if (rt.length < 40) { m.textContent = 'Código incompleto. Copie de novo no Safari.'; m.className = 'tx2 pMsg err'; return; }
    m.textContent = 'Conectando…'; m.className = 'tx2 pMsg';
    cfg.client = cid; store('client', cid);
    tok = { access: null, refresh: rt, exp: 0 }; store('sp_refresh', rt);
    getToken().then(function () {
      m.textContent = 'Conectado.'; toast('Spotify conectado.');
      setTimeout(closePair, 700); poll();
    }).catch(function () {
      tok = { access: null, refresh: null, exp: 0 }; store('sp_refresh', null);
      m.textContent = 'O código não funcionou. Gere um novo no Safari e cole de novo.'; m.className = 'tx2 pMsg err';
    });
  }
  $('pCode').addEventListener('input', function () { setTimeout(tryCode, 50); });
  $('pCode').addEventListener('change', tryCode);
  $('pCopy').addEventListener('click', function () {
    var t = $('pOut'), ok = false;
    t.removeAttribute('readonly'); t.focus();
    t.setSelectionRange(0, t.value.length);
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    t.blur();
    $('pMsg2').textContent = ok
      ? 'Copiado. Abra o app pelo ícone da Tela de Início e cole no campo de conexão.'
      : 'Não deu para copiar sozinho. Toque e segure o código, escolha Selecionar Tudo e depois Copiar.';
  });
  $('bOpenSp').addEventListener('click', function () {
    closePop();
    schedulePoll(1500);
    location.href = 'spotify:';
  });

  // Saídas de áudio
  function closePop() { $('devPop').classList.remove('on'); }
  $('devBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    var pop = $('devPop');
    if (pop.classList.contains('on')) return closePop();
    $('devList').innerHTML = '<div class="tx2" style="padding:12px 8px">Buscando…</div>';
    pop.classList.add('on');
    var p = cfg.demo ? Promise.resolve({ devices: demoDevices() }) : api('GET', '/me/player/devices');
    p.then(function (j) {
      var ds = (j && j.devices) || [];
      if (!ds.length) { $('devList').innerHTML = '<div class="tx2" style="padding:12px 8px">Nenhuma saída encontrada.</div>'; return; }
      $('devList').innerHTML = ds.map(function (d) {
        return '<button type="button" class="dItem' + (d.is_active ? ' on' : '') + '" data-id="' + d.id + '"' + (d.is_restricted ? ' disabled' : '') + '>' +
          d.name.replace(/</g, '&lt;') + '<small>' + (d.is_active ? 'ATIVO' : String(d.type || '').toUpperCase()) + '</small></button>';
      }).join('');
    }).catch(function (e) { $('devList').innerHTML = '<div class="tx2" style="padding:12px 8px">' + (e.message || 'Erro') + '</div>'; });
  });
  $('devList').addEventListener('click', function (e) {
    var b = e.target.closest('.dItem'); if (!b) return;
    var id = b.getAttribute('data-id'); closePop();
    if (cfg.demo) { demo.device = id; demoTick(); renderPlayer(); return; }
    act('PUT', '/me/player', { device_ids: [id], play: true });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('#devPop') && !e.target.closest('#devBtn')) closePop(); });

  // Modo demonstração
  var DEMO_TRACKS = [['Night Drive', 'Studio Sessions', 214000], ['Linhas Paralelas', 'Quarteto Cinza', 188000], ['Dieter', 'Ulm School', 241000]];
  function demoDevices() { return [{ id: 'g', name: 'Casa · Grupo Google', type: 'CastAudio', is_active: demo.device === 'g' }, { id: 's', name: 'Sala', type: 'Speaker', is_active: demo.device === 's' }, { id: 'p', name: 'iPhone', type: 'Smartphone', is_active: demo.device === 'p' }]; }
  function demoTick() {
    if (!demo) demo = { i: 0, pos: 92000, at: Date.now(), playing: true, device: 'g' };
    var T = DEMO_TRACKS[demo.i], now = Date.now();
    if (demo.playing) { demo.pos += now - demo.at; }
    demo.at = now;
    if (demo.pos >= T[2]) { demo.i = (demo.i + 1) % DEMO_TRACKS.length; demo.pos = 0; T = DEMO_TRACKS[demo.i]; }
    var names = { g: 'Casa · Grupo Google', s: 'Sala', p: 'iPhone' };
    pb = { is_playing: demo.playing, progress_ms: demo.pos, device: { name: names[demo.device] },
      item: { name: T[0], artists: [{ name: T[1] }], duration_ms: T[2], album: { images: [] } } };
    pbAt = now;
  }
  function demoAct(path) {
    demoTick();
    if (/\/pause$/.test(path)) demo.playing = false;
    else if (/\/play$/.test(path)) demo.playing = true;
    else if (/\/next$/.test(path)) { demo.i = (demo.i + 1) % DEMO_TRACKS.length; demo.pos = 0; }
    else if (/\/previous$/.test(path)) { if (demo.pos > 3000) demo.pos = 0; else { demo.i = (demo.i + DEMO_TRACKS.length - 1) % DEMO_TRACKS.length; demo.pos = 0; } }
    demoTick(); renderPlayer();
  }

  // ---------- Ajustes ----------
  function openSheet() {
    $('iClient').value = cfg.client; $('iRedirect').value = redirectUri;
    $('iCity').value = cfg.city; $('iLat').value = cfg.lat; $('iLon').value = cfg.lon;
    $('iIdle').value = String(cfg.idle); $('iAmb').value = cfg.amb; $('i24').value = cfg.h24 ? '24' : '12';
    $('iCam').checked = cfg.cam; $('iDemo').checked = cfg.demo; $('iKey').value = '';
    $('spStatus').textContent = (tok.refresh || tok.access) ? 'Conectado' : 'Desconectado';
    $('sheet').classList.add('on'); clearTimeout(idleT);
  }
  function closeSheet() {
    var c = $('iClient').value.replace(/\s/g, '');
    if (c !== cfg.client) { cfg.client = c; store('client', c); }
    var lat = parseFloat($('iLat').value.replace(',', '.')), lon = parseFloat($('iLon').value.replace(',', '.'));
    var city = $('iCity').value.replace(/^\s+|\s+$/g, '') || 'São Paulo', wChanged = false;
    if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      if (String(lat) !== cfg.lat || String(lon) !== cfg.lon) wChanged = true;
      cfg.lat = String(lat); cfg.lon = String(lon); store('lat', cfg.lat); store('lon', cfg.lon);
    } else toast('Latitude ou longitude inválida. Mantive o local anterior.');
    if (city !== cfg.city) { cfg.city = city; store('city', city); $('wCity').textContent = city; }
    cfg.idle = +$('iIdle').value; store('idle', cfg.idle);
    cfg.amb = $('iAmb').value; store('amb', cfg.amb);
    var h24 = $('i24').value === '24'; if (h24 !== cfg.h24) { cfg.h24 = h24; store('h24', h24 ? '24' : '12'); lastMin = -1; plH.val = null; plM.val = null; }
    var cam = $('iCam').checked; if (cam !== cfg.cam) { cfg.cam = cam; store('cam', cam ? '1' : '0'); if (cam) camStart(); else camStop(); }
    var dm = $('iDemo').checked; if (dm !== cfg.demo) { cfg.demo = dm; store('demo', dm ? '1' : '0'); pb = null; demo = null; poll(); }
    $('sheet').classList.remove('on');
    night = null; updateNight(); tick();
    if (wChanged) loadWeather();
    resetIdle();
  }
  $('bSettings').addEventListener('click', openSheet);
  $('bClose').addEventListener('click', closeSheet);
  $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) closeSheet(); });
  $('bConnect').addEventListener('click', function () {
    cfg.client = $('iClient').value.replace(/\s/g, ''); store('client', cfg.client); $('sheet').classList.remove('on'); spLogin();
  });
  $('bDisconnect').addEventListener('click', function () { spLogout(); $('spStatus').textContent = 'Desconectado'; });
  $('bShowKey').addEventListener('click', function () {
    if (!tok.refresh) { toast('Conecte primeiro para gerar a chave.'); return; }
    var k = $('iKey'); k.value = cfg.client + '|' + tok.refresh; k.focus(); k.select();
  });
  $('bUseKey').addEventListener('click', function () {
    var v = $('iKey').value.replace(/\s/g, '').split('|');
    if (v.length !== 2 || !v[0] || !v[1]) { toast('Chave inválida.'); return; }
    cfg.client = v[0]; store('client', v[0]); $('iClient').value = v[0];
    tok = { access: null, refresh: v[1], exp: 0 }; store('sp_refresh', v[1]);
    getToken().then(function () { toast('Spotify conectado.'); $('spStatus').textContent = 'Conectado'; poll(); })
      .catch(function () { toast('A chave não funcionou. Gere uma nova no Safari.'); });
  });

  // ---------- Indicadores: Wi-Fi e bateria ----------
  var sysEls = document.querySelectorAll('.sys');
  function sysSet(cls, on) { for (var i = 0; i < sysEls.length; i++) sysEls[i].classList.toggle(cls, on); }
  function netState(s) { sysSet('off', s === 'off'); sysSet('weak', s === 'weak'); }
  function probe() {
    if (!navigator.onLine) { netState('off'); return; }
    var t0 = Date.now(), done = false;
    var to = setTimeout(function () { if (!done) { done = true; netState('off'); } }, 6000);
    fetch('assets/apple-touch-icon.png?p=' + t0, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      if (done) return; done = true; clearTimeout(to);
      netState(!r.ok ? 'off' : (Date.now() - t0 > 1500 ? 'weak' : 'on'));
    }).catch(function () { if (!done) { done = true; clearTimeout(to); netState('off'); } });
  }
  window.addEventListener('online', probe);
  window.addEventListener('offline', function () { netState('off'); });
  setInterval(probe, 60000);
  // A Battery API não existe no Safari: o ícone só aparece em navegadores que a oferecem.
  if (navigator.getBattery) {
    navigator.getBattery().then(function (b) {
      function upd() {
        sysSet('hasBat', true); sysSet('chg', b.charging); sysSet('low', !b.charging && b.level < 0.2);
        var w = Math.max(2, Math.round(18 * b.level)), f = document.querySelectorAll('.bfill');
        for (var i = 0; i < f.length; i++) f[i].setAttribute('width', w);
      }
      upd(); b.addEventListener('chargingchange', upd); b.addEventListener('levelchange', upd);
    }).catch(function () {});
  }

  // ---------- Início ----------
  layout();
  applyTheme(cfg.theme);
  setBrightness(cfg.bDay, true);
  tick(); setInterval(tick, 1000);
  if (Q.state === 'rest') setMode('rest'); else resetIdle();
  loadWeather();
  probe();
  if (Q.pair === '1' && !Q.code && !STANDALONE) { history.replaceState(null, '', redirectUri); spLogin(true); }
  handleCallback().then(poll);
  if (cfg.cam) camStart();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { poll(); loadWeather(); checkUpdate(); } });

  // ---------- Atualização automática ----------
  // O app da Tela de Início guarda o HTML em cache. Compara com version.json e recarrega por um endereço novo.
  function freshReload() { location.replace(redirectUri + '?r=' + Date.now()); }
  function checkUpdate() {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.v || String(j.v) === VERSION) return;
      if ($('sheet').classList.contains('on') || $('pair').classList.contains('on')) return;
      freshReload();
    }).catch(function () {});
  }
  setInterval(checkUpdate, 10 * 60000);
  setTimeout(checkUpdate, 5000);
  $('bUpdate').addEventListener('click', freshReload);
  if (Q.r) history.replaceState(null, '', redirectUri);
})();
