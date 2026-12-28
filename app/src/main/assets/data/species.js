'use strict';

// Species: the visual identity of every fish in the sea. The game used to draw every fish with the
// same generic body, coloured only by its size tier (STAGES) — so a whole screen of small fish read as
// one orange swarm. Each species below has its own body colour, proportions (stretch along the body
// axis), swim speed and canvas-drawn markings (decor, drawn clipped to the body outline by drawFish).
// The ray is a different body plan entirely (drawRay in render/render.js).
//
// Bands overlap on purpose: a radius is usually covered by several species, so the same size class
// still shows different fish. `weight` is the spawn weight inside the band. The plain 'fish' entry
// keeps the classic generic look in the mix everywhere (its colour is null = the stage colour).
const SPECIES = [
  // --- Small fish: what a new fry meets (r 5–34) ---
  { id: 'sardine', name: 'Sarden',    minR: 5,  maxR: 22,  weight: 3,   color: '#b0bec5', speedMul: 1.18, stretch: 1.25, shape: 'fish', decor: 'sardine' },
  { id: 'clown',   name: 'Ikan Badut',  minR: 8,  maxR: 26,  weight: 3,   color: '#ff7f2a', speedMul: 1.0,  stretch: 0.9,  shape: 'fish', decor: 'clown' },
  { id: 'puffer',  name: 'Ikan Buntal', minR: 10, maxR: 30,  weight: 2,   color: '#fdd835', speedMul: 0.7,  stretch: 0.8,  shape: 'fish', decor: 'puffer' },
  { id: 'angel',   name: 'Ikan Malaikat',  minR: 10, maxR: 34,  weight: 2,   color: '#7e57c2', speedMul: 0.95, stretch: 0.75, shape: 'fish', decor: 'angel' },
  // --- Medium fish: met once the player is a Small Fish (r 30–160) ---
  { id: 'parrot',  name: 'Ikan Kakatua', minR: 30, maxR: 120, weight: 2,   color: '#26a69a', speedMul: 1.0,  stretch: 1.0,  shape: 'fish', decor: 'parrot' },
  { id: 'tuna',    name: 'Tuna',       minR: 36, maxR: 160, weight: 2,   color: '#37474f', speedMul: 1.28, stretch: 1.25, shape: 'fish', decor: 'tuna' },
  // --- Big fish: predators and giants (r 110–500) ---
  { id: 'ray',     name: 'Ikan Pari',   minR: 110, maxR: 320, weight: 1.5, color: '#5d4037', speedMul: 0.9,  stretch: 1.0,  shape: 'ray' },
  { id: 'shark',   name: 'Hiu',      minR: 150, maxR: 430, weight: 1.5, color: '#607d8b', speedMul: 1.05, stretch: 1.15, shape: 'fish', decor: 'shark' },
  { id: 'orca',    name: 'Paus Pembunuh',       minR: 190, maxR: 500, weight: 1.2, color: '#212121', speedMul: 0.95, stretch: 1.05, shape: 'fish', decor: 'orca' },
  // --- The classic generic fish, still in the mix at every size ---
  { id: 'fish',    name: 'Ikan',       minR: 5,  maxR: 500, weight: 0.7, color: null,      speedMul: 1.0,  stretch: 1.0,  shape: 'fish', decor: null }
];
const SPECIES_BY_ID = {};
for (const s of SPECIES) SPECIES_BY_ID[s.id] = s;

// Weighted pick among the species whose size band holds r; the generic 'fish' is always an option,
// so no radius ever comes up empty.
function pickSpecies(r) {
  let total = 0;
  for (const s of SPECIES) if (r >= s.minR && r <= s.maxR) total += s.weight;
  let roll = Math.random() * total;
  for (const s of SPECIES) {
    if (r < s.minR || r > s.maxR) continue;
    roll -= s.weight;
    if (roll <= 0) return s;
  }
  return SPECIES_BY_ID.fish;
}

// ---------- Species markings ----------
// Each decor draws in the fish's local frame (x along the body, -1.78r tail … 1.04r snout; y ±0.72r),
// clipped to the body outline, so nothing can spill outside the fish. Deterministic on purpose:
// the same species always looks the same.
function drawSpeciesDecor(ctx, r, decor) {
  ctx.save();
  ctx.lineCap = 'round';
  switch (decor) {
    case 'clown': {
      // three white bands with a dark rim: head, middle, tail
      for (const bx of [0.58, 0.08, -0.48]) {
        ctx.fillStyle = '#fff8f0';
        ctx.beginPath();
        ctx.ellipse(bx * r, 0, 0.09 * r, 0.6 * r, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,20,20,0.65)';
        ctx.lineWidth = Math.max(0.8, r * 0.03);
        ctx.stroke();
      }
      break;
    }
    case 'sardine': {
      // dark steel-blue back stripe, pale silver belly
      ctx.fillStyle = '#546e7a';
      ctx.beginPath();
      ctx.ellipse(-0.05 * r, -0.52 * r, 0.95 * r, 0.16 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(0.05 * r, 0.42 * r, 0.7 * r, 0.16 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'puffer': {
      // short spikes pointing inward from the body edge, plus dark spots
      ctx.fillStyle = 'rgba(120,80,0,0.55)';
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + 0.3;
        const ex = Math.cos(a) * 0.95 * r, ey = Math.sin(a) * 0.62 * r;
        const ix = Math.cos(a) * 0.72 * r, iy = Math.sin(a) * 0.47 * r;
        const px = Math.cos(a + 0.22) * 0.95 * r, py = Math.sin(a + 0.22) * 0.62 * r;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ix, iy);
        ctx.lineTo(px, py);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(60,40,0,0.4)';
      for (const [sx, sy, sr] of [[0.3, -0.2, 0.09], [-0.2, 0.15, 0.11], [0.55, 0.25, 0.07], [-0.55, -0.25, 0.08], [0.05, 0.35, 0.07]]) {
        ctx.beginPath();
        ctx.arc(sx * r, sy * r, sr * r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'angel': {
      // dark vertical bands and a warm orange belly patch (the long fins stay inside the disc body)
      ctx.fillStyle = 'rgba(30,10,50,0.35)';
      for (const bx of [-0.15, 0.35]) {
        ctx.beginPath();
        ctx.ellipse(bx * r, 0, 0.1 * r, 0.62 * r, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,112,67,0.55)';
      ctx.beginPath();
      ctx.ellipse(0.1 * r, 0.45 * r, 0.55 * r, 0.2 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,59,0.8)';
      ctx.beginPath();
      ctx.ellipse(0.45 * r, -0.45 * r, 0.22 * r, 0.08 * r, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'parrot': {
      // pale beak bump at the snout and a pink stripe along the flank
      ctx.fillStyle = '#f8bbd0';
      ctx.beginPath();
      ctx.ellipse(0.92 * r, 0.05 * r, 0.14 * r, 0.1 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(244,143,177,0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 0.1 * r, 0.8 * r, 0.12 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tuna': {
      // yellow finlets along the top edge and a dark blue back band
      ctx.fillStyle = '#1565c0';
      ctx.beginPath();
      ctx.ellipse(-0.05 * r, -0.55 * r, 0.9 * r, 0.14 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fdd835';
      for (const fx of [-0.55, -0.35, -0.15, 0.05]) {
        ctx.beginPath();
        ctx.moveTo(fx * r, -0.62 * r);
        ctx.lineTo((fx + 0.09) * r, -0.62 * r);
        ctx.lineTo((fx + 0.045) * r, -0.42 * r);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'shark': {
      // gill slits and a pale belly
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 0.48 * r, 0.7 * r, 0.18 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,30,40,0.55)';
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      for (const gx of [0.28, 0.16, 0.04]) {
        ctx.beginPath();
        ctx.moveTo(gx * r, -0.28 * r);
        ctx.quadraticCurveTo((gx - 0.05) * r, 0, gx * r, 0.28 * r);
        ctx.stroke();
      }
      break;
    }
    case 'orca': {
      // white belly patch and the white patch behind the eye
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(0.05 * r, 0.45 * r, 0.62 * r, 0.2 * r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0.62 * r, -0.3 * r, 0.16 * r, 0.1 * r, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}
