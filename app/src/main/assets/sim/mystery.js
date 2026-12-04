/* =====================================================================
   Fish Frenzy — Mystery Box 🎁💣
   ---------------------------------------------------------------------
   Kotak misteri (?) yang muncul acak di laut saat main. Sentuh dengan
   mulut → dapat 1 item acak (senjata / alat absurd). Item dipakai
   lewat TOMBOL SENJATA sendiri di layar (tombolnya mengikuti senjata
   yang sedang dipegang: ikon + nama + warna beda tiap senjata), atau
   tombol F di keyboard. Sebelum menembak ada GARIS BIDIK (aim line):
   garis putus-putus dari mulut ke arah berenang + lingkaran target di
   ujungnya; ikan pertama yang kena garis ditandai 🎯 merah.

   AUTO-AIM: senjata yang punya garis bidik (granat / RPG / jaring)
   OTOMATIS mengunci target terdekat yang valid — ikan NPC yang bisa
   dimakan (lebih kecil dari pemain, aturan EAT_MARGIN yang sama
   seperti makan) atau pemain lain di mabar (yang juga lebih kecil).
   Garis bidik + 🎯 mengikuti target yang dikunci, dan proyektil
   meluncur ke arah target itu — pemain tidak perlu mengarahkan
   manual lagi. Kalau tidak ada target yang valid dalam jangkauan
   senjata, tembakan jalan lurus seperti biasa (arah berenang).
   Bom Waktu (ditaruh di tempat) dan item self (cabai / gelembung)
   tidak pakai auto-aim.

   ATURAN PALING PENTING: sistem makan / tumbuh TIDAK diubah. Makin
   banyak makan, makin gede (Burayak → Raja Laut) tetap berlaku.
   Mystery box cuma menambah item — tidak mengubah ukuran, kecepatan
   dasar, atau kekuatan makan siapa pun.

   STUN 5 DETIK (bom / granat / RPG / jaring):
   - Ikan NPC yang kena ledakan: BERHENTI TOTAL 5 detik (tidak bisa
     berenang / kabur / ngebut / lompat). Di atas kepalanya muncul
     bintang-bintang berputar (💫) supaya kelihatan jelas.
   - Pemain lain (mabar) yang kena ledakan teman: lambat 5 detik
     (efek yang sama seperti kena sengat ubur-ubur, tapi 5 detik) +
     bintang di atas kepalanya. Tidak bisa ngebut selama itu.
   - Pemain TIDAK PERNAH ke-stun oleh ledakannya sendiri.
   - Ikan yang ke-stun tetap bisa dimakan seperti biasa (malah jadi
     gampang ditangkap, karena dia diam).

   Cara kerja (tanpa mengubah file game lain, kecuali hook kecil):
   - Logika + gambar semua di file ini (sim/mystery.js). game.js hanya
     memanggil resetMystery() saat run mulai dan updateMystery(dt)
     tiap frame; render.js hanya memanggil drawMysteryWorld() +
     drawMysteryAim() + drawStunStars().
   - NPC di-stun lewat field yang SUDAH ADA (n.stunTimer, dipakai juga
     oleh sengatan ubur-ubur) + trik speedVar = 0 supaya benar-benar
     berhenti (updateNpc mengalikan kecepatan dengan n.speedVar).
     Tidak ada perubahan di sim/npc.js atau sim/player.js.
   - Mabar: host yang jadi wasit box (seperti Ikan Emas). Host spawn
     box, siarkan daftarnya; siapa cepat dia dapat — klaim pertama
     yang sampai ke host yang menang. Ledakan disiarkan ke semua
     pemain, tiap HP menerapkan stun ke dunianya sendiri (NPC lokal
     + ikan sendiri). Tidak ada server baru, jalur data channel yang
     sama dengan state/chat.
   ===================================================================== */

(function (root) {
'use strict';

var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';

/* Konstanta dunia (pakai yang game punya kalau ada, fallback buat node test). */
function surfaceY() { try { return (typeof SURFACE_Y !== 'undefined') ? SURFACE_Y : 400; } catch (e) { return 400; } }
function floorY() { try { return (typeof FLOOR_Y !== 'undefined') ? FLOOR_Y : 5000; } catch (e) { return 5000; } }
function nowMs() {
    try { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
    catch (e) { return Date.now(); }
}
function isDemoRun() {
    try { return typeof demo !== 'undefined' && !!demo; } catch (e) { return false; }
}
function isPlaying() {
    try { return typeof gameState === 'undefined' || gameState === 'playing'; } catch (e) { return true; }
}
function myPlayer() {
    try { return (typeof player === 'undefined') ? null : player; } catch (e) { return null; }
}
function npcList() {
    try { return (typeof npcs === 'undefined') ? [] : npcs; } catch (e) { return []; }
}
function doBurst(x, y, color, n, spread) {
    try { if (typeof burst === 'function') burst(x, y, color, n, spread); } catch (e) { /* abaikan */ }
}
function doBanner(text) {
    try { if (typeof showBanner === 'function') showBanner(text); } catch (e) { /* abaikan */ }
}
function emitEvent(type, data) {
    try { if (typeof GameEvents !== 'undefined' && GameEvents.emit) GameEvents.emit(type, data || {}); } catch (e) { /* abaikan */ }
}
function mouthOf(fish) {
    try {
        if (typeof mouthCircle === 'function') return mouthCircle(fish.x, fish.y, fish.r, fish.heading);
    } catch (e) { /* abaikan */ }
    return { x: fish.x + Math.cos(fish.heading) * fish.r * 0.7, y: fish.y + Math.sin(fish.heading) * fish.r * 0.7, r: fish.r * 0.3 };
}
function fishShape(fish) {
    try {
        if (typeof fishCircles === 'function') return fishCircles(fish.x, fish.y, fish.r, fish.heading);
    } catch (e) { /* abaikan */ }
    return [{ x: fish.x, y: fish.y, r: fish.r }];
}
function shapesHit(a, b) {
    try {
        if (typeof circlesOverlap === 'function') return circlesOverlap(a, b);
    } catch (e) { /* abaikan */ }
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) {
        var dx = a[i].x - b[j].x, dy = a[i].y - b[j].y;
        if (dx * dx + dy * dy < (a[i].r + b[j].r) * (a[i].r + b[j].r)) return true;
    }
    return false;
}
function dist2(ax, ay, bx, by) {
    try { if (typeof dist === 'function') return dist(ax, ay, bx, by); } catch (e) { /* abaikan */ }
    return Math.hypot(ax - bx, ay - by);
}
function randNum(a, b) {
    try { if (typeof rand === 'function') return rand(a, b); } catch (e) { /* abaikan */ }
    return a + Math.random() * (b - a);
}
function clampNum(v, a, b) {
    try { if (typeof clamp === 'function') return clamp(v, a, b); } catch (e) { /* abaikan */ }
    return Math.max(a, Math.min(b, v));
}
function distToSeg(px, py, ax, ay, bx, by) {
    try { if (typeof distToSegment === 'function') return distToSegment(px, py, ax, ay, bx, by); } catch (e) { /* abaikan */ }
    var dx = bx - ax, dy = by - ay;
    var len2 = dx * dx + dy * dy;
    var t = len2 > 0 ? clampNum(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/* ---------------- Daftar isi box ----------------
   weight = peluang relatif saat roll (total 100).
   kind: 'blast' = proyektil yang meledak (stun area 5 detik),
         'placed' = bom ditaruh di tempat, meledak setelah fuse,
         'single' = proyektil yang menangkap 1 ikan (stun 5 detik),
         'self' = dipakai ke diri sendiri (buff, bukan senjata).
   aim: true = senjata ini punya garis bidik sebelum ditembak. */
var STUN_TIME = 5;        /* detik: lama stun bom/granat/RPG/jaring */
var USE_COOLDOWN = 3;     /* detik: jeda minimal antar pakai item */
var BOX_MAX = 2;          /* box yang hidup bersamaan */
var BOX_FIRST_DELAY = 12; /* detik setelah run mulai sebelum box pertama */
var BOX_INTERVAL_MIN = 22;
var BOX_INTERVAL_MAX = 38;
var BOX_R = 26;           /* radius dunia kotak misteri */
var BOX_CULL_DIST = 2600; /* box yang jauh dari pemain dibuang */
var CHILI_TIME = 6;       /* detik: Cabai Rawit = ngebut penuh */
var SHIELD_TIME = 6;      /* detik: Gelembung Sabun = kebal dimakan */

var MYSTERY_ITEMS = [
    { id: 'grenade', name: 'Granat', emoji: '💣', kind: 'blast', aim: true,
      radius: 260, speed: 520, fuse: 1.2, range: 560, weight: 25,
      desc: 'Dilempar ke arah berenang, meledak 1 detik kemudian. Ikan yang kena ledakan ke-stun 5 detik.' },
    { id: 'rpg', name: 'RPG', emoji: '🚀', kind: 'blast', aim: true,
      radius: 340, speed: 950, fuse: 0, range: 1150, weight: 20,
      desc: 'Roket lurus super cepat, meledak saat kena ikan pertama. Ledakan paling besar, stun 5 detik.' },
    { id: 'bomb', name: 'Bom Waktu', emoji: '🧨', kind: 'placed', aim: false,
      radius: 380, speed: 0, fuse: 2.0, range: 0, weight: 20,
      desc: 'Ditaruh di tempatmu berdiri, meledak 2 detik kemudian. Ledakan besar, stun 5 detik. Minggir!' },
    { id: 'net', name: 'Jaring', emoji: '🕸️', kind: 'single', aim: true,
      radius: 0, speed: 680, fuse: 0, range: 650, weight: 15,
      desc: 'Dilempar lurus, membungkus 1 ikan pertama yang kena. Ikan itu ke-stun 5 detik.' },
    { id: 'chili', name: 'Cabai Rawit', emoji: '🌶️', kind: 'self', aim: false,
      radius: 0, speed: 0, fuse: 0, range: 0, weight: 10,
      desc: 'Dimakan langsung: stamina ngebut penuh 6 detik. Pedas, tapi larinya kencang.' },
    { id: 'shield', name: 'Gelembung Sabun', emoji: '🫧', kind: 'self', aim: false,
      radius: 0, speed: 0, fuse: 0, range: 0, weight: 10,
      desc: 'Gelembung pelindung 6 detik: predator tidak bisa memakanmu selama itu.' }
];
var ITEM_BY_ID = {};
MYSTERY_ITEMS.forEach(function (it) { ITEM_BY_ID[it.id] = it; });
function itemById(id) { return ITEM_BY_ID[id] || null; }

/* ---------------- State ---------------- */
var mysteryBoxes = [];       /* {id,x,y,bob,seed} */
var mysteryProjectiles = []; /* {kind,item,x,y,vx,vy,speed,dist,maxDist,fuse,trailT} */
var mysteryBlasts = [];      /* {x,y,r,life,maxLife,kind} */
var mysteryItem = null;      /* item yang sedang dipegang (1 slot) */
var mysteryCooldown = 0;     /* detik sampai bisa pakai item lagi */
var mysteryChiliTimer = 0;   /* detik sisa efek Cabai Rawit */
var mysterySpawnTimer = BOX_FIRST_DELAY;
var mysterySeq = 0;
var pendingTakes = {};       /* boxId -> true (klaim mabar, nunggu host) */

/* Adapter multiplayer (diisi js/multiplayer.js kalau ada; null = single-player).
   active: sedang di room mabar; isHost: kamulah host/wasit box.
   take(id): kirim klaim ambil box ke host.
   broadcastGone(id): host menyiarkan box sudah diambil.
   blast(x,y,r,kind): siarkan ledakan ke semua pemain.
   selfId(): peer id sendiri (buat cek "ledakan sendiri tidak kena diri sendiri").
   remotePlayers(): [{x,y,r,name}] pemain lain (buat garis bidik + target).
   spawnCenter(): {x,y} titik tengah spawn box (host: rata-rata posisi pemain). */
var mp = {
    active: false, isHost: false,
    take: null, broadcastGone: null, blast: null,
    selfId: null, remotePlayers: null, spawnCenter: null
};
var mboxDirty = false;       /* host: daftar box berubah, harus disiarkan */

function mpSelfId() {
    try { return (mp.selfId ? mp.selfId() : null); } catch (e) { return null; }
}
function isMpClient() { return mp.active && !mp.isHost; }
function isMpHost() { return mp.active && mp.isHost; }

/* ---------------- Spawn box ---------------- */
function spawnCenter() {
    try {
        if (isMpHost() && mp.spawnCenter) { var c = mp.spawnCenter(); if (c) return c; }
    } catch (e) { /* abaikan */ }
    var p = myPlayer();
    return p ? { x: p.x, y: p.y } : { x: 0, y: 2700 };
}
function spawnBoxAt(x, y) {
    var box = { id: 'mb' + (++mysterySeq), x: x, y: y, bob: randNum(0, Math.PI * 2), seed: Math.random() };
    mysteryBoxes.push(box);
    mboxDirty = true;
    return box;
}
function spawnBox() {
    var c = spawnCenter();
    var x, y;
    try {
        if (typeof spawnPointAround === 'function') {
            var pt = spawnPointAround(300, 900, 60);
            x = pt.x; y = pt.y;
        } else { throw new Error('no-spawnPointAround'); }
    } catch (e) {
        var a = randNum(0, Math.PI * 2), d = randNum(300, 900);
        x = c.x + Math.cos(a) * d;
        y = clampNum(c.y + Math.sin(a) * d, surfaceY() + 80, floorY() - 40);
    }
    return spawnBoxAt(x, y);
}
function boxById(id) {
    for (var i = 0; i < mysteryBoxes.length; i++) if (mysteryBoxes[i].id === id) return mysteryBoxes[i];
    return null;
}
function removeBox(id) {
    for (var i = 0; i < mysteryBoxes.length; i++) {
        if (mysteryBoxes[i].id === id) { mysteryBoxes.splice(i, 1); mboxDirty = true; return true; }
    }
    return false;
}

/* ---------------- Roll item ---------------- */
function rollItem(randomFn) {
    var rnd = randomFn || Math.random;
    var total = 0;
    MYSTERY_ITEMS.forEach(function (it) { total += it.weight; });
    var roll = rnd() * total;
    for (var i = 0; i < MYSTERY_ITEMS.length; i++) {
        roll -= MYSTERY_ITEMS[i].weight;
        if (roll <= 0) return MYSTERY_ITEMS[i];
    }
    return MYSTERY_ITEMS[0];
}
function grantItem(item) {
    var prev = mysteryItem;
    mysteryItem = item;
    refreshItemButton();
    doBanner('🎁 Dapat ' + item.emoji + ' ' + item.name + '!' +
        (prev ? ' (menggantikan ' + prev.emoji + ' ' + prev.name + ')' : '') +
        ' Pencet tombol senjatanya untuk memakai.');
    emitEvent('mbox', { item: item.id });
    return item;
}
function grantRandomItem(randomFn) { return grantItem(rollItem(randomFn)); }

/* ---------------- Ambil box ---------------- */
function takeBox(box) {
    if (!box) return false;
    if (isMpClient()) {
        /* Mabar (bukan host): klaim ke host, jangan beri item dulu.
           Polanya sama seperti makan Ikan Emas: optimis hapus box
           lokal, host yang memutuskan; kalau ditolak, box dibalikin. */
        if (pendingTakes[box.id]) return false;
        pendingTakes[box.id] = true;
        removeBox(box.id);
        refreshItemButton();
        try { if (mp.take) mp.take(box.id); } catch (e) { /* abaikan */ }
        return true;
    }
    /* Single-player, atau host (wasit: klaim sendiri langsung sah). */
    removeBox(box.id);
    if (isMpHost()) { try { if (mp.broadcastGone) mp.broadcastGone(box.id); } catch (e) { /* abaikan */ } }
    grantRandomItem();
    return true;
}
/* Host: sahkan klaim ambil box dari pemain lain. */
function hostTake(id, by) {
    var box = boxById(id);
    if (!box) return { ok: false, box: null };
    removeBox(id);
    return { ok: true, box: null };
}
/* Dipanggil multiplayer.js saat pesan 'mbox-gone' sampai: box hilang
   untuk semua; hanya pengambilnya (by === id sendiri) yang dapat item. */
function onBoxGone(id, by) {
    removeBox(id);
    delete pendingTakes[id];
    if (by && by === mpSelfId()) grantRandomItem();
}
/* Dipanggil multiplayer.js saat klaim ditolak host: box itu sudah
   diambil pemain lain lebih dulu, jadi tidak dibalikin — cukup
   bersihkan klaim yang menunggu. Snapshot host berikutnya yang
   akan menyinkronkan daftar box. */
function onBoxDeny(id, box) {
    delete pendingTakes[id];
}
/* Dipanggil multiplayer.js saat snapshot daftar box dari host sampai. */
function onBoxList(list) {
    var keep = {};
    mysteryBoxes.forEach(function (b) { keep[b.id] = b; });
    mysteryBoxes.length = 0;
    (list || []).forEach(function (pd) {
        var old = keep[pd.id];
        mysteryBoxes.push({ id: pd.id, x: pd.x, y: pd.y, bob: old ? old.bob : randNum(0, Math.PI * 2), seed: old ? old.seed : Math.random() });
    });
}
function hostBoxes() {
    return mysteryBoxes.map(function (b) { return { id: b.id, x: b.x, y: b.y }; });
}
/* Host: laporkan apakah daftar box berubah sejak terakhir disiarkan.
   Spawn box-nya sendiri jalan di updateMystery (game loop host),
   jadi fungsi ini TIDAK menjalankan timer spawn — kalau tidak,
   timernya jalan dua kali (loop game + tick mabar). */
function hostTick(dt) {
    if (!isMpHost()) return false;
    var changed = mboxDirty;
    mboxDirty = false;
    return changed;
}

/* ---------------- Stun ----------------
   NPC: stunTimer (dipakai updateNpc: jalan 0.4x, tidak bisa ngebut /
   lompat) + mbStun (otoritas durasi di file ini) + speedVar = 0
   (updateNpc mengalikan kecepatan dengan speedVar, jadi 0 = berhenti
   total). speedVar asli disimpan dan dibalikin saat stun habis.
   Pemain: stunTimer saja (seperti kena sengat ubur-ubur, tapi 5
   detik) — tidak menyentuh sim/player.js. */
function stunNpc(n) {
    if (!n) return;
    n.stunTimer = Math.max(n.stunTimer || 0, STUN_TIME);
    n.mbStun = STUN_TIME;
    if (n._mbSpeedVar === undefined) n._mbSpeedVar = (typeof n.speedVar === 'number') ? n.speedVar : 1;
    n.speedVar = 0;
    doBurst(n.x, n.y, '#ffd54f', 8, 90);
}
function stunPlayer(seconds) {
    var p = myPlayer();
    if (!p) return false;
    p.stunTimer = Math.max(p.stunTimer || 0, seconds);
    emitEvent('stun', { fish: p });
    return true;
}
function blastRadius(item) {
    var pr = 0;
    var p = myPlayer();
    if (p) pr = p.r;
    return item.radius + pr * 0.5;
}
/* Ledakan di (x,y) radius r. ownerPeerId = penembak (null = single-player).
   Pemain sendiri TIDAK PERNAH kena ledakannya sendiri. */
function applyBlast(x, y, radius, ownerPeerId, kind) {
    var list = npcList();
    for (var i = 0; i < list.length; i++) {
        var n = list[i];
        if (dist2(n.x, n.y, x, y) < radius + n.r) stunNpc(n);
    }
    var selfId = mpSelfId();
    var ownBlast = !ownerPeerId || (selfId && ownerPeerId === selfId);
    if (!ownBlast) {
        var p = myPlayer();
        if (p && p.alive !== false && dist2(p.x, p.y, x, y) < radius + p.r) {
            stunPlayer(STUN_TIME);
            doBanner('💥 Kena ledakan ' + (kind === 'rpg' ? 'RPG' : kind === 'bomb' ? 'bom' : 'granat') + ' teman! Ke-stun 5 detik!');
        }
    }
    mysteryBlasts.push({ x: x, y: y, r: radius, life: 0.6, maxLife: 0.6, kind: kind || 'grenade' });
    doBurst(x, y, '#ff9800', 22, 260);
    doBurst(x, y, '#ffd54f', 14, 180);
    doBurst(x, y, '#ff5252', 10, 140);
    emitEvent('blast', { x: x, y: y, r: radius, kind: kind || 'grenade' });
}
/* Dipanggil multiplayer.js saat ledakan pemain lain sampai. */
function onRemoteBlast(x, y, radius, kind, by) {
    applyBlast(x, y, radius, by, kind);
}
function explodeProjectile(p) {
    var item = p.item;
    var radius = blastRadius(item);
    var owner = mp.active ? mpSelfId() : null;
    applyBlast(p.x, p.y, radius, owner, item.id);
    if (mp.active) { try { if (mp.blast) mp.blast(p.x, p.y, radius, item.id); } catch (e) { /* abaikan */ } }
}

/* ---------------- Pakai item ----------------
   Tombol senjata di layar + tombol F memanggil ini. Mengembalikan
   true kalau item berhasil dipakai, false kalau tidak bisa (tidak
   pegang item / masih cooldown / bukan saat main). */
function useMysteryItem() {
    if (!isPlaying() || isDemoRun()) return false;
    if (!mysteryItem) return false;
    if (mysteryCooldown > 0) return false;
    var item = mysteryItem;
    var p = myPlayer();
    if (!p) return false;
    /* Auto-aim: kunci target SEBELUM slot item dikosongkan, karena
       findAutoTarget() membaca senjata yang sedang dipegang. */
    var mouth = mouthOf(p);
    var fireDir = p.heading;
    if (item.aim) {
        var lock = findAutoTarget();
        if (lock) fireDir = Math.atan2(lock.y - mouth.y, lock.x - mouth.x);
    }
    mysteryItem = null;
    mysteryCooldown = USE_COOLDOWN;

    if (item.kind === 'self') {
        if (item.id === 'chili') {
            mysteryChiliTimer = CHILI_TIME;
            try {
                var maxBoost = (typeof difficulty !== 'undefined' && difficulty.boostMax) ? difficulty.boostMax : 1;
                p.boost = maxBoost;
            } catch (e) { /* abaikan */ }
            doBanner('🌶️ Cabai Rawit! Stamina ngebut penuh 6 detik — lari!');
        } else if (item.id === 'shield') {
            p.invulnTimer = Math.max(p.invulnTimer || 0, SHIELD_TIME);
            doBanner('🫧 Gelembung Sabun! Kebal dimakan 6 detik.');
        }
        emitEvent('item-use', { item: item.id });
        refreshItemButton();
        return true;
    }

    if (item.kind === 'placed') {
        /* Bom Waktu: ditaruh di tempat (sedikit di depan mulut), diam. */
        mysteryProjectiles.push({
            kind: 'placed', item: item, x: mouth.x, y: mouth.y,
            vx: 0, vy: 0, speed: 0, dist: 0, maxDist: 0,
            fuse: item.fuse, trailT: 0
        });
        doBanner('🧨 Bom Waktu dipasang! Meledak 2 detik lagi — minggir!');
    } else {
        /* Granat / RPG / Jaring: meluncur ke arah target auto-aim
           (fireDir, sudah dihitung di atas) atau arah berenang. */
        var sp = item.speed;
        mysteryProjectiles.push({
            kind: item.kind, item: item, x: mouth.x, y: mouth.y,
            vx: Math.cos(fireDir) * sp, vy: Math.sin(fireDir) * sp,
            speed: sp, dist: 0, maxDist: item.range,
            fuse: item.fuse || 0, trailT: 0
        });
        doBanner(item.emoji + ' ' + item.name + ' meluncur!');
    }
    emitEvent('item-use', { item: item.id });
    refreshItemButton();
    return true;
}

/* ---------------- Garis bidik (aim line) ----------------
   AUTO-AIM: sebelum garis digambar, cari target terdekat yang valid
   (findAutoTarget). Kalau ada yang dikunci, garis + proyektil
   mengarah ke target itu (bukan ke arah berenang); kalau tidak ada,
   garis jalan lurus searah berenang seperti biasa. */
function eatMargin() {
    try { return (typeof EAT_MARGIN !== 'undefined') ? EAT_MARGIN : 1.15; } catch (e) { return 1.15; }
}
/* Bisa dimakan? Aturan yang sama seperti makan biasa (sim/player.js):
   pemain harus lebih besar dari mangsa dikali EAT_MARGIN. */
function canEatTarget(preyR) {
    var p = myPlayer();
    if (!p) return false;
    return p.r > preyR * eatMargin();
}
/* Cari target auto-aim terdekat yang valid untuk senjata yang sedang
   dipegang (hanya senjata aim: true). Valid = ikan NPC yang bisa
   dimakan, atau pemain lain di mabar yang juga lebih kecil dari
   pemain (bukan diri sendiri — diri sendiri tidak pernah ada di
   daftar remotePlayers). Jarak diukur dari mulut, dan target harus
   berada dalam jangkauan senjata. Mengembalikan null kalau tidak
   ada target yang valid (tembakan nanti jalan lurus). */
function findAutoTarget() {
    if (!isPlaying() || isDemoRun()) return null;
    if (!mysteryItem || !mysteryItem.aim) return null;
    var p = myPlayer();
    if (!p) return null;
    var range = mysteryItem.range || 500;
    var mouth = mouthOf(p);
    var margin = eatMargin();
    var best = null, bestD = Infinity;
    function consider(cx, cy, cr, ref) {
        if (cr * margin >= p.r) return; /* lebih besar / sama besar: tidak bisa dimakan */
        var d = dist2(mouth.x, mouth.y, cx, cy) - cr;
        if (d < 0) d = 0;
        if (d > range) return; /* di luar jangkauan senjata */
        if (d < bestD) { bestD = d; best = { x: cx, y: cy, r: cr, ref: ref, dist: d }; }
    }
    var list = npcList();
    for (var i = 0; i < list.length; i++) consider(list[i].x, list[i].y, list[i].r, { kind: 'npc', fish: list[i] });
    try {
        if (mp.active && mp.remotePlayers) {
            var remotes = mp.remotePlayers() || [];
            for (var j = 0; j < remotes.length; j++) consider(remotes[j].x, remotes[j].y, remotes[j].r, { kind: 'player', name: remotes[j].name });
        }
    } catch (e) { /* abaikan */ }
    return best;
}
function aimInfo() {
    if (!isPlaying() || isDemoRun()) return null;
    if (!mysteryItem || !mysteryItem.aim) return null;
    if (mysteryCooldown > 0) return null;
    var p = myPlayer();
    if (!p) return null;
    var mouth = mouthOf(p);
    var range = mysteryItem.range || 500;
    /* Auto-aim: kunci target terdekat yang valid; garis mengarah ke
       target itu. Tanpa kunci, garis searah berenang seperti biasa. */
    var lock = findAutoTarget();
    var dir = lock ? Math.atan2(lock.y - mouth.y, lock.x - mouth.x) : p.heading;
    var x1, y1;
    if (lock) { x1 = lock.x; y1 = lock.y; }
    else {
        x1 = mouth.x + Math.cos(p.heading) * range;
        y1 = mouth.y + Math.sin(p.heading) * range;
    }
    var best = lock, bestT = lock ? dist2(mouth.x, mouth.y, lock.x, lock.y) : Infinity;
    /* Tanpa kunci: target = ikan pertama yang kena garis (perilaku lama). */
    if (!lock) {
        function consider(cx, cy, cr, ref) {
            var d = distToSeg(cx, cy, mouth.x, mouth.y, x1, y1);
            if (d > cr * 1.2 + 6) return;
            var along = (cx - mouth.x) * Math.cos(dir) + (cy - mouth.y) * Math.sin(dir);
            if (along < 0 || along > range) return;
            if (along < bestT) { bestT = along; best = { x: cx, y: cy, r: cr, ref: ref }; }
        }
        var list = npcList();
        for (var i = 0; i < list.length; i++) consider(list[i].x, list[i].y, list[i].r, { kind: 'npc', fish: list[i] });
        try {
            if (mp.active && mp.remotePlayers) {
                var remotes = mp.remotePlayers() || [];
                for (var j = 0; j < remotes.length; j++) consider(remotes[j].x, remotes[j].y, remotes[j].r, { kind: 'player', name: remotes[j].name });
            }
        } catch (e) { /* abaikan */ }
    }
    return { x0: mouth.x, y0: mouth.y, x1: x1, y1: y1, range: range, item: mysteryItem, target: best, locked: !!lock, dir: dir };
}

/* ---------------- Update (dipanggil game.js tiap frame) ---------------- */
function updateSpawnTimer(dt) {
    if (mysteryBoxes.length >= BOX_MAX) return;
    mysterySpawnTimer -= dt;
    if (mysterySpawnTimer <= 0) {
        spawnBox();
        mysterySpawnTimer = randNum(BOX_INTERVAL_MIN, BOX_INTERVAL_MAX);
    }
}
function updateMystery(dt) {
    if (!isPlaying()) return;
    if (mysteryCooldown > 0) mysteryCooldown -= dt;
    if (mysteryChiliTimer > 0) {
        mysteryChiliTimer -= dt;
        /* Cabai Rawit: isi ulang stamina ngebut terus selama efeknya. */
        try {
            var p0 = myPlayer();
            var maxBoost = (typeof difficulty !== 'undefined' && difficulty.boostMax) ? difficulty.boostMax : 1;
            if (p0) p0.boost = maxBoost;
        } catch (e) { /* abaikan */ }
    }
    /* Ledakan: animasi mengecil lalu hilang. */
    for (var bi = mysteryBlasts.length - 1; bi >= 0; bi--) {
        mysteryBlasts[bi].life -= dt;
        if (mysteryBlasts[bi].life <= 0) mysteryBlasts.splice(bi, 1);
    }
    if (isDemoRun()) return;

    /* Spawn box (lokal, atau host di mabar; klien menunggu snapshot host). */
    if (!mp.active || mp.isHost) updateSpawnTimer(dt);

    var p = myPlayer();
    if (!p) return;

    /* Box yang terlalu jauh dibuang (mode lokal/host saja; klien ikut host). */
    if (!isMpClient()) {
        for (var ci = mysteryBoxes.length - 1; ci >= 0; ci--) {
            if (dist2(p.x, p.y, mysteryBoxes[ci].x, mysteryBoxes[ci].y) > BOX_CULL_DIST) removeBox(mysteryBoxes[ci].id);
        }
    }
    /* Goyang box + ambil box dengan mulut. */
    var mouth = mouthOf(p);
    for (var k = 0; k < mysteryBoxes.length; k++) {
        var box = mysteryBoxes[k];
        box.bob += dt * 3;
        if (dist2(mouth.x, mouth.y, box.x, box.y) < mouth.r + BOX_R) {
            takeBox(box);
            break; /* 1 box per frame sudah cukup */
        }
    }

    /* Proyektil: terbang, sumbu meledak, kena ikan, sampai jarak maks. */
    for (var pi = mysteryProjectiles.length - 1; pi >= 0; pi--) {
        var pr = mysteryProjectiles[pi];
        if (pr.kind !== 'placed') {
            pr.x += pr.vx * dt;
            pr.y += pr.vy * dt;
            pr.dist += pr.speed * dt;
            if (pr.item.id === 'rpg') {
                pr.trailT -= dt;
                if (pr.trailT <= 0) {
                    pr.trailT = 0.05;
                    doBurst(pr.x - Math.cos(Math.atan2(pr.vy, pr.vx)) * pr.item.radius * 0.1, pr.y, '#ff9800', 1, 20);
                }
            }
        }
        if (pr.fuse > 0) pr.fuse -= dt;
        var done = false;
        /* Keluar air (atas/bawah) = meledak / gagal. */
        if (pr.y < surfaceY() - 10 || pr.y > floorY() + 10) {
            if (pr.kind === 'single') { doBurst(pr.x, pr.y, '#ffffff', 6, 60); done = true; }
            else { explodeProjectile(pr); done = true; }
        }
        /* Kena ikan NPC. */
        if (!done && pr.kind !== 'placed') {
            var hitCircle = [{ x: pr.x, y: pr.y, r: pr.item.id === 'net' ? 18 : 14 }];
            var list = npcList();
            for (var ni = 0; ni < list.length; ni++) {
                var n = list[ni];
                if (dist2(p.x, p.y, n.x, n.y) > 1600) continue;
                if (dist2(pr.x, pr.y, n.x, n.y) > (n.r * 1.9 + 60)) continue;
                if (shapesHit(hitCircle, fishShape(n))) {
                    if (pr.kind === 'single') {
                        stunNpc(n);
                        doBanner('🕸️ Jaring kena! Ikan itu ke-stun 5 detik!');
                        doBurst(n.x, n.y, '#ffffff', 10, 100);
                        emitEvent('stun', { fish: n });
                    } else {
                        explodeProjectile(pr);
                    }
                    done = true;
                    break;
                }
            }
        }
        /* Granat / bom: sumbu habis = meledak. RPG / granat: jarak
           maks juga meledak di tempat. Jaring: jarak maks = gagal. */
        if (!done && pr.kind === 'single') {
            if (pr.dist >= pr.maxDist) { doBurst(pr.x, pr.y, '#ffffff', 6, 60); done = true; }
        } else if (!done && (pr.kind === 'blast' || pr.kind === 'placed')) {
            /* fuse 0 = tidak pakai sumbu (RPG meledak saat kena / jarak
               maks saja) — jangan sampai meledak di frame pertama. */
            if (pr.item.fuse > 0 && pr.fuse <= 0) { explodeProjectile(pr); done = true; }
            else if (pr.kind === 'blast' && pr.dist >= pr.maxDist) { explodeProjectile(pr); done = true; }
        }
        if (done) mysteryProjectiles.splice(pi, 1);
    }

    /* Ikan NPC yang ke-stun: hitung mundur, lalu balikin kecepatannya. */
    var list2 = npcList();
    for (var si = 0; si < list2.length; si++) {
        var sn = list2[si];
        if (sn.mbStun > 0) {
            sn.mbStun -= dt;
            sn.stunTimer = Math.max(sn.stunTimer || 0, sn.mbStun);
            if (sn.mbStun <= 0) {
                sn.mbStun = 0;
                sn.speedVar = (sn._mbSpeedVar === undefined) ? 1 : sn._mbSpeedVar;
                delete sn._mbSpeedVar;
            }
        }
    }
    refreshItemButton();
}

function resetMystery() {
    mysteryBoxes.length = 0;
    mysteryProjectiles.length = 0;
    mysteryBlasts.length = 0;
    mysteryItem = null;
    mysteryCooldown = 0;
    mysteryChiliTimer = 0;
    mysterySpawnTimer = BOX_FIRST_DELAY;
    pendingTakes = {};
    mboxDirty = false;
    refreshItemButton();
}

/* ---------------- Gambar (canvas, dipanggil render.js) ---------------- */
function drawBoxShape(ctx, x, y, r, t, seed) {
    var pulse = 1 + Math.sin(t * 3 + seed * 6) * 0.08;
    var w = r * 2 * pulse, h = r * 1.5 * pulse;
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 2 + seed * 6) * 4);
    /* glow emas */
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(t * 3);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    /* kotak + tutup */
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#a1887f';
    ctx.fillRect(-w / 2, -h / 2, w, h * 0.35);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(-3, -h / 2, 6, h);
    ctx.fillRect(-w / 2, -h * 0.12, w, 5);
    /* tanda tanya */
    ctx.fillStyle = '#fff';
    ctx.font = 'bold ' + Math.round(r * 0.9) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, h * 0.28);
    ctx.restore();
}
/* pr = proyektil (data logika), sp = posisi layar {x, y}, z = zoom. */
function drawProjectileShape(ctx, pr, sp, z) {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    if (pr.item.id === 'grenade') {
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#37474f';
        ctx.beginPath();
        ctx.arc(0, 0, 12 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#90a4ae';
        ctx.fillRect(6 * z, -3 * z, 8 * z, 6 * z);
        ctx.fillStyle = (Math.floor(nowMs() / 120) % 2 === 0) ? '#ffea00' : '#ff6d00';
        ctx.beginPath();
        ctx.arc(16 * z, -4 * z, 3 * z, 0, Math.PI * 2);
        ctx.fill();
    } else if (pr.item.id === 'rpg') {
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#78909c';
        ctx.fillRect(-16 * z, -4 * z, 28 * z, 8 * z);
        ctx.fillStyle = '#e53935';
        ctx.beginPath();
        ctx.moveTo(12 * z, -6 * z);
        ctx.lineTo(24 * z, 0);
        ctx.lineTo(12 * z, 6 * z);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff9800';
        ctx.beginPath();
        ctx.moveTo(-16 * z, -3 * z);
        ctx.lineTo(-26 * z - Math.random() * 8 * z, 0);
        ctx.lineTo(-16 * z, 3 * z);
        ctx.closePath();
        ctx.fill();
    } else if (pr.item.id === 'net') {
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 16 * z, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-16 * z, 0); ctx.lineTo(16 * z, 0);
        ctx.moveTo(0, -16 * z); ctx.lineTo(0, 16 * z);
        ctx.moveTo(-11 * z, -11 * z); ctx.lineTo(11 * z, 11 * z);
        ctx.moveTo(11 * z, -11 * z); ctx.lineTo(-11 * z, 11 * z);
        ctx.stroke();
    } else if (pr.kind === 'placed') {
        /* Bom Waktu: bola hitam + sumbu berkedip. */
        var blink = (Math.floor(nowMs() / 150) % 2 === 0);
        ctx.fillStyle = '#212121';
        ctx.beginPath();
        ctx.arc(0, 0, 14 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#90a4ae';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -14 * z);
        ctx.quadraticCurveTo(8 * z, -22 * z, 14 * z, -18 * z);
        ctx.stroke();
        ctx.fillStyle = blink ? '#ffea00' : '#ff6d00';
        ctx.beginPath();
        ctx.arc(15 * z, -19 * z, 4 * z, 0, Math.PI * 2);
        ctx.fill();
        /* hitung mundur di atas bom */
        ctx.fillStyle = '#fff';
        ctx.font = 'bold ' + Math.round(13 * z + 4) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(Math.max(0, pr.fuse).toFixed(1), 0, -20 * z);
    }
    ctx.restore();
}
/* Gambar semua elemen mystery di dunia (dipanggil render.js tiap frame).
   toScreen = worldToScreen game, z = zoom layar. */
function drawMysteryWorld(ctx, toScreen, z) {
    if (!ctx || typeof toScreen !== 'function') return;
    var t = nowMs() / 1000;
    var i, p;
    for (i = 0; i < mysteryBoxes.length; i++) {
        var b = mysteryBoxes[i];
        p = toScreen(b.x, b.y);
        if (p.x < -80 || p.x > (typeof screenW !== 'undefined' ? screenW + 80 : 2000) ||
            p.y < -80 || p.y > (typeof screenH !== 'undefined' ? screenH + 80 : 2000)) continue;
        drawBoxShape(ctx, p.x, p.y, Math.max(10, BOX_R * z), t, b.seed);
    }
    for (i = 0; i < mysteryProjectiles.length; i++) {
        var pr = mysteryProjectiles[i];
        p = toScreen(pr.x, pr.y);
        drawProjectileShape(ctx, pr, p, z);
    }
    for (i = 0; i < mysteryBlasts.length; i++) {
        var bl = mysteryBlasts[i];
        p = toScreen(bl.x, bl.y);
        var frac = 1 - clampNum(bl.life / bl.maxLife, 0, 1);
        var rr = bl.r * z * (0.3 + 0.7 * frac);
        ctx.save();
        ctx.globalAlpha = clampNum(bl.life / bl.maxLife, 0, 1);
        ctx.fillStyle = 'rgba(255,152,0,0.35)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff6d00';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
/* Garis bidik: garis putus-putus dari mulut ke arah target auto-aim
   (atau searah berenang kalau tidak ada yang dikunci) + lingkaran
   target di ujung + 🎯 merah di ikan yang dikunci. */
function drawMysteryAim(ctx, toScreen, z) {
    if (!ctx || typeof toScreen !== 'function') return;
    var aim = aimInfo();
    if (!aim) return;
    var a = toScreen(aim.x0, aim.y0);
    var b = toScreen(aim.x1, aim.y1);
    var t = nowMs() / 300;
    ctx.save();
    ctx.strokeStyle = aim.target ? '#ff5252' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    /* titik-titik di sepanjang garis */
    ctx.fillStyle = aim.target ? '#ff5252' : 'rgba(255,255,255,0.9)';
    var segs = 8;
    for (var i = 1; i < segs; i++) {
        var px = a.x + (b.x - a.x) * i / segs, py = a.y + (b.y - a.y) * i / segs;
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }
    /* lingkaran target di ujung garis */
    ctx.strokeStyle = aim.target ? '#ff5252' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x - 20, b.y); ctx.lineTo(b.x - 8, b.y);
    ctx.moveTo(b.x + 8, b.y); ctx.lineTo(b.x + 20, b.y);
    ctx.moveTo(b.x, b.y - 20); ctx.lineTo(b.x, b.y - 8);
    ctx.moveTo(b.x, b.y + 8); ctx.lineTo(b.x, b.y + 20);
    ctx.stroke();
    /* ikan yang kena garis: cincin merah + 🎯 */
    if (aim.target) {
        var tp = toScreen(aim.target.x, aim.target.y);
        var tr = Math.max(10, aim.target.r * z);
        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, tr + 6 + Math.sin(t) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff5252';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('🎯', tp.x, tp.y - tr - 8);
    }
    ctx.restore();
}
/* Bintang-bintang pusing di atas ikan yang ke-stun (sx, sy = posisi
   layar, rPx = radius layar ikan). */
function drawStunStars(ctx, sx, sy, rPx) {
    if (!ctx) return;
    var t = nowMs() / 300;
    ctx.save();
    ctx.fillStyle = '#ffd54f';
    ctx.strokeStyle = '#f57f17';
    ctx.lineWidth = 1;
    for (var k = 0; k < 3; k++) {
        var a = t + k * (Math.PI * 2 / 3);
        var px = sx + Math.cos(a) * rPx * 0.9;
        var py = sy - rPx * 0.9 + Math.sin(a) * rPx * 0.35;
        var s = Math.max(3, rPx * 0.16);
        ctx.beginPath();
        for (var q = 0; q < 10; q++) {
            var aa = -Math.PI / 2 + q * Math.PI / 5;
            var rad = q % 2 === 0 ? s : s * 0.45;
            var vx = px + Math.cos(aa) * rad, vy = py + Math.sin(aa) * rad;
            if (q === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

/* ---------------- Tombol senjata (DOM) ----------------
   Satu slot item, tapi tombolnya mengikuti senjata yang dipegang:
   ikon + nama + warna beda tiap senjata — jadi tiap senjata punya
   tombolnya sendiri di layar. Tombol muncul hanya saat pegang item
   dan sedang main; saat cooldown, tombol redup + hitung mundur. */
var _lastItemBtnText = null;
function refreshItemButton() {
    if (!HAS_DOM) return;
    var btn = null;
    try { btn = document.getElementById('itemBtn'); } catch (e) { return; }
    if (!btn) return;
    var show = !!mysteryItem && isPlaying() && !isDemoRun();
    btn.hidden = !show;
    btn.style.display = show ? '' : 'none';
    if (!show) { _lastItemBtnText = null; return; }
    var label = mysteryItem.emoji + ' ' + mysteryItem.name +
        (mysteryCooldown > 0 ? ' (' + Math.ceil(mysteryCooldown) + ')' : '');
    if (label !== _lastItemBtnText) {
        _lastItemBtnText = label;
        btn.textContent = label;
        btn.className = 'item-btn item-' + mysteryItem.id;
        btn.title = mysteryItem.name + ' — pencet untuk memakai (tombol F)';
    }
    btn.disabled = mysteryCooldown > 0;
}
function bindItemButton() {
    if (!HAS_DOM) return;
    var btn = null;
    try { btn = document.getElementById('itemBtn'); } catch (e) { return; }
    if (!btn) return;
    var lastFire = 0;
    function fire(e) {
        var now = Date.now();
        if (now - lastFire < 500) return;
        lastFire = now;
        useMysteryItem();
    }
    btn.addEventListener('touchend', function (e) {
        try { e.preventDefault(); } catch (err) { /* abaikan */ }
        fire(e);
    }, { passive: false });
    btn.addEventListener('click', fire);
}

/* ---------------- API publik ---------------- */
var Mystery = {
    ITEMS: MYSTERY_ITEMS,
    STUN_TIME: STUN_TIME,
    USE_COOLDOWN: USE_COOLDOWN,
    BOX_MAX: BOX_MAX,
    itemById: itemById,
    rollItem: rollItem,
    grantRandomItem: grantRandomItem,
    grantItem: grantItem,
    held: function () { return mysteryItem; },
    boxes: function () { return mysteryBoxes.slice(); },
    projectiles: function () { return mysteryProjectiles.slice(); },
    blasts: function () { return mysteryBlasts.slice(); },
    cooldownLeft: function () { return Math.max(0, mysteryCooldown); },
    reset: resetMystery,
    update: updateMystery,
    use: useMysteryItem,
    aimInfo: aimInfo,
    findAutoTarget: findAutoTarget,
    canEatTarget: canEatTarget,
    applyBlast: applyBlast,
    stunNpc: stunNpc,
    onBoxList: onBoxList,
    onBoxGone: onBoxGone,
    onBoxDeny: onBoxDeny,
    onRemoteBlast: onRemoteBlast,
    hostTake: hostTake,
    hostTick: hostTick,
    hostBoxes: hostBoxes,
    drawWorld: drawMysteryWorld,
    drawAim: drawMysteryAim,
    drawStunStars: drawStunStars,
    refreshItemButton: refreshItemButton,
    mp: mp,
    setMpMode: function (active, isHost) {
        mp.active = !!active;
        mp.isHost = !!isHost;
        if (mp.active && !mp.isHost) { mysteryBoxes.length = 0; /* tunggu snapshot host */ }
        pendingTakes = {};
        refreshItemButton();
    },
    /* Hook test saja: spawn box di posisi tertentu + beri item tertentu. */
    _spawnBoxAt: spawnBoxAt,
    _grantItem: function (id) { var it = itemById(id); return it ? grantItem(it) : null; },
    _takeBox: takeBox
};
root.Mystery = Mystery;
/* Fungsi global ala sim/ lain (dipakai game.js / render.js). */
root.resetMystery = resetMystery;
root.updateMystery = updateMystery;
root.useMysteryItem = useMysteryItem;
root.drawMysteryWorld = drawMysteryWorld;
root.drawMysteryAim = drawMysteryAim;
root.drawStunStars = drawStunStars;

if (typeof module !== 'undefined' && module.exports) module.exports = Mystery;

/* ---------------- Init (browser saja) ---------------- */
if (HAS_DOM) {
    try { bindItemButton(); } catch (e) { /* abaikan */ }
    try { refreshItemButton(); } catch (e) { /* abaikan */ }
    try {
        window.addEventListener('keydown', function (e) {
            if (!e || (e.key !== 'f' && e.key !== 'F') || e.repeat) return;
            try {
                var ae = document.activeElement;
                if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
            } catch (err) { /* abaikan */ }
            if (useMysteryItem()) { try { e.preventDefault(); } catch (err) { /* abaikan */ } }
        });
    } catch (e) { /* abaikan */ }
}

})(typeof window !== 'undefined' ? window : globalThis);
