    function getLeftConfig(cutId, boardKey) {
      if (cutId === 'A1') {
        if (boardKey === 'IN') return { open: false, headLines: ['文字の輪郭から、', '筆画ごとのシェイプへ。'] };
        return { open: false, headLines: ['こんな文字分解、', '見たことがありますか？'] };
      }
      if (cutId === 'A2') return { open: false, headLines: ['こんな文字分解、', '見たことがありますか？'], transitionDir: boardKey === 'OUT' ? 'open' : null };
      if (cutId === 'B') return {
        open: true, kicker: 'HOW IT WORKS',
        descLines: ['つながった文字の輪郭から、', '重なって隠れた頂点まで推定。', '一画ごとの閉じた塗りシェイプを', '自動で復元します。'],
        headLines: ['輪郭の奥にある筆画まで、', 'そのままシェイプとして復元。']
      };
      if (cutId === 'C') return {
        open: true, kicker: 'EXPRESSIONS',
        descLines: ['一画ずつ独立したシェイプになるため、', '筆順・Z深度・回転・飛散など、', 'テキストレイヤーでは不可能な', 'モーション表現が自在に組めます。'],
        headLines: ['分かれた筆画で、', 'もっと自由な動き・表現。']
      };
      if (cutId === 'D') return {
        open: true, kicker: 'AE WORKFLOW',
        descLines: ['After Effectsの専用パネルから', 'ワンクリックで筆画レイヤーを生成。', 'アンカー位置やベジェ曲線も、', '普段のタイムラインで直接調整できます。'],
        headLines: ['いつものタイムラインで、', '思い通りに動かす。'],
        transitionDir: boardKey === 'OUT' ? 'close' : null
      };
      if (cutId === 'E') {
        if (boardKey === 'OUT') return { open: false, headLines: ['文字の輪郭から、', '筆画ごとのシェイプへ。'] };
        return { open: false, headLines: ['筆画復元「Restro」', 'After Effects プラグイン'] };
      }
      return { open: false, headLines: [] };
    }

    function renderBoardSvg(cut, board, scope) {
      const uid = `${scope || 'g'}-${cut.id}-${board.key}`;
      const leftCfg = getLeftConfig(cut.id, board.key);
      let tiltLevel = 0;
      if (cut.id === 'A1') tiltLevel = 1;
      else if (cut.id === 'E' && board.key === 'OUT') tiltLevel = 1;

      return `
        <svg viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <marker id="arr-red-${uid}" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#e51515" /></marker>
            <marker id="arr-blue-${uid}" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#1d74f5" /></marker>
            <clipPath id="clip-right-${uid}"><rect x="460" y="0" width="620" height="1080" /></clipPath>
            <filter id="dsh-${uid}-BACK" x="-15%" y="-15%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000000" flood-opacity="0.16" /></filter>
            <filter id="dsh-${uid}-MID-HERO" x="-15%" y="-15%" width="140%" height="140%"><feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#000000" flood-opacity="0.34" /></filter>
            <filter id="dsh-${uid}-FRONT" x="-15%" y="-15%" width="140%" height="140%"><feDropShadow dx="0" dy="26" stdDeviation="26" flood-color="#000000" flood-opacity="0.46" /></filter>
          </defs>
          <rect x="0" y="0" width="1080" height="1080" fill="#f5f5f5" />
          ${svgPerspectiveGrid(state.showPerspGrid, tiltLevel)}
          <g clip-path="url(#clip-right-${uid})">
            ${svgRightStage(uid, cut.id, board.key)}
          </g>
          ${svgLeftCompositions(uid, leftCfg)}
          ${svgMasterGridOverlay(state.showGuides)}
        </svg>
      `;
    }

    // =========================================================================
    // 7. MATRIX, TIMELINE, GRID, ANIMATIC, JSON EXPORT
    // =========================================================================
    function renderMatrix() {
      const tbody = document.getElementById('matrix-body');
      const cutIds = ['A1', 'A2', 'B', 'C', 'D', 'E'];
      tbody.innerHTML = OBJECTS.map((obj) => {
        const isSel = state.selectedObjId === obj.id;
        return `<tr class="matrix-row ${isSel ? 'selected' : ''}" data-obj-id="${obj.id}"><td><span class="obj-tag mono" style="background:${obj.color};">${obj.id}</span><div style="font-weight:800;margin-top:3px;color:#09090b;">${obj.name}</div></td><td class="mono" style="font-size:10px;color:#475569;font-weight:700;">${obj.space}</td>${cutIds.map(cid => obj.cells[cid] ? `<td class="cell-active">${obj.cells[cid]}</td>` : `<td class="cell-empty">—</td>`).join('')}</tr>`;
      }).join('');
      tbody.querySelectorAll('tr[data-obj-id]').forEach(tr => tr.addEventListener('click', () => {
        const oid = tr.getAttribute('data-obj-id');
        state.selectedObjId = state.selectedObjId === oid ? null : oid;
        renderMatrix(); if (state.view === 'grid') renderGrid(); else renderAnimatic();
      }));
    }

    function updateReviewSummary() {
      let ok = 0, fix = 0;
      CUTS.forEach(c => { const r = getCutReview(c.id); if (r.status === 'OK') ok++; if (r.status === '要修正') fix++; });
      document.getElementById('review-summary').textContent = `確認進捗: ${ok}/${CUTS.length} OK` + (fix > 0 ? ` · 要修正 ${fix}` : '');
    }

    function renderTimeline() {
      const bar = document.getElementById('timeline-bar');
      bar.innerHTML = CUTS.map((cut, idx) => {
        const widthPct = ((cut.endBeat - cut.startBeat) / TOTAL_BEATS) * 100;
        const rev = getCutReview(cut.id);
        const dotColor = rev.status === 'OK' ? '#22c55e' : rev.status === '要修正' ? '#facc15' : '#a1a1aa';
        return `<button type="button" data-cut-idx="${idx}" class="tl-seg" style="width:${widthPct}%;background:${cut.color};"><div class="tl-seg-top mono"><span class="tl-dot" style="background:${dotColor};"></span><span>${cut.id}</span></div><div class="tl-seg-sub mono">B${cut.startBeat}–${cut.endBeat} (${cut.endBeat - cut.startBeat}拍)</div></button>`;
      }).join('');
      bar.querySelectorAll('button[data-cut-idx]').forEach(btn => btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-cut-idx'));
        if (state.view === 'grid') { const el = document.getElementById(`cut-section-${CUTS[idx].id}`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        else { state.activeCutIdx = idx; state.activeBoardIdx = 0; state.currentBeat = CUTS[idx].startBeat; renderAnimatic(); }
      }));
    }

    function renderGrid() {
      const container = document.getElementById('view-grid');
      container.innerHTML = CUTS.map((cut, cutIdx) => {
        const rev = getCutReview(cut.id);
        const hlCut = state.selectedObjId && cut.objects.includes(state.selectedObjId);
        const statusBtns = ['未確認', 'OK', '要修正'].map(st => {
          const active = rev.status === st;
          const cls = active ? (st === 'OK' ? 'active-ok' : st === '要修正' ? 'active-fix' : 'active-none') : '';
          return `<button type="button" data-cut-id="${cut.id}" data-status="${st}" class="st-btn ${cls}">${st}</button>`;
        }).join('');
        const boardsHtml = cut.boards.map(board => `
          <div class="board-col">
            <div class="board-top"><span class="board-label">${board.label}</span><span class="board-key mono">${board.key} · B${board.beat} (${beatToFrame(board.beat)}f)</span></div>
            <div class="board-svg-wrap">${renderBoardSvg(cut, board, 'grid')}</div>
            <p class="board-desc">${board.desc}</p>
            <div class="board-motion-note"><strong>拍・動き仕様:</strong> ${board.motion}</div>
          </div>
        `).join('');
        const motionRowsHtml = cut.motionSpecs.map(ms => {
          const hlRow = state.selectedObjId && ms.obj.includes(state.selectedObjId);
          return `<tr class="motion-row ${hlRow ? 'hl' : ''}"><td class="mono" style="font-weight:800;white-space:nowrap;">${ms.obj}</td><td class="mono" style="font-size:11px;">${ms.state}</td><td class="mono" style="font-size:11px;">${ms.move}</td><td>${ms.intent}</td></tr>`;
        }).join('');
        return `
          <article id="cut-section-${cut.id}" class="cut-card ${hlCut ? 'highlight-obj' : ''}">
            <div class="cut-head">
              <div class="cut-head-left">
                <span class="cut-pill mono" style="background:${cut.color};">CUT ${cut.num} · ${cut.id}</span>
                <span class="space-pill ${cut.spaceClass}">${cut.spaceBadge}</span>
                <h2 class="cut-name">${cut.name}</h2>
                <span class="cut-time mono">Beat ${cut.startBeat}–${cut.endBeat} (${beatToFrame(cut.startBeat)}–${beatToFrame(cut.endBeat)}f)</span>
              </div>
              <div class="cut-head-right">
                <button type="button" data-open-animatic="${cutIdx}" class="btn">▶ 拍Vコン確認</button>
                <div class="status-group">${statusBtns}</div>
              </div>
            </div>
            <div class="handoff-bar">
              <div><span class="handoff-k mono">IN 引き継ぎ</span>${cut.handoffIn}</div>
              <div><span class="handoff-k mono">OUT 受け渡し</span>${cut.handoffOut}</div>
            </div>
            <div class="cut-body">
              <div class="boards-grid">${boardsHtml}</div>
              <div class="motion-table-wrap">
                <table class="motion-table">
                  <thead><tr><th style="width:170px;">要素 / 層ID</th><th style="width:240px;">確定座標・状態</th><th style="width:310px;">拍基準の動き仕様</th><th>演出意図</th></tr></thead>
                  <tbody>${motionRowsHtml}</tbody>
                </table>
              </div>
              <div class="cut-foot">
                <div class="meta-grid">
                  <div class="meta-box"><div class="meta-k mono">使用実素材</div><div class="mono" style="font-size:11px;">${cut.assets}</div></div>
                  <div class="meta-box"><div class="meta-k mono">拍構成 (129.2 BPM)</div><div>${cut.sound}</div></div>
                </div>
                <div><label class="meta-k mono" style="display:block;" for="memo-${cut.id}">レビューメモ（自動保存）</label><textarea id="memo-${cut.id}" data-memo-cut="${cut.id}" class="memo-ta" placeholder="修正メモを入力...">${rev.memo || ''}</textarea></div>
              </div>
            </div>
          </article>
        `;
      }).join('');

      container.querySelectorAll('button[data-status]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cut-id'), st = btn.getAttribute('data-status');
        state.reviews[id] = { ...getCutReview(id), status: st }; saveReviews(); updateReviewSummary(); renderTimeline(); renderGrid();
      }));
      container.querySelectorAll('textarea[data-memo-cut]').forEach(ta => ta.addEventListener('input', () => {
        const id = ta.getAttribute('data-memo-cut'); state.reviews[id] = { ...getCutReview(id), memo: ta.value }; saveReviews();
      }));
      container.querySelectorAll('button[data-open-animatic]').forEach(btn => btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-open-animatic'));
        state.activeCutIdx = idx; state.activeBoardIdx = 0; state.currentBeat = CUTS[idx].startBeat; switchView('animatic');
      }));
    }

    const FLAT_BOARDS = [];
    CUTS.forEach((c, ci) => c.boards.forEach((b, bi) => FLAT_BOARDS.push({ cutIdx: ci, boardIdx: bi, beat: b.beat })));
    function beatToBoard(beat) { let ch = FLAT_BOARDS[0]; for (const fb of FLAT_BOARDS) if (beat >= fb.beat) ch = fb; return ch; }

    function renderAnimatic() {
      const cut = CUTS[state.activeCutIdx], board = cut.boards[state.activeBoardIdx];
      const badge = document.getElementById('anim-cut-badge');
      badge.textContent = `CUT ${cut.num} · ${cut.id}`; badge.style.background = cut.color;
      document.getElementById('anim-cut-title').textContent = cut.name;
      document.getElementById('anim-timecode').textContent = `Beat ${state.currentBeat.toFixed(1)} (${beatToFrame(state.currentBeat)}f) · ${board.key}`;
      document.getElementById('anim-stage').innerHTML = renderBoardSvg(cut, board, 'anim');
      document.getElementById('anim-board-label').textContent = board.label;
      document.getElementById('anim-board-desc').textContent = board.desc;
      document.getElementById('anim-board-motion').innerHTML = `<strong>拍・動き仕様:</strong> ${board.motion}`;
      document.getElementById('anim-scrubber').value = state.currentBeat;
      const list = document.getElementById('anim-cut-list');
      list.innerHTML = CUTS.map((c, idx) => `<button type="button" data-jump-cut="${idx}" class="jump-btn ${idx === state.activeCutIdx ? 'active' : ''}"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.id} · ${c.name}</span><span class="mono" style="font-size:11px;opacity:0.85;flex-shrink:0;">B${c.startBeat}–${c.endBeat}</span></button>`).join('');
      list.querySelectorAll('button[data-jump-cut]').forEach(btn => btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-jump-cut'));
        state.activeCutIdx = idx; state.activeBoardIdx = 0; state.currentBeat = CUTS[idx].startBeat; renderAnimatic();
      }));
    }

    let rafId = null, lastTs = null;
    function tickAnimatic(ts) {
      if (!state.isPlaying) return;
      if (lastTs == null) lastTs = ts;
      const dt = (ts - lastTs) / 1000; lastTs = ts;
      state.currentBeat += dt * (BPM / 60) * state.speed;
      if (state.currentBeat >= TOTAL_BEATS) state.currentBeat = 0;
      const hit = beatToBoard(state.currentBeat);
      const changed = hit.cutIdx !== state.activeCutIdx || hit.boardIdx !== state.activeBoardIdx;
      state.activeCutIdx = hit.cutIdx; state.activeBoardIdx = hit.boardIdx;
      if (changed) renderAnimatic();
      else {
        const board = CUTS[state.activeCutIdx].boards[state.activeBoardIdx];
        document.getElementById('anim-timecode').textContent = `Beat ${state.currentBeat.toFixed(1)} (${beatToFrame(state.currentBeat)}f) · ${board.key}`;
        document.getElementById('anim-scrubber').value = state.currentBeat;
      }
      rafId = requestAnimationFrame(tickAnimatic);
    }
    function playAnimatic() { state.isPlaying = true; lastTs = null; document.getElementById('btn-anim-play').textContent = '⏸ 停止 (Space)'; rafId = requestAnimationFrame(tickAnimatic); }
    function pauseAnimatic() { state.isPlaying = false; if (rafId) cancelAnimationFrame(rafId); rafId = null; document.getElementById('btn-anim-play').textContent = '▶ 拍再生 (Space)'; }

    function switchView(v) {
      state.view = v;
      const g = document.getElementById('view-grid'), a = document.getElementById('view-animatic');
      const bg = document.getElementById('btn-view-grid'), ba = document.getElementById('btn-view-animatic');
      if (v === 'grid') { pauseAnimatic(); g.classList.remove('hidden'); a.classList.add('hidden'); bg.classList.add('active'); ba.classList.remove('active'); renderGrid(); }
      else { g.classList.add('hidden'); a.classList.remove('hidden'); ba.classList.add('active'); bg.classList.remove('active'); renderAnimatic(); }
    }
    function showToast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.remove('hidden'); setTimeout(() => t.classList.add('hidden'), 2000); }

    document.getElementById('btn-view-grid').addEventListener('click', () => switchView('grid'));
    document.getElementById('btn-view-animatic').addEventListener('click', () => switchView('animatic'));
    document.getElementById('btn-toggle-arrows').addEventListener('click', e => { state.showArrows = !state.showArrows; e.target.textContent = `動き矢印: ${state.showArrows ? 'ON' : 'OFF'}`; e.target.className = state.showArrows ? 'btn btn-red-soft' : 'btn'; if (state.view === 'grid') renderGrid(); else renderAnimatic(); });
    document.getElementById('btn-toggle-guides').addEventListener('click', e => { state.showGuides = !state.showGuides; e.target.textContent = `12×24 グリッド: ${state.showGuides ? 'ON' : 'OFF'}`; e.target.className = state.showGuides ? 'btn btn-blue-soft' : 'btn'; if (state.view === 'grid') renderGrid(); else renderAnimatic(); });
    document.getElementById('btn-toggle-grid').addEventListener('click', e => { state.showPerspGrid = !state.showPerspGrid; e.target.textContent = `背景グリッド: ${state.showPerspGrid ? 'ON' : 'OFF'}`; e.target.className = state.showPerspGrid ? 'btn btn-blue-soft' : 'btn'; if (state.view === 'grid') renderGrid(); else renderAnimatic(); });
    document.getElementById('btn-copy-json').addEventListener('click', async () => {
      const payload = { bpm: BPM, fps: FPS, totalBeats: TOTAL_BEATS, grid: GRID, dPhrase1: D_PHRASE_1, dPhrase2: D_PHRASE_2, cuts: CUTS.map(c => ({ id: c.id, startBeat: c.startBeat, endBeat: c.endBeat, handoffIn: c.handoffIn, handoffOut: c.handoffOut })) };
      try { await navigator.clipboard.writeText(JSON.stringify(payload, null, 2)); showToast('設計JSONをコピーしました'); } catch (_) { showToast('コピーに失敗しました'); }
    });
    document.getElementById('btn-anim-play').addEventListener('click', () => state.isPlaying ? pauseAnimatic() : playAnimatic());
    document.getElementById('btn-anim-prev').addEventListener('click', () => { pauseAnimatic(); const i = FLAT_BOARDS.findIndex(b => b.cutIdx === state.activeCutIdx && b.boardIdx === state.activeBoardIdx); const p = FLAT_BOARDS[(i - 1 + FLAT_BOARDS.length) % FLAT_BOARDS.length]; state.activeCutIdx = p.cutIdx; state.activeBoardIdx = p.boardIdx; state.currentBeat = p.beat; renderAnimatic(); });
    document.getElementById('btn-anim-next').addEventListener('click', () => { pauseAnimatic(); const i = FLAT_BOARDS.findIndex(b => b.cutIdx === state.activeCutIdx && b.boardIdx === state.activeBoardIdx); const n = FLAT_BOARDS[(i + 1) % FLAT_BOARDS.length]; state.activeCutIdx = n.cutIdx; state.activeBoardIdx = n.boardIdx; state.currentBeat = n.beat; renderAnimatic(); });
    document.getElementById('btn-speed-half').addEventListener('click', () => { state.speed = 0.5; document.getElementById('btn-speed-half').className = 'btn btn-dark mono'; document.getElementById('btn-speed-one').className = 'btn mono'; });
    document.getElementById('btn-speed-one').addEventListener('click', () => { state.speed = 1.0; document.getElementById('btn-speed-one').className = 'btn btn-dark mono'; document.getElementById('btn-speed-half').className = 'btn mono'; });
    document.getElementById('anim-scrubber').addEventListener('input', e => { pauseAnimatic(); state.currentBeat = Number(e.target.value); const h = beatToBoard(state.currentBeat); state.activeCutIdx = h.cutIdx; state.activeBoardIdx = h.boardIdx; renderAnimatic(); });
    window.addEventListener('keydown', e => { if (state.view !== 'animatic') return; if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return; if (e.code === 'Space') { e.preventDefault(); state.isPlaying ? pauseAnimatic() : playAnimatic(); } });

    renderMatrix(); updateReviewSummary(); renderTimeline(); renderGrid();
