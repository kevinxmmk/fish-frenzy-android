/* Fish Frenzy — test panel Atur Layout bisa ditutup/dibuka lagi,
 * tombol SAVE / DELETE, dan panel chat bisa dikustomisasi (node + jsdom).
 *
 * Bagian A (node, tanpa DOM): skema layout 4 klaster (stick/buttons/chat),
 * normalisasi simpanan lama, clampCluster baru, SAVE = tersimpan di
 * localStorage dan terbaca lagi saat load ulang, DELETE = kembali ke
 * bawaan + kunci storage dihapus.
 * Bagian B (jsdom, file asli): buka editor -> pratinjau chat muncul +
 * gagang seret ada di 4 klaster; tutup lewat ✕ / Tutup / backdrop;
 * buka lagi (re-openable); drag grip chat mengubah posisi; slider Chat
 * mengubah skala; SAVE menyimpan, DELETE menghapus.
 * Bagian C (statis): id + label baru di index.html, aturan baru di
 * layout.css, penanda di layout.js.
 *
 * jsdom tidak wajib: kalau tidak ada, bagian B SKIP (exit tetap 0).
 * Jalankan: node tests/layout-chat-test.js
 *   atau: NODE_PATH=/tmp/jsdom-test/node_modules node tests/layout-chat-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const WS = path.join(__dirname, '..');
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

/* localStorage stub (pola tests/skins-test.js). */
function makeStorage(initial) {
    const data = Object.assign({}, initial || {});
    return {
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: (k) => { delete data[k]; },
        _data: data
    };
}

/* ---------------- A. Logika layout (node, tanpa DOM) ---------------- */
console.log('== A. Logika layout (node) ==');
const LAYOUT_FILE = path.join(ASSETS, 'js', 'layout.js');
function loadLayout(st) {
    global.localStorage = st;
    delete require.cache[require.resolve(LAYOUT_FILE)];
    return require(LAYOUT_FILE);
}
var st1 = makeStorage();
var L1 = loadLayout(st1);
check('layout: bawaan kosong 4 klaster (pakai CSS)', JSON.stringify(L1.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null }));
check('layout: CLUSTERS berisi stick/buttons/mic/chat', JSON.stringify(L1.CLUSTERS) === JSON.stringify(['stick', 'buttons', 'mic', 'chat']));
check('layout: simpanan lama tanpa chat tetap valid (chat null)', (() => {
    var n = L1._normalize({ stick: { x: 0.1, y: 0.7, scale: 1.2 }, buttons: { x: 0.8, y: 0.7, scale: 0.9 } });
    return n.chat === null && n.stick.scale === 1.2;
})());
check('layout: normalisasi chat valid dipertahankan', (() => {
    var n = L1._normalize({ chat: { x: 0.6, y: 0.5, scale: 1.2 } });
    return n.chat && n.chat.x === 0.6 && n.chat.y === 0.5 && n.chat.scale === 1.2;
})());
check('layout: normalisasi chat sampah dibuang + skala dijepit', (() => {
    var n = L1._normalize({ chat: { x: 2, y: -1, scale: 9 } });
    return n.chat.x === 1 && n.chat.y === 0 && n.chat.scale === 1.5;
})());
check('layout: clampCluster 6 argumen (persegi, kasus lama)', (() => {
    var c = L1._clampCluster(-50, -50, 132, 132, 800, 400);
    return c.x === 0 && c.y === L1.TOP_GUARD_PX;
})());
check('layout: clampCluster menahan tepi kanan/bawah (persegi)', (() => {
    var c = L1._clampCluster(790, 390, 132, 132, 800, 400);
    return c.x === 800 - 132 && c.y === 400 - 132;
})());
check('layout: clampCluster chat (340x320) menjaga strip atas', (() => {
    var c = L1._clampCluster(100, 10, 340, 320, 800, 400);
    return c.y === L1.TOP_GUARD_PX && c.x === 100;
})());
check('layout: clampCluster chat di layar pendek: y dijaga di strip atas (72)', (() => {
    /* vh 300, tinggi chat 320 (lebih tinggi dari ruang yang ada):
       y dijepit ke TOP_GUARD, tidak negatif / tidak keluar layar. */
    var a = L1._clampCluster(100, 72, 340, 320, 800, 300);
    var b = L1._clampCluster(100, 200, 340, 320, 800, 300);
    return a.y === 72 && b.y === 72 && a.x === 100 && b.x === 100;
})());
check('layout: set + get round-trip dengan chat + tersimpan', (() => {
    L1.set({ stick: null, buttons: null, chat: { x: 0.6, y: 0.5, scale: 1.2 } });
    var g = L1.get();
    var saved = JSON.parse(st1._data['fishFrenzy.layout.v1'] || '{}');
    return g.chat.scale === 1.2 && saved.chat && saved.chat.x === 0.6;
})());
check('layout: SAVE menyimpan + terbaca saat load ulang (tutup-buka game)', (() => {
    L1.save();
    var L2 = loadLayout(st1);
    var g = L2.get();
    return g.chat && g.chat.x === 0.6 && g.chat.scale === 1.2;
})());
check('layout: setScale chat menjepit + menyimpan', (() => {
    var s = L1.setScale('chat', 9);
    return s === 1.5 && L1.get().chat.scale === 1.5;
})());
check('layout: DELETE menghapus simpanan + kembali ke bawaan', (() => {
    L1.deleteSaved();
    return JSON.stringify(L1.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null }) &&
        !('fishFrenzy.layout.v1' in st1._data);
})());
check('layout: reset (DELETE lama) juga menghapus simpanan', (() => {
    L1.set({ stick: { x: 0.1, y: 0.7, scale: 1 }, buttons: null, chat: null });
    L1.reset();
    return JSON.stringify(L1.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null }) &&
        !('fishFrenzy.layout.v1' in st1._data);
})());
check('layout: storage rusak -> bawaan aman (4 klaster null)', (() => {
    var bad = makeStorage({ 'fishFrenzy.layout.v1': '{bukan json' });
    var L3 = loadLayout(bad);
    return JSON.stringify(L3.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null });
})());

/* ---------------- C. Cek statis ---------------- */
console.log('== C. Cek statis ==');
const INDEX = fs.readFileSync(path.join(ASSETS, 'index.html'), 'utf8');
['layoutBackdrop', 'layoutCloseXBtn', 'layoutChatSize', 'layoutChatSizeVal',
 'layoutSaveBtn', 'layoutResetBtn', 'layoutCloseBtn', 'layoutStatus',
 'layoutEditor', 'layoutStickSize', 'layoutBtnsSize'].forEach(function (id) {
    check('index.html punya #' + id, INDEX.includes('id="' + id + '"'));
});
check('index.html: tombol SAVE ada', INDEX.includes('>💾 SAVE<'));
check('index.html: tombol DELETE ada', INDEX.includes('>🗑 DELETE<'));
check('index.html: baris tombol sticky (layout-actions)', INDEX.includes('layout-actions'));
check('index.html: tombol buka editor tetap ada (menu + jeda)', (INDEX.match(/data-layout-open/g) || []).length >= 2);
check('index.html: panel chat (#mpChat) tetap ada', INDEX.includes('id="mpChat"'));
check('index.html: js/layout.js tetap dimuat', INDEX.includes('js/layout.js'));
const LAYOUT_CSS = fs.readFileSync(path.join(ASSETS, 'css', 'layout.css'), 'utf8');
check('layout.css: aturan backdrop #layoutBackdrop', LAYOUT_CSS.includes('#layoutBackdrop'));
check('layout.css: backdrop z-index 84 (di bawah panel 85)', /#layoutBackdrop\s*\{[^}]*z-index:\s*84/.test(LAYOUT_CSS));
check('layout.css: tombol ✕ .layout-x', LAYOUT_CSS.includes('.layout-x'));
check('layout.css: footer sticky .layout-actions', /\.layout-actions\s*\{[^}]*position:\s*sticky/.test(LAYOUT_CSS));
check('layout.css: chat bisa diseret saat mengedit (#mpChat.layout-draggable)', LAYOUT_CSS.includes('#mpChat.layout-draggable'));
check('layout.css: chat naik di atas backdrop saat mengedit', /body\.layout-editing #mpChat\s*\{[^}]*z-index:\s*86/.test(LAYOUT_CSS));
const LAYOUT_JS = fs.readFileSync(path.join(ASSETS, 'js', 'layout.js'), 'utf8');
check('layout.js: klaster chat terdaftar', LAYOUT_JS.includes("'chat'"));
check('layout.js: FishLayout.save ada', LAYOUT_JS.includes('FishLayout.save = function'));
check('layout.js: FishLayout.deleteSaved ada', LAYOUT_JS.includes('FishLayout.deleteSaved = function'));
check('layout.js: backdrop diikat ke closeEditor', LAYOUT_JS.includes("getElementById('layoutBackdrop')"));
check('layout.js: tombol ✕ diikat ke closeEditor', LAYOUT_JS.includes("getElementById('layoutCloseXBtn')"));
check('layout.js: pratinjau chat (showChatPreview/hideChatPreview)', LAYOUT_JS.includes('showChatPreview') && LAYOUT_JS.includes('hideChatPreview'));
check('layout.js: slider chat diikat (layoutChatSize)', LAYOUT_JS.includes("getElementById('layoutChatSize')"));

/* ---------------- D. node --check ---------------- */
console.log('== D. node --check ==');
['js/layout.js', 'js/multiplayer.js', 'game.js', 'js/skins.js'].forEach(function (f) {
    try {
        execFileSync('node', ['--check', path.join(ASSETS, f)], { stdio: 'pipe' });
        check('node --check ' + f, true);
    } catch (e) {
        check('node --check ' + f, false, String(e.message || e).slice(0, 200));
    }
});

/* ---------------- B. DOM (jsdom, file asli) ---------------- */
let JSDOM;
try {
    JSDOM = require('jsdom').JSDOM;
} catch (e) {
    console.log('SKIP bagian B: jsdom tidak terinstal (NODE_PATH=/tmp/jsdom-test/node_modules).');
    console.log('  Hasil akhir: ' + PASS + ' lolos, ' + FAIL + ' gagal.');
    process.exit(FAIL ? 1 : 0);
}

async function main() {
    console.log('== B. DOM (jsdom, file asli) ==');
    const html = fs.readFileSync(path.join(ASSETS, 'index.html'), 'utf8');
    const layoutCss = fs.readFileSync(path.join(ASSETS, 'css', 'layout.css'), 'utf8');
    const layoutJs = fs.readFileSync(path.join(ASSETS, 'js', 'layout.js'), 'utf8');

    const dom = new JSDOM(html, {
        url: 'https://appassets.androidplatform.net/index.html',
        runScripts: 'outside-only',
        pretendToBeVisual: true,
    });
    const window = dom.window;
    const doc = window.document;
    const style = doc.createElement('style');
    style.textContent = layoutCss;
    doc.head.appendChild(style);
    /* Klaster analog/tombol dibuat xbox-controller.js di aplikasi nyata;
       di test ini dibuat manual supaya editor bisa mengujinya. */
    ['xboxStick', 'xboxButtons'].forEach(function (id) {
        var d = doc.createElement('div');
        d.id = id;
        d.style.cssText = 'position:fixed;left:10px;top:200px;width:132px;height:132px;';
        doc.body.appendChild(d);
    });
    window.eval(layoutJs);
    const FL = window.FishLayout;

    function click(el) { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); }
    function mouse(el, type, x, y) {
        el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
    }

    const panel = doc.getElementById('layoutEditor');
    const backdrop = doc.getElementById('layoutBackdrop');
    const chat = doc.getElementById('mpChat');
    const openBtn = doc.querySelector('[data-layout-open]');

    check('DOM: editor + backdrop + chat awalnya hidden', panel.hidden === true && backdrop.hidden === true && chat.hidden === true);

    /* 1. Buka editor lewat tombol "Atur Layout". */
    click(openBtn);
    check('DOM: tombol Atur Layout membuka editor', panel.hidden === false && FL.editing === true);
    check('DOM: backdrop ikut tampil saat editor dibuka', backdrop.hidden === false);
    check('DOM: panel chat ditampilkan sebagai pratinjau saat editor dibuka', chat.hidden === false && FL._chatPreview === true && chat.classList.contains('layout-preview'));
    check('DOM: gagang seret ada di 4 klaster (analog, tombol, mic, chat)', ['xboxStick', 'xboxButtons', 'mpMicBtn', 'mpChat'].every(function (id) {
        var el = doc.getElementById(id);
        return el && el.querySelector('.layout-grip');
    }));

    /* 2. Tutup lewat tombol ✕ di pojok panel. */
    click(doc.getElementById('layoutCloseXBtn'));
    check('DOM: tombol ✕ menutup editor', panel.hidden === true && FL.editing === false);
    check('DOM: backdrop hilang + pratinjau chat disembunyikan lagi', backdrop.hidden === true && chat.hidden === true && FL._chatPreview === false);

    /* 3. Buka lagi (re-openable), tutup lewat tombol Tutup. */
    click(openBtn);
    check('DOM: editor bisa dibuka lagi setelah ditutup', panel.hidden === false && FL.editing === true);
    click(doc.getElementById('layoutCloseBtn'));
    check('DOM: tombol Tutup menutup editor', panel.hidden === true && FL.editing === false);

    /* 4. Buka lagi, tutup lewat ketuk backdrop. */
    click(openBtn);
    check('DOM: editor dibuka lagi (ke-3 kalinya)', panel.hidden === false);
    click(backdrop);
    check('DOM: ketuk backdrop menutup editor', panel.hidden === true && FL.editing === false);

    /* 5. Drag grip chat mengubah posisi chat + tersimpan. */
    click(openBtn);
    var grip = chat.querySelector('.layout-grip');
    mouse(grip, 'mousedown', 400, 300);
    mouse(window, 'mousemove', 450, 320);
    mouse(window, 'mouseup', 450, 320);
    var g = FL.get();
    check('DOM: seret grip chat mengubah posisi chat', g.chat !== null && typeof g.chat.x === 'number' && g.chat.x > 0, g.chat);
    check('DOM: posisi chat tersimpan di localStorage', (() => {
        try {
            var saved = JSON.parse(window.localStorage.getItem('fishFrenzy.layout.v1') || '{}');
            return !!(saved.chat && typeof saved.chat.x === 'number');
        } catch (e) { return false; }
    })());

    /* 6. Slider Chat mengubah skala panel chat. */
    var slider = doc.getElementById('layoutChatSize');
    slider.value = '130';
    slider.dispatchEvent(new window.Event('input', { bubbles: true }));
    check('DOM: slider Chat mengubah skala chat jadi 1.3', FL.get().chat.scale === 1.3);
    check('DOM: panel chat memakai transform scale(1.3)', (chat.style.transform || '').indexOf('scale(1.3)') !== -1, chat.style.transform);

    /* 7. SAVE menyimpan; DELETE menghapus + kembali ke bawaan. */
    click(doc.getElementById('layoutSaveBtn'));
    check('DOM: SAVE menulis status tersimpan', (doc.getElementById('layoutStatus').textContent || '').indexOf('tersimpan') !== -1,
        doc.getElementById('layoutStatus').textContent);
    check('DOM: SAVE: storage berisi layout chat', (() => {
        try { return !!JSON.parse(window.localStorage.getItem('fishFrenzy.layout.v1') || '{}').chat; }
        catch (e) { return false; }
    })());
    click(doc.getElementById('layoutResetBtn'));
    check('DOM: DELETE mengembalikan layout bawaan', JSON.stringify(FL.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null }));
    check('DOM: DELETE menghapus kunci storage', window.localStorage.getItem('fishFrenzy.layout.v1') === null);
    check('DOM: DELETE mengembalikan posisi chat ke CSS (inline style dibersihkan)', chat.style.left === '' && chat.style.transform === '');

    /* 8. Chat yang memang sedang terbuka tidak ikut disembunyikan
       saat editor ditutup. */
    click(doc.getElementById('layoutCloseBtn'));
    chat.hidden = false; /* simulasi: chat dibuka pemain (di mabar) */
    click(openBtn);
    check('DOM: chat yang sedang terbuka bukan pratinjau', FL._chatPreview === false);
    click(doc.getElementById('layoutCloseBtn'));
    check('DOM: tutup editor tidak menyembunyikan chat yang sedang terbuka', chat.hidden === false);

    console.log('  Hasil akhir: ' + PASS + ' lolos, ' + FAIL + ' gagal.');
    process.exit(FAIL ? 1 : 0);
}

main().catch(function (e) {
    console.log('ERROR test DOM: ' + (e && e.stack || e));
    process.exit(1);
});
