'use strict';

// ---------- Controller Xbox virtual (port Android) ----------
// Overlay HTML/CSS/JS di dalam WebView, gaya stik Xbox: analog kiri +
// tombol A/B/X/Y. Hook ke state input game sendiri (core/input.js
// menyediakan `joystick` + `keys` sebagai binding top-level, core/audio.js
// menyediakan `soundOn`/`setSound`, ui/overlay.js menyediakan `overlay` /
// `panels`) — jadi tidak ada gameplay, level, atau suara yang diubah.
//
//   Analog kiri : gerakkan ikan (tulis joystick.dx/dy; game hanya membaca
//                 joystick kalau joystick.id !== null, jadi id diisi 'xbox'
//                 selama analog dipegang)
//   A (tahan)   : dash / boost (keys['Control'] = true selama ditekan)
//   B           : pause / lanjut (klik #pauseBtn / #resumeBtn milik game)
//   X           : suara on/off (klik tombol [data-sound] milik game)
//   Y           : sembunyikan controller (tombol 🎮 memunculkannya lagi)
//   🎮          : tampil/sembunyi controller (diingat di localStorage)
//
// Overlay hanya tampil saat permainan berjalan (overlay menu game
// tersembunyi); wadahnya pointer-events: none supaya sentuhan bawaan game
// di area lain tetap sampai ke canvas.

(function () {
  var overlayEl = document.getElementById('overlay');
  var pauseRow = document.getElementById('pauseRow');
  // Kalau script game gagal termuat, jangan crash — controller diam saja.
  if (typeof joystick === 'undefined' || typeof keys === 'undefined' ||
      !overlayEl || !pauseRow) {
    return;
  }

  var JOY_RADIUS = 60; // sama dengan JOY_RADIUS di core/input.js

  // ---------- Bangun DOM overlay ----------
  var pad = document.createElement('div');
  pad.id = 'xboxPad';
  pad.innerHTML =
    '<div id="xboxStick" aria-label="Analog kiri">' +
      '<div id="xboxKnob"></div>' +
      '<div id="xboxStickLabel">GERAK</div>' +
    '</div>' +
    '<div id="xboxButtons">' +
      '<button class="xbox-btn" id="xboxBtnY" title="Sembunyikan controller">Y<span class="xbox-sub">sembunyi</span></button>' +
      '<button class="xbox-btn" id="xboxBtnX" title="Suara nyala/mati">X<span class="xbox-sub">suara nyala</span></button>' +
      '<button class="xbox-btn" id="xboxBtnB" title="Jeda / lanjut">B<span class="xbox-sub">jeda</span></button>' +
      '<button class="xbox-btn" id="xboxBtnA" title="Ngebut (tahan)">A<span class="xbox-sub">ngebut</span></button>' +
    '</div>';
  document.body.appendChild(pad);

  var toggle = document.createElement('button');
  toggle.id = 'xboxToggle';
  toggle.setAttribute('aria-label', 'Tampilkan/sembunyikan controller Xbox');
  toggle.title = 'Controller Xbox';
  toggle.textContent = '\uD83C\uDFAE'; // 🎮
  pauseRow.appendChild(toggle);

  var stickEl = document.getElementById('xboxStick');
  var knobEl = document.getElementById('xboxKnob');
  var btnA = document.getElementById('xboxBtnA');
  var btnB = document.getElementById('xboxBtnB');
  var btnX = document.getElementById('xboxBtnX');
  var btnY = document.getElementById('xboxBtnY');

  pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ---------- Tombol/menu game: responsif terhadap touchend ----------
  // (Pelajaran port sebelumnya — tap tidak boleh tertelan keyboard/layout
  // atau fade yang lambat.) touchend + preventDefault memicu klik manual
  // dan menekan klik sintetis browser, jadi aksinya tepat sekali; klik
  // mouse tetap jalan lewat jalur normal tanpa dispatch ulang.
  function fastTap(el) {
    el.addEventListener('touchstart', function (e) {
      e.preventDefault();
      el.classList.add('pressed');
    }, { passive: false });
    el.addEventListener('touchend', function (e) {
      e.preventDefault();
      el.classList.remove('pressed');
      el.click();
    }, { passive: false });
    el.addEventListener('touchcancel', function () { el.classList.remove('pressed'); });
  }
  document.querySelectorAll('#overlay .btn, #pauseBtn').forEach(fastTap);

  // ---------- Tap yang responsif (pola bindTap port sebelumnya) ----------
  // touchend langsung beraksi + preventDefault supaya klik sintetis tidak
  // dobel; klik mouse tetap jalan sebagai fallback.
  function bindTap(el, fn) {
    var lastTouch = 0;
    el.addEventListener('touchstart', function (e) {
      e.preventDefault();
      el.classList.add('pressed');
    }, { passive: false });
    el.addEventListener('touchend', function (e) {
      e.preventDefault();
      el.classList.remove('pressed');
      lastTouch = Date.now();
      fn();
    }, { passive: false });
    el.addEventListener('touchcancel', function () { el.classList.remove('pressed'); });
    el.addEventListener('click', function () {
      if (Date.now() - lastTouch < 700) return;
      fn();
    });
  }

  // ---------- Analog kiri ----------
  var stickId = null; // touch identifier, atau 'mouse'
  var stickCX = 0, stickCY = 0, maxTravel = 38;

  function stickMeasure() {
    var r = stickEl.getBoundingClientRect();
    stickCX = r.left + r.width / 2;
    stickCY = r.top + r.height / 2;
    maxTravel = Math.max(10, (r.width - knobEl.offsetWidth) / 2);
  }
  function stickMove(clientX, clientY) {
    var dx = clientX - stickCX;
    var dy = clientY - stickCY;
    var len = Math.hypot(dx, dy);
    if (len > maxTravel) { dx *= maxTravel / len; dy *= maxTravel / len; }
    knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    // Skala ke rentang game (-60..60) supaya dorongan penuh = belok penuh.
    var s = JOY_RADIUS / maxTravel;
    joystick.id = 'xbox';
    joystick.baseX = stickCX;
    joystick.baseY = stickCY;
    joystick.dx = dx * s;
    joystick.dy = dy * s;
  }
  function stickEnd() {
    stickId = null;
    knobEl.style.transform = '';
    joystick.id = null;
    joystick.dx = 0;
    joystick.dy = 0;
  }

  stickEl.addEventListener('touchstart', function (e) {
    e.preventDefault();
    if (stickId !== null) return;
    var t = e.changedTouches[0];
    stickId = t.identifier;
    stickMeasure();
    stickMove(t.clientX, t.clientY);
  }, { passive: false });
  stickEl.addEventListener('touchmove', function (e) {
    e.preventDefault();
    if (stickId === null) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.identifier === stickId) { stickMove(t.clientX, t.clientY); return; }
    }
  }, { passive: false });
  function stickTouchEnd(e) {
    if (stickId === null) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickId) { stickEnd(); return; }
    }
  }
  stickEl.addEventListener('touchend', stickTouchEnd);
  stickEl.addEventListener('touchcancel', stickTouchEnd);
  // Dukungan mouse (untuk tes di desktop; di HP tidak terpakai)
  stickEl.addEventListener('mousedown', function (e) {
    if (stickId !== null) return;
    e.preventDefault();
    stickId = 'mouse';
    stickMeasure();
    stickMove(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', function (e) {
    if (stickId === 'mouse') stickMove(e.clientX, e.clientY);
  });
  window.addEventListener('mouseup', function () {
    if (stickId === 'mouse') stickEnd();
  });

  // ---------- Tombol A: dash (tahan) ----------
  function pressA(on) {
    keys['Control'] = !!on;
    btnA.classList.toggle('pressed', !!on);
  }
  btnA.addEventListener('touchstart', function (e) { e.preventDefault(); pressA(true); }, { passive: false });
  btnA.addEventListener('touchend', function (e) { e.preventDefault(); pressA(false); }, { passive: false });
  btnA.addEventListener('touchcancel', function () { pressA(false); });
  btnA.addEventListener('mousedown', function (e) { e.preventDefault(); pressA(true); });
  btnA.addEventListener('mouseup', function () { pressA(false); });
  btnA.addEventListener('mouseleave', function () { pressA(false); });

  // ---------- Tombol B: pause / lanjut ----------
  function togglePause() {
    var pausePanel = document.getElementById('pausePanel');
    if (pausePanel && !pausePanel.hidden) {
      // Sedang pause: lanjut. (resumeBtn tidak boleh diklik saat panelnya
      // tersembunyi — resumeGame() di game.js tidak mengunci state.)
      var resumeBtn = document.getElementById('resumeBtn');
      if (resumeBtn) resumeBtn.click();
      return;
    }
    if (overlayEl.style.display === 'none') {
      // Benar-benar sedang bermain: pause lewat tombol game sendiri.
      var pauseBtn = document.getElementById('pauseBtn');
      if (pauseBtn) { pauseBtn.blur(); pauseBtn.click(); }
    }
    // Menu / game over / dialog Sea King tampil: jangan apa-apa.
  }
  bindTap(btnB, togglePause);

  // ---------- Tombol X: suara on/off (lewat tombol game sendiri) ----------
  function updateSoundLabel() {
    var sub = btnX.querySelector('.xbox-sub');
    if (sub) sub.textContent = (typeof soundOn !== 'undefined' && soundOn) ? 'suara nyala' : 'suara mati';
  }
  function toggleSound() {
    if (typeof soundOn === 'undefined') return;
    var want = soundOn ? 'off' : 'on';
    var btn = document.querySelector('#overlay .btn[data-sound="' + want + '"]');
    if (btn) btn.click(); // handler game: setSound + showSound
    else if (typeof setSound === 'function') setSound(!soundOn);
    updateSoundLabel();
  }
  bindTap(btnX, toggleSound);
  updateSoundLabel();

  // ---------- Visibilitas controller ----------
  var padPref = true;
  try { padPref = localStorage.getItem('fishFrenzy.xboxPad') !== 'off'; } catch (err) { /* storage blocked */ }

  function updatePadVisibility() {
    // Tampil hanya kalau user menginginkannya DAN tidak ada panel game
    // yang sedang tampil (menu / pause / game over / Sea King).
    var show = padPref && overlayEl.style.display === 'none';
    pad.classList.toggle('xbox-hidden', !show);
    toggle.classList.toggle('off', !padPref);
  }
  function togglePad() {
    padPref = !padPref;
    try { localStorage.setItem('fishFrenzy.xboxPad', padPref ? 'on' : 'off'); } catch (err) { /* storage blocked */ }
    updatePadVisibility();
  }
  bindTap(toggle, togglePad);
  bindTap(btnY, function () { if (padPref) togglePad(); });

  if (window.MutationObserver) {
    var mo = new MutationObserver(updatePadVisibility);
    mo.observe(overlayEl, { attributes: true, attributeFilter: ['style'] });
  }
  setInterval(updatePadVisibility, 500); // pengaman kalau observer terlewat
  updatePadVisibility();

  // ---------- Bersihkan input saat aplikasi disembunyikan ----------
  function releaseAll() {
    pressA(false);
    if (stickId !== null) stickEnd();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) releaseAll();
  });
  window.addEventListener('blur', releaseAll);
})();
