/* Fish Frenzy — Perbaikan deteksi makan: mulut vs badan dari sisi mana pun (node).
 *
 * Memuat constants.js + sim/fish.js ASLI di vm (tanpa DOM, tanpa game):
 * clamp/dist di-stub (1 baris, sama seperti core/utils.js). Yang dites:
 * mulut pemain ke perut/punggung/kepala/buntut mangsa = makan; ekor atau
 * sisi badan pemain ke mangsa = TIDAK makan; ikan lebih besar tetap
 * tidak bisa dimakan (aturan EAT_MARGIN di player.js tidak berubah);
 * dan kasus pembeda: gigitan menyamping yang dulu MISS sekarang HIT.
 *
 * Jalankan: node tests/makan-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const sandbox = {
    console,
    Math,
    // Stub core/utils.js (dipakai fish.js): clamp + dist
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
};
vm.createContext(sandbox);
for (const f of ['constants.js', path.join('sim', 'fish.js')]) {
    vm.runInContext(fs.readFileSync(path.join(ASSETS, f), 'utf8'), sandbox, { filename: f });
}
const mouthCircle = vm.runInContext('mouthCircle', sandbox);
const mouthHitsFish = vm.runInContext('mouthHitsFish', sandbox);
const fishCircles = vm.runInContext('fishCircles', sandbox);
const circlesOverlap = vm.runInContext('circlesOverlap', sandbox);
const EAT_MARGIN = vm.runInContext('EAT_MARGIN', sandbox);

console.log('== Fish Frenzy — Deteksi makan mulut vs badan ==');

/* Pemain r=30 (mulut r=9.6, pusat mulut 21.6 di depan pusat), mangsa r=20. */
const RP = 30, RN = 20;
function mouthAt(x, y) { return { x, y, r: 0.32 * RP }; }
function preyAt(x, y, heading) { return { x, y, r: RN, heading: heading || 0 }; }
/* Tes logika lama (mulut vs lingkaran kecil FISH_HIT) untuk kasus pembeda. */
function oldHits(mouth, prey) {
    return circlesOverlap([mouth], fishCircles(prey.x, prey.y, prey.r, prey.heading));
}

/* 1. Mulut ke tengah badan (perut) dari samping tegak lurus = makan. */
check('mulut ke perut dari samping = makan', mouthHitsFish(mouthAt(0, 20), preyAt(0, 0)));
check('mulut ke punggung dari samping atas = makan', mouthHitsFish(mouthAt(0, -20), preyAt(0, 0)));
/* 2. Baru menyentuh perut (mulut menempel di sisi badan) = makan; celah terlihat = tidak. */
check('mulut baru menempel di perut = makan', mouthHitsFish(mouthAt(0, 23), preyAt(0, 0)));
check('mulut masih ada celah dari perut = TIDAK makan', !mouthHitsFish(mouthAt(0, 25), preyAt(0, 0)));
/* 3. Kasus pembeda: gigitan menyamping yang dulu MISS, sekarang HIT. */
check('gigitan menyamping: dulu MISS (logika lama)', !oldHits(mouthAt(0, 21.7), preyAt(0, 0)));
check('gigitan menyamping: sekarang HIT (logika baru)', mouthHitsFish(mouthAt(0, 21.7), preyAt(0, 0)));
/* 4. Mulut ke kepala dari depan = makan (perilaku lama tetap). */
check('mulut ke kepala dari depan = makan', mouthHitsFish(mouthAt(23, 0), preyAt(0, 0)));
check('mulut hampir menyentuh kepala = makan', mouthHitsFish(mouthAt(30, 0), preyAt(0, 0)));
check('mulut masih jauh dari kepala = TIDAK makan', !mouthHitsFish(mouthAt(34, 0), preyAt(0, 0)));
/* 5. Mulut ke buntut / sirip ekor dari belakang = makan (perilaku lama tetap). */
check('mulut ke sirip ekor dari belakang = makan', mouthHitsFish(mouthAt(-30, 0), preyAt(0, 0)));
check('mulut ke ujung ekor = makan', mouthHitsFish(mouthAt(-40, 0), preyAt(0, 0)));
check('mulut masih jauh dari ekor = TIDAK makan', !mouthHitsFish(mouthAt(-48, 0), preyAt(0, 0)));
/* 6. Diagonal ke badan = makan. */
check('mulut diagonal ke badan = makan', mouthHitsFish(mouthAt(14, 14), preyAt(0, 0)));
/* 7. Mangsa menghadap arah lain: sisi badan tetap kena dari arah mana pun. */
check('mangsa menghadap bawah, mulut dari samping = makan',
    mouthHitsFish(mouthAt(-20, 0), preyAt(0, 0, Math.PI / 2)));
check('mangsa menghadap kiri, mulut dari samping = makan',
    mouthHitsFish(mouthAt(0, 20), preyAt(0, 0, Math.PI)));
check('mangsa menghadap atas, mulut dari samping = makan',
    mouthHitsFish(mouthAt(20, 0), preyAt(0, 0, -Math.PI / 2)));
/* 8. Yang dihitung HANYA mulut: ekor / sisi badan pemain ke mangsa = TIDAK makan.
 * (Mulut pemain di (21.6, 0); mangsa menempel di ekor pemain / di sisi pemain.) */
const playerMouth = mouthCircle(0, 0, RP, 0);
check('mulut pemain di depan (sanity)', playerMouth.x === 0.72 * RP && playerMouth.r === 0.32 * RP);
check('mangsa menempel di ekor pemain = TIDAK makan',
    !mouthHitsFish(playerMouth, preyAt(-39, 0)));
check('mangsa menempel di sisi badan pemain = TIDAK makan',
    !mouthHitsFish(playerMouth, preyAt(0, 36)));
check('mangsa menempel di sisi kepala pemain = TIDAK makan',
    !mouthHitsFish(playerMouth, preyAt(21.6, 36)));
/* 9. Aturan ukuran tidak berubah: hanya ikan yang lebih kecil yang bisa dimakan. */
function canEat(eaterR, preyR) { return eaterR > preyR * EAT_MARGIN; }
check('EAT_MARGIN masih 1.15', EAT_MARGIN === 1.15);
check('30 bisa makan 20', canEat(30, 20));
check('20 TIDAK bisa makan 20 (sama besar)', !canEat(20, 20));
check('20 TIDAK bisa makan 30 (lebih besar)', !canEat(20, 30));
/* 10. Mangsa jauh lebih kecil tetap kena; fungsi tidak throw untuk heading apa pun. */
check('mulut ke tengah mangsa kecil (r=5) = makan',
    mouthHitsFish(mouthAt(0, 0), { x: 0, y: 0, r: 5, heading: 2.5 }));
/* 11. Kode pemakai benar-benar memakai aturan baru + penjaga ukuran masih ada. */
const playerSrc = fs.readFileSync(path.join(ASSETS, 'sim', 'player.js'), 'utf8');
const npcSrc = fs.readFileSync(path.join(ASSETS, 'sim', 'npc.js'), 'utf8');
check('player.js: makan NPC pakai mouthHitsFish', playerSrc.includes('mouthHitsFish(pm[0], n)'));
check('player.js: penjaga ukuran EAT_MARGIN masih ada', playerSrc.includes('player.r > n.r * EAT_MARGIN'));
check('player.js: dimakan predator pakai mouthHitsFish', playerSrc.includes('mouthHitsFish(mouthCircle(n.x, n.y, n.r, n.heading), player)'));
check('player.js: penjaga dimakan EAT_MARGIN masih ada', playerSrc.includes('n.r > player.r * EAT_MARGIN'));
check('npc.js: NPC makan NPC pakai mouthHitsFish', npcSrc.includes('mouthHitsFish(m[0], o)'));
check('fishCircles lama tetap ada (dipakai sengat ubur-ubur / camar)', playerSrc.includes('fishCircles('));

console.log('\n' + PASS + ' lolos, ' + FAIL + ' gagal.');
process.exit(FAIL ? 1 : 0);
