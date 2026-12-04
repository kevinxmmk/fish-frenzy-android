'use strict';

/* =====================================================================
   Fish Frenzy — Custom Layout (atur posisi + ukuran kontrol)
   ---------------------------------------------------------------------
   Pemain bisa menggeser dan mengubah ukuran dua klaster kontrol Xbox
   virtual: analog kiri (#xboxStick) dan tombol A/B/X/Y (#xboxButtons).
   Joystick sentuh bawaan (separuh kiri layar) dan tahan-kanan-untuk-
   ngebut tidak punya elemen tetap, jadi tidak termasuk — yang diatur
   adalah overlay controller yang kelihatan.

   - Posisi disimpan sebagai fraksi viewport (0..1), jadi tetap benar
     sesudah rotasi / ganti ukuran layar; ukuran disimpan sebagai skala
     0.7–1.5 dari ukuran bawaan.
   - Disimpan di localStorage ('fishFrenzy.layout.v1'), diterapkan
     otomatis tiap load + tiap resize.
   - Editor dibuka dari menu ("🎛 Atur Layout") atau panel jeda:
     seret gagang ✥ di tiap klaster untuk memindah, geser slider untuk
     ukuran, Simpan / Reset / Tutup. Saat editor terbuka, controller
     dipaksa tampil di atas panel supaya bisa langsung digeser.
   - Area penting dilindungi: klaster tidak bisa menutupi strip atas
     layar (HUD kiri, bar + tombol jeda kanan, papan skor mabar) dan
     tidak bisa keluar dari layar.
   - Tidak mengubah gameplay: posisi/ukuran hanya CSS; perhitungan
     analog (stickMeasure) memakai getBoundingClientRect, jadi tetap
     benar di posisi baru.

   File ini TIDAK mengubah xbox-controller.js: ia bekerja lewat DOM
   yang sudah dibuat controller itu (script ini dimuat sesudahnya).
   ===================================================================== */

(function (root) {

var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';
var LAYOUT_KEY = 'fishFrenzy.layout.v1';
var TOP_GUARD_PX = 72;   /* strip atas (HUD + bar + jeda) tidak boleh tertutup */
var SCALE_MIN = 0.7, SCALE_MAX = 1.5;
/* Ukuran bawaan klaster (px, dari xbox-controller.css). */
var BASE_SIZE = { stick: 132, buttons: 168 };

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function clampScale(s) {
    s = Number(s);
    if (isNaN(s)) return 1;
    return clamp(s, SCALE_MIN, SCALE_MAX);
}
/* Layout bawaan = posisi CSS (null = pakai CSS, tidak ada inline style). */
function defaultLayout() {
    return { stick: null, buttons: null };
}
/* Normalisasi + validasi layout mentah (dari storage / luar). */
function normalizeLayout(raw) {
    var out = { stick: null, buttons: null };
    if (!raw || typeof raw !== 'object') return out;
    ['stick', 'buttons'].forEach(function (k) {
        var c = raw[k];
        if (!c || typeof c !== 'object') return;
        var x = Number(c.x), y = Number(c.y);
        if (isNaN(x) || isNaN(y)) return;
        out[k] = { x: clamp(x, 0, 1), y: clamp(y, 0, 1), scale: clampScale(c.scale) };
    });
    return out;
}
/* Jepit satu klaster ke dalam viewport (px), dengan strip atas dijaga.
   Mengembalikan {x, y} kiri-atas klaster dalam px. */
function clampCluster(x, y, sizePx, vw, vh) {
    return {
        x: clamp(x, 0, Math.max(0, vw - sizePx)),
        y: clamp(y, TOP_GUARD_PX, Math.max(TOP_GUARD_PX, vh - sizePx))
    };
}
function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

var FishLayout = {
    current: defaultLayout(),
    editing: false
};
try {
    var saved = load(LAYOUT_KEY);
    if (saved) FishLayout.current = normalizeLayout(JSON.parse(saved));
} catch (e) { FishLayout.current = defaultLayout(); }
root.FishLayout = FishLayout;

function clusterEl(kind) {
    if (!HAS_DOM) return null;
    return document.getElementById(kind === 'stick' ? 'xboxStick' : 'xboxButtons');
}
function clusterSizePx(kind, scale) {
    return BASE_SIZE[kind] * (scale || 1);
}

FishLayout.get = function () { return JSON.parse(JSON.stringify(FishLayout.current)); };
FishLayout.set = function (layout) {
    FishLayout.current = normalizeLayout(layout);
    store(LAYOUT_KEY, JSON.stringify(FishLayout.current));
    FishLayout.apply();
    return FishLayout.get();
};
FishLayout.reset = function () {
    FishLayout.current = defaultLayout();
    try { localStorage.removeItem(LAYOUT_KEY); } catch (e) { /* abaikan */ }
    FishLayout.apply();
    syncEditorUI();
    return FishLayout.get();
};
/* Terapkan layout ke DOM (no-op tanpa DOM / tanpa controller). */
FishLayout.apply = function () {
    if (!HAS_DOM) return;
    var vw = window.innerWidth || 0, vh = window.innerHeight || 0;
    ['stick', 'buttons'].forEach(function (kind) {
        var el = clusterEl(kind);
        if (!el) return;
        var c = FishLayout.current[kind];
        if (!c) {
            el.style.left = ''; el.style.top = '';
            el.style.right = ''; el.style.bottom = '';
            el.style.transform = '';
            return;
        }
        var size = clusterSizePx(kind, c.scale);
        var pos = clampCluster(c.x * vw, c.y * vh, size, vw, vh);
        el.style.left = pos.x + 'px';
        el.style.top = pos.y + 'px';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.transform = 'scale(' + c.scale + ')';
        el.style.transformOrigin = 'top left';
    });
};
/* Posisi klaster saat ini dalam fraksi (dari DOM kalau ada, dari
   simpanan kalau tidak). Dipakai editor untuk mengisi slider. */
FishLayout.currentFrac = function (kind) {
    var c = FishLayout.current[kind];
    if (c) return { x: c.x, y: c.y, scale: c.scale };
    return { x: null, y: null, scale: 1 };
};

/* ---------------- Editor ---------------- */
var dragState = null; /* {kind, pointerId, startX, startY, origX, origY} */

function gripEl(kind) {
    var el = clusterEl(kind);
    if (!el) return null;
    var g = el.querySelector('.layout-grip');
    if (!g) {
        g = document.createElement('div');
        g.className = 'layout-grip';
        g.textContent = '✥';
        g.setAttribute('aria-label', 'Seret untuk memindah');
        el.appendChild(g);
    }
    return g;
}
function showGrips(show) {
    ['stick', 'buttons'].forEach(function (kind) {
        var el = clusterEl(kind);
        if (!el) return;
        el.classList.toggle('layout-draggable', show);
        var g = show ? gripEl(kind) : el.querySelector('.layout-grip');
        if (g) g.style.display = show ? 'flex' : 'none';
    });
}
function statusText(t) {
    if (!HAS_DOM) return;
    var el = document.getElementById('layoutStatus');
    if (el) el.textContent = t || '';
}
function syncEditorUI() {
    if (!HAS_DOM) return;
    var s = document.getElementById('layoutStickSize');
    var b = document.getElementById('layoutBtnsSize');
    var sv = document.getElementById('layoutStickSizeVal');
    var bv = document.getElementById('layoutBtnsSizeVal');
    var ss = Math.round(FishLayout.currentFrac('stick').scale * 100);
    var bs = Math.round(FishLayout.currentFrac('buttons').scale * 100);
    if (s) s.value = ss;
    if (b) b.value = bs;
    if (sv) sv.textContent = ss + '%';
    if (bv) bv.textContent = bs + '%';
}

function dragStart(kind, clientX, clientY, pointerId) {
    var el = clusterEl(kind);
    if (!el) return;
    var r = el.getBoundingClientRect();
    dragState = { kind: kind, pointerId: pointerId, startX: clientX, startY: clientY, origX: r.left, origY: r.top };
}
function dragMove(clientX, clientY) {
    if (!dragState) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var kind = dragState.kind;
    var c = FishLayout.current[kind] || { scale: 1 };
    var size = clusterSizePx(kind, c.scale);
    var pos = clampCluster(
        dragState.origX + (clientX - dragState.startX),
        dragState.origY + (clientY - dragState.startY),
        size, vw, vh);
    FishLayout.current[kind] = { x: pos.x / vw, y: pos.y / vh, scale: c.scale };
    FishLayout.apply();
}
function dragEnd() {
    if (!dragState) return;
    dragState = null;
    FishLayout.set(FishLayout.current);
    statusText('Layout tersimpan ✓');
}

function bindGrip(kind) {
    var g = gripEl(kind);
    if (!g || g._layoutBound) return;
    g._layoutBound = true;
    g.addEventListener('touchstart', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var t = e.changedTouches[0];
        dragStart(kind, t.clientX, t.clientY, t.identifier);
    }, { passive: false });
    g.addEventListener('touchmove', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!dragState || dragState.kind !== kind) return;
        for (var i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === dragState.pointerId) {
                dragMove(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
                return;
            }
        }
    }, { passive: false });
    g.addEventListener('touchend', function (e) { e.stopPropagation(); dragEnd(); });
    g.addEventListener('touchcancel', function () { dragEnd(); });
    g.addEventListener('mousedown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        dragStart(kind, e.clientX, e.clientY, 'mouse');
    });
}

FishLayout.openEditor = function () {
    if (!HAS_DOM) return false;
    var panel = document.getElementById('layoutEditor');
    if (!panel) return false;
    FishLayout.editing = true;
    document.body.classList.add('layout-editing');
    panel.hidden = false;
    /* Paksa controller tampil di atas panel editor supaya bisa digeser
       (controller normalnya sembunyi saat overlay menu tampil). */
    showGrips(true);
    bindGrip('stick');
    bindGrip('buttons');
    syncEditorUI();
    statusText('Seret gagang ✥ untuk memindah. Ukuran lewat slider.');
    return true;
};
FishLayout.closeEditor = function () {
    if (!HAS_DOM) return;
    var panel = document.getElementById('layoutEditor');
    if (panel) panel.hidden = true;
    FishLayout.editing = false;
    document.body.classList.remove('layout-editing');
    showGrips(false);
    if (dragState) dragEnd();
};
FishLayout.setScale = function (kind, scale) {
    var c = FishLayout.current[kind];
    var frac = FishLayout.currentFrac(kind);
    /* Kalau klaster masih di posisi bawaan CSS, ukur dulu posisinya
       dari DOM supaya skala tidak memindahkannya ke pojok. */
    if (!c) {
        var el = clusterEl(kind);
        if (el) {
            var r = el.getBoundingClientRect();
            frac.x = r.left / window.innerWidth;
            frac.y = r.top / window.innerHeight;
        } else { frac.x = 0.05; frac.y = 0.7; }
    }
    FishLayout.current[kind] = { x: frac.x, y: frac.y, scale: clampScale(scale) };
    FishLayout.set(FishLayout.current);
    return FishLayout.current[kind].scale;
};

function bindEditorUI() {
    if (!HAS_DOM) return;
    var openBtns = document.querySelectorAll('[data-layout-open]');
    openBtns.forEach(function (b) {
        b.addEventListener('click', function () { FishLayout.openEditor(); });
    });
    var closeBtn = document.getElementById('layoutCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', function () { FishLayout.closeEditor(); });
    var saveBtn = document.getElementById('layoutSaveBtn');
    if (saveBtn) saveBtn.addEventListener('click', function () {
        FishLayout.set(FishLayout.current);
        statusText('Layout tersimpan ✓');
    });
    var resetBtn = document.getElementById('layoutResetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
        FishLayout.reset();
        statusText('Layout kembali ke bawaan.');
    });
    var s = document.getElementById('layoutStickSize');
    if (s) s.addEventListener('input', function () { FishLayout.setScale('stick', Number(s.value) / 100); syncEditorUI(); });
    var b = document.getElementById('layoutBtnsSize');
    if (b) b.addEventListener('input', function () { FishLayout.setScale('buttons', Number(b.value) / 100); syncEditorUI(); });
}

if (HAS_DOM) {
    try { FishLayout.apply(); } catch (e) { /* abaikan */ }
    try { bindEditorUI(); } catch (e) { /* abaikan */ }
    window.addEventListener('resize', function () { FishLayout.apply(); });
    window.addEventListener('mousemove', function (e) {
        if (dragState && dragState.pointerId === 'mouse') dragMove(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', function () {
        if (dragState && dragState.pointerId === 'mouse') dragEnd();
    });
}

/* ---------------- Hook test ---------------- */
FishLayout._normalize = normalizeLayout;
FishLayout._clampCluster = clampCluster;
FishLayout._default = defaultLayout;
FishLayout._clampScale = clampScale;
FishLayout.SCALE_MIN = SCALE_MIN;
FishLayout.SCALE_MAX = SCALE_MAX;
FishLayout.TOP_GUARD_PX = TOP_GUARD_PX;
if (typeof module !== 'undefined' && module.exports) module.exports = FishLayout;

})(typeof window !== 'undefined' ? window : globalThis);
