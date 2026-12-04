'use strict';

// The two milestones of a run, each with its own time record per difficulty (see sim/records.js),
// and the texts of the dialog shown on reaching it (ui/dialogs.js).
const MILESTONES = {
  king: {
    storage: 'fishFrenzy.bestKingTime.',
    icon: '👑',
    title: 'Kamu Raja Laut!',
    sub: 'Kamu sudah sampai di puncak rantai makanan. Terus tumbuh sampai ukuran maksimal!',
    epic: false
  },
  max: {
    storage: 'fishFrenzy.bestMaxTime.',
    icon: '🐋',
    title: 'Ukuran maksimal tercapai!',
    sub: 'Kamu ikan terbesar di laut — ini sudah sebesar-besarnya. Mulai sekarang, makan tidak akan membuatmu lebih besar lagi.',
    epic: true
  }
};
