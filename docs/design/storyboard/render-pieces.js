    function svgPerspectiveGrid(enabled, tiltLevel) {
      if (!enabled) return '';
      let lines = '';
      if (tiltLevel === 0) {
        for (let i = 0; i <= 20; i++) lines += `<line x1="${i * 54}" y1="0" x2="${i * 54}" y2="1080" stroke="#e4e4e7" stroke-width="1" opacity="0.65" />`;
        for (let j = 0; j <= 20; j++) lines += `<line x1="0" y1="${j * 54}" x2="1080" y2="${j * 54}" stroke="#e4e4e7" stroke-width="1" opacity="0.65" />`;
      } else {
        const dx = Math.round(-210 * tiltLevel), dy = Math.round(-135 * tiltLevel);
        for (let i = -5; i <= 27; i++) lines += `<line x1="${i * 52}" y1="-40" x2="${i * 52 + dx}" y2="1120" stroke="#d4d4d8" stroke-width="1.3" opacity="0.78" />`;
        for (let j = -3; j <= 25; j++) lines += `<line x1="-40" y1="${j * 52 + 48}" x2="1120" y2="${j * 52 + dy}" stroke="#d4d4d8" stroke-width="1.3" opacity="0.78" />`;
      }
      return `<g>${lines}</g>`;
    }

    function svgMasterGridOverlay(enabled) {
      if (!enabled) return '';
      let colsHtml = '';
      for (let c = 0; c < GRID.cols; c++) {
        const x = colX(c), isLeft = c <= 4;
        colsHtml += `<rect x="${x.toFixed(1)}" y="${GRID.marginY}" width="${COL_W.toFixed(1)}" height="${GRID.h - 2 * GRID.marginY}" fill="${isLeft ? 'rgba(29,116,245,0.035)' : 'rgba(220,38,38,0.015)'}" stroke="${isLeft ? 'rgba(29,116,245,0.18)' : 'rgba(220,38,38,0.10)'}" stroke-width="1" />`;
      }
      let rowsHtml = '';
      for (let r = 0; r < GRID.rows; r += 2) {
        const y = rowY(r);
        rowsHtml += `<line x1="${GRID.marginX}" y1="${y.toFixed(1)}" x2="${colX(4) + COL_W}" y2="${y.toFixed(1)}" stroke="rgba(29,116,245,0.20)" stroke-width="1" stroke-dasharray="4 4" />`;
      }
      return `<g pointer-events="none">${colsHtml}${rowsHtml}<line x1="460" y1="0" x2="460" y2="1080" stroke="#e51515" stroke-width="2" stroke-dasharray="10 6" /></g>`;
    }

    function svgMotionVector(uid, x1, y1, x2, y2, color) {
      if (!state.showArrows) return '';
      const c = color || '#e51515';
      const mid = c === '#1d74f5' ? `arr-blue-${uid}` : `arr-red-${uid}`;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="4.5" stroke-dasharray="10 6" marker-end="url(#${mid})" />`;
    }

    function svgLeftCompositions(uid, cfg) {
      const { open, kicker, descLines, headLines, transitionDir } = cfg;
      const lx = colX(0), lw = colSpanW(0, 4);
      const aeY = rowY(0), aeH = rowSpanH(0, 2);
      const logoY = rowY(open ? 4 : 9), logoH = rowSpanH(open ? 4 : 9, open ? 8 : 13);
      const descY = rowY(9), descH = rowSpanH(9, 17);
      const headY = rowY(open ? 18 : 14), headH = rowSpanH(open ? 18 : 14, open ? 21 : 16);

      const guideRect = (y, h, col) => state.showGuides
        ? `<rect x="${lx}" y="${y}" width="${lw}" height="${h}" fill="none" stroke="${col}" stroke-width="1.5" stroke-dasharray="6 4" />` : '';

      const descSvg = open ? `
        <g>
          ${guideRect(descY, descH, '#7c3aed')}
          ${kicker ? `<text x="${lx + 6}" y="${descY + 36}" font-size="14" font-weight="800" fill="#e51515" letter-spacing="2.5" font-family="sans-serif">${kicker}</text>` : ''}
          <line x1="${lx + 6}" y1="${descY + 50}" x2="${lx + 66}" y2="${descY + 50}" stroke="#0a0a0a" stroke-width="1.5" />
          ${(descLines || []).map((ln, i) => `
            <text x="${lx + 6}" y="${descY + 84 + i * 31}" font-size="17.5" font-weight="500" fill="#3f3f46" font-family="sans-serif">${ln}</text>
          `).join('')}
        </g>
      ` : '';

      const headContent = (headLines || []).map((ln, i) => `
        <text x="${lx + 6}" y="${headY + 46 + i * 34}" font-size="21" font-weight="800" fill="#0a0a0a" font-family="sans-serif">${ln}</text>
      `).join('');

      const transitionArrows = (state.showArrows && transitionDir === 'open') ? `
        ${svgMotionVector(uid, lx + 20, rowY(10), lx + 20, rowY(5), '#1d74f5')}
        ${svgMotionVector(uid, lx + 20, rowY(15), lx + 20, rowY(19), '#1d74f5')}
      ` : (state.showArrows && transitionDir === 'close') ? `
        ${svgMotionVector(uid, lx + 20, rowY(5), lx + 20, rowY(10), '#1d74f5')}
        ${svgMotionVector(uid, lx + 20, rowY(19), lx + 20, rowY(15), '#1d74f5')}
      ` : '';

      return `
        <g>
          <rect x="0" y="0" width="460" height="1080" fill="#f5f5f5" />
          <g>
            ${guideRect(aeY, aeH, '#312e81')}
            <rect x="${lx + 4}" y="${aeY + 14}" width="76" height="76" rx="12" fill="#00005b" />
            <text x="${lx + 42}" y="${aeY + 67}" text-anchor="middle" font-size="40" font-weight="800" fill="#9999ff" font-family="sans-serif">Ae</text>
            <text x="${lx + 92}" y="${aeY + 52}" font-size="21" font-weight="800" fill="#0a0a0a" font-family="sans-serif">AFTER EFFECTS</text>
            <text x="${lx + 92}" y="${aeY + 78}" font-size="21" font-weight="800" fill="#0a0a0a" font-family="sans-serif">PLUGIN</text>
          </g>
          <g>
            ${guideRect(logoY, logoH, '#09090b')}
            <text x="${lx + 4}" y="${logoY + 112}" font-size="96" font-weight="900" fill="#0a0a0a" letter-spacing="-3" font-family="sans-serif"><tspan fill="#e51515">R</tspan>estro</text>
            <text x="${lx + 6}" y="${logoY + 166}" font-size="46" font-weight="900" fill="#0a0a0a" letter-spacing="10" font-family="sans-serif">筆画復元</text>
          </g>
          ${descSvg}
          <g>
            ${guideRect(headY, headH, '#9333ea')}
            ${headContent}
          </g>
          ${transitionArrows}
        </g>
      `;
    }

    /**
     * Render a distinct creative gallery piece for Section C (10 completely different visual expressions!)
     */
    function renderGalleryPiece(uid, x, y, w, h, id) {
      const cid = `clip-gal-${uid}-${id}`;
      let bg = '#ffffff', body = '';
      // ALL 10 pieces use FILLED CLOSED-CONTOUR stroke shapes (ZERO round-capped centerline sticks!) + strict 5-token palette + borderless editorial surfaces!
      if (id === '00') { // 音: Radial filled-contour stroke burst
        bg = '#111216';
        body = `
          <circle cx="${x+145}" cy="${y+220}" r="134" fill="none" stroke="#e51515" stroke-width="1" opacity="0.45" />
          <circle cx="${x+145}" cy="${y+220}" r="88" fill="none" stroke="#52525b" stroke-width="1" stroke-dasharray="5 5" />
          <polygon points="${x+135},${y+70} ${x+155},${y+70} ${x+155},${y+112} ${x+135},${y+112}" fill="#e51515" />
          <polygon points="${x+58},${y+120} ${x+232},${y+120} ${x+232},${y+138} ${x+58},${y+138}" fill="#f5f5f5" />
          <polygon points="${x+88},${y+146} ${x+106},${y+146} ${x+118},${y+184} ${x+100},${y+184}" fill="#1d4ed8" />
          <polygon points="${x+184},${y+146} ${x+202},${y+146} ${x+188},${y+184} ${x+170},${y+184}" fill="#1d4ed8" />
          <polygon points="${x+34},${y+194} ${x+256},${y+194} ${x+256},${y+214} ${x+34},${y+214}" fill="#e51515" />
          <polygon points="${x+68},${y+232} ${x+88},${y+232} ${x+88},${y+374} ${x+68},${y+374}" fill="#f5f5f5" />
          <polygon points="${x+92},${y+232} ${x+224},${y+232} ${x+224},${y+374} ${x+204},${y+374} ${x+204},${y+250} ${x+92},${y+250}" fill="#52525b" />
          <polygon points="${x+94},${y+292} ${x+198},${y+292} ${x+198},${y+310} ${x+94},${y+310}" fill="#e51515" />
          <polygon points="${x+86},${y+356} ${x+206},${y+356} ${x+206},${y+374} ${x+86},${y+374}" fill="#f5f5f5" />
        `;
      } else if (id === '01') { // 筆: Filled-contour stroke-order reveal (active penetrating stem in vermilion)
        bg = '#faf8f4';
        body = `
          <text x="${x + 24}" y="${y + h*0.69}" font-size="245" font-weight="900" fill="none" stroke="#d4d4d8" stroke-width="1.5" font-family="sans-serif">筆</text>
          <path d="M ${x+74} ${y+92} L ${x+92} ${y+96} C ${x+80} ${y+134}, ${x+62} ${y+162}, ${x+44} ${y+182} L ${x+28} ${y+172} C ${x+46} ${y+152}, ${x+64} ${y+124}, ${x+74} ${y+92} Z" fill="#0a0a0a" />
          <polygon points="${x+66},${y+122} ${x+138},${y+122} ${x+138},${y+138} ${x+62},${y+138}" fill="#0a0a0a" />
          <polygon points="${x+92},${y+142} ${x+108},${y+142} ${x+118},${y+172} ${x+102},${y+172}" fill="#52525b" />
          <path d="M ${x+174} ${y+92} L ${x+192} ${y+96} C ${x+182} ${y+130}, ${x+168} ${y+154}, ${x+154} ${y+174} L ${x+138} ${y+164} C ${x+152} ${y+144}, ${x+164} ${y+122}, ${x+174} ${y+92} Z" fill="#0a0a0a" />
          <polygon points="${x+168},${y+122} ${x+246},${y+122} ${x+246},${y+138} ${x+164},${y+138}" fill="#0a0a0a" />
          <polygon points="${x+72},${y+186} ${x+230},${y+186} ${x+230},${y+274} ${x+212},${y+274} ${x+212},${y+204} ${x+72},${y+204}" fill="#52525b" />
          <polygon points="${x+42},${y+224} ${x+252},${y+224} ${x+252},${y+242} ${x+42},${y+242}" fill="#1d4ed8" />
          <polygon points="${x+72},${y+260} ${x+214},${y+260} ${x+214},${y+276} ${x+72},${y+276}" fill="#0a0a0a" />
          <!-- Continuous filled central vertical stroke penetrating cleanly through all horizontals -->
          <polygon points="${x+136},${y+166} ${x+156},${y+166} ${x+156},${y+374} ${x+136},${y+374}" fill="#e51515" />
        `;
      } else if (id === '02') { // 解: Per-stroke Z-depth plane separation (filled closed contours on 3 Z planes)
        bg = '#0a0a0a';
        body = `
          <!-- Far Z strokes (Cobalt) -->
          <g transform="translate(16, -14)" opacity="0.72">
            <polygon points="${x+62},${y+240} ${x+142},${y+240} ${x+142},${y+256} ${x+62},${y+256}" fill="#1d4ed8" />
            <polygon points="${x+62},${y+288} ${x+142},${y+288} ${x+142},${y+304} ${x+62},${y+304}" fill="#1d4ed8" />
            <polygon points="${x+166},${y+238} ${x+252},${y+238} ${x+252},${y+256} ${x+166},${y+256}" fill="#1d4ed8" />
          </g>
          <!-- Mid Z strokes (Paper White & Muted) -->
          <polygon points="${x+48},${y+190} ${x+66},${y+190} ${x+66},${y+360} ${x+48},${y+360}" fill="#f5f5f5" />
          <polygon points="${x+52},${y+190} ${x+148},${y+190} ${x+148},${y+360} ${x+130},${y+360} ${x+130},${y+208} ${x+52},${y+208}" fill="#52525b" />
          <path d="M ${x+162} ${y+110} L ${x+254} ${y+110} C ${x+252} ${y+172}, ${x+242} ${y+204}, ${x+214} ${y+210} L ${x+206} ${y+190} C ${x+226} ${y+186}, ${x+232} ${y+162}, ${x+234} ${y+128} L ${x+162} ${y+128} Z" fill="#f5f5f5" />
          <polygon points="${x+158},${y+290} ${x+262},${y+290} ${x+262},${y+308} ${x+158},${y+308}" fill="#f5f5f5" />
          <!-- Near Z strokes (Restro Vermilion, shifted forward-left) -->
          <g transform="translate(-10, 10)">
            <path d="M ${x+82} ${y+94} L ${x+102} ${y+98} C ${x+88} ${y+142}, ${x+68} ${y+178}, ${x+44} ${y+204} L ${x+26} ${y+192} C ${x+50} ${y+168}, ${x+68} ${y+134}, ${x+82} ${y+94} Z" fill="#e51515" />
            <path d="M ${x+74} ${y+120} L ${x+148} ${y+120} L ${x+118} ${y+192} L ${x+98} ${y+184} L ${x+122} ${y+138} L ${x+74} ${y+138} Z" fill="#e51515" />
            <polygon points="${x+202},${y+218} ${x+222},${y+218} ${x+222},${y+374} ${x+202},${y+374}" fill="#e51515" />
          </g>
        `;
      } else if (id === '03') { // 無: Directional filled-contour separation (horizontals right, verticals drop, 4 dots bounce)
        bg = '#eaeae6';
        body = `
          <polygon points="${x+66},${y+88} ${x+84},${y+94} ${x+52},${y+146} ${x+34},${y+138}" fill="#0a0a0a" />
          <polygon points="${x+66},${y+114} ${x+254},${y+114} ${x+254},${y+132} ${x+66},${y+132}" fill="#0a0a0a" />
          <polygon points="${x+42},${y+176} ${x+268},${y+176} ${x+268},${y+196} ${x+42},${y+196}" fill="#e51515" />
          <polygon points="${x+60},${y+238} ${x+248},${y+238} ${x+248},${y+256} ${x+60},${y+256}" fill="#0a0a0a" />
          <polygon points="${x+76},${y+130} ${x+92},${y+130} ${x+92},${y+238} ${x+76},${y+238}" fill="#1d4ed8" />
          <polygon points="${x+118},${y+148} ${x+134},${y+148} ${x+134},${y+256} ${x+118},${y+256}" fill="#52525b" />
          <polygon points="${x+160},${y+126} ${x+176},${y+126} ${x+176},${y+234} ${x+160},${y+234}" fill="#52525b" />
          <polygon points="${x+202},${y+154} ${x+218},${y+154} ${x+218},${y+262} ${x+202},${y+262}" fill="#1d4ed8" />
          <polygon points="${x+58},${y+292} ${x+76},${y+294} ${x+62},${y+356} ${x+44},${y+352}" fill="#0a0a0a" />
          <polygon points="${x+108},${y+308} ${x+128},${y+308} ${x+132},${y+368} ${x+112},${y+368}" fill="#0a0a0a" />
          <polygon points="${x+164},${y+286} ${x+184},${y+286} ${x+192},${y+348} ${x+172},${y+348}" fill="#e51515" />
          <polygon points="${x+216},${y+302} ${x+236},${y+298} ${x+254},${y+360} ${x+234},${y+366}" fill="#0a0a0a" />
        `;
      } else if (id === '04') { // 波: Per-stroke elastic filled-contour shear
        bg = '#181a20';
        body = `
          <polygon points="${x+44},${y+116} ${x+62},${y+112} ${x+90},${y+146} ${x+74},${y+156}" fill="#1d4ed8" />
          <polygon points="${x+32},${y+192} ${x+50},${y+188} ${x+80},${y+222} ${x+64},${y+232}" fill="#1d4ed8" />
          <polygon points="${x+40},${y+342} ${x+58},${y+350} ${x+90},${y+270} ${x+72},${y+262}" fill="#1d4ed8" />
          <path d="M ${x+118} ${y+142} Q ${x+188} ${y+116}, ${x+260} ${y+142} L ${x+240} ${y+198} L ${x+222} ${y+190} L ${x+234} ${y+156} Q ${x+188} ${y+138}, ${x+118} ${y+162} Z" fill="#f5f5f5" />
          <path d="M ${x+116} ${y+144} L ${x+136} ${y+144} C ${x+136} ${y+236}, ${x+124} ${y+312}, ${x+100} ${y+370} L ${x+82} ${y+360} C ${x+104} ${y+304}, ${x+116} ${y+232}, ${x+116} ${y+144} Z" fill="#f5f5f5" />
          <polygon points="${x+176},${y+88} ${x+196},${y+88} ${x+196},${y+224} ${x+176},${y+224}" fill="#e51515" />
          <path d="M ${x+136} ${y+222} L ${x+248} ${y+222} C ${x+232} ${y+294}, ${x+192} ${y+344}, ${x+132} ${y+374} L ${x+120} ${y+356} C ${x+174} ${y+330}, ${x+208} ${y+288}, ${x+222} ${y+240} L ${x+136} ${y+240} Z" fill="#52525b" />
          <path d="M ${x+142} ${y+256} L ${x+160} ${y+248} Q ${x+204} ${y+314}, ${x+264} ${y+360} L ${x+250} ${y+376} Q ${x+188} ${y+328}, ${x+142} ${y+256} Z" fill="#e51515" />
        `;
      } else if (id === '05') { // 飛: Per-stroke Centre-anchor rotation (filled contour wings + anchor crosshairs)
        bg = '#ffffff';
        body = `
          <g transform="rotate(-11 ${x+150} ${y+146})">
            <path d="M ${x+58} ${y+108} L ${x+206} ${y+108} C ${x+206} ${y+164}, ${x+224} ${y+198}, ${x+258} ${y+202} L ${x+254} ${y+222} C ${x+208} ${y+216}, ${x+186} ${y+176}, ${x+186} ${y+128} L ${x+58} ${y+128} Z" fill="#0a0a0a" />
            <circle cx="${x+150}" cy="${y+146}" r="7" fill="none" stroke="#e51515" stroke-width="2" />
            <line x1="${x+140}" y1="${y+146}" x2="${x+160}" y2="${y+146}" stroke="#e51515" stroke-width="1.5" />
            <line x1="${x+150}" y1="${y+136}" x2="${x+150}" y2="${y+156}" stroke="#e51515" stroke-width="1.5" />
          </g>
          <polygon points="${x+122},${y+152} ${x+142},${y+152} ${x+142},${y+360} ${x+122},${y+360}" fill="#52525b" />
          <g transform="rotate(13 ${x+164} ${y+288})">
            <path d="M ${x+68} ${y+246} L ${x+206} ${y+246} C ${x+206} ${y+308}, ${x+226} ${y+342}, ${x+262} ${y+346} L ${x+258} ${y+366} C ${x+210} ${y+360}, ${x+186} ${y+318}, ${x+186} ${y+266} L ${x+68} ${y+266} Z" fill="#e51515" />
            <circle cx="${x+164}" cy="${y+288}" r="7" fill="none" stroke="#0a0a0a" stroke-width="2" />
            <line x1="${x+154}" y1="${y+288}" x2="${x+174}" y2="${y+288}" stroke="#0a0a0a" stroke-width="1.5" />
            <line x1="${x+164}" y1="${y+278}" x2="${x+164}" y2="${y+298}" stroke="#0a0a0a" stroke-width="1.5" />
          </g>
          <polygon points="${x+212},${y+132} ${x+248},${y+112} ${x+256},${y+126} ${x+220},${y+146}" fill="#1d4ed8" />
          <polygon points="${x+214},${y+272} ${x+250},${y+252} ${x+258},${y+266} ${x+222},${y+286}" fill="#0a0a0a" />
        `;
      } else if (id === '06') { // 明: Stroke-by-stroke polarity invert (filled contour blocks)
        bg = '#0a0a0a';
        body = `
          <rect x="${x}" y="${y}" width="${w/2}" height="${h}" fill="#f5f5f5" />
          <polygon points="${x+36},${y+140} ${x+56},${y+140} ${x+56},${y+320} ${x+36},${y+320}" fill="#0a0a0a" />
          <polygon points="${x+42},${y+140} ${x+132},${y+140} ${x+132},${y+320} ${x+112},${y+320} ${x+112},${y+160} ${x+42},${y+160}" fill="#e51515" />
          <polygon points="${x+52},${y+218} ${x+118},${y+218} ${x+118},${y+236} ${x+52},${y+236}" fill="#0a0a0a" />
          <polygon points="${x+36},${y+302} ${x+132},${y+302} ${x+132},${y+320} ${x+36},${y+320}" fill="#1d4ed8" />
          <path d="M ${x+168} ${y+108} L ${x+188} ${y+108} L ${x+188} ${y+268} C ${x+188} ${y+322}, ${x+176} ${y+352}, ${x+156} ${y+374} L ${x+140} ${y+362} C ${x+158} ${y+342}, ${x+168} ${y+314}, ${x+168} ${y+268} Z" fill="#e51515" />
          <polygon points="${x+176},${y+108} ${x+262},${y+108} ${x+262},${y+364} ${x+224},${y+364} ${x+224},${y+344} ${x+242},${y+344} ${x+242},${y+128} ${x+176},${y+128}" fill="#f5f5f5" />
          <polygon points="${x+184},${y+184} ${x+246},${y+184} ${x+246},${y+202} ${x+184},${y+202}" fill="#f5f5f5" />
          <polygon points="${x+182},${y+260} ${x+246},${y+260} ${x+246},${y+278} ${x+182},${y+278}" fill="#1d4ed8" />
        `;
      } else if (id === '07') { // 光: Per-stroke contour outline-to-fill stagger
        bg = '#111216';
        body = `
          <!-- Filled vs contour-only per-stroke alternation -->
          <polygon points="${x+135},${y+90} ${x+155},${y+90} ${x+155},${y+226} ${x+135},${y+226}" fill="#e51515" />
          <polygon points="${x+62},${y+134} ${x+80},${y+126} ${x+110},${y+190} ${x+92},${y+198}" fill="none" stroke="#f5f5f5" stroke-width="2.5" />
          <polygon points="${x+212},${y+124} ${x+230},${y+134} ${x+198},${y+198} ${x+180},${y+190}" fill="#1d4ed8" />
          <polygon points="${x+38},${y+218} ${x+252},${y+218} ${x+252},${y+238} ${x+38},${y+238}" fill="#f5f5f5" />
          <path d="M ${x+106} ${y+236} L ${x+126} ${y+236} C ${x+120} ${y+306}, ${x+92} ${y+352}, ${x+50} ${y+380} L ${x+36} ${y+364} C ${x+74} ${y+338}, ${x+100} ${y+298}, ${x+106} ${y+236} Z" fill="none" stroke="#e51515" stroke-width="3" />
          <path d="M ${x+164} ${y+236} L ${x+184} ${y+236} L ${x+184} ${y+340} C ${x+184} ${y+354}, ${x+194} ${y+358}, ${x+236} ${y+358} L ${x+242} ${y+328} L ${x+262} ${y+334} L ${x+252} ${y+378} L ${x+190} ${y+378} C ${x+170} ${y+378}, ${x+164} ${y+364}, ${x+164} ${y+342} Z" fill="#f5f5f5" />
        `;
      } else if (id === '08') { // 風: Outer 「几」 anchored, inner 「虫」 filled strokes peeling rightward
        bg = '#f5f5f5';
        body = `
          <path d="M ${x+48} ${y+102} L ${x+68} ${y+102} L ${x+68} ${y+268} C ${x+68} ${y+326}, ${x+54} ${y+358}, ${x+34} ${y+380} L ${x+18} ${y+368} C ${x+36} ${y+348}, ${x+48} ${y+318}, ${x+48} ${y+268} Z" fill="#0a0a0a" />
          <path d="M ${x+56} ${y+102} L ${x+232} ${y+102} C ${x+232} ${y+254}, ${x+242} ${y+336}, ${x+272} ${y+358} L ${x+260} ${y+378} C ${x+220} ${y+350}, ${x+212} ${y+262}, ${x+212} ${y+122} L ${x+56} ${y+122} Z" fill="#0a0a0a" />
          <!-- Inner strokes blown right independently -->
          <polygon points="${x+98},${y+154} ${x+214},${y+132} ${x+218},${y+148} ${x+102},${y+170}" fill="#1d4ed8" />
          <g transform="translate(20, -6) rotate(7 ${x+148} ${y+226})">
            <path d="M ${x+94} ${y+196} L ${x+186} ${y+196} L ${x+186} ${y+258} L ${x+94} ${y+258} Z M ${x+110} ${y+212} L ${x+110} ${y+242} L ${x+170} ${y+242} L ${x+170} ${y+212} Z" fill="#52525b" fill-rule="evenodd" />
          </g>
          <polygon points="${x+148},${y+162} ${x+166},${y+164} ${x+152},${y+328} ${x+134},${y+326}" fill="#e51515" />
          <polygon points="${x+104},${y+324} ${x+234},${y+300} ${x+238},${y+316} ${x+108},${y+340}" fill="#1d4ed8" />
          <polygon points="${x+214},${y+282} ${x+230},${y+276} ${x+266},${y+320} ${x+250},${y+328}" fill="#e51515" />
        `;
      } else { // 09 立: Per-stroke shadow elevation (filled contours casting directional shadows onto lower strokes)
        bg = '#eaeae6';
        body = `
          <polygon points="${x+54},${y+342} ${x+258},${y+342} ${x+258},${y+364} ${x+54},${y+364}" fill="#a1a1aa" />
          <polygon points="${x+42},${y+328} ${x+246},${y+328} ${x+246},${y+350} ${x+42},${y+350}" fill="#0a0a0a" />

          <polygon points="${x+92},${y+198} ${x+112},${y+194} ${x+138},${y+322} ${x+118},${y+326}" fill="#a1a1aa" />
          <polygon points="${x+78},${y+186} ${x+98},${y+182} ${x+124},${y+310} ${x+104},${y+314}" fill="#52525b" />

          <polygon points="${x+202},${y+192} ${x+222},${y+198} ${x+188},${y+326} ${x+168},${y+320}" fill="#a1a1aa" />
          <polygon points="${x+188},${y+178} ${x+208},${y+184} ${x+174},${y+312} ${x+154},${y+306}" fill="#e51515" />

          <polygon points="${x+72},${y+164} ${x+238},${y+164} ${x+238},${y+184} ${x+72},${y+184}" fill="#a1a1aa" />
          <polygon points="${x+58},${y+148} ${x+224},${y+148} ${x+224},${y+168} ${x+58},${y+168}" fill="#0a0a0a" />

          <polygon points="${x+148},${y+100} ${x+168},${y+100} ${x+168},${y+154} ${x+148},${y+154}" fill="#a1a1aa" />
          <polygon points="${x+134},${y+84} ${x+154},${y+84} ${x+154},${y+138} ${x+134},${y+138}" fill="#e51515" />
        `;
      }
      return `
        <g>
          <clipPath id="${cid}"><rect x="${x}" y="${y}" width="${w}" height="${h}" /></clipPath>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}" />
          <g clip-path="url(#${cid})">${body}</g>
        </g>
      `;
    }
