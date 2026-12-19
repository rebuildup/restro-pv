    function svgRightStage(uid, cutId, boardKey) {
      // ---------------- A1 ----------------
      if (cutId === 'A1') {
        if (boardKey === 'IN') {
          return `<g transform="translate(500, 120) skewY(-6)"><text x="-10" y="640" font-size="660" font-weight="900" fill="#0a0a0a" font-family="sans-serif">解</text></g>`;
        }
        if (boardKey === 'PEAK') {
          return `
            <g transform="translate(480, 95) skewY(-6) scale(1.06)">
              <text x="-10" y="640" font-size="660" font-weight="900" fill="#0a0a0a" font-family="sans-serif">解</text>
              <circle cx="152" cy="148" r="82" fill="rgba(229,21,21,0.10)" stroke="#e51515" stroke-width="5" stroke-dasharray="14 8" />
            </g>
            ${svgMotionVector(uid, 880, 400, 710, 285)}
          `;
        }
        return `
          <g transform="translate(445, 25) skewY(-6) scale(1.36)">
            <text x="-10" y="640" font-size="660" font-weight="900" fill="#0a0a0a" font-family="sans-serif">解</text>
            <circle cx="152" cy="148" r="72" fill="rgba(229,21,21,0.12)" stroke="#e51515" stroke-width="5" stroke-dasharray="12 7" />
          </g>
          ${svgMotionVector(uid, 910, 440, 725, 295)}
        `;
      }

      // ---------------- A2: 2D Ortho Match-Cut + On-Glyph Curve Penetration + Wipe-Down Transition into B ----------------
      if (cutId === 'A2') {
        if (boardKey === 'IN') {
          return `
            <g transform="translate(485, 65)">
              <text x="-12" y="750" font-size="820" font-weight="900" fill="#0a0a0a" font-family="sans-serif">解</text>
            </g>
          `;
        }
        const showRing = boardKey === 'PEAK';
        const bodyOp = showRing ? '0.14' : '0.08';
        return `
          <g transform="translate(485, 65)">
            <text x="-12" y="750" font-size="820" font-weight="900" fill="#0a0a0a" fill-opacity="${bodyOp}" font-family="sans-serif">解</text>
            <text x="-12" y="750" font-size="820" font-weight="900" fill="none" stroke="#0a0a0a" stroke-width="2" opacity="${showRing ? '0.9' : '0.55'}" font-family="sans-serif">解</text>
          </g>
          <g transform="translate(546, 134)">
            <path d="M 96 10 C 82 78, 50 144, 2 200 L 40 220 C 92 158, 126 88, 140 18 Z"
              fill="rgba(229,21,21,0.28)" stroke="#e51515" stroke-width="3.5" />
            <path d="M 76 62 C 132 58, 184 56, 224 54 C 210 116, 184 164, 146 206 L 112 182 C 146 148, 168 114, 178 88 C 138 90, 100 94, 62 100 Z"
              fill="rgba(29,78,216,0.22)" stroke="#1d4ed8" stroke-width="3.5" />
            <circle cx="96" cy="78" r="8" fill="#e51515" stroke="#ffffff" stroke-width="2.5" />
            ${showRing ? `<circle cx="96" cy="78" r="50" fill="none" stroke="#e51515" stroke-width="2" stroke-dasharray="8 5" />` : ''}
          </g>
          ${boardKey === 'OUT' ? `
            <rect x="460" y="0" width="620" height="156" fill="rgba(245,245,245,0.72)" />
            <line x1="460" y1="156" x2="1080" y2="156" stroke="#0a0a0a" stroke-width="2" />
            ${svgMotionVector(uid, 770, 168, 770, 290, '#0a0a0a')}
          ` : ''}
        `;
      }

      // ---------------- B: EDGE-TO-EDGE HORIZONTAL FILTER BAND + BALANCED LOWER-RIGHT RECTILINEAR INSET + FILLED CLOSED-CONTOUR STROKES ----------------
      if (cutId === 'B') {
        const giantFude = (fill, stroke, sw, op) =>
          `<text x="488" y="800" font-size="600" font-weight="900" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${op || 1}" font-family="sans-serif">筆</text>`;

        const drawFilterBand = (stepCode, stepLabel, bandY, bandH, insideFilterSvg, extraOverlay) => {
          const cid = `clip-bflt-${uid}`;
          return `
            ${giantFude('#0a0a0a', 'none', 0, 1)}
            <rect x="460" y="${bandY}" width="620" height="${bandH}" fill="#f5f5f5" fill-opacity="0.93" />
            <clipPath id="${cid}"><rect x="460" y="${bandY}" width="620" height="${bandH}" /></clipPath>
            <g clip-path="url(#${cid})">${insideFilterSvg}</g>
            <line x1="460" y1="${bandY}" x2="1080" y2="${bandY}" stroke="#0a0a0a" stroke-width="1.5" />
            <line x1="460" y1="${bandY + bandH}" x2="1080" y2="${bandY + bandH}" stroke="#0a0a0a" stroke-width="1.5" />
            <text x="478" y="${bandY - 12}" font-size="16" font-weight="800" fill="#e51515" letter-spacing="1.5" font-family="monospace">${stepCode}</text>
            <text x="512" y="${bandY - 12}" font-size="16" font-weight="700" fill="#0a0a0a" font-family="sans-serif">${stepLabel}</text>
            ${extraOverlay || ''}
          `;
        };

        if (boardKey === 'IN') {
          return drawFilterBand('01', '輪郭を解析中', 156, 360, `
            ${giantFude('rgba(229,21,21,0.14)', '#e51515', 4.5, 1)}
            <rect x="556" y="246" width="132" height="132" fill="none" stroke="#0a0a0a" stroke-width="1.5" stroke-dasharray="6 4" />
          `);
        }
        if (boardKey === 'PEAK') {
          const rectInset = `
            <line x1="654" y1="358" x2="736" y2="648" stroke="#0a0a0a" stroke-width="1.5" stroke-dasharray="5 4" />
            <g transform="translate(736, 648)">
              <rect x="0" y="0" width="312" height="312" fill="#ffffff" stroke="#0a0a0a" stroke-width="1.5" />
              <clipPath id="clip-auxl-${uid}"><rect x="1" y="1" width="310" height="310" /></clipPath>
              <g clip-path="url(#clip-auxl-${uid})">
                <path d="M 78 0 L 128 0 C 122 108, 102 214, 62 312 L 10 312 C 52 214, 72 108, 78 0 Z" fill="rgba(29,78,216,0.22)" stroke="#1d4ed8" stroke-width="2" />
                <polygon points="64,124 312,124 312,184 56,184" fill="rgba(29,78,216,0.24)" stroke="#1d4ed8" stroke-width="2" />
                <path d="M 164 152 L 204 148 C 224 204, 246 258, 268 312 L 214 312 C 194 258, 178 206, 164 152 Z" fill="rgba(229,21,21,0.26)" stroke="#e51515" stroke-width="3" />
                <circle cx="164" cy="152" r="7" fill="#e51515" stroke="#ffffff" stroke-width="2.5" />
                <circle cx="204" cy="148" r="7" fill="#e51515" stroke="#ffffff" stroke-width="2.5" />
              </g>
            </g>
          `;
          return drawFilterBand('03', '隠れた頂点を推定中', 196, 400, `
            ${giantFude('rgba(29,78,216,0.18)', '#1d4ed8', 4, 1)}
            <rect x="574" y="264" width="96" height="96" fill="none" stroke="#e51515" stroke-width="2" stroke-dasharray="6 4" />
          `, rectInset);
        }
        return drawFilterBand('04', '一画ずつに分解', 116, 840, `
          ${giantFude('none', '#e4e4e7', 1.5, 1)}
          <path d="M 612 296 L 648 304 C 630 356, 602 406, 566 444 L 534 426 C 568 390, 594 344, 612 296 Z" fill="#1d4ed8" />
          <polygon points="602,344 742,344 742,374 592,374" fill="#52525b" />
          <polygon points="650,378 678,372 698,430 670,436" fill="#e51515" />
          <path d="M 838 296 L 874 304 C 858 354, 834 402, 804 438 L 774 420 C 802 386, 824 342, 838 296 Z" fill="#52525b" />
          <polygon points="834,344 1004,344 1004,374 826,374" fill="#0a0a0a" />
          <polygon points="894,378 922,372 942,430 914,436" fill="#1d4ed8" />
          <polygon points="586,454 952,454 952,608 920,608 920,484 586,484" fill="#52525b" />
          <polygon points="528,518 1020,518 1020,548 528,548" fill="#1d4ed8" />
          <polygon points="586,580 952,580 952,608 586,608" fill="#0a0a0a" />
          <polygon points="566,640 968,640 968,668 566,668" fill="#52525b" />
          <polygon points="528,700 1020,700 1020,730 528,730" fill="#0a0a0a" />
          <polygon points="756,412 792,412 792,892 756,892" fill="#e51515" />
          <rect x="1044" y="116" width="36" height="840" fill="#111216" />
        `);
      }

      // ---------------- C: Concrete Varied Gallery Expressions (10 Completely Different Styles!) ----------------
      if (cutId === 'C') {
        if (boardKey === 'IN') {
          return `
            ${renderGalleryPiece(uid, 340, 86, 290, 442, '00')}
            ${renderGalleryPiece(uid, 652, 86, 290, 442, '01')}
            ${renderGalleryPiece(uid, 964, 86, 290, 442, '02')}
            ${renderGalleryPiece(uid, 300, 558, 290, 442, '03')}
            ${renderGalleryPiece(uid, 612, 558, 290, 442, '04')}
            ${renderGalleryPiece(uid, 924, 558, 290, 442, '05')}
            ${svgMotionVector(uid, 980, 540, 540, 540)}
          `;
        }
        if (boardKey === 'PEAK') {
          return `
            ${renderGalleryPiece(uid, 355, 86, 290, 442, '01')}
            ${renderGalleryPiece(uid, 667, 86, 290, 442, '02')}
            ${renderGalleryPiece(uid, 979, 86, 290, 442, '06')}
            ${renderGalleryPiece(uid, 315, 558, 290, 442, '04')}
            ${renderGalleryPiece(uid, 627, 558, 290, 442, '05')}
            ${renderGalleryPiece(uid, 939, 558, 290, 442, '07')}
            ${svgMotionVector(uid, 980, 540, 540, 540)}
          `;
        }
        return `
          ${renderGalleryPiece(uid, 330, 86, 290, 442, '02')}
          ${renderGalleryPiece(uid, 642, 86, 290, 442, '06')}
          ${renderGalleryPiece(uid, 954, 86, 290, 442, '08')}
          ${renderGalleryPiece(uid, 365, 558, 290, 442, '05')}
          ${renderGalleryPiece(uid, 677, 558, 290, 442, '07')}
          ${renderGalleryPiece(uid, 989, 558, 290, 442, '09')}
        `;
      }

      // ---------------- D: Tasteful 2-Phrase × 3-Tier Depth Composition (Unobstructed Hero + Clear Depth!) ----------------
      if (cutId === 'D') {
        if (boardKey === 'IN') {
          return D_PHRASE_1.map(s => renderDepthWindow(uid, s)).join('');
        }
        if (boardKey === 'PEAK') {
          return D_PHRASE_2.map(s => renderDepthWindow(uid, s)).join('');
        }
        const trails = D_PHRASE_2.map(s => {
          const x1 = Math.min(1020, s.x + s.w * 0.45), y1 = Math.max(80, Math.min(980, s.y + s.h * 0.45));
          const x2 = Math.max(476, Math.min(1050, s.x + (s.exitTo.x - s.x) * 0.52 + s.w * 0.45));
          const y2 = Math.max(24, Math.min(1056, s.y + (s.exitTo.y - s.y) * 0.52 + s.h * 0.45));
          return svgMotionVector(uid, x1, y1, x2, y2, '#e51515');
        }).join('');
        return `
          ${D_PHRASE_2.map(s => renderDepthWindow(uid, s, { ghost: true })).join('')}
          ${D_PHRASE_2.map(s => renderDepthWindow(uid, s, { midFlight: true })).join('')}
          ${trails}
        `;
      }

      // ---------------- E: Pure 2-Act Climax (E1 Solo Restro Stroke Animation 「販売中 / BOOTH」 -> E2 Pure 3D Thumbnail) ----------------
      if (cutId === 'E') {
        if (boardKey === 'IN') {
          return `
            <g transform="translate(494, 210)">
              <text x="0" y="230" font-size="184" font-weight="900" fill="none" stroke="#d4d4d8" stroke-width="1.5" stroke-dasharray="5 5" letter-spacing="6" font-family="sans-serif">販売中</text>
              <polygon points="10,72 26,72 26,198 10,198" fill="#0a0a0a" />
              <polygon points="16,72 82,72 82,198 66,198 66,86 16,86" fill="#e51515" transform="translate(8, -12)" />
              <polygon points="22,112 70,112 70,124 22,124" fill="#52525b" />
              <polygon points="22,152 70,152 70,164 22,164" fill="#52525b" />
              <polygon points="24,206 40,210 20,250 4,242" fill="#0a0a0a" transform="translate(-8, 10)" />
              <polygon points="52,210 68,204 86,240 70,248" fill="#e51515" transform="translate(8, 10)" />
              <polygon points="98,76 176,76 176,92 98,92" fill="#0a0a0a" transform="translate(12, -10)" />
              <path d="M 94 82 L 110 82 C 110 152, 104 206, 88 246 L 74 238 C 88 200, 94 148, 94 82 Z" fill="#0a0a0a" />
              <path d="M 108 124 L 176 124 C 166 182, 142 224, 106 250 L 96 236 C 128 214, 148 178, 156 140 L 108 140 Z" fill="#e51515" transform="translate(12, 0)" />
              <path d="M 110 150 L 126 144 C 142 184, 162 216, 184 238 L 172 252 C 148 228, 128 194, 110 150 Z" fill="#0a0a0a" transform="translate(8, 12)" />
              <polygon points="212,84 354,84 354,100 212,100" fill="#e51515" transform="translate(0, -16)" />
              <polygon points="275,56 291,56 291,134 275,134" fill="#0a0a0a" transform="translate(0, -12)" />
              <polygon points="230,122 336,122 336,138 230,138" fill="#52525b" />
              <polygon points="198,158 368,158 358,194 342,190 348,174 214,174 214,194 198,194" fill="#0a0a0a" transform="translate(0, 6)" />
              <path d="M 252 184 L 268 186 C 262 224, 242 246, 208 256 L 202 240 C 232 232, 246 214, 252 184 Z" fill="#e51515" transform="translate(-12, 12)" />
              <path d="M 296 184 L 312 184 L 312 232 C 312 238, 316 240, 348 240 L 352 222 L 368 226 L 360 256 L 310 256 C 300 256, 296 248, 296 236 Z" fill="#0a0a0a" transform="translate(12, 12)" />
              <polygon points="398,106 414,106 414,202 398,202" fill="#0a0a0a" transform="translate(-12, 0)" />
              <polygon points="404,106 546,106 546,202 530,202 530,122 404,122" fill="#52525b" transform="translate(12, -8)" />
              <polygon points="404,186 540,186 540,202 404,202" fill="#0a0a0a" transform="translate(0, 10)" />
              <polygon points="463,52 481,52 481,256 463,256" fill="#e51515" transform="translate(0, -20)" />
              <line x1="6" y1="292" x2="290" y2="292" stroke="#e51515" stroke-width="6" />
              <text x="4" y="455" font-size="136" font-weight="900" fill="none" stroke="#d4d4d8" stroke-width="1.5" stroke-dasharray="5 5" letter-spacing="6" font-family="sans-serif">BOOTH</text>
              <polygon points="12,350 32,350 32,456 12,456" fill="#e51515" transform="translate(-14, 0)" />
              <path d="M 22 350 L 66 350 C 92 350, 94 406, 66 406 L 22 406 L 22 390 L 62 390 C 74 390, 74 366, 62 366 L 22 366 Z" fill="#e51515" transform="translate(10, -10)" />
              <path d="M 22 398 L 70 398 C 98 398, 98 456, 70 456 L 22 456 L 22 440 L 66 440 C 78 440, 78 414, 66 414 L 22 414 Z" fill="#0a0a0a" transform="translate(12, 12)" />
              <path d="M 164 350 C 116 350, 116 456, 164 456 L 164 438 C 138 438, 138 368, 164 368 Z" fill="#0a0a0a" transform="translate(-10, -8)" />
              <path d="M 164 350 C 212 350, 212 456, 164 456 L 164 438 C 190 438, 190 368, 164 368 Z" fill="#e51515" transform="translate(10, 8)" />
              <path d="M 232 403 C 232 350, 326 350, 326 403 L 308 403 C 308 370, 250 370, 250 403 Z" fill="#0a0a0a" transform="translate(0, -12)" />
              <path d="M 232 403 C 232 456, 326 456, 326 403 L 308 403 C 308 436, 250 436, 250 403 Z" fill="#52525b" transform="translate(0, 12)" />
              <polygon points="342,350 428,350 428,368 342,368" fill="#e51515" transform="translate(0, -14)" />
              <polygon points="375,364 395,364 395,456 375,456" fill="#0a0a0a" transform="translate(0, 12)" />
              <polygon points="444,350 464,350 464,456 444,456" fill="#0a0a0a" transform="translate(-8, -10)" />
              <polygon points="454,394 524,394 524,412 454,412" fill="#e51515" />
              <polygon points="514,350 534,350 534,456 514,456" fill="#0a0a0a" transform="translate(8, 10)" />
            </g>
          `;
        }
        if (boardKey === 'PEAK') {
          return `
            <g transform="translate(494, 210)">
              <text x="0" y="230" font-size="184" font-weight="900" fill="#0a0a0a" letter-spacing="6" font-family="sans-serif">販売中</text>
              <line x1="6" y1="292" x2="548" y2="292" stroke="#0a0a0a" stroke-width="3.5" />
              <line x1="6" y1="292" x2="144" y2="292" stroke="#e51515" stroke-width="6.5" />
              <text x="4" y="455" font-size="136" font-weight="900" fill="#0a0a0a" letter-spacing="6" font-family="sans-serif"><tspan fill="#e51515">B</tspan>OOTH</text>
            </g>
          `;
        }
        return `<g transform="translate(500, 120) skewY(-6)"><text x="-10" y="640" font-size="660" font-weight="900" fill="#0a0a0a" font-family="sans-serif">解</text></g>`;
      }
      return '';
    }
