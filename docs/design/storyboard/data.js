// =========================================================================
    // 1. DETERMINISTIC TIMEBASE & GRID CONSTANTS
    // =========================================================================
    const BPM = 129.2;
    const FPS = 24;
    const TOTAL_BEATS = 43;
    const SEC_PER_BEAT = 60 / BPM;
    function beatToFrame(b) { return Math.round(b * SEC_PER_BEAT * FPS); }

    const GRID = { cols: 12, rows: 24, marginX: 32, marginY: 80, gutter: 12, w: 1080, h: 1080, leftGuardX: 460 };
    const COL_W = (GRID.w - 2 * GRID.marginX - (GRID.cols - 1) * GRID.gutter) / GRID.cols;
    const COL_PITCH = COL_W + GRID.gutter;
    const ROW_H = (GRID.h - 2 * GRID.marginY - (GRID.rows - 1) * GRID.gutter) / GRID.rows;
    const ROW_PITCH = ROW_H + GRID.gutter;
    function rowY(r) { return GRID.marginY + r * ROW_PITCH; }
    function rowSpanH(r0, r1) { return (r1 - r0 + 1) * ROW_H + (r1 - r0) * GRID.gutter; }
    function colX(c) { return GRID.marginX + c * COL_PITCH; }
    function colSpanW(c0, c1) { return (c1 - c0 + 1) * COL_W + (c1 - c0) * GRID.gutter; }

    // =========================================================================
    // 2. SECTION D DETERMINISTIC 2-PHRASE DEPTH ARCHITECTURE (3-Tier Tonal & Shadow Depth)
    //    Phrase D1 (B26–30): 3 clean unobstructed layers (Back / Mid Hero / Front Accent)
    //    Phrase D2 (B30–32.5): 3 clean unobstructed layers (Back / Mid Hero / Front Accent)
    //    No burying, no muddy black-on-black pile, clear depth hierarchy & breathing!
    // =========================================================================
    // Strict 5-Token Semantic Palette (Zero rainbow, zero Web chrome)
    const TOKENS = {
      raw: '#0a0a0a',
      paper: '#f5f5f5',
      accent: '#e51515',
      secondary: '#1d4ed8',
      muted: '#52525b',
      mutedLight: '#a1a1aa',
      aeBack: '#24262e',
      aeMid: '#181a20',
      aeFront: '#111217',
      aeLine: '#2e313b'
    };

    const D_PHRASE_1 = [
      {
        id: 'D1-BACK', depth: 'BACK', z: 10,
        x: 615, y: 68, w: 540, h: 310, bleed: 'RIGHT +75px',
        surface: TOKENS.aeBack, border: TOKENS.aeLine, shadow: 0.14,
        feature: 'AEタイムライン：筆画ごとシェイプレイヤー（解_s01..06）連鎖生成',
        enterBeat: 26.0, exitBeat: 29.8
      },
      {
        id: 'D1-MID', depth: 'MID-HERO', z: 20,
        x: 506, y: 278, w: 500, h: 460, bleed: 'NONE (主役明瞭)',
        surface: TOKENS.aeMid, border: '#383c47', shadow: 0.28,
        feature: 'AEコンポ：「解」の閉じた塗り輪郭シェイプ分解（主役筆画＝赤・交差筆画＝青）',
        enterBeat: 26.3, exitBeat: 29.9
      },
      {
        id: 'D1-FRONT', depth: 'FRONT', z: 30,
        x: 688, y: 684, w: 430, h: 250, bleed: 'RIGHT +38px',
        surface: TOKENS.aeFront, border: '#3f4350', shadow: 0.36,
        feature: 'Restro ネイティブAEGPダークパネル（Decompose / 出力形式 / Source設定）',
        enterBeat: 27.2, exitBeat: 30.0
      }
    ];

    const D_PHRASE_2 = [
      {
        id: 'D2-BACK', depth: 'BACK', z: 10,
        x: 642, y: -36, w: 490, h: 380, bleed: 'TOP -36px / RIGHT +52px',
        surface: TOKENS.aeBack, border: TOKENS.aeLine, shadow: 0.14,
        feature: '「無」閉じた輪郭シェイプのBezier最適化・Outline simplification',
        enterBeat: 30.0, exitStart: 33.1, exitEnd: 34.0,
        exitTo: { x: 642, y: -480, scale: 0.90 }
      },
      {
        id: 'D2-MID', depth: 'MID-HERO', z: 20,
        x: 496, y: 264, w: 515, h: 430, bleed: 'NONE (主役明瞭)',
        surface: TOKENS.aeMid, border: '#383c47', shadow: 0.28,
        feature: '「竹」分解済み塗りシェイプの外周Bezierハンドル＋Centreアンカー確認',
        enterBeat: 30.3, exitStart: 32.8, exitEnd: 33.6,
        exitTo: { x: 240, y: 120, scale: 1.18 }
      },
      {
        id: 'D2-FRONT', depth: 'FRONT', z: 30,
        x: 564, y: 650, w: 560, h: 345, bleed: 'RIGHT +44px',
        surface: TOKENS.aeFront, border: '#3f4350', shadow: 0.38,
        feature: '「光」分解済み塗りシェイプと画別スタッガーキーフレーム同期',
        enterBeat: 31.0, exitStart: 32.5, exitEnd: 33.3,
        exitTo: { x: 564, y: 1140, scale: 1.32 }
      }
    ];

    // =========================================================================
    // 3. SHARED COMPOSITIONS & OBJECTS
    // =========================================================================
    const OBJECTS = [
      { id: 'COMP-AE', name: '左：Aeバッジ (固定)', color: '#312e81', space: 'Col 0..4 / Row 0..2',
        cells: { A1: 'Row 0..2 固定', A2: 'Row 0..2 固定', B: 'Row 0..2 固定', C: 'Row 0..2 固定', D: 'Row 0..2 固定', E: 'Row 0..2 固定' } },
      { id: 'COMP-LOGO', name: '左：Logo (Restro)', color: '#09090b', space: 'Col 0..4 (行移動)',
        cells: { A1: '閉：Row 9..13', A2: '閉→B9.0上移動', B: '開：Row 4..8', C: '開：Row 4..8', D: '開→B33.0下移動', E: '閉：Row 9..13' } },
      { id: 'COMP-DESC', name: '左：Description', color: '#7c3aed', space: 'Col 0..4 (開閉窓)',
        cells: { A1: '閉 (h=0)', A2: '閉→B9.2開窓', B: '開：Row 9..17', C: '開：Row 9..17', D: '開→B33.0閉窓', E: '閉 (h=0)' } },
      { id: 'COMP-HEAD', name: '左：Heading', color: '#9333ea', space: 'Col 0..4 (行移動)',
        cells: { A1: '閉：Row 14..16', A2: '閉→B9.0下移動', B: '開：Row 18..21', C: '開：Row 18..21', D: '開→B33.0上移動', E: 'E1プラグイン名→E2確定タグライン' } },
      { id: 'OBJ-KAI', name: '「解」実Restro 16筆画', color: '#dc2626', space: '3D → 2D → 3D回帰',
        cells: { A1: '3D確定サムネ→角上部寄り', A2: 'B4.0拍マッチカット→角上部曲線1点', B: null, C: '作例02（3D浮遊層）', D: 'D1-MID実機録画内', E: 'E1不在 → E2(B40–43)完全回帰' } },
      { id: 'OBJ-FUDE', name: '大判固定「筆」＋フィルター枠', color: '#1d74f5', space: '2D固定＋透過フィルター窓',
        cells: { A1: null, A2: null, B: '巨大「筆」固定＋ステップ枠内外で効果ON/OFF＋補助ルーペ', C: '作例01（筆順インク）', D: 'D2-BACK/MID録画内', E: null } },
      { id: 'OBJ-GAL', name: '多彩な作例連続帯', color: '#0f766e', space: 'Col 5..11 トリム窓',
        cells: { A1: null, A2: null, B: null, C: '8種以上の異種表現（波紋・筆順・3D層・解体・弾性・斜回転）', D: null, E: null } },
      { id: 'OBJ-AE-REC', name: 'AE実機録画（2フレーズ×3深度層）', color: '#15803d', space: '遠景/中景主役/近景の3層',
        cells: { A1: null, A2: null, B: null, C: null, D: 'D1(3層)→D2(3層) 明瞭な前後感と可読性→要素別高速退場', E: null } },
      { id: 'OBJ-BOOTH-STROKE', name: 'E1単独：実Restro分解「販売中/BOOTH」', color: '#b45309', space: '右ステージ100%専有',
        cells: { A1: null, A2: null, B: null, C: null, D: null, E: 'E1(B34–40) 解なしで実Restro筆画アニメ単独主役→B40掃け退場' } }
    ];

    // =========================================================================
    // 4. BEAT-BASED STORYBOARD CUTS (All explanations live OUTSIDE the 1080×1080 frame!)
    // =========================================================================
    const CUTS = [
      {
        id: 'A1', num: 1,
        name: '導入 — 3D確定サムネ提示 → 「角」上部（ク）へ3D寄り',
        startBeat: 0, endBeat: 4, color: '#18181b',
        spaceBadge: '3D斜め空間（Beat 0–4 / 4拍）', spaceClass: 'd3',
        objects: ['COMP-AE', 'COMP-LOGO', 'COMP-HEAD', 'OBJ-KAI'],
        handoffIn: 'Beat 0.0 (0f)：samune-v1-master.png と100%同一。E2のBeat 43 (480f) と画素一致。',
        handoffOut: 'Beat 4.0 (45f)：3D斜め角度を保ったまま「角」上部（ク）へ寄り込み、起き上がり変形はせずBeat 4.0拍頭でA2（2D正対）へ拍マッチカット。',
        assets: 'samune-v1-master.png / bunkai runs4（実Restro「解」16筆画）',
        sound: 'Beat 0 開幕 → Beat 2 HEAD切替 → Beat 4.0 拍マッチカット',
        boards: [
          { key: 'IN', beat: 0, label: 'Beat 0.0 開幕（確定サムネ完全一致）', desc: '画面内ラベル一切なし。左は閉グリッド、右は3D斜め「解」の純粋な確定サムネ構図。', motion: 'Beat 0–2 (0–22f)：完全静止ホールド。' },
          { key: 'PEAK', beat: 2, label: 'Beat 2.0 HEAD切替＋「角」上部（ク）へカメラ始動', desc: 'COMP-HEADが問いかけへ切替。3D「解」の左上「角」の上部曲線（ク）へ向かってカメラが寄り始める。', motion: 'Beat 2.0 (22f)：HEAD切替＋3Dプッシュイン始動。' },
          { key: 'OUT', beat: 3.5, label: 'Beat 3.5 「角」上部へ加速寄り → Beat 4.0 拍マッチカット', desc: '右側「刀・牛」は消さずに右外へ見切れさせ、3D斜めのまま加速ズームしてBeat 4.0で2D正対へ切替。', motion: 'Beat 3.0–4.0 (33–45f)：3D斜め維持プッシュイン。' }
        ],
        motionSpecs: [
          { obj: 'COMP-HEAD', state: '閉：Row 14..16', move: 'Beat 2.0 (22f) タグライン→問いかけ切替', intent: '左グリッドの閉構造を確定サムネと完全一致' },
          { obj: 'OBJ-KAI', state: '3D確定角度 → 3Dのまま角上部（ク）へ寄り', move: 'Beat 2.0–4.0 3Dプッシュイン → Beat 4.0拍マッチカット', intent: '不自然な3D→2D起き上がり変形を排しリズム良く接続' }
        ]
      },
      {
        id: 'A2', num: 2,
        name: '違和感 — Beat 4.0 2D拍マッチカット ＋ 「角」上部曲線1点のみ貫通輪郭露出',
        startBeat: 4, endBeat: 10, color: '#dc2626',
        spaceBadge: '2D正対平面・拍マッチカット（Beat 4–10 / 6拍）', spaceClass: 'd2',
        objects: ['COMP-AE', 'COMP-LOGO', 'COMP-DESC', 'COMP-HEAD', 'OBJ-KAI'],
        handoffIn: 'Beat 4.0 (45f)：A1終端と「角」上部（ク）曲線交差の位置を一致させて2D正対平面へハードマッチカット。',
        handoffOut: 'Beat 10.0 (111f)：Beat 9.0–10.0で左カラムが閉→開へグリッド移動しBへ渡す。',
        assets: 'bunkai runs4（「解」全体＋左上「角」上部の実Restro曲線ベジェ輪郭）',
        sound: 'Beat 4.0 拍マッチカット着地 → Beat 6–8.5 曲線1点露出 → Beat 9–10 左グリッド開閉',
        boards: [
          { key: 'IN', beat: 4, label: 'Beat 4.0 2D正対へ拍マッチカット', desc: '余計なラベル・枠は置かず、2D正対に大きく寄った「解」全体（右側「刀・牛」は右外へ見切れ維持）をそのまま見せる。', motion: 'Beat 4.0–4.5 (45–50f)：scale 1.04→1.00 着地減速のみ。' },
          { key: 'PEAK', beat: 7, label: 'Beat 7.0 「角」上部（ク）の曲線交差1点のみ貫通輪郭が浮かぶ', desc: '別枠の図解カードを出さず、実物の「角」上部（ク）の黒塗り自体が静かに透過し、外周輪郭にない滑らかな貫通曲線（朱実線）が交差の内側を通り抜けている事実を1点だけで見せる。', motion: 'Beat 6.0–8.5 (67–95f)：他箇所静止・曲線交差1点のみ透過＋貫通ベジェ曲線Trim Paths。' },
          { key: 'OUT', beat: 9.5, label: 'Beat 9.5 左3コンポ開閉始動 → Beat 10.0 Bへ', desc: '貫通曲線の余韻を残したまま左カラムが上下に割れ、Beat 10.0でBのフィルター演出へ切り替わる。', motion: 'Beat 9.0–10.0 (100–111f)：LOGO Row 9→4 / HEAD Row 14→18 (expoOut)。' }
        ],
        motionSpecs: [
          { obj: 'OBJ-KAI (角上部)', state: '2D正対一体塗り → 本体上で曲線1点のみ貫通輪郭露出', move: 'Beat 6.0–8.5 別枠を使わず本体上で透過＋実Restroベジェ輪郭結像', intent: '画面内解説なしで「なぜここに滑らかな曲線が通っているのか」という違和感を直接起こす' },
          { obj: 'COMP-LOGO/DESC/HEAD', state: '閉 → 開へグリッド移動', move: 'Beat 9.0–10.0 Row 9..13→4..8 / Row 14..16→18..21 / DESC開窓', intent: '左カラムの開閉をBの拍頭に同期' }
        ]
      },
      {
        id: 'B', num: 3,
        name: '答え合わせ — 巨大「筆」固定 ＋ ステップ枠フィルター表現（枠外は無加工黒・ルーペは補助）',
        startBeat: 10, endBeat: 16, color: '#1d74f5',
        spaceBadge: '2Dフィルター窓演出（Beat 10–16 / 6拍）', spaceClass: 'd2',
        objects: ['COMP-AE', 'COMP-LOGO', 'COMP-DESC', 'COMP-HEAD', 'OBJ-FUDE'],
        handoffIn: 'Beat 10.0 (111f)：右ステージ中央に巨大な無加工の黒「筆」（固定位置・固定サイズ）が構え、その上をステップ枠がアニメーションしながら通過してフィルターをかける。',
        handoffOut: 'Beat 16.0 (178f)：04のフィルター枠内で巨大「筆」の筆画が独立分離した直後、Beat 16.0強拍でCへハードカット。',
        assets: 'PV glyph FUDE S01..S13（「筆」実Restro 13筆画・フィルタークリップマスク）',
        sound: 'Beat 10 01赤解析フィルター窓 → Beat 12 03青内部頂点フィルター窓＋補助ルーペ → Beat 14.5 04独立分解フィルター窓 → Beat 16 強拍切替',
        boards: [
          {
            key: 'IN', beat: 10.5,
            label: 'Beat 10.5 01 輪郭を解析中（枠内のみ赤輪郭フィルター／枠外は無加工の黒「筆」）',
            desc: '巨大な「筆」本体は縮小せず固定維持。上部から01のステップ枠がアニメーションで降りてくることで、枠の内側に重なった「筆」の上部だけが赤輪郭解析フィルター状態になり、枠の外（下部）は無加工の黒塗りのまま残る。',
            motion: 'Beat 10.0–11.5：巨大「筆」は完全不動。01フィルター窓が上から展開し、枠内外の境界で効果がリアルタイムに切り替わる。'
          },
          {
            key: 'PEAK', beat: 12.8,
            label: 'Beat 12.8 03 隠れ頂点を推定中（枠内のみ青推定フィルター＋右下に控えめな補助ルーペ）',
            desc: '03のフィルター枠が中央へ移動し、枠内の「筆」だけが青透過＋内部頂点スキャン状態に変化（枠の上下にはみ出た「筆」の先端は無加工の黒のまま）。竹冠の「横画内部の隠れ頂点」を確認する円形ルーペは本体を乗っ取らず、右下の補助拡大として控えめに添える。',
            motion: 'Beat 12.0–14.5：フィルター窓が「筆」をスキャン。補助ルーペ内に横画内部の隠れ頂点（朱点）が結像。'
          },
          {
            key: 'OUT', beat: 15,
            label: 'Beat 15.0 04 一画ずつに分解（枠内の巨大「筆」本体がそのまま独立分離）',
            desc: '拡大円を本体にせず、04のフィルター枠内にある巨大「筆」そのものの各筆画（竹冠の左払い・横画・斜め画を含む）が欠けゼロの独立シェイプとして明確に分離・色分けされる。枠外は無加工黒のままでフィルターの対比を維持。',
            motion: 'Beat 14.5–15.8：枠内の「筆」各画が独立シェイプとして分離→Beat 16.0拍頭でCへハードカット。'
          }
        ],
        motionSpecs: [
          { obj: 'OBJ-FUDE (固定本体)', state: 'x=505, y=795, size=620px で全6拍完全固定', move: '本体は縮小・移動させない。枠外は常に無加工 `#0A0A0A` 塗り', intent: 'ステップ枠が「フィルター窓」として機能している対比を一目で伝える' },
          { obj: 'ステップフィルター枠', state: '01(上部) → 03(中央) → 04(中下部) へ枠窓がアニメーション移動', move: '`<clipPath>` 連動で枠内に重なった領域のみ赤輪郭→青推定→独立分離フィルターを適用', intent: '元AEのフィルター表現の肝（枠内＝効果ON / 枠外＝無加工）を厳密に再現' },
          { obj: '補助ルーペ (03のみ)', state: '右下 `(910, 745)`, 半径 `108px` の控えめな補助円', move: '竹冠交差部の「横画内部の隠れ頂点」のみを補助的に拡大', intent: 'ルーペを主役にせず、巨大「筆」本体が主役であり続ける構造を守る' }
        ]
      },
      {
        id: 'C', num: 4,
        name: '多彩な作例ギャラリー — 異種モーション表現の連続帯（全面見切れ開始→Beat 26 拍カット）',
        startBeat: 16, endBeat: 26, color: '#b91c1c',
        spaceBadge: '2D固定トリム窓（Beat 16–26 / 10拍）', spaceClass: 'd2',
        objects: ['COMP-AE', 'COMP-LOGO', 'COMP-DESC', 'COMP-HEAD', 'OBJ-FUDE', 'OBJ-KAI', 'OBJ-GAL'],
        handoffIn: 'Beat 16.0 (178f)：1フレーム目から左下を含む全面が途中見切れで埋まり、単調な同型タイルではなく「1作例ごとに全く異なる表現アプローチ」が同時稼働して流れる。',
        handoffOut: 'Beat 26.0 (290f)：高密度スクロールのまま、Beat 26.0の強拍でDへスパッとハードカット。',
        assets: '実Restro異種作例群（00響:同心波紋爆発 / 01筆:筆順インク / 02解:3D多層浮遊 / 03無:スイスグリッド解体 / 04夢:弾性カーブ＋色収差 / 05龍:斜め旋回アーク / 06創:スプリットマスク / 07光:ネオン輪郭 / 08風:斜体シア / 09影:ロングシャドウ）',
        sound: 'Beat 16 強拍イン → 10拍定速横スクロール → Beat 26 強拍ハードカット',
        boards: [
          { key: 'IN', beat: 16, label: 'Beat 16.0 異種表現が全面見切れで同時稼働スタート', desc: '00「響」（波紋・放射）、01「筆」（和紙調＋朱の筆順リビール）、02「解」（3D浮遊レイヤー）、03「無」（水平スイス解体）、04「夢」（色収差ウェーブ）、05「龍」（斜め旋回アーク）と、全作例が異なるデザイン・動きで表現幅を証明。', motion: 'Beat 16.0 強拍ハードカットイン。上段 -220px/s / 下段 -202px/s 定速Linear。' },
          { key: 'PEAK', beat: 21, label: 'Beat 21.0 固定トリム窓通過（作例06明(画別極性反転)・07光(画別ネオンTrim)が右から進入）', desc: 'スプリットマスクの06「創」、ネオン輪郭の07「光」が右端x=1080から途中見切れで進入し、左端x=460へ吸い込まれる。量産テンプレではなく多彩な表現ツールであることを視覚証明。', motion: '定速線形スクロール継続。画面内全作例が各自の筆画モーション稼働。' },
          { key: 'OUT', beat: 25.5, label: 'Beat 25.5 08風(内画のみ飛散)・09立(画別シャドウ浮遊)まで密度維持 → Beat 26.0 Dへ即カット', desc: '最後まで密度を落とさず、Beat 26.0の拍頭でDの実機2フレーズ構成へキレよくハードカット。', motion: 'Beat 25.9まで等速維持 → Beat 26.0 (290f) 即ハードカット。' }
        ],
        motionSpecs: [
          { obj: 'OBJ-GAL (異種作例設計)', state: '10作例すべて配色・構図・モーション文法が異なる（同型量産禁止）', move: 'Beat 16.0 全面見切れ開始 → Linear定速通過 → Beat 26.0 ハードカット', intent: 'Restroで分解した筆画から幅広い映像表現が生まれることを具体的に見せる' }
        ]
      },
      {
        id: 'D', num: 5,
        name: '実機ワークフロー — 2フレーズ×3深度層（遠景/中景主役/近景）の明瞭な前後感 → 高速退場',
        startBeat: 26, endBeat: 34, color: '#0f766e',
        spaceBadge: '実機録画・3深度レイヤー構成（Beat 26–34 / 8拍）', spaceClass: 'd2',
        objects: ['COMP-AE', 'COMP-LOGO', 'COMP-DESC', 'COMP-HEAD', 'OBJ-KAI', 'OBJ-FUDE', 'OBJ-AE-REC'],
        handoffIn: 'Beat 26.0 (290f)：6枠を一度に詰め込んで潰さない。8拍を「前半4拍（D1：分解〜パネル）」と「後半2.5拍（D2：再処理〜グラフ/KBar）」の2フレーズに分け、各フレーズ3層（遠景の明度差＋中景主役の完全可読＋近景の白い/高コントラスト浮き出し）で品格ある前後感と視認性を両立する。',
        handoffOut: 'Beat 32.5–34.0 (362–379f)：D2の3層実体そのままが、近景→中景→遠景の順に1.5fスタガーで高速ウィップ退場し、Beat 34.0でE1へ渡す。',
        assets: 'Ae_Restro v0.8.0 実機画面録画（D1: Timeline / Decompose / Panel&設定 ｜ D2: Merge&Refine / Anchor&Bezier / Graph&KBar）',
        sound: 'Beat 26–30 フレーズD1（3深度層） → Beat 30–32.5 フレーズD2（3深度層） → Beat 32.5–34.0 3層高速ウィップ退場',
        boards: [
          {
            key: 'IN', beat: 27.5,
            label: 'D1 (Beat 26–30) 3深度層：遠景タイムライン × 中景主役「解」分解 × 近景パネル',
            desc: '詰め込みすぎず、背景の明るい余白（#F5F5F5）を活かしながら3層を明瞭に配置。遠景（右奥・低コントラスト灰暗面）＝タイムライン連鎖、中景（主役・遮蔽ゼロ）＝「解」の一括分解ビュー、近景（右下手前・明るい白面＋深い落影で明確に手前に浮く）＝Restroパネル＆出力設定。角15%のみ重ねて全3層の内容が100%読める。',
            motion: 'B26.0 遠景右から進入 / B26.3 中景主役が下から縦スナップ / B27.2 近景パネルがZ手前に浮き上がる。'
          },
          {
            key: 'PEAK', beat: 31.2,
            label: 'D2 (Beat 30–32.5) 3深度層：遠景Merge/Refine × 中景主役Anchor/Bezier × 近景グラフ&KBar',
            desc: 'Beat 30.0でフレーズD2へ鮮やかに転換。遠景（右上ブリード・灰暗面）＝Merge/Refine、中景（主役・遮蔽ゼロ）＝Anchor Point 4モード＆Bezier 0.25px実操作、近景（右下手前・朱エッジ＋深い落影）＝AEグラフエディタ＆KBar 4スクリプト。色調・明度・落影の3段階差で前後感が一目で伝わる。',
            motion: 'B30.0 D1が上左へ捌け同時にD2の3層が入れ替わり着地（各層0.35拍 expoOut）。'
          },
          {
            key: 'OUT', beat: 33.2,
            label: 'D OUT (Beat 32.5–34.0) D2の3層実体そのまま、近景→中景→遠景の順で高速ウィップ退場',
            desc: 'D2の3層（D2-FRONT / D2-MID / D2-BACK）がそのまま破線ゴースト位置から3方向（手前下・左上・上外）へ指数加速＋モーションブラーで一気に掃ける。要素数が3層なので軌道が混濁せず、スピード感と同一要素性が明瞭。',
            motion: 'B32.5 FRONT手前下抜け(scale 1.32) → B32.8 MID左上抜け(scale 1.18) → B33.1–34.0 BACK上外抜け。'
          }
        ],
        motionSpecs: [
          ...D_PHRASE_1.map(s => ({ obj: `${s.id} (${s.depth})`, state: `[${s.x}, ${s.y}, ${s.w}×${s.h}] / ${s.bleed}`, move: `IN B${s.enterBeat} → D2転換 B${s.exitBeat}`, intent: s.feature })),
          ...D_PHRASE_2.map(s => ({ obj: `${s.id} (${s.depth})`, state: `[${s.x}, ${s.y}, ${s.w}×${s.h}] / ${s.bleed}`, move: `IN B${s.enterBeat} → OUT B${s.exitStart}–${s.exitEnd} ([${s.exitTo.x},${s.exitTo.y}], scale ${s.exitTo.scale})`, intent: s.feature }))
        ]
      },
      {
        id: 'E', num: 6,
        name: '終盤 2幕構成 — E1: 実Restro分解筆画「販売中 / BOOTH」単独主役（解なし）→ E2: 確定サムネ完全回帰',
        startBeat: 34, endBeat: 43, color: '#dc2626',
        spaceBadge: 'E1 筆画アニメ単独主役(B34–40) → E2 3Dサムネ回帰(B40–43)', spaceClass: 'd3',
        objects: ['COMP-AE', 'COMP-LOGO', 'COMP-HEAD', 'OBJ-KAI', 'OBJ-BOOTH-STROKE'],
        handoffIn: 'Beat 34.0 (379f)：Dの3層退場完了と同時にE1へ。解を出さず、右ステージ100%を実Restro分解筆画アニメーション「販売中 / BOOTH」へ専有する。',
        handoffOut: 'Beat 40.0–43.0 (446–480f)：筆画掃け退場後、Beat 40.0で第2幕E2（3D確定サムネ）へ切り替わり、最終2拍（B41–43）は samune-v1-master.png と画素一致で完全静止。',
        assets: '実Ae_Restro v0.8.0で分解した「販売中」「BOOTH」実筆画シェイプ群 / samune-v1-master.png',
        sound: 'Beat 34–36 実筆画1画ごと組上げ → Beat 36–39.2 単独可読ホールド → Beat 39.2–40 筆画掃け → Beat 40–43 確定サムネ完全回帰',
        boards: [
          { key: 'IN', beat: 34.8, label: 'E1 IN (Beat 34–36) 解なし・実Restro分解筆画「販売中 / BOOTH」組上げ', desc: '画面内解説ラベル一切なし。「販」「売」「中」と「BOOTH」の独立筆画シェイプが運筆方向から1画ずつ綺麗に組み上がる様子だけで、Restroの分解品質と告知を同時に伝える。', motion: 'Beat 34.0–36.0：1画あたり1.5fスタガーで運筆ベクトルから着地。' },
          { key: 'PEAK', beat: 37.5, label: 'E1 PEAK (Beat 36–39.2) 単独主役ホールド「販売中 / BOOTH」', desc: 'URLやWebボタンを一切置かず、右ステージ全域に端正なモノクロ＋1画朱アクセントの「販売中 / BOOTH」を結像。B39.2–40.0で全筆画が運筆方向へ一斉掃け退場する。', motion: 'Beat 36.0–39.2 完全静止ホールド → Beat 39.2–40.0 (8f) 一斉掃け。' },
          { key: 'OUT', beat: 41.5, label: 'E2 OUT (Beat 40–43) 確定サムネ samune-v1-master.png へ100%完全回帰', desc: 'Beat 40.0で第2幕E2へ切り替わり、3D確定サムネと左タグライン「文字の輪郭から、筆画ごとのシェイプへ。」へ100%完全回帰して静止フィニッシュ。', motion: 'Beat 40.0–41.0 3D着地 → Beat 41.0–43.0 完全静止（Beat 0とループ一致）。' }
        ],
        motionSpecs: [
          { obj: 'OBJ-BOOTH-STROKE (E1)', state: 'B34–40 右ステージ100%専有（「解」完全不在・URLゼロ）', move: 'B34–36 実Restro筆画1.5fスタガー組上げ → B36–39.2静止 → B39.2–40.0運筆掃け', intent: '行動で品質と販売を同時に証明する' },
          { obj: 'OBJ-KAI (E2)', state: 'B40.0登場 → B41–43 samune-v1-master.png 100%一致', move: 'B40.0–41.0 3D着地 → B41–43 完全静止', intent: '終端の確定サムネ完全回帰とループ一致を守る' }
        ]
      }
    ];

    // =========================================================================
    // 5. STATE (Pure visual frame by default — NO text labels polluting the 1080×1080 canvas!)
    // =========================================================================
    const STORAGE_KEY = 'restro_pv_storyboard_v8_clean';
    const state = {
      view: 'grid',
      showArrows: false,
      showGuides: false,
      showPerspGrid: true,
      selectedObjId: null,
      activeCutIdx: 0,
      activeBoardIdx: 0,
      isPlaying: false,
      speed: 1.0,
      currentBeat: 0,
      reviews: {}
    };
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) { const p = JSON.parse(saved); if (p && p.reviews) state.reviews = p.reviews; }
    } catch (_) {}
    function saveReviews() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ reviews: state.reviews })); } catch (_) {} }
    function getCutReview(id) { return state.reviews[id] || { status: '未確認', memo: '' }; }

    // =========================================================================
    // 6. PURE VISUAL SVG RENDERER (Zero in-frame explanatory banners!)
    // =========================================================================
