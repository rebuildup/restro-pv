    function renderDepthWindow(uid, s, opts) {
      const { ghost, midFlight } = opts || {};
      let rx = s.x, ry = s.y, rw = s.w, rh = s.h, op = 1, dash = '';
      if (ghost) { op = 0.22; dash = 'stroke-dasharray="10 6"'; }
      else if (midFlight && s.exitTo) {
        const t = 0.45;
        const sc = 1 + (s.exitTo.scale - 1) * t;
        rx = Math.round(s.x + (s.exitTo.x - s.x) * t);
        ry = Math.round(s.y + (s.exitTo.y - s.y) * t);
        rw = Math.round(s.w * sc);
        rh = Math.round(s.h * sc);
        op = 0.94;
      }

      const cid = `clip-d-${uid}-${s.id}-${ghost ? 'g' : midFlight ? 'm' : 'n'}`;
      const filt = ghost ? '' : `filter="url(#dsh-${uid}-${s.depth})"`;
      let inner = '';

      if (s.id === 'D1-BACK') {
        const cols = [TOKENS.accent, TOKENS.secondary, '#71717a', '#52525b', TOKENS.secondary, '#71717a'];
        inner = [0,1,2,3,4,5].map(i => `
          <rect x="${rx + 14}" y="${ry + 32 + i * 42}" width="92" height="22" fill="#181a20" />
          <text x="${rx + 22}" y="${ry + 48 + i * 42}" font-size="12.5" font-weight="700" fill="#d4d4d8" font-family="monospace">解_s0${i+1}</text>
          <rect x="${rx + 116 + i * 24}" y="${ry + 32 + i * 42}" width="${390 - i * 24}" height="22" fill="${cols[i]}" opacity="0.88" />
        `).join('');
      } else if (s.id === 'D1-MID') {
        inner = `
          <text x="${rx + 78}" y="${ry + 375}" font-size="345" font-weight="900" fill="none" stroke="#2e313b" stroke-width="1.5" font-family="sans-serif">解</text>
          <polygon points="${rx+116},${ry+192} ${rx+134},${ry+192} ${rx+134},${ry+366} ${rx+116},${ry+366}" fill="#d4d4d8" />
          <polygon points="${rx+122},${ry+192} ${rx+228},${ry+192} ${rx+228},${ry+366} ${rx+210},${ry+366} ${rx+210},${ry+210} ${rx+122},${ry+210}" fill="#71717a" />
          <polygon points="${rx+130},${ry+246} ${rx+214},${ry+246} ${rx+214},${ry+262} ${rx+130},${ry+262}" fill="#a1a1aa" />
          <polygon points="${rx+130},${ry+298} ${rx+214},${ry+298} ${rx+214},${ry+314} ${rx+130},${ry+314}" fill="#a1a1aa" />
          <polygon points="${rx+164},${ry+204} ${rx+180},${ry+204} ${rx+180},${ry+310} ${rx+164},${ry+310}" fill="#d4d4d8" />
          <path d="M ${rx+250} ${ry+106} L ${rx+372} ${ry+106} C ${rx+368} ${ry+176}, ${rx+354} ${ry+212}, ${rx+322} ${ry+216} L ${rx+314} ${ry+196} C ${rx+338} ${ry+192}, ${rx+346} ${ry+164}, ${rx+350} ${ry+126} L ${rx+250} ${ry+126} Z" fill="#d4d4d8" />
          <path d="M ${rx+292} ${ry+114} L ${rx+312} ${ry+116} C ${rx+304} ${ry+170}, ${rx+284} ${ry+206}, ${rx+256} ${ry+228} L ${rx+242} ${ry+214} C ${rx+266} ${ry+194}, ${rx+284} ${ry+162}, ${rx+292} ${ry+114} Z" fill="#71717a" />
          <polygon points="${rx+256},${ry+254} ${rx+370},${ry+254} ${rx+370},${ry+270} ${rx+256},${ry+270}" fill="#a1a1aa" />
          <polygon points="${rx+242},${ry+310} ${rx+386},${ry+310} ${rx+386},${ry+328} ${rx+242},${ry+328}" fill="#d4d4d8" />
          <polygon points="${rx+308},${ry+220} ${rx+326},${ry+220} ${rx+326},${ry+376} ${rx+308},${ry+376}" fill="#1d4ed8" />
          <path d="M ${rx+144} ${ry+118} L ${rx+222} ${ry+118} L ${rx+190} ${ry+192} L ${rx+172} ${ry+184} L ${rx+196} ${ry+136} L ${rx+144} ${ry+136} Z" fill="#1d4ed8" />
          <path d="M ${rx+150} ${ry+88} L ${rx+170} ${ry+92} C ${rx+156} ${ry+140}, ${rx+136} ${ry+178}, ${rx+112} ${ry+206} L ${rx+96} ${ry+194} C ${rx+118} ${ry+168}, ${rx+136} ${ry+134}, ${rx+150} ${ry+88} Z" fill="#e51515" />
          <rect x="${rx + 88}" y="${ry + 80}" width="88" height="132" fill="none" stroke="#1d4ed8" stroke-width="1.5" stroke-dasharray="5 4" />
          <rect x="${rx + 85}" y="${ry + 77}" width="6" height="6" fill="#f5f5f5" stroke="#1d4ed8" stroke-width="1.5" />
          <rect x="${rx + 173}" y="${ry + 77}" width="6" height="6" fill="#f5f5f5" stroke="#1d4ed8" stroke-width="1.5" />
          <rect x="${rx + 85}" y="${ry + 209}" width="6" height="6" fill="#f5f5f5" stroke="#1d4ed8" stroke-width="1.5" />
          <rect x="${rx + 173}" y="${ry + 209}" width="6" height="6" fill="#f5f5f5" stroke="#1d4ed8" stroke-width="1.5" />
        `;
      } else if (s.id === 'D1-FRONT') {
        inner = `
          <rect x="${rx}" y="${ry}" width="${rw}" height="28" fill="#1b1d24" />
          <text x="${rx + 16}" y="${ry + 19}" font-size="12" font-weight="700" fill="#a1a1aa" font-family="sans-serif">Restro — AEGP Panel</text>
          <line x1="${rx}" y1="${ry + 28}" x2="${rx + rw}" y2="${ry + 28}" stroke="#2e313b" stroke-width="1" />
          <rect x="${rx + 18}" y="${ry + 44}" width="122" height="38" fill="#e51515" />
          <text x="${rx + 79}" y="${ry + 68}" text-anchor="middle" font-size="14.5" font-weight="800" fill="#ffffff" font-family="sans-serif">Decompose</text>
          <rect x="${rx + 150}" y="${ry + 44}" width="102" height="38" fill="#24262e" />
          <text x="${rx + 201}" y="${ry + 68}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#d4d4d8" font-family="sans-serif">Merge</text>
          <rect x="${rx + 262}" y="${ry + 44}" width="102" height="38" fill="#24262e" />
          <text x="${rx + 313}" y="${ry + 68}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#d4d4d8" font-family="sans-serif">Refine</text>
          <line x1="${rx + 18}" y1="${ry + 100}" x2="${rx + 394}" y2="${ry + 100}" stroke="#2e313b" stroke-width="1" />
          <rect x="${rx + 18}" y="${ry + 116}" width="180" height="34" fill="#1d4ed8" />
          <text x="${rx + 30}" y="${ry + 138}" font-size="13" font-weight="700" fill="#ffffff" font-family="sans-serif">● 1画ごとレイヤー</text>
          <rect x="${rx + 206}" y="${ry + 116}" width="180" height="34" fill="#1b1d24" />
          <text x="${rx + 218}" y="${ry + 138}" font-size="13" font-weight="600" fill="#a1a1aa" font-family="sans-serif">○ 1レイヤーグループ</text>
          <rect x="${rx + 18}" y="${ry + 166}" width="116" height="30" fill="#1b1d24" />
          <text x="${rx + 76}" y="${ry + 186}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#a1a1aa" font-family="sans-serif">Keep</text>
          <rect x="${rx + 144}" y="${ry + 166}" width="116" height="30" fill="#2e313b" />
          <text x="${rx + 202}" y="${ry + 186}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#ffffff" font-family="sans-serif">● Hide</text>
          <rect x="${rx + 270}" y="${ry + 166}" width="116" height="30" fill="#1b1d24" />
          <text x="${rx + 328}" y="${ry + 186}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#a1a1aa" font-family="sans-serif">Delete</text>
        `;
      } else if (s.id === 'D2-BACK') {
        inner = `
          <polygon points="${rx+94},${ry+90} ${rx+338},${ry+90} ${rx+338},${ry+106} ${rx+94},${ry+106}" fill="#52525b" />
          <polygon points="${rx+70},${ry+154} ${rx+358},${ry+154} ${rx+358},${ry+172} ${rx+70},${ry+172}" fill="#1d4ed8" />
          <polygon points="${rx+86},${ry+218} ${rx+338},${ry+218} ${rx+338},${ry+234} ${rx+86},${ry+234}" fill="#52525b" />
          <polygon points="${rx+118},${ry+104} ${rx+132},${ry+104} ${rx+132},${ry+222} ${rx+118},${ry+222}" fill="#a1a1aa" />
          <polygon points="${rx+178},${ry+104} ${rx+192},${ry+104} ${rx+192},${ry+222} ${rx+178},${ry+222}" fill="#e51515" />
          <polygon points="${rx+238},${ry+104} ${rx+252},${ry+104} ${rx+252},${ry+222} ${rx+238},${ry+222}" fill="#a1a1aa" />
          <polygon points="${rx+296},${ry+104} ${rx+310},${ry+104} ${rx+310},${ry+222} ${rx+296},${ry+222}" fill="#a1a1aa" />
          <rect x="${rx+67}" y="${ry+151}" width="6" height="6" fill="#f5f5f5" stroke="#1d4ed8" stroke-width="1.5" />
          <rect x="${rx+355}" y="${ry+151}" width="6" height="6" fill="#f5f5f5" stroke="#1d4ed8" stroke-width="1.5" />
          <rect x="${rx+175}" y="${ry+101}" width="6" height="6" fill="#f5f5f5" stroke="#e51515" stroke-width="1.5" />
          <rect x="${rx+175}" y="${ry+219}" width="6" height="6" fill="#f5f5f5" stroke="#e51515" stroke-width="1.5" />
          <polygon points="${rx+90},${ry+262} ${rx+106},${ry+264} ${rx+92},${ry+316} ${rx+76},${ry+312}" fill="#71717a" />
          <polygon points="${rx+162},${ry+262} ${rx+178},${ry+262} ${rx+182},${ry+316} ${rx+166},${ry+316}" fill="#71717a" />
          <polygon points="${rx+236},${ry+262} ${rx+252},${ry+262} ${rx+262},${ry+316} ${rx+246},${ry+316}" fill="#e51515" />
          <polygon points="${rx+306},${ry+262} ${rx+322},${ry+258} ${rx+342},${ry+314} ${rx+326},${ry+318}" fill="#71717a" />
        `;
      } else if (s.id === 'D2-MID') {
        inner = `
          <polygon points="${rx+122},${ry+154} ${rx+254},${ry+154} ${rx+254},${ry+178} ${rx+114},${ry+178}" fill="#1d4ed8" opacity="0.72" />
          <polygon points="${rx+174},${ry+184} ${rx+196},${ry+180} ${rx+218},${ry+264} ${rx+196},${ry+270}" fill="#52525b" />
          <path d="M ${rx+306} ${ry+86} L ${rx+332} ${ry+92} C ${rx+316} ${ry+168}, ${rx+296} ${ry+228}, ${rx+268} ${ry+280} L ${rx+244} ${ry+266} C ${rx+270} ${ry+218}, ${rx+290} ${ry+162}, ${rx+306} ${ry+86} Z" fill="#52525b" />
          <polygon points="${rx+298},${ry+154} ${rx+452},${ry+154} ${rx+452},${ry+178} ${rx+292},${ry+178}" fill="#52525b" />
          <polygon points="${rx+354},${ry+184} ${rx+376},${ry+180} ${rx+402},${ry+264} ${rx+380},${ry+270}" fill="#52525b" />
          <path d="M ${rx+136} ${ry+82} L ${rx+166} ${ry+90} C ${rx+146} ${ry+174}, ${rx+114} ${ry+244}, ${rx+70} ${ry+306} L ${rx+42} ${ry+288} C ${rx+84} ${ry+232}, ${rx+116} ${ry+164}, ${rx+136} ${ry+82} Z" fill="rgba(229,21,21,0.34)" stroke="#e51515" stroke-width="2.5" />
          <line x1="${rx+166}" y1="${ry+90}" x2="${rx+144}" y2="${ry+186}" stroke="#f5f5f5" stroke-width="1.5" />
          <line x1="${rx+70}" y1="${ry+306}" x2="${rx+118}" y2="${ry+232}" stroke="#f5f5f5" stroke-width="1.5" />
          <rect x="${rx+162}" y="${ry+86}" width="8" height="8" fill="#ffffff" stroke="#e51515" stroke-width="2" />
          <rect x="${rx+66}" y="${ry+302}" width="8" height="8" fill="#ffffff" stroke="#e51515" stroke-width="2" />
          <circle cx="${rx+144}" cy="${ry+186}" r="4.5" fill="#ffffff" />
          <circle cx="${rx+118}" cy="${ry+232}" r="4.5" fill="#ffffff" />
          <circle cx="${rx+108}" cy="${ry+194}" r="14" fill="none" stroke="#ffffff" stroke-width="2" />
          <line x1="${rx+88}" y1="${ry+194}" x2="${rx+128}" y2="${ry+194}" stroke="#ffffff" stroke-width="1.8" />
          <line x1="${rx+108}" y1="${ry+174}" x2="${rx+108}" y2="${ry+214}" stroke="#ffffff" stroke-width="1.8" />
        `;
      } else if (s.id === 'D2-FRONT') {
        inner = `
          <polygon points="${rx+88},${ry+44} ${rx+102},${ry+44} ${rx+102},${ry+124} ${rx+88},${ry+124}" fill="#e51515" />
          <polygon points="${rx+48},${ry+68} ${rx+62},${ry+62} ${rx+78},${ry+104} ${rx+64},${ry+110}" fill="#71717a" />
          <polygon points="${rx+130},${ry+62} ${rx+144},${ry+68} ${rx+126},${ry+110} ${rx+112},${ry+104}" fill="#1d4ed8" />
          <polygon points="${rx+36},${ry+120} ${rx+154},${ry+120} ${rx+154},${ry+134} ${rx+36},${ry+134}" fill="#f5f5f5" />
          <path d="M ${rx+74} ${ry+134} L ${rx+88} ${ry+134} C ${rx+84} ${ry+174}, ${rx+68} ${ry+200}, ${rx+46} ${ry+216} L ${rx+36} ${ry+204} C ${rx+56} ${ry+190}, ${rx+70} ${ry+168}, ${rx+74} ${ry+134} Z" fill="#a1a1aa" />
          <path d="M ${rx+106} ${ry+134} L ${rx+120} ${ry+134} L ${rx+120} ${ry+194} C ${rx+120} ${ry+200}, ${rx+126} ${ry+202}, ${rx+154} ${ry+202} L ${rx+154} ${ry+216} L ${rx+120} ${ry+216} C ${rx+110} ${ry+216}, ${rx+106} ${ry+208}, ${rx+106} ${ry+196} Z" fill="#e51515" />
          <line x1="${rx+184}" y1="${ry+24}" x2="${rx+184}" y2="${ry+296}" stroke="#2e313b" stroke-width="1.5" />
          ${[
            { y: 52, c: '#e51515', k1: 214, k2: 330 },
            { y: 94, c: '#71717a', k1: 244, k2: 362 },
            { y: 136, c: '#1d4ed8', k1: 274, k2: 392 },
            { y: 178, c: '#d4d4d8', k1: 304, k2: 422 },
            { y: 220, c: '#71717a', k1: 334, k2: 452 },
            { y: 262, c: '#e51515', k1: 364, k2: 482 }
          ].map(t => `
            <line x1="${rx+198}" y1="${ry+t.y}" x2="${rx+514}" y2="${ry+t.y}" stroke="#24262e" stroke-width="1.5" />
            <rect x="${rx+t.k1}" y="${ry+t.y-6}" width="${t.k2-t.k1}" height="12" fill="${t.c}" opacity="0.88" />
            <polygon points="${rx+t.k1},${ry+t.y-8} ${rx+t.k1+8},${ry+t.y} ${rx+t.k1},${ry+t.y+8} ${rx+t.k1-8},${ry+t.y}" fill="#f5f5f5" stroke="${t.c}" stroke-width="2" />
            <polygon points="${rx+t.k2},${ry+t.y-8} ${rx+t.k2+8},${ry+t.y} ${rx+t.k2},${ry+t.y+8} ${rx+t.k2-8},${ry+t.y}" fill="#f5f5f5" stroke="${t.c}" stroke-width="2" />
          `).join('')}
          <line x1="${rx+348}" y1="${ry+24}" x2="${rx+348}" y2="${ry+296}" stroke="#e51515" stroke-width="2" />
        `;
      }

      return `
        <g opacity="${op}" ${filt}>
          <clipPath id="${cid}"><rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" /></clipPath>
          <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${ghost ? 'rgba(24,24,27,0.12)' : s.surface}" stroke="${s.border}" stroke-width="${ghost ? 2.5 : 2}" ${dash} />
          <g clip-path="url(#${cid})">${inner}</g>
        </g>
      `;
    }
