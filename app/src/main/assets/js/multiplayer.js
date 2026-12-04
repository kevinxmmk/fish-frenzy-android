/* =====================================================================
   Fish Frenzy — Multiplayer P2P (Mabar)
   ---------------------------------------------------------------------
   Mabar 1 room maks 8 orang, tiap player punya nama + title.

   Cara kerja (tanpa server sendiri):
   - Signaling gratis: PeerJS cloud (0.peerjs.com). Library PeerJS sudah
     di-vendor lokal (js/peerjs.min.js), jadi yang butuh internet hanya
     signaling + koneksi antar HP, bukan file gamenya.
   - Topologi: mesh penuh (setiap player terhubung ke semua player lain).
     Host = pembuat room, dia yang jadi wasit: dia yang men-simulasikan
     Ikan Emas (mangsa bersama), dan dia yang memutuskan siapa yang
     berhasil memakannya kalau dua player berebut mangsa yang sama.
   - Sinkronisasi: posisi ikan tiap player 10x/detik (state, koordinat
     dunia absolut — semua player mulai dari titik yang sama), Ikan Emas
     dari host 5x/detik (snapshot). Papan skor live diurutkan dari ukuran
     ikan (r) tiap player.
   - Menang: yang pertama mencapai stage Sea King. Mati dimakan: ikanmu
     jadi 💀 di layar teman, teman tetap lanjut; Play Again = respawn.
   - Kalau offline / PeerJS tidak bisa dihubungi: lobby menampilkan
     pesan jelas, dan mode single-player tetap jalan seperti biasa.
   - PERBAIKAN 2026-12-04 (signaling): "Buat Room" gagal total di APK
     karena AndroidManifest.xml TIDAK punya izin INTERNET — aplikasi
     Android tanpa izin itu tidak boleh membuka socket apa pun, jadi
     WebSocket wss://0.peerjs.com:443 tidak pernah terhubung dan
     'open' tidak pernah fire (timeout 8 detik). Server PeerJS-nya
     sendiri hidup (terverifikasi HTTP 200). Perbaikan: tambah
     <uses-permission android:name="android.permission.INTERNET" /> di
     manifest, plus di file ini: cek offline dulu (navigator.onLine),
     opsi PeerJS eksplisit, timeout 12 detik, dan error handler
     membersihkan timer supaya pesan spesifik tidak ditimpa pesan
     timeout. Retry bisa lewat tombol Buat Room / Gabung tanpa reload.
   - Live chat: pesan teks antar pemain lewat jalur data channel yang
     SAMA (tipe pesan 'chat', broadcast mesh, maks 100 karakter,
     jeda 1 detik anti-spam). Chat hanya ada di mode mabar.
   - Mystery Box (sim/mystery.js): host jadi wasit box (seperti Ikan
     Emas) — host spawn box + siarkan daftarnya ('mbox'), klaim ambil
     box diputuskan host ('mbox-take' → 'mbox-gone' / 'mbox-deny',
     siapa cepat dia dapat). Ledakan senjata disiarkan ('blast'), tiap
     HP menerapkan stun ke dunianya sendiri; pemain tidak pernah
     ke-stun ledakannya sendiri. State 10 Hz juga membawa flag stun,
     supaya ikan teman yang ke-stun tampil bintangnya.
     File ini TIDAK mengubah file game lain (game.js, sim/, render/,
     xbox-controller.js): semua hook lewat DOM + variabel global game
     yang sudah ada, dan semua dijaga FishMP.active === true.

   Catatan adaptasi dari Fish Frenzy (beda dari Feeding Frenzy):
   - Dunia game ini tak berbatas (infinite sea) dan kamera mengikuti
     ikanmu; NPC/makanan/plankton tetap di-simulasikan lokal tiap HP
     (bukan dishare) — yang dishare adalah posisi ikan tiap player dan
     Ikan Emas dari host. Jadi mabar di sini = berenang bareng di laut
     yang sama, balapan tumbuh paling besar.
   - Game ini tidak punya kolom nama dan tidak punya angka skor: nama
     diisi di lobby, "skor" di papan peringkat adalah ukuran ikan
     (sizeText + nama stage).
   - startGame() ada di dalam IIFE game.js (tidak bisa dipanggil dari
     luar), jadi game dimulai dengan cara meng-klik tombol difficulty
     di menu — persis seperti yang dilakukan pemain.
   ===================================================================== */

(function (root) {
'use strict';

/* ---------------- Konstanta ---------------- */
var MAX_PLAYERS = 8;
var STATE_MS = 100;      /* kirim posisi sendiri 10x/detik */
var PREY_MS = 200;       /* host siarkan Ikan Emas 5x/detik */
var CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; /* tanpa I, O, 0, 1 */
var PEER_PREFIX = 'ff-fish-';
var SLOT_COLORS = ['#ffd54f', '#4fc3f7', '#66bb6a', '#ba68c8',
                   '#ff8a65', '#80deea', '#f48fb1', '#a5d6a7'];
var WIN_STAGE = 4;       /* Sea King (STAGES[4]) */
var GOLD_PREY_COUNT = 3; /* Ikan Emas yang dijaga host */
var GOLD_PREY_R = 36;
var GOLD_MEAL_AREA = 1200; /* pertumbuhan (r^2) untuk yang memakan Ikan Emas */
var GOLD_PREY_SPEED = 45;  /* world unit/detik */
/* Batas tunggu signaling: 12 detik. Jaringan HP (4G lemah) butuh waktu
   untuk TLS + WebSocket handshake ke 0.peerjs.com; 8 detik terlalu
   mepet di sinyal lemah. Kasus offline murni tidak perlu menunggu
   selama ini lagi — startPeer() mengecek navigator.onLine dulu. */
var SIGNAL_TIMEOUT_MS = 12000;
var CHAT_MAX_LEN = 100;    /* maks karakter per pesan chat */
var CHAT_MIN_MS = 1000;    /* jeda minimal antar pesan (anti-spam) */
var CHAT_MAX_LOG = 50;     /* pesan yang disimpan di log chat */
/* Minimap mabar: peta kecil di pojok layar saat main. Dunia game tak
   berbatas di sumbu x, jadi minimap menunjukkan posisi RELATIF: pemain
   sendiri di tengah, teman + Ikan Emas digambar dari selisih posisi
   terhadap pemain (jendela ±MINIMAP_X_RANGE unit dunia); sumbu y
   memakai kolom air yang tetap (permukaan SURFACE_Y .. dasar FLOOR_Y).
   Teman di luar jangkauan dijepit ke tepi supaya arahnya tetap
   kelihatan. */
var MINIMAP_X_RANGE = 1600; /* unit dunia ke kiri/kanan pemain */
var MINIMAP_W = 150, MINIMAP_H = 110;
var MBOX_RESYNC_MS = 5000; /* host siarkan ulang daftar box tiap 5 detik */
var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';

/* Title yang bisa dipilih tiap player (disimpan di localStorage). */
var TITLES = [
    'Pemula',
    'Pemburu Ikan',
    'Si Cepat',
    'Kapten Laut',
    'Raja Laut',
    'Hiu Ganas',
    'Pemburu Harta',
    'Legenda Samudra'
];

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function rand4() { return Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0'); }
function genCode() {
    var s = '';
    for (var i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    return s;
}
function cleanName(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 12);
}
function hostIdFor(code) { return (PEER_PREFIX + code + '-host').toLowerCase(); }
function myPeerId(code) { return (PEER_PREFIX + code + '-' + rand4()).toLowerCase(); }
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}
/* Skin yang sedang dipakai (dari FishSkins; 'classic' kalau file skin
   belum termuat). Dipakai di state 10 Hz + hello/join supaya ikan
   remote tampil dengan skin masing-masing. */
function mpSkin() {
    try { return (typeof FishSkins !== 'undefined' && FishSkins.currentSkinId) ? FishSkins.currentSkinId() : 'classic'; }
    catch (e) { return 'classic'; }
}
function mpSkinName(id) {
    try { return (typeof FishSkins !== 'undefined' && FishSkins.skinName) ? FishSkins.skinName(id) : ''; }
    catch (e) { return ''; }
}

/* ---------------- State ---------------- */
var FishMP = {
    active: false,          /* true kalau sedang di room (lobby / main) */
    isHost: false,
    state: 'off',           /* off | lobby | playing | ended */
    peer: null,
    myId: null,
    roomCode: null,
    hostId: null,
    me: { id: null, name: '', title: 'Pemula', slot: 0, skin: 'classic' },
    peers: {},              /* id -> {id,name,title,slot,conn,lastState,rx,ry,rheading} */
    conns: {},              /* id -> DataConnection */
    prey: {},               /* id -> {id,x,y,r,heading,tx,ty} (Ikan Emas, dari host) */
    preySeq: 0,
    preyHistory: {},        /* id -> data Ikan Emas terakhir (buat eat-deny) */
    pendingEats: {},        /* preyId -> true (makan optimis, nunggu host) */
    diff: 'medium',
    gameOverSent: false,
    winSent: false,
    endShown: false,
    winner: null,
    _peerOpenTimer: null,
    _lastStatus: '',         /* pesan mpStatus terakhir (buat test) */
    _stateTimer: null,
    _preyTimer: null,
    _rafId: null,
    _lastStateSent: 0,
    _PeerClass: null,       /* diisi harness (FakePeer); browser pakai global Peer */
    game: null,             /* game adapter (browser default / fake di harness) */
    chat: [],               /* log pesan chat {id,name,title,slot,text,ts,self} */
    _chatUnread: 0,         /* pesan belum dibaca saat panel chat tertutup */
    _chatOpen: false,       /* panel chat sedang terbuka */
    _lastChatSent: 0,       /* Date.now() pesan terakhir yang dikirim */
    _chatFocused: false,    /* input chat sedang fokus (keyboard HP terbuka) */
    minimapOn: true,        /* minimap mabar tampil (bisa di on/off) */
    mboxDirty: false,       /* host: daftar Mystery Box berubah, harus disiarkan */
    _mboxLastSent: 0        /* Date.now() snapshot box terakhir */
};
root.FishMP = FishMP;

/* ---------------- Game adapter ----------------
   Satu-satunya tempat yang menyentuh global game. Adapter browser
   membaca variabel global game (player, gameState, ...) dengan guard
   typeof — file ini tidak pernah mengasumsikan game sudah termuat.
   Harness mengganti FishMP.game dengan adapter palsu. */
function browserGameAdapter() {
    /* Pola yang sama seperti xbox-controller.js: variabel global game
       (player, gameState, ...) adalah `let` top-level di script klasik,
       jadi terlihat sebagai identifier bebas dari script yang dimuat
       setelahnya; guard typeof mencegah crash kalau game belum termuat
       atau file ini dites di luar browser. */
    function readPlayer() {
        try { return (typeof player === 'undefined') ? null : player; }
        catch (e) { return null; }
    }
    function readGameState() {
        try { return (typeof gameState === 'undefined') ? null : gameState; }
        catch (e) { return null; }
    }
    return {
        getState: function () {
            var p = readPlayer();
            if (!p) return null;
            var gs = readGameState();
            var stage = 0;
            try { stage = stageIndexForR(p.r); } catch (e) { /* abaikan */ }
            return {
                x: p.x, y: p.y, heading: p.heading, r: p.r, stage: stage,
                alive: !!p.alive && gs === 'playing',
                stun: !!(p.stunTimer && p.stunTimer > 0),
                paused: gs === 'paused',
                boosting: !!p.boosting,
                wag: p.wagPhase || 0,
                gameState: gs
            };
        },
        applyGrowth: function (area) {
            try {
                if (typeof queueGrowth === 'function') { queueGrowth(area); return true; }
            } catch (e) { /* abaikan */ }
            var p = readPlayer();
            if (p) {
                try {
                    var maxR = (typeof MAX_R !== 'undefined') ? MAX_R : 500;
                    p.r = Math.min(maxR, Math.sqrt(Math.max(0, p.r * p.r + area)));
                    return true;
                } catch (e) { /* abaikan */ }
            }
            return false;
        },
        burst: function (x, y, color, n, spread) {
            try { if (typeof burst === 'function') burst(x, y, color, n, spread); } catch (e) { /* abaikan */ }
        },
        banner: function (text) {
            try { if (typeof showBanner === 'function') showBanner(text); } catch (e) { /* abaikan */ }
        },
        mouth: function () {
            var p = readPlayer();
            if (!p) return null;
            try {
                if (typeof mouthCircle === 'function') return mouthCircle(p.x, p.y, p.r, p.heading);
            } catch (e) { /* abaikan */ }
            return { x: p.x + Math.cos(p.heading) * p.r * 0.7, y: p.y + Math.sin(p.heading) * p.r * 0.7, r: p.r * 0.3 };
        },
        start: function (diff) {
            if (!HAS_DOM) return false;
            var btn = document.querySelector('#menu .btn[data-difficulty="' + diff + '"]');
            if (!btn) return false;
            btn.click();
            return true;
        },
        screenPos: function (wx, wy) {
            try {
                if (typeof worldToScreen === 'function') return worldToScreen(wx, wy);
            } catch (e) { /* abaikan */ }
            return null;
        },
        sizeText: function (r) {
            try { if (typeof sizeText === 'function') return sizeText(r); } catch (e) { /* abaikan */ }
            return Math.round(r) + ' r';
        },
        stageName: function (r) {
            try {
                var si = stageIndexForR(r);
                if (typeof STAGES !== 'undefined' && STAGES[si]) return STAGES[si].name;
            } catch (e) { /* abaikan */ }
            return '';
        }
    };
}
FishMP.game = browserGameAdapter();

/* ---------------- Util DOM ---------------- */
function $(id) { return HAS_DOM ? document.getElementById(id) : null; }
function mpStatus(text) {
    FishMP._lastStatus = text; /* pesan terakhir, buat test + debugging */
    var el = $('mpStatus');
    if (el) el.textContent = text;
}
function mpShow(el, show) {
    if (!el) return;
    /* BUG (lobby tidak pernah kebuka di APK, build #3): elemen lobby /
       papan / layar akhir memakai atribut `hidden` di index.html, dan
       mp.css menegaskan `#mpLobby[hidden]{display:none}` (dst). Versi
       lama hanya mengeset `el.style.display`: mengeset inline display
       ke '' TIDAK membuka elemen itu — deklarasi inline yang kosong
       tidak mengalahkan aturan `[hidden]`, jadi lobby tetap
       `display:none` meski openLobby() sudah jalan sempurna (state
       'lobby', status terisi). Perbaikan: toggle juga atribut
       `hidden`-nya. style.display tetap dipakai untuk elemen yang
       disembunyikan via inline style saja (#mpRoomInfo). */
    el.hidden = !show;
    el.style.display = show ? '' : 'none';
}
function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

/* ---------------- Lobby ---------------- */
function fillTitleSelect() {
    var sel = $('mpTitle');
    if (!sel) return;
    var saved = load('fishFrenzy.mpTitle');
    sel.innerHTML = '';
    TITLES.forEach(function (t) {
        var o = document.createElement('option');
        o.value = t; o.textContent = t;
        sel.appendChild(o);
    });
    if (saved && TITLES.indexOf(saved) !== -1) sel.value = saved;
    FishMP.me.title = sel.value || 'Pemula';
    sel.addEventListener('change', function () {
        FishMP.me.title = sel.value;
        store('fishFrenzy.mpTitle', sel.value);
        renderSlots();
        broadcast({ t: 'hello', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title, slot: FishMP.me.slot });
    });
}

function renderSlots() {
    var box = $('mpSlots');
    if (!box) return;
    var all = [{ id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title, slot: FishMP.me.slot, skin: FishMP.me.skin, self: true }];
    Object.keys(FishMP.peers).forEach(function (id) {
        var p = FishMP.peers[id];
        all.push({ id: id, name: p.name, title: p.title, slot: p.slot, skin: p.skin });
    });
    all.sort(function (a, b) { return a.slot - b.slot; });
    var html = '';
    for (var s = 0; s < MAX_PLAYERS; s++) {
        var found = null;
        for (var i = 0; i < all.length; i++) if (all[i].slot === s) found = all[i];
        if (found) {
            html += '<div class="mp-slot mp-slot-full">' +
                '<span class="mp-slot-num">' + (s + 1) + '</span>' +
                '<span class="mp-slot-name">' + escapeHtml(found.name) + (found.self ? ' (kamu)' : '') + (s === 0 ? ' 👑' : '') + '</span>' +
                '<span class="mp-slot-title">' + escapeHtml(found.title) + '</span>' +
                (mpSkinName(found.skin) ? '<span class="mp-slot-skin">🎨 ' + escapeHtml(mpSkinName(found.skin)) + '</span>' : '') + '</div>';
        } else {
            html += '<div class="mp-slot mp-slot-empty"><span class="mp-slot-num">' + (s + 1) + '</span>' +
                '<span class="mp-slot-name">— kosong —</span></div>';
        }
    }
    box.innerHTML = html;
    var startBtn = $('mpStartBtn');
    if (startBtn) {
        startBtn.disabled = !FishMP.isHost;
        startBtn.textContent = FishMP.isHost ? '▶ Mulai Game (Host)' : '▶ Menunggu host memulai…';
    }
}

function renderBoard() {
    var list = $('mpBoardList');
    if (!list) return;
    var rows = buildBoard();
    list.innerHTML = rows.map(function (r, i) {
        return '<div class="mp-board-row">' + (i + 1) + '. ' + escapeHtml(r.name) +
            ' <span class="mp-board-title">' + escapeHtml(r.title) + '</span> — ' + escapeHtml(r.sizeText) +
            ' · ' + escapeHtml(r.stageName) + (r.skinName ? ' · 🎨 ' + escapeHtml(r.skinName) : '') + (r.alive ? '' : ' 💀') + (r.paused ? ' ⏸' : '') +
            (r.self ? ' (kamu)' : '') + '</div>';
    }).join('');
    mpShow($('mpBoard'), FishMP.state === 'playing');
}

function buildBoard() {
    var rows = [];
    var mine = FishMP.game.getState();
    rows.push({ name: FishMP.me.name, title: FishMP.me.title, skinName: mpSkinName(FishMP.me.skin),
        r: mine ? mine.r : 15, sizeText: mine ? FishMP.game.sizeText(mine.r) : '—',
        stageName: mine ? FishMP.game.stageName(mine.r) : '',
        alive: mine ? mine.alive : true, paused: mine ? mine.paused : false, self: true });
    Object.keys(FishMP.peers).forEach(function (id) {
        var p = FishMP.peers[id];
        var st = p.lastState;
        rows.push({ name: p.name, title: p.title, skinName: mpSkinName(st && st.skin ? st.skin : p.skin), r: st ? st.r : 15,
            sizeText: st ? FishMP.game.sizeText(st.r) : '—',
            stageName: st ? FishMP.game.stageName(st.r) : '',
            alive: st ? st.alive : true, paused: st ? !!st.paused : false });
    });
    rows.sort(function (a, b) { return b.r - a.r; });
    return rows;
}

/* ---------------- PeerJS: koneksi ---------------- */
function peerClass() {
    if (FishMP._PeerClass) return FishMP._PeerClass;
    if (typeof Peer !== 'undefined') return Peer;
    return null;
}

function openLobby() {
    /* Hook test saja: hitung berapa kali openLobby jalan (buat test
       dedup tap touchend+click). */
    FishMP._openLobbyCalls = (FishMP._openLobbyCalls || 0) + 1;
    try {
        var nameInput = $('mpName');
        var name = cleanName(nameInput ? nameInput.value : FishMP.me.name);
        if (!name) {
            /* Jangan diam: sebelumnya pesan ini ditulis ke #mpStatus di
               dalam lobby yang masih tersembunyi, jadi pemain tidak
               melihat apa-apa. Tampilkan lewat banner game yang selalu
               kelihatan + fokuskan kolom nama. */
            mpStatus('Isi dulu namamu di kolom atas.');
            try { FishMP.game.banner('Isi dulu namamu di kolom atas.'); } catch (e) { /* abaikan */ }
            if (nameInput && nameInput.focus) { try { nameInput.focus(); } catch (e) { /* abaikan */ } }
            return;
        }
        store('fishFrenzy.mpName', name);
        FishMP.me.name = name;
        FishMP.me.title = ($('mpTitle') && $('mpTitle').value) || FishMP.me.title;
        FishMP.me.skin = mpSkin();
        mpShow($('mpLobby'), true);
        var myNameEl = $('mpMyName');
        if (myNameEl) myNameEl.textContent = name;
        FishMP.active = true;
        FishMP.state = 'lobby';
        renderSlots();
        mpStatus('Pilih Buat Room atau Gabung dengan kode room temanmu.');
    } catch (err) {
        /* Jangan silent fail: kalau ada yang throw sebelum lobby tampil,
           beri tahu pemain di layar (banner + status). */
        var msg = 'Mabar gagal dibuka' + (err && err.message ? ': ' + err.message : '') + '.';
        try { mpStatus('❌ ' + msg); } catch (e) { /* abaikan */ }
        try { FishMP.game.banner('❌ ' + msg); } catch (e) { /* abaikan */ }
    }
}

function createRoom() {
    if (!peerClass()) { mpStatus('❌ PeerJS tidak termuat — mabar butuh internet sekali untuk signaling. Coba lagi saat online, atau main sendiri.'); return; }
    startPeer(genCode(), true);
}

function joinRoom(code) {
    if (!peerClass()) { mpStatus('❌ PeerJS tidak termuat — mabar butuh internet sekali untuk signaling. Coba lagi saat online, atau main sendiri.'); return; }
    code = String(code == null ? ($('mpRoomCode') ? $('mpRoomCode').value : '') : code)
        .toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) { mpStatus('Kode room harus 6 huruf/angka. Minta kode dari host.'); return; }
    startPeer(code, false);
}

function isOffline() {
    /* navigator.onLine di WebView mencerminkan ada/tidaknya koneksi
       jaringan HP. Kalau false, jangan buang 12 detik menunggu signaling
       yang pasti tidak akan menjawab — beri tahu langsung. */
    try { return typeof navigator !== 'undefined' && navigator.onLine === false; }
    catch (e) { return false; }
}

function clearPeerOpenTimer() {
    if (FishMP._peerOpenTimer) { clearTimeout(FishMP._peerOpenTimer); FishMP._peerOpenTimer = null; }
}

function startPeer(code, asHost) {
    /* Cek offline DULU: kalau HP tidak ada internet sama sekali, PeerJS
       tidak akan pernah 'open' — langsung beri pesan yang tepat tanpa
       menunggu timeout. */
    if (isOffline()) {
        mpStatus('❌ HP sedang offline — tidak ada internet. Nyalakan data/Wi-Fi, lalu pencet Buat Room lagi. Atau main sendiri.');
        return;
    }
    if (FishMP.peer) { try { FishMP.peer.destroy(); } catch (e) { /* abaikan */ } }
    clearPeerOpenTimer();
    FishMP.roomCode = code;
    FishMP.isHost = asHost;
    FishMP.hostId = hostIdFor(code);
    FishMP.myId = asHost ? FishMP.hostId : myPeerId(code);
    FishMP.me.id = FishMP.myId;
    FishMP.me.slot = 0;
    FishMP.peers = {};
    FishMP.conns = {};
    FishMP.prey = {};
    /* Di browser openLobby() sudah menyetel ini lebih dulu; disetel juga
       di sini supaya API room tetap benar kalau dipanggil langsung. */
    FishMP.active = true;
    FishMP.state = 'lobby';
    mpStatus(asHost ? 'Membuat room ' + code + '…' : 'Mencari room ' + code + '…');
    var PC = peerClass();
    /* Opsi signaling ditulis eksplisit (bukan mengandalkan default
       library): wss://0.peerjs.com:443, path '/', key 'peerjs'. Ini
       koneksi terenkripsi, jadi tetap jalan meski aplikasi menyetel
       usesCleartextTraffic=false. Server ini terverifikasi hidup
       (HTTP 200 dari jaringan lain); kalau dari APK tetap tidak
       menjawab, penyebabnya hampir pasti izin INTERNET aplikasi
       (AndroidManifest.xml) — bukan servernya. */
    var peer = new PC(FishMP.myId, {
        debug: 0,
        host: '0.peerjs.com',
        port: 443,
        path: '/',
        secure: true,
        key: 'peerjs',
        config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }
    });
    FishMP.peer = peer;

    /* Kalau signaling tidak menjawab (offline / sinyal lemah), jangan
       gantung di "Membuat room…" selamanya — beri pesan jelas. */
    var opened = false;
    FishMP._peerOpenTimer = setTimeout(function () {
        if (!opened && FishMP.peer === peer) {
            try { peer.destroy(); } catch (e) { /* abaikan */ }
            FishMP.peer = null;
            /* Pesan dibedakan: offline (cek cepat) vs server diam.
               Keduanya bisa dicoba ulang TANPA reload — tombol Buat
               Room / Gabung di lobby masih aktif. */
            if (isOffline()) mpStatus('❌ HP sedang offline — tidak ada internet. Nyalakan data/Wi-Fi, lalu pencet Buat Room lagi. Atau main sendiri.');
            else mpStatus('❌ Server signaling tidak menjawab dalam 12 detik (sinyal lemah / server PeerJS sibuk). Pencet Buat Room lagi untuk coba lagi, atau main sendiri.');
        }
    }, SIGNAL_TIMEOUT_MS);

    peer.on('open', function (id) {
        if (FishMP.peer !== peer) return; /* peer sudah diganti/dihancurkan */
        opened = true;
        clearPeerOpenTimer();
        if (asHost) {
            mpStatus('Room ' + code + ' jadi! Kasih kode ini ke temanmu, lalu pencet Mulai Game.');
            mpShow($('mpRoomInfo'), true);
            var codeEl = $('mpRoomCodeText');
            if (codeEl) codeEl.textContent = code;
            renderSlots();
        } else {
            mpStatus('Ketemu sinyal… menghubungi host room ' + code + '…');
            connectTo(FishMP.hostId, true);
        }
    });
    peer.on('connection', function (conn) { wireConn(conn, false); });
    peer.on('error', function (err) {
        /* BUG (pesan error ketimpa): handler ini sebelumnya TIDAK
           membersihkan _peerOpenTimer. Kalau PeerJS error sebelum
           'open', pesan spesifik di bawah ini tampil — lalu timer
           8 detik tetap jalan dan menimpanya dengan pesan timeout
           generik. Makanya di HP user yang kelihatan selalu pesan
           timeout, bukan penyebab aslinya.
           Urutan dijaga: cek peer usang DULU, baru bersihkan timer —
           kalau dibalik, error telat dari peer yang sudah dihancurkan
           bisa mematikan timer peer BARU hasil retry. */
        if (FishMP.peer !== peer) return; /* event telat dari peer usang */
        clearPeerOpenTimer();
        var type = (err && err.type) || '';
        /* Kegagalan di level signaling: peer ini sudah tidak bisa
           dipakai — hancurkan supaya timer/retry tidak salah sangka. */
        var fatalSignal = (type === 'network' || type === 'server-error' ||
            type === 'socket-error' || type === 'socket-closed' ||
            type === 'unavailable-id');
        if (fatalSignal) { try { peer.destroy(); } catch (e) { /* abaikan */ } FishMP.peer = null; }
        if (type === 'unavailable-id') mpStatus('❌ Kode room sudah dipakai orang lain. Buat room dengan kode lain, atau gabung ke room itu.');
        else if (type === 'peer-unavailable') mpStatus('❌ Room tidak ditemukan — cek lagi kodenya, pastikan host sudah buat room. Pencet Gabung lagi untuk coba lagi.');
        else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed')
            mpStatus(isOffline()
                ? '❌ HP sedang offline — tidak ada internet. Nyalakan data/Wi-Fi, lalu pencet Buat Room lagi. Atau main sendiri.'
                : '❌ Tidak bisa ke server signaling (internet ada tapi server tidak terjangkau dari aplikasi ini). Pencet Buat Room lagi untuk coba lagi, atau main sendiri.');
        else mpStatus('❌ Gagal koneksi (' + type + '). Pencet Buat Room lagi untuk coba lagi, atau main sendiri.');
    });
}

function connectTo(peerId, isHostConn) {
    if (!FishMP.peer || FishMP.conns[peerId]) return;
    var conn = FishMP.peer.connect(peerId, {
        reliable: true,
        metadata: { name: FishMP.me.name, title: FishMP.me.title }
    });
    conn._fishOutgoing = true;
    conn._fishIsHost = !!isHostConn;
    wireConn(conn, true);
}

/* Satu koneksi per pasangan player: kalau dua arah kebuka bersamaan,
   yang dipertahankan hanya satu — yang id-nya lebih kecil yang menelepon. */
function wireConn(conn, outgoing) {
    conn.on('open', function () {
        var pid = conn.peer;
        var existing = FishMP.conns[pid];
        if (existing && existing !== conn && existing.open) {
            if (outgoing && FishMP.myId > pid) { try { conn.close(); } catch (e) {} return; }
            if (!outgoing && FishMP.myId < pid) { try { conn.close(); } catch (e) {} return; }
            try { existing.close(); } catch (e) {}
        }
        FishMP.conns[pid] = conn;
        if (outgoing && pid === FishMP.hostId) {
            sendTo(conn, { t: 'join', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title, skin: mpSkin() });
        } else if (!outgoing) {
            sendTo(conn, { t: 'hello', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title, slot: FishMP.me.slot, skin: mpSkin() });
        }
    });
    conn.on('data', function (msg) { handleMessage(conn.peer, msg); });
    conn.on('close', function () { handlePeerGone(conn.peer); });
    conn.on('error', function () { handlePeerGone(conn.peer); });
}

function sendTo(conn, msg) {
    try { if (conn && conn.open) conn.send(msg); } catch (e) { /* abaikan */ }
}
function broadcast(msg, exceptId) {
    Object.keys(FishMP.conns).forEach(function (id) {
        if (id !== exceptId) sendTo(FishMP.conns[id], msg);
    });
}
function sendToHost(msg) {
    if (FishMP.isHost) return;
    sendTo(FishMP.conns[FishMP.hostId], msg);
}

/* ---------------- Pesan masuk ---------------- */
function handleMessage(fromId, msg) {
    if (!msg || typeof msg.t !== 'string') return;
    switch (msg.t) {
        case 'join': onJoin(fromId, msg); break;
        case 'welcome': onWelcome(msg); break;
        case 'reject': mpStatus('❌ ' + (msg.reason === 'full' ? 'Room sudah penuh (8 orang).' : msg.reason === 'started' ? 'Game di room ini sudah mulai.' : 'Tidak bisa gabung.')); break;
        case 'hello': onHello(fromId, msg); break;
        case 'roster': onRoster(msg); break;
        case 'state': onState(fromId, msg); break;
        case 'prey': onPreySnapshot(msg); break;
        case 'prey-gone': onPreyGone(msg); break;
        case 'eat': onEatClaim(fromId, msg); break;
        case 'eat-ok': onEatOk(msg); break;
        case 'eat-deny': onEatDeny(msg); break;
        case 'start': onStart(msg); break;
        case 'win-claim': onWinClaim(fromId, msg); break;
        case 'win': onWin(msg); break;
        case 'end': showMpEnd(msg.winner, msg.board); break;
        case 'new-host': onNewHost(msg); break;
        case 'bye': handlePeerGone(fromId); break;
        case 'chat': onChat(fromId, msg); break;
        case 'mbox': onMboxSnapshot(msg); break;
        case 'mbox-take': onMboxTake(fromId, msg); break;
        case 'mbox-gone': onMboxGone(msg); break;
        case 'mbox-deny': onMboxDeny(msg); break;
        case 'blast': onBlast(msg); break;
    }
}

function onJoin(fromId, msg) {
    if (!FishMP.isHost) return;
    if (FishMP.state === 'playing' || FishMP.state === 'ended') {
        sendTo(FishMP.conns[fromId], { t: 'reject', reason: 'started' });
        return;
    }
    var used = Object.keys(FishMP.peers).length + 1; /* + host sendiri */
    if (used >= MAX_PLAYERS) {
        sendTo(FishMP.conns[fromId], { t: 'reject', reason: 'full' });
        return;
    }
    var slot = 0;
    var taken = {};
    taken[FishMP.me.slot] = true; /* slot host sendiri sudah terisi */
    Object.keys(FishMP.peers).forEach(function (id) { taken[FishMP.peers[id].slot] = true; });
    while (taken[slot]) slot++;
    var p = { id: fromId, name: cleanName(msg.name) || 'Pemain', title: msg.title || 'Pemula',
        skin: msg.skin || 'classic',
        slot: slot, conn: FishMP.conns[fromId] };
    FishMP.peers[fromId] = p;
    var peersList = rosterList();
    sendTo(FishMP.conns[fromId], { t: 'welcome', you: { id: fromId, slot: slot }, peers: peersList, hostId: FishMP.hostId });
    /* Mystery Box: kirim daftar box yang sedang hidup ke pemain baru. */
    sendTo(FishMP.conns[fromId], { t: 'mbox', list: mboxListForNet() });
    broadcast({ t: 'roster', peers: peersList });
    renderSlots();
    mpStatus(peersList.length + ' / ' + MAX_PLAYERS + ' pemain di room. Pencet Mulai Game kalau sudah siap.');
}

function rosterList() {
    var list = [{ id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title, slot: FishMP.me.slot, skin: FishMP.me.skin }];
    Object.keys(FishMP.peers).forEach(function (id) {
        var p = FishMP.peers[id];
        list.push({ id: id, name: p.name, title: p.title, slot: p.slot, skin: p.skin });
    });
    return list;
}

function onWelcome(msg) {
    FishMP.me.slot = msg.you.slot;
    (msg.peers || []).forEach(function (p) {
        if (p.id === FishMP.myId) return;
        upsertPeer(p);
        if (p.id !== FishMP.hostId) connectTo(p.id, false);
    });
    mpShow($('mpRoomInfo'), true);
    var codeEl = $('mpRoomCodeText');
    if (codeEl) codeEl.textContent = FishMP.roomCode;
    renderSlots();
    mpStatus('Masuk room! Menunggu host memulai game…');
}

function onRoster(msg) {
    var seen = {};
    (msg.peers || []).forEach(function (p) {
        if (p.id === FishMP.myId) return;
        seen[p.id] = true;
        upsertPeer(p);
    });
    Object.keys(FishMP.peers).forEach(function (id) {
        if (!seen[id] && id !== FishMP.hostId) handlePeerGone(id);
    });
    renderSlots();
}

function upsertPeer(p) {
    var ex = FishMP.peers[p.id];
    if (ex) { ex.name = p.name; ex.title = p.title; ex.slot = p.slot; if (p.skin) ex.skin = p.skin; return ex; }
    var np = { id: p.id, name: cleanName(p.name) || 'Pemain', title: p.title || 'Pemula',
        skin: p.skin || 'classic',
        slot: (typeof p.slot === 'number' ? p.slot : 0),
        conn: FishMP.conns[p.id] || null, lastState: null, rx: null, ry: null, rheading: 0 };
    FishMP.peers[p.id] = np;
    return np;
}

function onHello(fromId, msg) {
    /* Host hanya kenal player yang sudah diterima lewat onJoin: kalau
       `hello` balasan dari joiner yang (belum / tidak) diterima langsung
       dibuatkan entri peer, player ke-9 yang ditolak karena room penuh
       tetap muncul di daftar (dengan slot 0 yang salah). */
    if (FishMP.isHost && !FishMP.peers[fromId]) return;
    upsertPeer({ id: fromId, name: msg.name, title: msg.title, slot: msg.slot, skin: msg.skin });
    sendTo(FishMP.conns[fromId], { t: 'hello', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title, slot: FishMP.me.slot, skin: mpSkin() });
    renderSlots();
}

function handlePeerGone(id) {
    if (!id || id === FishMP.myId) return;
    var wasHost = (id === FishMP.hostId);
    if (FishMP.conns[id]) { try { FishMP.conns[id].close(); } catch (e) {} delete FishMP.conns[id]; }
    if (FishMP.peers[id]) delete FishMP.peers[id];
    renderSlots();
    if (FishMP.state === 'playing') renderBoard();
    if (wasHost && FishMP.active && FishMP.state !== 'ended') {
        /* Host keluar: player dengan id terkecil jadi host baru. */
        var ids = Object.keys(FishMP.peers).concat([FishMP.myId]).sort();
        if (ids[0] === FishMP.myId) becomeHost();
        else mpStatus('Host keluar — menunggu host baru…');
    }
}

function becomeHost() {
    FishMP.isHost = true;
    FishMP.hostId = FishMP.myId;
    FishMP.prey = {};
    FishMP.preySeq = 0;
    broadcast({ t: 'new-host', id: FishMP.myId });
    mpStatus('Kamu jadi host baru — Ikan Emas dilanjutkan dari kamu.');
    /* Mystery Box ikut pindah ke host baru: daftar box yang sudah
       disinkron dipertahankan, lalu disiarkan ulang. */
    try { if (typeof Mystery !== 'undefined' && Mystery.setMpMode) Mystery.setMpMode(true, true); } catch (e) { /* abaikan */ }
    FishMP.mboxDirty = true;
    renderSlots();
}

function onNewHost(msg) {
    FishMP.hostId = msg.id;
    FishMP.isHost = (msg.id === FishMP.myId);
    FishMP.prey = {};
    renderSlots();
}

/* ---------------- Live chat (mabar saja) ----------------
   Pesan teks antar pemain lewat jalur data channel yang SAMA dengan
   state/mangsa (tipe pesan 'chat'). Mesh penuh: pengirim broadcast ke
   semua peer yang terhubung, tiap penerima menampilkan sekali — TIDAK
   ada relay (host bukan perantara khusus), jadi tidak ada duplikat.
   Nama + title pengirim diambil dari isi pesan (pola yang sama seperti
   pesan 'state' yang mempercayai msg.name/msg.title pengirim).
   Anti-spam: maks 100 karakter, jeda minimal 1 detik antar pesan.
   Semua render memakai escapeHtml, jadi tag HTML di pesan tidak bisa
   dieksekusi. Chat tidak aktif di single-player (FishMP.active false).
   Keyboard HP: keydown di input di-stopPropagation supaya tombol game
   (Esc = jeda, dsb.) tidak ikut ke-trigger saat mengetik. */
function chatTime(ts) {
    try {
        var d = new Date(ts);
        var hh = String(d.getHours()).padStart(2, '0');
        var mm = String(d.getMinutes()).padStart(2, '0');
        return hh + ':' + mm;
    } catch (e) { return ''; }
}

function addChatMessage(entry) {
    FishMP.chat.push(entry);
    while (FishMP.chat.length > CHAT_MAX_LOG) FishMP.chat.shift();
    if (!entry.self && !FishMP._chatOpen) FishMP._chatUnread++;
    renderChat();
}

function renderChat() {
    updateChatBadge();
    if (!HAS_DOM) return;
    var log = $('mpChatLog');
    if (!log) return;
    var html = '';
    FishMP.chat.forEach(function (m) {
        var color = SLOT_COLORS[(m.slot || 0) % SLOT_COLORS.length];
        html += '<div class="mp-chat-msg' + (m.self ? ' mp-chat-self' : '') + '">' +
            '<span class="mp-chat-time">' + escapeHtml(chatTime(m.ts)) + '</span> ' +
            '<span class="mp-chat-name" style="color:' + color + '">' + escapeHtml(m.name) + '</span> ' +
            '<span class="mp-chat-title">' + escapeHtml(m.title) + '</span>' +
            '<div class="mp-chat-text">' + escapeHtml(m.text) + '</div></div>';
    });
    log.innerHTML = html;
    try { log.scrollTop = log.scrollHeight; } catch (e) { /* abaikan */ }
    var codeEl = $('mpChatRoom');
    if (codeEl) codeEl.textContent = FishMP.roomCode ? ('Room ' + FishMP.roomCode) : '—';
}

function updateChatBadge() {
    if (!HAS_DOM) return;
    var n = FishMP._chatUnread;
    var badges = document.querySelectorAll('.mp-chat-badge');
    badges.forEach(function (b) {
        b.hidden = !(n > 0);
        b.textContent = n > 99 ? '99+' : String(n);
    });
}

function setChatOpen(open) {
    FishMP._chatOpen = !!open;
    if (open) FishMP._chatUnread = 0;
    mpShow($('mpChat'), FishMP._chatOpen);
    renderChat();
    if (open) {
        var input = $('mpChatInput');
        if (input && input.focus) { try { input.focus(); } catch (e) { /* abaikan */ } }
    }
}
function toggleChat() {
    if (!FishMP.active) return; /* chat hanya di mode mabar */
    setChatOpen(!FishMP._chatOpen);
}

/* Kirim pesan chat. Mengembalikan {ok:true} atau {ok:false, reason}.
   reason: 'off' (bukan mode mabar), 'empty' (kosong), 'spam' (terlalu
   cepat, tunggu 1 detik). Pesan dipotong ke 100 karakter. */
function sendChat(text) {
    if (!FishMP.active || (FishMP.state !== 'lobby' && FishMP.state !== 'playing' && FishMP.state !== 'ended')) {
        return { ok: false, reason: 'off' };
    }
    var clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!clean) return { ok: false, reason: 'empty' };
    if (clean.length > CHAT_MAX_LEN) clean = clean.slice(0, CHAT_MAX_LEN);
    var now = Date.now();
    if (now - FishMP._lastChatSent < CHAT_MIN_MS) return { ok: false, reason: 'spam' };
    FishMP._lastChatSent = now;
    var entry = { t: 'chat', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title,
        slot: FishMP.me.slot, text: clean, ts: now };
    addChatMessage({ id: entry.id, name: entry.name, title: entry.title,
        slot: entry.slot, text: entry.text, ts: entry.ts, self: true });
    broadcast(entry);
    return { ok: true };
}

function sendChatFromInput() {
    var input = $('mpChatInput');
    if (!input) return;
    var res = sendChat(input.value);
    var hint = $('mpChatHint');
    if (res.ok) {
        input.value = '';
        if (hint) hint.textContent = 'Maks 100 karakter. Jeda 1 detik antar pesan.';
    } else if (res.reason === 'spam') {
        if (hint) hint.textContent = '⏳ Pelan-pelan, tunggu 1 detik sebelum kirim lagi.';
    }
}

function onChat(fromId, msg) {
    if (!msg || typeof msg.text !== 'string') return;
    var text = msg.text.replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (text.length > CHAT_MAX_LEN) text = text.slice(0, CHAT_MAX_LEN);
    /* Terima dari siapa pun yang terhubung di room (host / peer /
       koneksi yang dikenal). Nama + title diambil dari isi pesan,
       sama seperti pesan 'state'. */
    addChatMessage({ id: fromId, name: cleanName(msg.name) || 'Pemain',
        title: String(msg.title || 'Pemula').slice(0, 20),
        slot: (typeof msg.slot === 'number' ? msg.slot : 0),
        text: text, ts: (typeof msg.ts === 'number' ? msg.ts : Date.now()), self: false });
}

/* ---------------- Mystery Box (mabar) ----------------
   Host = wasit box, polanya sama seperti Ikan Emas:
   - Host spawn box (timer di sim/mystery.js, jalan di game loop host)
     dan menyiarkan daftarnya ('mbox') kalau berubah + tiap 5 detik.
   - Klien TIDAK spawn sendiri; daftar box-nya ikut snapshot host.
   - Ambil box: klien klaim ke host ('mbox-take'); host yang pertama
     sampai yang dapat → siarkan 'mbox-gone' ke semua. Kalau box sudah
     habis duluan, host balas 'mbox-deny' (klaim dibatalkan, box tidak
     dibalikin karena memang sudah diambil orang).
   - Ledakan: penembak menyiarkan ('blast'); tiap HP menerapkan stun
     ke dunianya sendiri (NPC lokal + ikan sendiri kalau kena).
     Mystery.onRemoteBlast() sudah menjaga "ledakan sendiri tidak kena
     diri sendiri" lewat perbandingan peer id.
   Semua panggilan ke Mystery dijaga typeof — kalau sim/mystery.js
   tidak termuat (harness lama), mabar jalan seperti biasa tanpa box. */
function mboxListForNet() {
    try { if (typeof Mystery !== 'undefined' && Mystery.hostBoxes) return Mystery.hostBoxes(); } catch (e) { /* abaikan */ }
    return [];
}
function sendMboxSnapshot() {
    if (!FishMP.isHost) return;
    FishMP._mboxLastSent = Date.now();
    FishMP.mboxDirty = false;
    broadcast({ t: 'mbox', list: mboxListForNet() });
}
function hostMboxTick(dt) {
    if (!FishMP.isHost || FishMP.state !== 'playing') return;
    var changed = false;
    try { if (typeof Mystery !== 'undefined' && Mystery.hostTick) changed = !!Mystery.hostTick(dt); } catch (e) { /* abaikan */ }
    if (changed) FishMP.mboxDirty = true;
    var now = Date.now();
    if (FishMP.mboxDirty || now - (FishMP._mboxLastSent || 0) > MBOX_RESYNC_MS) sendMboxSnapshot();
}
function onMboxSnapshot(msg) {
    if (FishMP.isHost) return;
    try { if (typeof Mystery !== 'undefined' && Mystery.onBoxList) Mystery.onBoxList(msg.list || []); } catch (e) { /* abaikan */ }
}
function onMboxTake(fromId, msg) {
    if (!FishMP.isHost) return;
    var res = null;
    try { if (typeof Mystery !== 'undefined' && Mystery.hostTake) res = Mystery.hostTake(msg.id, fromId); } catch (e) { /* abaikan */ }
    if (res && res.ok) {
        FishMP.mboxDirty = true;
        broadcast({ t: 'mbox-gone', id: msg.id, by: fromId });
    } else {
        sendTo(FishMP.conns[fromId], { t: 'mbox-deny', id: msg.id, box: null });
    }
}
function onMboxGone(msg) {
    try { if (typeof Mystery !== 'undefined' && Mystery.onBoxGone) Mystery.onBoxGone(msg.id, msg.by); } catch (e) { /* abaikan */ }
}
function onMboxDeny(msg) {
    try { if (typeof Mystery !== 'undefined' && Mystery.onBoxDeny) Mystery.onBoxDeny(msg.id, msg.box); } catch (e) { /* abaikan */ }
}
function onBlast(msg) {
    if (!msg || typeof msg.x !== 'number' || typeof msg.y !== 'number' || typeof msg.r !== 'number') return;
    try { if (typeof Mystery !== 'undefined' && Mystery.onRemoteBlast) Mystery.onRemoteBlast(msg.x, msg.y, msg.r, msg.kind, msg.by); } catch (e) { /* abaikan */ }
}

/* ---------------- State pemain (10 Hz) + deteksi transisi lokal ---------------- */
function sendState() {
    if (!FishMP.active || FishMP.state !== 'playing') return;
    var st = FishMP.game.getState();
    if (!st) return;
    broadcast({ t: 'state', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title,
        slot: FishMP.me.slot, skin: mpSkin(), x: st.x, y: st.y, heading: st.heading, r: st.r,
        stage: st.stage, alive: st.alive, stun: !!st.stun, paused: st.paused, boosting: st.boosting,
        wag: st.wag });
    pollLocal(st);
}

/* Melihat perubahan game lokal (mati / menang / respawn) dari state yang
   dibaca tiap tick — tanpa mengubah game.js sama sekali. */
function pollLocal(st) {
    if (FishMP.state !== 'playing') return;
    if (!st.alive && !FishMP.gameOverSent) {
        FishMP.gameOverSent = true;
        if (FishMP.isHost) maybeEndGame();
    }
    if (st.alive) FishMP.gameOverSent = false; /* Play Again = respawn */
    if (st.alive && st.stage >= WIN_STAGE && !FishMP.winSent) {
        FishMP.winSent = true;
        if (FishMP.isHost) onWinClaim(FishMP.myId, { id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title });
        else sendToHost({ t: 'win-claim', id: FishMP.myId, name: FishMP.me.name, title: FishMP.me.title });
    }
}

function onState(fromId, msg) {
    var p = upsertPeer({ id: fromId, name: msg.name, title: msg.title, slot: msg.slot });
    p.lastState = msg;
    if (p.rx === null) { p.rx = msg.x; p.ry = msg.y; p.rheading = msg.heading; }
    p.tx = msg.x; p.ty = msg.y; p.theading = msg.heading;
}

/* ---------------- Ikan Emas (mangsa bersama, host = wasit) ---------------- */
function preyCentroid() {
    var sx = 0, sy = 0, n = 0;
    var mine = FishMP.game.getState();
    if (mine) { sx += mine.x; sy += mine.y; n++; }
    Object.keys(FishMP.peers).forEach(function (id) {
        var st = FishMP.peers[id].lastState;
        if (st && st.alive) { sx += st.x; sy += st.y; n++; }
    });
    if (!n) return { x: 0, y: 2700 };
    return { x: sx / n, y: sy / n };
}

function spawnGoldPrey() {
    var c = preyCentroid();
    var a = Math.random() * Math.PI * 2;
    var d = 300 + Math.random() * 500;
    return {
        id: 'g' + (++FishMP.preySeq),
        x: c.x + Math.cos(a) * d,
        y: Math.max(500, Math.min(4900, c.y + Math.sin(a) * d)),
        r: GOLD_PREY_R, heading: Math.random() * Math.PI * 2,
        wanderTimer: 1 + Math.random() * 2
    };
}

function hostPreyTick(dt) {
    if (!FishMP.isHost || FishMP.state !== 'playing') return;
    var ids = Object.keys(FishMP.prey);
    while (ids.length < GOLD_PREY_COUNT) {
        var np = spawnGoldPrey();
        FishMP.prey[np.id] = np;
        ids.push(np.id);
    }
    ids.forEach(function (id) {
        var pr = FishMP.prey[id];
        if (!pr) return;
        pr.wanderTimer -= dt;
        if (pr.wanderTimer <= 0) {
            pr.heading += (Math.random() - 0.5) * 2.2;
            pr.wanderTimer = 1 + Math.random() * 2;
        }
        pr.x += Math.cos(pr.heading) * GOLD_PREY_SPEED * dt;
        pr.y += Math.sin(pr.heading) * GOLD_PREY_SPEED * dt;
        if (pr.y < 500) { pr.y = 500; pr.heading = -pr.heading; }
        if (pr.y > 4900) { pr.y = 4900; pr.heading = -pr.heading; }
    });
}

function sendPreySnapshot() {
    if (!FishMP.active || !FishMP.isHost || FishMP.state !== 'playing') return;
    var list = Object.keys(FishMP.prey).map(function (id) {
        var pr = FishMP.prey[id];
        return { id: pr.id, x: pr.x, y: pr.y, r: pr.r, heading: pr.heading };
    });
    broadcast({ t: 'prey', list: list });
}

function onPreySnapshot(msg) {
    if (FishMP.isHost) return;
    var seen = {};
    (msg.list || []).forEach(function (pd) {
        seen[pd.id] = true;
        var pr = FishMP.prey[pd.id];
        if (!pr) {
            pr = FishMP.prey[pd.id] = { id: pd.id, x: pd.x, y: pd.y, r: pd.r, heading: pd.heading, tx: pd.x, ty: pd.y };
        } else {
            pr.tx = pd.x; pr.ty = pd.y; pr.heading = pd.heading; pr.r = pd.r;
        }
        pr.misses = 0;
    });
    Object.keys(FishMP.prey).forEach(function (id) {
        var pr = FishMP.prey[id];
        if (!seen[id]) {
            pr.misses = (pr.misses || 0) + 1;
            if (pr.misses >= 2) delete FishMP.prey[id]; /* hilang 2 snapshot = sudah dimakan */
        }
    });
}

function onPreyGone(msg) {
    delete FishMP.prey[msg.id];
    delete FishMP.pendingEats[msg.id];
}

/* Klien: cek mulut sendiri terhadap Ikan Emas, lalu klaim ke host. */
function tryEatPrey() {
    if (!FishMP.active || FishMP.state !== 'playing' || FishMP.isHost) return;
    var mouth = FishMP.game.mouth();
    if (!mouth) return;
    Object.keys(FishMP.prey).forEach(function (id) {
        var pr = FishMP.prey[id];
        if (FishMP.pendingEats[id]) return;
        var dx = pr.x - mouth.x, dy = pr.y - mouth.y;
        if (dx * dx + dy * dy < (mouth.r + pr.r) * (mouth.r + pr.r)) claimEat(pr);
    });
}

function claimEat(pr) {
    if (FishMP.pendingEats[pr.id]) return;
    FishMP.pendingEats[pr.id] = true;
    FishMP.preyHistory[pr.id] = { id: pr.id, x: pr.x, y: pr.y, r: pr.r, heading: pr.heading };
    delete FishMP.prey[pr.id];
    sendToHost({ t: 'eat', preyId: pr.id, by: FishMP.myId });
}

/* Host: sahkan klaim makan. Yang pertama sampai yang dapat mangsanya. */
function onEatClaim(fromId, msg) {
    if (!FishMP.isHost) return;
    var pr = FishMP.prey[msg.preyId];
    if (!pr) {
        var known = FishMP.preyHistory[msg.preyId];
        if (known) sendTo(FishMP.conns[fromId], { t: 'eat-deny', preyId: msg.preyId, prey: known });
        return;
    }
    FishMP.preyHistory[msg.preyId] = { id: pr.id, x: pr.x, y: pr.y, r: pr.r, heading: pr.heading };
    delete FishMP.prey[msg.preyId];
    broadcast({ t: 'prey-gone', id: msg.preyId, by: fromId });
    sendTo(FishMP.conns[fromId], { t: 'eat-ok', preyId: msg.preyId, area: GOLD_MEAL_AREA });
}

function onEatOk(msg) {
    delete FishMP.pendingEats[msg.preyId];
    var st = FishMP.game.getState();
    if (FishMP.game.applyGrowth(msg.area || GOLD_MEAL_AREA) && st) {
        FishMP.game.burst(st.x, st.y, '#ffd54f', 14, 140);
        FishMP.game.banner('🐟 Ikan Emas! +tumbuh besar');
        /* Koin untuk Ikan Emas (mabar): makan di sini tidak lewat event
           'eat' game, jadi dikasih langsung. */
        try { if (typeof FishSkins !== 'undefined' && FishSkins.awardCoins) FishSkins.awardCoins(25); } catch (e) { /* abaikan */ }
    }
    sendState();
}

function onEatDeny(msg) {
    var id = msg.preyId;
    if (!FishMP.pendingEats[id]) return;
    delete FishMP.pendingEats[id];
    var pd = msg.prey || FishMP.preyHistory[id];
    if (pd) FishMP.prey[id] = { id: id, x: pd.x, y: pd.y, r: pd.r, heading: pd.heading, tx: pd.x, ty: pd.y, misses: 0 };
    sendState();
}

/* ---------------- Alur game ---------------- */
function hostStartGame() {
    if (!FishMP.isHost) return;
    broadcast({ t: 'start', diff: FishMP.diff });
    enterPlaying();
}

function onStart(msg) {
    if (FishMP.state === 'playing') return;
    if (msg.diff) FishMP.diff = msg.diff;
    enterPlaying();
}

function enterPlaying() {
    FishMP.state = 'playing';
    FishMP.gameOverSent = false;
    FishMP.winSent = false;
    FishMP.endShown = false;
    mpShow($('mpLobby'), false);
    mpShow($('mpBoard'), true);
    renderBoard();
    /* Mystery Box: mode mabar dinyalakan SEBELUM game.start, supaya
       resetMystery() di startGame tidak menghapus mode ini. */
    try { if (typeof Mystery !== 'undefined' && Mystery.setMpMode) Mystery.setMpMode(true, FishMP.isHost); } catch (e) { /* abaikan */ }
    FishMP.game.start(FishMP.diff); /* klik tombol difficulty di menu */
    if (HAS_DOM) startLoops();
    sendState();
}

function startLoops() {
    stopMpLoops();
    FishMP._stateTimer = setInterval(function () { tick(STATE_MS / 1000); }, STATE_MS);
    FishMP._preyTimer = setInterval(function () {
        hostPreyTick(PREY_MS / 1000);
        sendPreySnapshot();
    }, PREY_MS);
    if (typeof requestAnimationFrame === 'function') {
        var loop = function () {
            renderFrame();
            if (FishMP.active && FishMP.state === 'playing') FishMP._rafId = requestAnimationFrame(loop);
        };
        FishMP._rafId = requestAnimationFrame(loop);
    }
}

function stopMpLoops() {
    if (FishMP._stateTimer) { clearInterval(FishMP._stateTimer); FishMP._stateTimer = null; }
    if (FishMP._preyTimer) { clearInterval(FishMP._preyTimer); FishMP._preyTimer = null; }
    if (FishMP._rafId && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(FishMP._rafId); FishMP._rafId = null; }
}

/* Satu tick: dipakai interval browser DAN harness (tanpa DOM). */
function tick(dt) {
    sendState();
    hostPreyTick(dt);
    hostMboxTick(dt);
    tryEatPrey();
    if (FishMP.isHost && FishMP.state === 'playing') sendPreySnapshot();
    if (FishMP.state === 'playing') renderBoardThrottled();
}
var _lastBoardRender = 0;
function renderBoardThrottled() {
    var now = Date.now();
    if (now - _lastBoardRender > 500) { _lastBoardRender = now; renderBoard(); }
}

function onWinClaim(fromId, msg) {
    if (!FishMP.isHost || FishMP.endShown) return;
    var winner = { id: fromId, name: msg.name, title: msg.title };
    var board = buildBoard();
    broadcast({ t: 'win', winner: winner, board: board });
    finishGame(winner, board);
}
function onWin(msg) {
    if (FishMP.endShown) return;
    finishGame(msg.winner, msg.board);
}
function maybeEndGame() {
    var st = FishMP.game.getState();
    var anyAlive = !!(st && st.alive);
    Object.keys(FishMP.peers).forEach(function (id) {
        var s = FishMP.peers[id].lastState;
        if (s && s.alive) anyAlive = true;
    });
    if (!anyAlive) {
        var board = buildBoard();
        broadcast({ t: 'end', winner: board.length ? board[0] : null, board: board });
        showMpEnd(board.length ? board[0] : null, board);
    }
}
function finishGame(winner, board) {
    stopMpLoops();
    FishMP.state = 'ended';
    FishMP.winner = winner;
    showMpEnd(winner, board);
}
function showMpEnd(winner, board) {
    if (FishMP.endShown) return;
    FishMP.endShown = true;
    FishMP.state = 'ended';
    stopMpLoops();
    var box = $('mpEndBoard');
    if (box) {
        box.innerHTML = '<div class="mp-end-winner">🏆 Pemenang: <b>' + escapeHtml(winner ? winner.name : '—') + '</b>' +
            (winner && winner.title ? ' <span class="mp-board-title">' + escapeHtml(winner.title) + '</span>' : '') + '</div>' +
            (board || []).map(function (r, i) {
                return '<div class="mp-board-row">' + (i + 1) + '. ' + escapeHtml(r.name) +
                    ' <span class="mp-board-title">' + escapeHtml(r.title) + '</span> — ' + escapeHtml(r.sizeText || '') +
                    ' · ' + escapeHtml(r.stageName || '') + '</div>';
            }).join('');
    }
    mpShow($('mpEnd'), true);
    mpShow($('mpBoard'), false);
    setMinimapVisible(false);
}

/* ---------------- Minimap mabar ----------------
   Peta kecil di pojok kanan atas saat main mabar: titik pemain sendiri
   (putih, di tengah) + titik semua teman (warna slot masing-masing +
   nama) + Ikan Emas (★ emas). Posisi relatif terhadap pemain sendiri
   (dunia tak berbatas di x), y memakai kolom air tetap. Kecil
   (150×110), tidak menutupi tengah layar, bisa di on/off lewat tombol
   🗺️ di papan skor atau ✕ di minimapnya; pilihan diingat. */
function minimapSurfaceY() {
    try { return (typeof SURFACE_Y !== 'undefined') ? SURFACE_Y : 400; } catch (e) { return 400; }
}
function minimapFloorY() {
    try { return (typeof FLOOR_Y !== 'undefined') ? FLOOR_Y : 5000; } catch (e) { return 5000; }
}
/* Petakan satu posisi dunia ke titik minimap (px, dalam kanvas w×h).
   Mengembalikan {x, y, inRange}: di luar jangkauan x, titik dijepit
   ke tepi (arah tetap kelihatan), inRange false. */
function minimapPoint(wx, wy, meX, meY, w, h) {
    var dx = wx - meX;
    var inRange = Math.abs(dx) <= MINIMAP_X_RANGE;
    var cx = clamp(dx, -MINIMAP_X_RANGE, MINIMAP_X_RANGE) / MINIMAP_X_RANGE;
    var top = minimapSurfaceY(), bot = minimapFloorY();
    var fy = clamp((wy - top) / (bot - top), 0, 1);
    return {
        x: w / 2 + cx * (w / 2 - 10),
        y: 8 + fy * (h - 16),
        inRange: inRange
    };
}
function minimapCanvas() {
    if (!HAS_DOM) return null;
    return $('mpMinimap');
}
function setMinimapVisible(show) {
    mpShow($('mpMinimapWrap'), !!show && FishMP.minimapOn);
}
function toggleMinimap() {
    FishMP.minimapOn = !FishMP.minimapOn;
    store('fishFrenzy.minimap', FishMP.minimapOn ? 'on' : 'off');
    setMinimapVisible(FishMP.state === 'playing');
    var btn = $('mpMinimapBtn');
    if (btn) btn.textContent = FishMP.minimapOn ? '🗺️ Minimap: Nyala' : '🗺️ Minimap: Mati';
}
function drawMinimapDot(ctx, x, y, r, color, label) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (label) {
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.strokeText(label, x, y - r - 3);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, x, y - r - 3);
    }
}
function drawMinimap() {
    var cv = minimapCanvas();
    if (!cv) return;
    if (cv.width !== MINIMAP_W || cv.height !== MINIMAP_H) {
        cv.width = MINIMAP_W;
        cv.height = MINIMAP_H;
    }
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var W = cv.width, H = cv.height;
    var mine = FishMP.game.getState();
    if (!mine) return;
    /* Latar air + garis permukaan / dasar. */
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0b6fa4');
    grad.addColorStop(1, '#04283d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 8.5); ctx.lineTo(W, 8.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, H - 8.5); ctx.lineTo(W, H - 8.5); ctx.stroke();
    /* Ikan Emas (★) — dari host, posisi snapshot terakhir. */
    Object.keys(FishMP.prey).forEach(function (id) {
        var pr = FishMP.prey[id];
        var p = minimapPoint(pr.x, pr.y, mine.x, mine.y, W, H);
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd54f';
        ctx.fillText('★', p.x, p.y + 4);
    });
    /* Teman: titik warna slot + nama (dijepit ke tepi kalau jauh). */
    Object.keys(FishMP.peers).forEach(function (id) {
        var peer = FishMP.peers[id];
        var st = peer.lastState;
        if (!st) return;
        var fx = (peer.rx !== null && peer.rx !== undefined) ? peer.rx : st.x;
        var fy = (peer.ry !== null && peer.ry !== undefined) ? peer.ry : st.y;
        var p = minimapPoint(fx, fy, mine.x, mine.y, W, H);
        var color = SLOT_COLORS[(peer.slot || 0) % SLOT_COLORS.length];
        ctx.globalAlpha = st.alive ? 1 : 0.4;
        drawMinimapDot(ctx, p.x, p.y, p.inRange ? 5 : 4, color, peer.name);
        ctx.globalAlpha = 1;
    });
    /* Pemain sendiri: tengah, putih + cincin hijau. */
    var me = minimapPoint(mine.x, mine.y, mine.x, mine.y, W, H);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(me.x, me.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4caf50';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(me.x, me.y, 8, 0, Math.PI * 2); ctx.stroke();
}

/* ---------------- Gambar ikan remote + Ikan Emas (canvas overlay) ---------------- */
function mpCanvas() {
    if (!HAS_DOM) return null;
    var cv = $('mpFx');
    if (!cv) return null;
    if (cv.width !== window.innerWidth || cv.height !== window.innerHeight) {
        cv.width = window.innerWidth;
        cv.height = window.innerHeight;
    }
    return cv;
}

function drawFishShape(ctx, x, y, rPx, heading, color, wag) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    var tail = Math.sin(wag || 0) * rPx * 0.25;
    ctx.fillStyle = color;
    ctx.beginPath(); /* ekor */
    ctx.moveTo(-rPx * 0.7, 0);
    ctx.lineTo(-rPx * 1.6, -rPx * 0.55 + tail);
    ctx.lineTo(-rPx * 1.6, rPx * 0.55 + tail);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); /* badan */
    ctx.ellipse(0, 0, rPx, rPx * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; /* mata */
    ctx.beginPath();
    ctx.arc(rPx * 0.55, -rPx * 0.18, Math.max(1.5, rPx * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#04283d';
    ctx.beginPath();
    ctx.arc(rPx * 0.58, -rPx * 0.18, Math.max(1, rPx * 0.05), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawLabel(ctx, x, y, name, title, color) {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(name, x, y);
    ctx.fillStyle = color;
    ctx.fillText(name, x, y);
    ctx.font = '11px sans-serif';
    ctx.strokeText(title, x, y + 14);
    ctx.fillStyle = '#fff';
    ctx.fillText(title, x, y + 14);
}

function renderFrame() {
    var cv = mpCanvas();
    if (!cv || FishMP.state !== 'playing') return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    var zoom = 1;
    try { if (typeof currentZoom === 'function') zoom = currentZoom(); } catch (e) { /* abaikan */ }

    /* Ikan Emas (dari host) */
    Object.keys(FishMP.prey).forEach(function (id) {
        var pr = FishMP.prey[id];
        if (pr.tx !== undefined) { pr.x += (pr.tx - pr.x) * 0.3; pr.y += (pr.ty - pr.y) * 0.3; }
        var sp = FishMP.game.screenPos(pr.x, pr.y);
        if (!sp) return;
        var rPx = Math.max(6, pr.r * sp.z);
        ctx.save();
        ctx.shadowColor = '#ffd54f';
        ctx.shadowBlur = 14;
        drawFishShape(ctx, sp.x, sp.y, rPx, pr.heading, '#ffd54f', performance.now() / 300);
        ctx.restore();
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.strokeText('★ Ikan Emas', sp.x, sp.y - rPx - 6);
        ctx.fillStyle = '#ffd54f';
        ctx.fillText('★ Ikan Emas', sp.x, sp.y - rPx - 6);
    });

    /* Ikan teman + panah tepi layar kalau dia di luar pandangan */
    Object.keys(FishMP.peers).forEach(function (id) {
        var p = FishMP.peers[id];
        var st = p.lastState;
        if (!st) return;
        if (p.rx === null) { p.rx = st.x; p.ry = st.y; }
        p.rx += (st.x - p.rx) * 0.4;
        p.ry += (st.y - p.ry) * 0.4;
        p.rheading = st.heading;
        var sp = FishMP.game.screenPos(p.rx, p.ry);
        if (!sp) return;
        var rPx = Math.max(6, st.r * sp.z);
        var color = SLOT_COLORS[p.slot % SLOT_COLORS.length];
        var onScreen = sp.x > -80 && sp.x < W + 80 && sp.y > -80 && sp.y < H + 80;
        if (onScreen) {
            ctx.globalAlpha = st.alive ? 1 : 0.35;
            /* Skin remote: benda absurd digambar utuh (spons, gas LPG,
               ...); skin tint cuma mengubah warna + aksesori di atas
               ikan biasa. Skin tidak mengubah ukuran (r tetap dari
               state) — cuma tampilan. */
            var skinId = (st.skin) || (p.skin || 'classic');
            var drewBody = false;
            try { if (typeof FishSkins !== 'undefined' && FishSkins.drawBodySkin) drewBody = FishSkins.drawBodySkin(ctx, skinId, sp.x, sp.y, st.r, st.heading, sp.z, st.wag || 0); } catch (e) { drewBody = false; }
            /* Efek dash skin teman (misal Truk Muat Sawit pas ngedash). */
            try { if (typeof FishSkins !== 'undefined' && FishSkins.drawSkinDash) FishSkins.drawSkinDash(ctx, skinId, sp.x, sp.y, st.r, st.heading, sp.z, st.wag || 0, st.boosting); } catch (e) { /* abaikan */ }
            if (!drewBody) {
                var bodyColor = color;
                try { if (typeof FishSkins !== 'undefined' && FishSkins.skinColor) bodyColor = FishSkins.skinColor(skinId, color); } catch (e) { /* abaikan */ }
                drawFishShape(ctx, sp.x, sp.y, rPx, st.heading, bodyColor, (st.wag || 0) + performance.now() / 500);
                try { if (typeof FishSkins !== 'undefined' && FishSkins.drawAccessory) FishSkins.drawAccessory(ctx, skinId, sp.x, sp.y, st.r, st.heading, sp.z, st.wag || 0); } catch (e) { /* abaikan */ }
            }
            ctx.globalAlpha = 1;
            drawLabel(ctx, sp.x, sp.y - rPx - 8, p.name, p.title + (st.alive ? '' : ' 💀') + (st.paused ? ' ⏸' : ''), color);
            /* Teman yang ke-stun (bom Mystery Box): bintang pusing di atas kepala. */
            if (st.stun) {
                try { if (typeof drawStunStars === 'function') drawStunStars(ctx, sp.x, sp.y, rPx); } catch (e) { /* abaikan */ }
            }
        } else {
            var ex = clamp(sp.x, 30, W - 30), ey = clamp(sp.y, 30, H - 30);
            var ang = Math.atan2(sp.y - ey, sp.x - ex);
            ctx.save();
            ctx.translate(ex, ey);
            ctx.rotate(ang);
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(12, 0); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            drawLabel(ctx, ex, ey - 14, p.name, p.title, color);
        }
    });

    /* Label nama + title di atas ikan sendiri */
    var mine = FishMP.game.getState();
    if (mine && mine.alive) {
        var mp = FishMP.game.screenPos(mine.x, mine.y);
        if (mp) drawLabel(ctx, mp.x, mp.y - Math.max(6, mine.r * mp.z) - 8,
            FishMP.me.name, FishMP.me.title, '#ffffff');
    }

    /* Minimap mabar (pojok kanan atas, kecil). */
    setMinimapVisible(true);
    drawMinimap();
}

/* ---------------- Tombol lobby ---------------- */
/* Tap yang responsif di WebView Android: tombol lobby (class mp-btn)
   TIDAK dicover fastTap xbox-controller.js (itu hanya #overlay .btn),
   dan klik sintetis browser sehabis tap tidak selalu bisa diandalkan di
   WebView ini. Jadi dengarkan touchend DAN click, dengan guard supaya
   aksinya jalan tepat sekali: touchend + preventDefault menekan klik
   sintetis; kalau klik tetap datang (misal fastTap memanggil el.click()
   untuk #mpBtn), guard 500 ms membuang yang kedua. Mouse/desktop tetap
   jalan lewat jalur click biasa. */
function bindTap(el, fn) {
    if (!el) return;
    var lastFire = 0;
    function fire(e) {
        var now = Date.now();
        if (now - lastFire < 500) return; /* cegah double-fire tap -> klik */
        lastFire = now;
        fn(e);
    }
    el.addEventListener('touchend', function (e) {
        try { e.preventDefault(); } catch (err) { /* abaikan */ }
        fire(e);
    }, { passive: false });
    el.addEventListener('click', fire);
}

function bindMpButtons() {
    if (!HAS_DOM) return;
    bindTap($('mpBtn'), function () { openLobby(); });
    bindTap($('mpCreateBtn'), createRoom);
    bindTap($('mpJoinBtn'), function () { joinRoom(); });
    bindTap($('mpStartBtn'), hostStartGame);
    bindTap($('mpLeaveBtn'), function () { location.reload(); });
    bindTap($('mpCopyBtn'), function () {
        var code = FishMP.roomCode || '';
        function done(ok) { mpStatus(ok ? 'Kode room disalin: ' + code : 'Kode room: ' + code + ' (salin manual)'); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(function () { done(true); }, function () { done(false); });
        } else done(false);
    });
    bindTap($('mpEndBtn'), function () { location.reload(); });
    var diffBtns = document.querySelectorAll('#mpLobby .btn[data-mp-diff]');
    diffBtns.forEach(function (b) {
        bindTap(b, function () {
            FishMP.diff = b.dataset.mpDiff;
            diffBtns.forEach(function (x) { x.classList.toggle('active', x === b); });
        });
    });
    bindTap($('mpChatLobbyBtn'), toggleChat);
    bindTap($('mpChatBoardBtn'), toggleChat);
    bindTap($('mpMinimapBtn'), toggleMinimap);
    bindTap($('mpMinimapCloseBtn'), toggleMinimap);
    bindTap($('mpChatCloseBtn'), function () { setChatOpen(false); });
    bindTap($('mpChatSendBtn'), sendChatFromInput);
    var chatInput = $('mpChatInput');
    if (chatInput) {
        /* Ketikan di input chat jangan sampai memicu tombol game
           (window keydown di game.js: Esc = jeda, dsb.) — hentikan
           event di input supaya tidak naik ke window. */
        chatInput.addEventListener('keydown', function (e) {
            try { e.stopPropagation(); } catch (err) { /* abaikan */ }
            if (e.key === 'Enter') { e.preventDefault(); sendChatFromInput(); }
        });
        ['keyup', 'keypress'].forEach(function (ev) {
            chatInput.addEventListener(ev, function (e) { try { e.stopPropagation(); } catch (err) { /* abaikan */ } });
        });
        chatInput.addEventListener('focus', function () { FishMP._chatFocused = true; });
        chatInput.addEventListener('blur', function () { FishMP._chatFocused = false; });
    }
    window.addEventListener('beforeunload', function () {
        try { broadcast({ t: 'bye', id: FishMP.myId }); } catch (e) { /* abaikan */ }
    });
}

function leaveRoom() {
    try { broadcast({ t: 'bye', id: FishMP.myId }); } catch (e) { /* abaikan */ }
    stopMpLoops();
    if (FishMP.peer) { try { FishMP.peer.destroy(); } catch (e) { /* abaikan */ } }
    FishMP.peer = null;
    FishMP.chat = [];
    FishMP._chatUnread = 0;
    FishMP._chatOpen = false;
    mpShow($('mpChat'), false);
    setMinimapVisible(false);
    /* Mystery Box: keluar room = keluar mode mabar + bersih-bersih. */
    try { if (typeof Mystery !== 'undefined' && Mystery.setMpMode) Mystery.setMpMode(false, false); } catch (e) { /* abaikan */ }
    try { if (typeof resetMystery === 'function') resetMystery(); } catch (e) { /* abaikan */ }
    FishMP.active = false;
    FishMP.isHost = false;
    FishMP.state = 'off';
    FishMP.peers = {};
    FishMP.conns = {};
    FishMP.prey = {};
}

/* ---------------- API publik (dipakai harness + tombol) ---------------- */
FishMP.openLobby = openLobby;
FishMP.createRoom = createRoom;
FishMP.joinRoom = joinRoom;
FishMP.hostStartGame = hostStartGame;
FishMP.onLocalGameStart = function () { /* transisi dideteksi pollLocal di tick */ };
FishMP.tick = tick;
FishMP.sendState = sendState;
FishMP.hostPreyTick = hostPreyTick;
FishMP.sendPreySnapshot = sendPreySnapshot;
FishMP.tryEatPrey = tryEatPrey;
FishMP.claimEat = claimEat;
FishMP.sendToHost = sendToHost;
FishMP.leaveRoom = leaveRoom;
FishMP.renderFrame = renderFrame;
FishMP.sendChat = sendChat;
FishMP._onChat = onChat; /* hook test saja: simulasikan pesan chat masuk */
FishMP.toggleChat = toggleChat;
FishMP.setChatOpen = setChatOpen;
FishMP.toggleMinimap = toggleMinimap;
FishMP._minimapPoint = minimapPoint; /* hook test: pemetaan posisi -> titik minimap */
FishMP.MINIMAP_X_RANGE = MINIMAP_X_RANGE;
/* Mystery Box: hubungkan adapter MP di sim/mystery.js (kalau termuat).
   Dijaga try/catch + typeof supaya harness lama (tanpa mystery.js)
   tetap jalan. */
try {
    if (typeof Mystery !== 'undefined' && Mystery.mp) {
        Mystery.mp.selfId = function () { return FishMP.myId; };
        Mystery.mp.take = function (id) { sendToHost({ t: 'mbox-take', id: id, by: FishMP.myId }); };
        Mystery.mp.broadcastGone = function (id) { broadcast({ t: 'mbox-gone', id: id, by: FishMP.myId }); };
        Mystery.mp.blast = function (x, y, r, kind) { broadcast({ t: 'blast', x: x, y: y, r: r, kind: kind, by: FishMP.myId }); };
        Mystery.mp.remotePlayers = function () {
            var list = [];
            Object.keys(FishMP.peers).forEach(function (id) {
                var st = FishMP.peers[id].lastState;
                if (st && st.alive) list.push({ x: st.x, y: st.y, r: st.r, name: FishMP.peers[id].name });
            });
            return list;
        };
        Mystery.mp.spawnCenter = function () { return preyCentroid(); };
    }
} catch (e) { /* abaikan */ }
FishMP.CHAT_MAX_LEN = CHAT_MAX_LEN;
FishMP.CHAT_MIN_MS = CHAT_MIN_MS;
FishMP.CHAT_MAX_LOG = CHAT_MAX_LOG;
FishMP.TITLES = TITLES;
FishMP.MAX_PLAYERS = MAX_PLAYERS;
FishMP.WIN_STAGE = WIN_STAGE;
/* Hook test saja: ubah timeout signaling (default 8000 ms). */
FishMP._setSignalTimeoutMs = function (ms) { SIGNAL_TIMEOUT_MS = ms; };

/* ---------------- Init (browser saja) ---------------- */
if (HAS_DOM) {
    /* Bind tombol DULU dan tiap langkah dijaga try/catch: kalau satu
       langkah init throw, tombol Mabar tetap ter-bind (sebelumnya
       fillTitleSelect() jalan duluan dan bisa mematikan bindMpButtons
       sebelum tombol sempat di-bind). */
    try { bindMpButtons(); } catch (e) { /* abaikan */ }
    try { fillTitleSelect(); } catch (e) { /* abaikan */ }
    try {
        var savedName = load('fishFrenzy.mpName');
        var nameInput = $('mpName');
        if (savedName && nameInput && !nameInput.value) nameInput.value = savedName;
    } catch (e) { /* abaikan */ }
    try { FishMP.minimapOn = load('fishFrenzy.minimap') !== 'off'; } catch (e) { /* default nyala */ }
    try {
        var mmBtn = $('mpMinimapBtn');
        if (mmBtn) mmBtn.textContent = FishMP.minimapOn ? '🗺️ Minimap: Nyala' : '🗺️ Minimap: Mati';
    } catch (e) { /* abaikan */ }
}

})(typeof window !== 'undefined' ? window : globalThis);
