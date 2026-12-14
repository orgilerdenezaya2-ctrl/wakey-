/* Wakey black cats: 4 filled (not outline) black cat mascots, 4 moods each.
   Parts have classes (bc-tail, bc-earL/R, bc-eyes, bc-head, bc-body, bc-armL/R) so CSS can animate them. */
'use strict';
(function () {
  let N = 0;
  const LIST = [
    { id: 'noir', name: 'Noir', desc: 'Chubby black kitten with a bell collar' },
    { id: 'bean', name: 'Bean', desc: 'Tiny black kitten in a pink hoodie' },
    { id: 'tux', name: 'Tux', desc: 'Black cat with white socks and a bowtie' },
    { id: 'velvet', name: 'Velvet', desc: 'Fluffy black cat with a sleep mask' },
  ];
  const FUR = '#1d1622', SH = '#0c090f', RIM = '#5e2a52', HI = '#3b2c44', PINK = '#f4a6c0', GOLD = '#f2c14e';
  const EYE = { noir: '#f2c14e', bean: '#8fdc6a', tux: '#6cc4f0', velvet: '#f59a3c' };

  function eyes(k, mood) {
    const col = EYE[k];
    if (mood === 'sleepy') return `<g class="bc-eyes"><path d="M64 96Q78 106 92 96M108 96Q122 106 136 96" stroke="#e9d9ef" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
    if (mood === 'happy') return `<g class="bc-eyes"><path d="M64 98Q78 82 92 98M108 98Q122 82 136 98" stroke="#e9d9ef" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
    const one = (x) => {
      let s = `<ellipse cx="${x}" cy="92" rx="15" ry="${mood === 'excited' ? 19 : 17}" fill="${col}"/>`;
      s += `<ellipse cx="${x}" cy="${mood === 'sad' ? 97 : 93}" rx="${mood === 'excited' ? 11 : 9}" ry="${mood === 'excited' ? 15 : 13}" fill="#0a070c"/>`;
      if (mood === 'excited') s += `<path d="M${x + 5} 80l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/><circle cx="${x - 5}" cy="101" r="2.6" fill="#fff"/>`;
      else s += `<circle cx="${x + 5}" cy="${mood === 'sad' ? 90 : 85}" r="5" fill="#fff"/><circle cx="${x - 4}" cy="${mood === 'sad' ? 103 : 99}" r="2.2" fill="#fff"/>`;
      if (mood === 'sad') s += `<path d="M${x - 17} ${x < 100 ? 78 : 72}L${x + 17} ${x < 100 ? 72 : 78}L${x + 17} 66L${x - 17} 66Z" fill="${k === 'tux' ? FUR : FUR}"/>`;
      return s;
    };
    let s = `<g class="bc-eyes">${one(78)}${one(122)}</g>`;
    if (mood === 'sad') s += `<path d="M64 110q-4 8 0 12q4-4 0-12z" fill="#8fd0ff"/>`;
    return s;
  }
  function mouth(mood) {
    if (mood === 'happy' || mood === 'excited') return `<path d="M88 114Q100 112 112 114Q110 134 100 134Q90 134 88 114Z" fill="#5a1730"/><path d="M93 127Q100 121 107 127Q104 133 100 133Q96 133 93 127Z" fill="${PINK}"/>`;
    if (mood === 'sad') return `<path d="M90 124Q100 116 110 124" stroke="#e9d9ef" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    return `<path d="M90 116Q95 122 100 116Q105 122 110 116" stroke="#e9d9ef" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  function ears(k, mood) {
    const droop = mood === 'sad';
    const L = `<g class="bc-earL"${droop ? ' transform="rotate(-28 62 66)"' : ''}><path d="M50 74L44 22Q46 14 54 18L92 50Z" fill="${FUR}" stroke="${RIM}" stroke-width="3" stroke-linejoin="round"/><path d="M56 62L53 32L80 50Z" fill="${PINK}"/></g>`;
    const R = `<g class="bc-earR"${droop ? ' transform="rotate(28 138 66)"' : ''}><path d="M150 74L156 22Q154 14 146 18L108 50Z" fill="${FUR}" stroke="${RIM}" stroke-width="3" stroke-linejoin="round"/><path d="M144 62L147 32L120 50Z" fill="${PINK}"/></g>`;
    return L + R;
  }
  function head(k) {
    if (k === 'velvet') {
      // fluffy cheeks
      return `<path class="bc-head" d="M42 92C40 58 68 40 100 40C132 40 160 58 158 92L170 100L156 106L166 116L150 118L156 130L136 126C124 138 76 138 64 126L44 130L50 118L34 116L44 106L30 100Z" fill="${FUR}" stroke="${RIM}" stroke-width="3" stroke-linejoin="round"/>`;
    }
    const rx = k === 'bean' ? 62 : 58, ry = k === 'bean' ? 52 : 49;
    return `<ellipse class="bc-head" cx="100" cy="92" rx="${rx}" ry="${ry}" fill="${FUR}" stroke="${RIM}" stroke-width="3"/>`;
  }
  function body(k, mood) {
    let s = `<path class="bc-tail" d="M136 176C178 178 186 132 164 116" stroke="${RIM}" stroke-width="19" fill="none" stroke-linecap="round"/><path class="bc-tail" d="M136 176C178 178 186 132 164 116" stroke="${FUR}" stroke-width="13" fill="none" stroke-linecap="round"/>`;
    if (k === 'tux') s = s.replace(/<\/path>$/, '') + `<circle cx="164" cy="116" r="6.5" fill="#f3eef5"/>`;
    if (k === 'bean') {
      s += `<path class="bc-body" d="M58 186C54 150 70 128 100 128C130 128 146 150 142 186Z" fill="${PINK}" stroke="#c96f93" stroke-width="3"/><path d="M84 164h32v14H84z" rx="4" fill="#e78fb0"/><path d="M92 132v14M108 132v14" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
    } else {
      s += `<ellipse class="bc-body" cx="100" cy="160" rx="44" ry="34" fill="${FUR}" stroke="${RIM}" stroke-width="3"/><ellipse cx="100" cy="166" rx="26" ry="20" fill="${k === 'tux' ? '#f3eef5' : HI}"/>`;
    }
    const pc = k === 'tux' ? '#f3eef5' : (k === 'bean' ? FUR : FUR);
    if (mood === 'excited') {
      s += `<ellipse class="bc-armL" cx="44" cy="128" rx="11" ry="16" transform="rotate(-30 44 128)" fill="${pc}" stroke="${RIM}" stroke-width="3"/><ellipse class="bc-armR" cx="156" cy="128" rx="11" ry="16" transform="rotate(30 156 128)" fill="${pc}" stroke="${RIM}" stroke-width="3"/>`;
    }
    s += `<ellipse cx="82" cy="190" rx="15" ry="9" fill="${pc}" stroke="${RIM}" stroke-width="3"/><ellipse cx="118" cy="190" rx="15" ry="9" fill="${pc}" stroke="${RIM}" stroke-width="3"/>`;
    return s;
  }
  function face(k, mood) {
    let s = '';
    if (k === 'tux') s += `<path d="M100 98C80 98 70 112 72 122C76 136 124 136 128 122C130 112 120 98 100 98Z" fill="#f3eef5"/>`;
    s += `<ellipse cx="62" cy="112" rx="9" ry="5" fill="${PINK}" opacity="${mood === 'sad' ? .25 : .55}"/><ellipse cx="138" cy="112" rx="9" ry="5" fill="${PINK}" opacity="${mood === 'sad' ? .25 : .55}"/>`;
    s += eyes(k, mood);
    s += `<path d="M95 107h10l-5 6z" fill="${PINK}" stroke="${PINK}" stroke-width="2" stroke-linejoin="round"/>`;
    s += mouth(mood).replace(/#e9d9ef/g, k === 'tux' ? '#3a2a40' : '#e9d9ef');
    const wc = k === 'tux' ? '#cfc6da' : '#9d8aab';
    s += `<path d="M58 108l-22-5M58 115l-23 1M142 108l22-5M142 115l23 1" stroke="${wc}" stroke-width="2" stroke-linecap="round" opacity=".8"/>`;
    return s;
  }
  function extras(k, mood) {
    let s = '';
    if (k === 'noir') s += `<path d="M66 136Q100 150 134 136" stroke="${PINK}" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="100" cy="148" r="7" fill="${GOLD}"/><path d="M96 150h8" stroke="#9a6d12" stroke-width="2"/>`;
    if (k === 'tux') s += `<path d="M84 134l16 8-16 8zM116 134l-16 8 16 8z" fill="#7a2a5e"/><circle cx="100" cy="142" r="4.5" fill="#a33d7e"/>`;
    if (k === 'bean') s += `<path d="M40 86C40 46 66 30 100 30C134 30 160 46 160 86" stroke="${PINK}" stroke-width="10" fill="none" stroke-linecap="round" opacity=".0"/>`;
    if (k === 'velvet') s += `<g transform="rotate(-6 100 58)"><rect x="66" y="50" width="68" height="18" rx="9" fill="${PINK}"/><path d="M80 59q6-5 12 0M108 59q6-5 12 0" stroke="#7a2a5e" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><path d="M150 76l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill="${GOLD}"/>`;
    if (mood === 'sleepy') s += `<g class="bc-z" fill="${GOLD}" font-family="Fredoka,Arial Rounded MT Bold,sans-serif" font-weight="700"><text x="150" y="44" font-size="22">Z</text><text x="168" y="26" font-size="15">z</text><text x="180" y="14" font-size="10">z</text></g>`;
    if (mood === 'excited') s += `<g class="bc-spark" fill="${GOLD}"><path d="M24 70l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="M176 64l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><circle cx="30" cy="40" r="3" fill="${PINK}"/><circle cx="172" cy="36" r="3.5" fill="${PINK}"/></g>`;
    if (mood === 'happy') s += `<g class="bc-heart" fill="${PINK}"><path d="M168 50c0-6 8-8 10-2c2-6 10-4 10 2c0 6-10 12-10 12s-10-6-10-12z"/></g>`;
    return s;
  }
  function svg(k, mood, cls) {
    if (!EYE[k]) k = 'noir';
    mood = mood || 'happy';
    N++;
    return `<svg class="bcat bc-${k} bc-m-${mood} ${cls || ''}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><ellipse cx="100" cy="196" rx="60" ry="5" fill="#000" opacity=".25"/>${body(k, mood)}<g class="bc-face">${ears(k, mood)}${head(k)}${face(k, mood)}</g>${extras(k, mood)}</svg>`;
  }
  function inner(k, mood) { return body(k, mood) + `<g class="bc-face">${ears(k, mood)}${head(k)}${face(k, mood)}</g>` + extras(k, mood); }
  /* app logo / icon: the cat asleep on a plum tile. sc = cat scale (smaller for maskable icons) */
  function logo(k, cls, sc, round) {
    sc = sc || .9; const off = 100 - 100 * sc;
    return `<svg class="${cls || ''}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-label="Wakey"><rect width="200" height="200" rx="${round === 0 ? 0 : 46}" fill="#4a1838"/><g transform="translate(${off} ${off + 4 * sc}) scale(${sc})">${inner(k, 'sleepy')}</g></svg>`;
  }
  window.BlackCat = { LIST, svg, logo, MOODS: ['sleepy', 'happy', 'excited', 'sad'] };
})();
