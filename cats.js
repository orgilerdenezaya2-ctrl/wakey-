/* Wakey mascots: six fully illustrated cats, each with 4 moods (sleepy, happy, excited, sad) */
'use strict';
(function () {
  let N = 0;
  const OL = '#2a1418';
  const LIST = [
    { id: 'mochi', name: 'Mochi', desc: 'Chubby grey loaf in a blanket' },
    { id: 'biscuit', name: 'Biscuit', desc: 'Orange tabby with an alarm clock' },
    { id: 'luna', name: 'Luna', desc: 'Black cat under the moon' },
    { id: 'snowball', name: 'Snowball', desc: 'Fluffy white cat with a bow' },
    { id: 'mocha', name: 'Mocha', desc: 'Siamese in a cosy scarf' },
    { id: 'pudding', name: 'Pudding', desc: 'Calico in a nightcap' },
  ];
  const C = {
    mochi: { b: '#bfc2cc', s: '#8d91a1', hi: '#e4e6ee', belly: '#f1f2f6', ear: '#f5b3c2', eye: '#4b3a5c' },
    biscuit: { b: '#f4a85c', s: '#d4762c', hi: '#ffd29e', belly: '#fde7cc', ear: '#f7a9a0', eye: '#5a8f3c', stripe: '#c2611f' },
    luna: { b: '#2f2838', s: '#15111a', hi: '#5a4e68', belly: '#41384c', ear: '#c97a92', eye: '#e8d25a' },
    snowball: { b: '#fbf8f5', s: '#ddd3ca', hi: '#ffffff', belly: '#ffffff', ear: '#f7b8c6', eye: '#6aa9e0' },
    mocha: { b: '#f4e7d4', s: '#d6c0a2', hi: '#fffaf1', belly: '#fffaf1', ear: '#5b4033', eye: '#5aa8e6', point: '#5b4033' },
    pudding: { b: '#fbf6f0', s: '#e0d4c6', hi: '#ffffff', belly: '#ffffff', ear: '#f5b3c2', eye: '#d79a2b', p1: '#f0a050', p2: '#2e2630' },
  };
  const HEAD = 'M54 92C52 60 74 44 100 44C126 44 148 60 146 92C150 100 147 112 139 118C126 131 74 131 61 118C53 112 50 100 54 92Z';
  const BODY = 'M66 118C46 138 44 176 58 188H142C156 176 154 138 134 118Z';
  const LOAF = 'M34 188C30 146 64 122 100 122C136 122 170 146 166 188Z';
  const earL = (c, inner) => `<path d="M60 74L57 30Q60 25 66 28L92 50Z" fill="${c}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 64L63 38L84 52Z" fill="${inner}"/>`;
  const earR = (c, inner) => `<path d="M140 74L143 30Q140 25 134 28L108 50Z" fill="${c}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M136 64L137 38L116 52Z" fill="${inner}"/>`;

  function eyes(mood, col, lid) {
    const big = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="13" fill="${col}" stroke="${OL}" stroke-width="3"/><ellipse cx="${x}" cy="${y + 1}" rx="6.5" ry="9" fill="${OL}"/><circle cx="${x + 4}" cy="${y - 5}" r="4.2" fill="#fff"/><circle cx="${x - 4}" cy="${y + 6}" r="2" fill="#fff"/>`;
    if (mood === 'sleepy') return `<path d="M69 94Q80 102 91 94M109 94Q120 102 131 94" stroke="${OL}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M70 95l-4 3M90 95l4 3M110 95l-4 3M130 95l4 3" stroke="${OL}" stroke-width="2.5" stroke-linecap="round"/>`;
    if (mood === 'happy') return `<path d="M69 97Q80 83 91 97M109 97Q120 83 131 97" stroke="${OL}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
    if (mood === 'excited') return big(80, 92) + big(120, 92) + `<path d="M62 74l6 4M138 74l-6 4" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>`;
    return big(80, 95) + big(120, 95) + `<path d="M68 85Q80 78 92 84V86H68ZM108 84Q120 78 132 85V86H108Z" fill="${lid}"/><path d="M66 86Q78 84 90 77M134 86Q122 84 110 77" stroke="${OL}" stroke-width="3.5" stroke-linecap="round"/><path d="M72 110Q66 120 72 124Q78 120 72 110Z" fill="#8fd0ff" stroke="#4a8fc4" stroke-width="1.5"/>`;
  }
  function mouth(mood) {
    if (mood === 'excited') return `<path d="M90 110Q100 128 110 110Z" fill="#8a2236" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/><path d="M95 117Q100 124 105 117Z" fill="#f2879c"/>`;
    if (mood === 'sad') return `<path d="M92 118Q100 110 108 118" stroke="${OL}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return `<path d="M91 110Q95.5 116 100 110Q104.5 116 109 110" stroke="${OL}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  const face = (k, mood, c) => `${eyes(mood, c.eye, c.b)}
<path d="M95 103Q100 100 105 103Q102 108 100 108Q98 108 95 103Z" fill="#f28ca0" stroke="${OL}" stroke-width="2"/>${mouth(mood)}
${mood !== 'sad' ? `<ellipse cx="66" cy="110" rx="9" ry="5.5" fill="#ff8fa3" opacity="${mood === 'sleepy' ? .35 : .6}"/><ellipse cx="134" cy="110" rx="9" ry="5.5" fill="#ff8fa3" opacity="${mood === 'sleepy' ? .35 : .6}"/>` : ''}
<path d="M56 104l-20-5M56 110l-21 1M144 104l20-5M144 110l21 1" stroke="${k === 'luna' ? '#cfc6da' : OL}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
  const zz = m => m === 'sleepy' ? `<g font-family="Fredoka,sans-serif" font-weight="700" fill="var(--ac,#d4a849)" stroke="${OL}" stroke-width="1"><text class="zz" x="152" y="56" font-size="22">z</text><text class="zz2" x="168" y="38" font-size="16">z</text></g>` : '';
  const sparkle = (x, y, s, col) => `<path d="M${x} ${y - s}Q${x + s * .2} ${y - s * .2} ${x + s} ${y}Q${x + s * .2} ${y + s * .2} ${x} ${y + s}Q${x - s * .2} ${y + s * .2} ${x - s} ${y}Q${x - s * .2} ${y - s * .2} ${x} ${y - s}Z" fill="${col}"/>`;
  const tearsOrSparks = m => m === 'excited' ? sparkle(30, 50, 9, 'var(--ac,#d4a849)') + sparkle(172, 120, 7, 'var(--ac,#d4a849)') + sparkle(40, 140, 5, '#fff') : '';

  function cat(k, mood = 'sleepy', cls = 'cat') {
    const c = C[k] || C.mochi, id = 'ct' + (++N), g = `url(#${id}g)`, sad = mood === 'sad';
    const defs = `<defs><radialGradient id="${id}g" cx="40%" cy="32%" r="75%"><stop offset="0" stop-color="${c.hi}"/><stop offset=".55" stop-color="${c.b}"/><stop offset="1" stop-color="${c.s}"/></radialGradient>
<clipPath id="${id}h"><path d="${HEAD}"/></clipPath><clipPath id="${id}b"><path d="${k === 'mochi' ? LOAF : BODY}"/></clipPath>
<radialGradient id="${id}m" cx="50%" cy="62%" r="45%"><stop offset="0" stop-color="${c.point || c.s}" stop-opacity=".95"/><stop offset=".6" stop-color="${c.point || c.s}" stop-opacity=".45"/><stop offset="1" stop-color="${c.point || c.s}" stop-opacity="0"/></radialGradient></defs>`;
    const earTilt = sad ? ['rotate(-14 72 60)', 'rotate(14 128 60)'] : ['', ''];
    const earCol = k === 'mocha' ? c.point : g, earIn = k === 'mocha' ? '#8a6a58' : c.ear;
    let back = '', body = '', front = '', headDeco = '', top = '';
    const tail = (d, col) => `<path d="${d}" stroke="${OL}" stroke-width="19" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="round"/>`;
    const paws = (col) => `<ellipse cx="82" cy="186" rx="15" ry="10" fill="${col}" stroke="${OL}" stroke-width="4"/><ellipse cx="118" cy="186" rx="15" ry="10" fill="${col}" stroke="${OL}" stroke-width="4"/><path d="M78 184v5M86 184v5M114 184v5M122 184v5" stroke="${OL}" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
    const stdBody = (tailCol = c.b) => tail('M138 178C178 182 186 146 166 128', tailCol) + `<path d="${BODY}" fill="${g}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="100" cy="160" rx="25" ry="24" fill="${c.belly}" opacity=".9"/>`;

    if (k === 'mochi') {
      body = tail('M150 176C182 176 186 154 172 142', c.b) + `<path d="${LOAF}" fill="${g}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="100" cy="160" rx="34" ry="20" fill="${c.belly}" opacity=".8"/>`;
      front = `<ellipse cx="84" cy="184" rx="13" ry="8" fill="${c.b}" stroke="${OL}" stroke-width="3.5"/><ellipse cx="116" cy="184" rx="13" ry="8" fill="${c.b}" stroke="${OL}" stroke-width="3.5"/>
<path d="M30 172Q100 150 170 172L172 196H28Z" fill="var(--b2,#5a0f1e)" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M40 178Q100 160 160 178M36 188Q100 170 164 188" stroke="var(--ac,#d4a849)" stroke-width="3" fill="none" stroke-dasharray="6 6" opacity=".8"/>`;
      if (mood === 'sleepy') headDeco = `<path d="M62 62Q92 22 136 40Q152 46 162 30L170 38Q162 62 134 56Q100 48 70 70Z" fill="var(--b2,#5a0f1e)" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="168" cy="30" r="9" fill="#fff" stroke="${OL}" stroke-width="3"/>`;
    } else if (k === 'biscuit') {
      body = stdBody() + `<g clip-path="url(#${id}b)" stroke="${c.stripe}" stroke-width="6" stroke-linecap="round" fill="none"><path d="M60 140q10 4 14 14M56 158q10 2 14 12M140 140q-10 4-14 14M144 158q-10 2-14 12"/></g>`;
      back = `<g stroke="${c.stripe}" stroke-width="6" stroke-linecap="round"><path d="M176 140l-10 4M180 156l-11 1"/></g>`;
      headDeco = `<g clip-path="url(#${id}h)" stroke="${c.stripe}" stroke-width="6" stroke-linecap="round"><path d="M100 46v14M88 48l3 12M112 48l-3 12M54 92l12 2M54 102l11-1M146 92l-12 2M146 102l-11-1"/></g>`;
      front = paws(c.b) + `<g transform="translate(100 168)"><path d="M-14-16a9 9 0 0 1 12-4zM14-16a9 9 0 0 0-12-4z" fill="var(--ac,#d4a849)" stroke="${OL}" stroke-width="2.5"/><circle r="17" fill="var(--ac,#d4a849)" stroke="${OL}" stroke-width="3.5"/><circle r="12" fill="#fff8ec"/><path d="M0-8V0l6 4" stroke="${OL}" stroke-width="2.5" stroke-linecap="round" fill="none"/></g>
<ellipse cx="80" cy="172" rx="11" ry="8" fill="${c.b}" stroke="${OL}" stroke-width="3.5"/><ellipse cx="120" cy="172" rx="11" ry="8" fill="${c.b}" stroke="${OL}" stroke-width="3.5"/>`;
    } else if (k === 'luna') {
      back = `<path d="M178 30a26 26 0 1 1-30-22a20 20 0 1 0 30 22z" fill="var(--ac,#d4a849)" opacity=".95"/>${sparkle(30, 34, 7, '#fff')}${sparkle(20, 96, 5, 'var(--ac,#d4a849)')}${sparkle(176, 96, 4, '#fff')}`;
      body = stdBody();
      front = paws(c.b) + `<path d="M70 124Q100 136 130 124" stroke="var(--b2,#7a0d1c)" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="100" cy="135" r="7" fill="var(--ac,#d4a849)" stroke="${OL}" stroke-width="2.5"/><path d="M95 136h10" stroke="${OL}" stroke-width="1.5"/>`;
    } else if (k === 'snowball') {
      const fl = (cx, cy, rx, ry, n, r) => [...Array(n)].map((_, i) => { const a = i / n * Math.PI * 2; return `<circle cx="${(cx + rx * Math.cos(a)).toFixed(1)}" cy="${(cy + ry * Math.sin(a)).toFixed(1)}" r="${r}"/>`; }).join('');
      back = `<g fill="${c.b}" stroke="${OL}" stroke-width="4">${fl(100, 88, 48, 42, 14, 12)}${fl(100, 156, 46, 32, 14, 12)}</g><g fill="${c.b}">${fl(100, 88, 48, 42, 14, 10)}${fl(100, 156, 46, 32, 14, 10)}</g>`;
      body = tail('M138 178C186 186 190 140 170 124', c.b) + `<path d="${BODY}" fill="${g}"/><ellipse cx="100" cy="156" rx="28" ry="26" fill="#fff"/>`;
      front = paws(c.b);
      top = `<g transform="translate(140 46) rotate(20)"><path d="M0 0L-16-10V10ZM0 0L16-10V10Z" fill="#f48fb1" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/><circle r="5" fill="#e86a96" stroke="${OL}" stroke-width="2.5"/></g>`;
    } else if (k === 'mocha') {
      body = stdBody(c.point) + `<g clip-path="url(#${id}b)"><ellipse cx="100" cy="196" rx="60" ry="16" fill="${c.point}" opacity=".35"/></g>`;
      headDeco = `<g clip-path="url(#${id}h)"><ellipse cx="100" cy="104" rx="38" ry="32" fill="url(#${id}m)"/></g>`;
      front = paws(c.point) + `<path d="M62 120Q100 140 138 120L140 132Q100 152 60 132Z" fill="var(--b2,#5a0f1e)" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M118 134l4 26l12-4l-6-24z" fill="var(--b2,#5a0f1e)" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M122 160l-1 6M127 158l0 6M132 156l1 6" stroke="var(--ac,#d4a849)" stroke-width="2.5" stroke-linecap="round"/><path d="M70 128Q100 142 130 128" stroke="var(--ac,#d4a849)" stroke-width="2" fill="none" stroke-dasharray="4 5"/>`;
    } else if (k === 'pudding') {
      body = stdBody(c.p1) + `<g clip-path="url(#${id}b)"><path d="M54 120Q78 128 74 152Q60 162 46 150Z" fill="${c.p1}"/><path d="M128 150Q150 140 160 168L150 192Q126 180 128 150Z" fill="${c.p2}"/></g>`;
      headDeco = `<g clip-path="url(#${id}h)"><path d="M50 60Q78 50 86 70Q80 92 52 94Z" fill="${c.p1}"/><path d="M118 44Q150 50 150 84Q132 80 122 66Z" fill="${c.p2}"/></g>`;
      front = paws(c.b);
      top = `<path d="M58 64Q86 26 128 38Q150 44 166 70L156 80Q140 58 120 56Q92 52 70 76Z" fill="#fff6ea" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M76 50l8 14M96 42l4 15M116 41l0 15M136 48l-6 13" stroke="var(--b2,#5a0f1e)" stroke-width="6" stroke-linecap="round"/><circle cx="164" cy="80" r="9" fill="var(--ac,#d4a849)" stroke="${OL}" stroke-width="3"/>`;
    }
    const headShape = k === 'snowball' ? `<path d="${HEAD}" fill="${g}"/>` : `<path d="${HEAD}" fill="${g}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>`;
    return `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true">${defs}${back}
<g transform="${earTilt[0]}">${earL(earCol, earIn)}</g><g transform="${earTilt[1]}">${earR(earCol, earIn)}</g>
${body}${headShape}${headDeco}${face(k, mood, c)}${front}${top}${tearsOrSparks(mood)}${zz(mood)}</svg>`;
  }
  window.CatArt = { LIST, svg: cat };
})();
