// 工務店の分析 v5 2026-12-25（「✕」の表示を「不適」に：12/25 鶴岡。点数の付け方は同じ。下の説明の✕も不適のこと）
// 工務店の分析 v4 2026-12-24（評価項目 30v10 の新しい項目を部位に入れる：枠組用の上棟-101〜136 は元の上棟と同じ部位、竣工-99・100）
// v3 2026-12-23（会社全体に、工程の減点の内訳を部位ごとに出す。部位は BUI＝評価項目の部位_案_20261223_v2）
// v2 2026-12-22（比較の監督は順位を付けない：12/22 鶴岡）
// v1 2026-12-22（管理 › 集計 › 工務店の分析。PCだけ・管理者だけ）
// 決まり：定期評価_中身の案 v3（3章の計算）と 12/22 鶴岡決定（重大の割合はなし・★に「重大」・参考は順位に混ぜず下に分ける）。
// 使い方：BUNSEKI.draw(置き場, 中身, { parts:[タブ], bui:部位を出すか, note:協力会社の説明を出すか })。中身は BUNSEKI.unpack（受け口 admBunseki の返事）で作る。
// 中身 D：{ at, cos:[{id,name}], sup:{id:名前}, procs:[工程名…検査の順], items:{項目ID:[項目名,★,工程,部位,業種]},
//          rows:[{co,sup,p:工程名,m:通し月(年*12+月-1),sc:点,fi:改善点の件数,ok:[採点して○の項目ID],ng:[不適の項目ID],old:旧ルールで採点,pt:{業種:協力会社}}], skip:{c,noCo} }
const BUNSEKI = (() => {
  const REF = { co: 5, person: 10, partner: 5, pair: 5, item: 5, base: 30 };   // 参考にする件数（これ未満）。監督の10件は職方と同じにした仮決め。base＝偏差値を出し始める工程の件数（仮決め。17 No.43）
  const PT = { std: 3, star: 5 };                                     // 不適（記録書の旧「✕」）の減点（12/22 決定 v7）。部位と協力会社の点だけで使う
  // 部位と項目番号（工程-番号）。迷った11項目は単独の部位（12/23 鶴岡）。M_評価項目「中分類」に入れたら、受け口の値に替える
  const BUI = {
    '遣り方': { '配置・寸法': '01 02 03 04 05' },
    '基礎配筋': { '配置・寸法': '01', '鉄筋の種類・本数': '02 04 05 06', '継手・定着・端部': '07 08 09 10 11 17', '交差部のST・フック': '16', 'かぶり厚さ': '03 12 13', '人通口': '14', 'スリーブ': '15', '組立・結束': '19 81', '型枠・打設前の準備': '18 20' },
    'アンカー': { '立上り鉄筋・かぶり': '01 03', '結束線の向き': '09', 'アンカーボルト': '05 06 07 08', '型枠・立上り幅': '02 11', 'スリーブ': '10', 'コンクリート面': '04 81' },
    '基礎完成': { '寸法・レベル': '01 02 03 04 05 06', 'アンカー・ホールダウン': '07 12', 'コンクリートの仕上がり': '08 09 10 81', '人通口・周辺': '11 82 83' },
    '上棟': { '屋根の防水': '01 02 03 04 05 06 101 102 103 104 105 106', '先行防水紙': '12 112', '耐力壁・面材': '07 08 09 11 15 16 17 18 19 24 25 81 107 108 109', '筋かい': '26 27', '金物': '10 14 22 23 28 30 128', 'かすがい': '20', '床・小屋組': '13 21 29 33 34 45 46 48 113 129 133', '鉄骨の傷・補修': '47', '精度・材料': '31 32 35 36 43 44 55 56 58 131 132 135 136', '柱・梁の接合（鉄骨）': '37 38 39 40 41', '外壁・屋根パネル（鉄骨・ユニット）': '42 49 50 51 52 53 54', '内部（ユニット）': '57 89' },
    '防水': { '防水紙': '01 03 04 05 06', '窓・開口部まわり': '10 11 12 13 14', '配管などの貫通部': '15 16', '最上部・取合い': '07 08 09 18', '3面交差': '17', '通気経路': '02', '胴縁': '82', '屋上・バルコニー（鉄骨・ユニット）': '19 20 21 22 23 24', 'シーリング（鉄骨・ユニット）': '25 26 27' },
    '断熱': { '天井・屋根': '01', '壁': '02', '床・基礎': '03', '外気に面する部分': '04', '防湿層・留め付け': '05 06', '設備・金物・貫通部まわり': '08 09 10', 'ダクト': '11 12' },
    '内部造作下地': { '下地の精度': '01 02 03 04', '耐力壁・構造材': '05 06 07 08', '準耐火': '09 10 11 12 13 14 15 16' },
    '内部造作完了': { '仕上げ下地の精度': '02 07 08 10 81', 'ボードの留め付け・隙間': '01 03 04 05 06', '準耐火': '11 12 13 14 15', '床・サッシ・設備まわり': '09 82 83', '天井下地の切断': '84' },
    '外装完了': { '屋根・軒': '01 82', '板金・雨樋': '03 04', '外壁・サッシ・シーリング': '02 81 83', '養生の剥がし忘れ': '06', '貫通部の止水': '05 07', '基礎': '84' },
    '竣工': { '外部': '81 90 96', '床・階段': '82 86 99', '内装仕上げ': '83 84 85', '建具・点検口': '87 88 89 100', '設備': '91 92 93 94', '室外機': '95', '構造・防耐火': '97 98' }
  };
  const BUI_OF = {}; Object.keys(BUI).forEach(p => Object.keys(BUI[p]).forEach(b => BUI[p][b].split(' ').forEach(n => { BUI_OF[p + '-' + n] = b; })));
  const WAKU = /^上棟-1\d\d$/;   // 枠組用の上棟（30v10 で在来用と分けた）。項目名が在来用と同じなので、画面では後ろに「枠組」を付ける
  const TABS = { company: '会社全体', kantoku: '監督', kyoryoku: '協力会社', hikaku: '工務店の比較' };
  const S = { co: '', a: null, b: null, tab: '', proc: '', sup: '', tr: '', hp: '', hs: 'hv', hc: '', all: false, note: true };
  let D = null, O = {}, EL = null, NOW = 0, MIN = 0;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ===== 計算 ===== */
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const by = (L, f) => { const o = new Map(); L.forEach(x => { const k = f(x); if (!o.has(k)) o.set(k, []); o.get(k).push(x); }); return o; };
  const scs = L => avg(L.map(d => d.sc)), fis = L => avg(L.map(d => d.fi));
  const pts = id => D.items[id][1] ? PT.star : PT.std;
  // よくある指摘：不適になった検査の数 ÷ その項目を採点した検査の数（対象外は入れない。1回の検査で同じ項目は1回）。並びは 発生率→件数→★
  function rank(L, only) {
    const o = {}, add = (id, x) => { if (!D.items[id] || (only && !only(id))) return; const e = o[id] || (o[id] = { id, n: 0, x: 0 }); e.n++; e.x += x; };
    L.forEach(d => { d.ok.forEach(id => add(id, 0)); d.ng.forEach(id => add(id, 1)); });
    return Object.values(o).filter(e => e.x).map(e => Object.assign(e, { nm: D.items[e.id][0], star: !!D.items[e.id][1], proc: D.items[e.id][2], r: e.x / e.n, ref: e.n < REF.item }))
      .sort((a, b) => b.r - a.r || b.x - a.x || b.star - a.star);
  }
  // 協力会社の点：その業種が担当の項目だけで100点から減点。担当項目がすべて対象外なら数えない
  function tScore(d, t) {
    const mine = id => D.items[id] && D.items[id][4] === t, ng = d.ng.filter(mine);
    return ng.length || d.ok.some(mine) ? Math.max(0, 100 - ng.reduce((s, id) => s + pts(id), 0)) : null;
  }
  // 偏差値：50＋10×（点−平均）÷標準偏差。同じ工程どうしで比べる（10_成果物定義）。平均と標準偏差は、選んだ期間の登録工務店ぜんぶ。件数が base 未満の工程は出さない（null）
  function devs(L) {
    const o = new Map();
    by(L, d => d.p).forEach(l => { const m = scs(l), sd = Math.sqrt(avg(l.map(d => (d.sc - m) ** 2))); l.forEach(d => o.set(d, l.length < REF.base ? null : sd ? 50 + 10 * (d.sc - m) / sd : 50)); });
    return o;
  }
  // 位置：1検査ごとの偏差値を平均して並べる（工程のちがいをならすため）。件数が min 未満は参考。偏差値の出る検査が min 件たまるまでは順位を付けない（集計中）
  function place(L, H, key, min) {
    const G = [...by(L, key)].map(([k, l]) => { const h = l.map(d => H.get(d)).filter(v => v !== null); return { k, l, n: l.length, v: scs(l), f: fis(l), hv: avg(h), ref: l.length < min, ok: l.length >= min && h.length >= min }; });
    const K = G.filter(g => g.ok); K.forEach(g => { g.no = 1 + K.filter(x => x.hv > g.hv).length; g.of = K.length; });
    return G;
  }
  const inTerm = (a, b) => D.rows.filter(d => d.m >= a && d.m <= b);
  const pick = (a, b) => inTerm(a, b).filter(d => d.co === S.co);

  /* ===== 部品 ===== */
  const r1 = v => v === null ? '—' : v.toFixed(1), pc = v => Math.round(v * 100) + '%';
  const sg = x => { x = +x.toFixed(1); return (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(1); };
  const diff = (v, w, up) => { const x = +(v - w).toFixed(1); return sg(x) + (x === 0 ? '' : (x > 0) === up ? '（良くなった）' : '（悪くなった）'); };
  const lab = m => Math.floor(m / 12) + '年' + (m % 12 + 1) + '月';
  const J = '<span class="tag j">★ 重大</span>', R = '<span class="tag r">参考</span>', SEC = '<span class="tag r">社外秘</span>';
  const KEY = '<b>★ 重大</b> の印は、重要項目（★）の指摘です。早めの改善が必要です。';
  // 参考は順位に混ぜない（12/22 鶴岡決定）。全部が参考のときだけ、参考として出す
  const mini = (L, n) => { const k = L.filter(e => !e.ref); return '<ol class="mini">' + ((k.length ? k : L).slice(0, n).map(e => '<li' + (e.ref ? ' class="ref"' : '') + '>' + esc(e.nm) + '　' + pc(e.r) + '（' + e.x + '/' + e.n + '）' + (e.star ? ' ' + J : '') + (e.ref ? ' ' + R : '') + '</li>').join('') || '<li class="s">指摘なし</li>') + '</ol>'; };
  const heat = (v, base) => 'background:rgba(var(--heat),' + (Math.min(1, Math.max(0, (base + 4 - v) / 14)) * .5).toFixed(2) + ')';
  const cellH = (l, base, min) => { if (!l.length) return '<td class="s">—</td>'; const v = scs(l), r = l.length < min; return '<td' + (r ? ' class="ref"' : ' style="' + heat(v, base) + '"') + '>' + r1(v) + '<small>' + l.length + '件' + (r ? '・参考' : '') + '</small></td>'; };
  const name = id => (D.cos.find(c => c.id === id) || {}).name || id;
  const supN = id => D.sup[id] || id;
  const ja = (a, b) => a.localeCompare(b, 'ja');

  function trend(L) {   // 四半期の推移（期間の終わりまでの4つ）
    const q = Math.floor(S.b / 3), P = [];
    for (let i = q - 3; i <= q; i++) { const l = L.filter(d => Math.floor(d.m / 3) === i && d.m <= S.b); P.push({ t: Math.floor(i / 4) + '年', t2: (i % 4 * 3 + 1) + '〜' + (i % 4 * 3 + 3) + '月', v: scs(l), n: l.length }); }
    const V = P.filter(p => p.v !== null).map(p => p.v); if (!V.length) return '<p class="s">まだありません</p>';
    let lo = Math.max(0, Math.floor((Math.min(...V) - 1) / 5) * 5), hi = Math.min(100, Math.max(lo + 10, Math.ceil((Math.max(...V) + 1) / 5) * 5)); if (hi - lo < 10) lo = hi - 10;
    const st = hi - lo > 40 ? 20 : hi - lo > 20 ? 10 : 5, W = 520, H = 230, x = i => 70 + i * 135, y = v => 30 + (hi - v) / (hi - lo) * 135;
    let g = '', path = '', pen = false;
    for (let t = lo; t <= hi; t += st) g += '<line x1="40" x2="' + (W - 8) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="var(--line)"/><text class="m" x="32" y="' + (y(t) + 5) + '" text-anchor="end">' + t + '</text>';
    P.forEach((p, i) => { if (p.v === null) { pen = false; return; } path += (pen ? 'L' : 'M') + x(i) + ' ' + y(p.v); pen = true; });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="平均点の推移">' + g + '<path d="' + path + '" fill="none" stroke="var(--accent)" stroke-width="2"/>'
      + P.map((p, i) => { const rf = p.n < REF.co, tx = (yy, s) => '<text class="m" x="' + x(i) + '" y="' + yy + '" text-anchor="middle">' + s + '</text>';
        return tx(H - 32, p.t) + tx(H - 13, p.t2) + (p.v === null ? '' : '<g><title>' + p.t + p.t2 + '：平均 ' + r1(p.v) + '点・検査 ' + p.n + '件</title><circle cx="' + x(i) + '" cy="' + y(p.v) + '" r="20" fill="transparent"/><circle cx="' + x(i) + '" cy="' + y(p.v) + '" r="5" fill="var(' + (rf ? '--refbar' : '--accent') + ')" stroke="var(--panel)" stroke-width="2"/></g><text x="' + x(i) + '" y="' + (y(p.v) - 13) + '" text-anchor="middle" style="font-weight:700' + (rf ? ';fill:var(--ref)' : '') + '">' + r1(p.v) + (rf ? '（参考）' : '') + '</text>'); }).join('') + '</svg>';
  }

  /* ===== 会社全体 ===== */
  function vCompany(L) {
    const n = L.length, a = scs(L), f = fis(L), len = S.b - S.a + 1, Q = pick(S.a - len, S.a - 1), rf = n < REF.co, okp = Q.length >= REF.co && !rf;
    const RK = rank(L), top = RK.filter(e => !e.ref).slice(0, 10), few = RK.filter(e => e.ref), fb = RK.filter(e => !e.ref && e.star).slice(0, 3), rmx = Math.max(...RK.map(e => e.r), .01);
    const PR = D.procs.map(p => ({ p, l: L.filter(d => d.p === p) })).filter(x => x.l.length).map(x => ({ p: x.p, n: x.l.length, v: scs(x.l), min: Math.min(...x.l.map(d => d.sc)), ref: x.l.length < REF.co }));
    const ok = PR.filter(x => !x.ref).sort((x, y) => y.v - x.v), st = ok.length >= 4 ? ok.slice(0, 2).map(x => x.p) : [], wk = ok.length >= 4 ? ok.slice(-2).map(x => x.p) : [];
    const row = (e, i) => '<tr' + (e.ref ? ' class="ref"' : '') + '><td>' + (e.ref ? '' : i + 1) + '</td><td><span class="nm">' + esc(e.nm) + '</span> ' + (e.star ? J : '') + '<div class="s">' + esc(e.proc) + '</div></td><td class="bc"><div class="b"><i style="width:' + (e.r / rmx * 100) + '%"></i></div></td><td class="n rt">' + pc(e.r) + '</td><td class="n">' + e.x + '／' + e.n + '件</td></tr>';
    const CG = '<colgroup><col style="width:44px"><col><col class="c3"><col style="width:84px"><col style="width:130px"></colgroup>';
    let sub = '';
    if (O.bui) {
      if (!PR.some(x => x.p === S.proc)) S.proc = wk[1] || PR[0].p;
      const PL = L.filter(d => d.p === S.proc), bu = {}, k = id => (D.items[id] || [])[3] || 'その他';
      PL.forEach(d => { d.ok.forEach(id => { bu[k(id)] = bu[k(id)] || 0; }); d.ng.forEach(id => { bu[k(id)] = (bu[k(id)] || 0) + pts(id); }); });
      const L2 = Object.entries(bu).map(([x, v]) => [x, v / PL.length]).sort((x, y) => y[1] - x[1]), mx = Math.max(...L2.map(x => x[1]), .1), r = PL.length < REF.co;
      sub = '<section class="p' + (r ? ' ref' : '') + '"><h2>' + esc(S.proc) + 'の減点の内訳 ' + (r ? R : '') + '</h2><p class="s">部位ごと・検査1回あたりの減点' + (PL.some(d => d.old) ? '。前の採点の検査も、今の点数（標準3・★5）で数え直しています。' : '') + '</p><table>' + L2.map(x => '<tr><td>' + esc(x[0]) + '</td><td style="width:38%"><div class="b"><i style="width:' + x[1] / mx * 100 + '%"></i></div></td><td class="n">' + r1(x[1]) + '点</td></tr>').join('') + '</table></section>';
    }
    return '<section class="p"><div class="k' + (rf ? ' ref' : '') + '"><div>検査数<b>' + n + '<small> 件</small></b>' + (rf ? R : '<span class="s">' + (okp ? '前の期間 ' + Q.length + '件' : '') + '</span>') + '</div><div>平均点<b>' + r1(a) + '<small> 点</small></b><span class="s">' + (okp ? '前の期間より ' + diff(a, scs(Q), true) : '') + '</span></div><div>改善点<b>' + r1(f) + '<small> 件／検査</small></b><span class="s">' + (okp ? '前の期間より ' + diff(f, fis(Q), false) : '') + '</span></div></div>' + (rf ? '<p class="s" style="margin-top:8px">検査が' + REF.co + '件未満なので、数字は参考です。</p>' : '') + '</section>'
      + '<section class="p"><h2>よくある指摘ランキング</h2><p class="s">' + KEY + '</p>' + (top.length ? '<table class="rk">' + CG + '<thead><tr><th></th><th>項目</th><th class="bc">発生率</th><th></th><th class="n">不適／<br>採点した検査</th></tr></thead><tbody>' + top.map(row).join('') + '</tbody></table>' : '<p>' + (RK.length ? REF.item + '件以上採点した項目に、指摘はまだありません。' : 'この期間の指摘はありません。') + '</p>')
      + (fb.length && !rf ? '<p style="margin-top:12px"><b>次のフィードバック会で扱う候補（★の指摘）：</b>' + fb.map(e => esc(e.nm)).join('・') + '</p>' : '')
      + (few.length ? '<h3 style="margin-top:20px">参考（採点した検査が' + REF.item + '件未満の項目）</h3><p class="s">件数が少ないので、順位は付けません。</p><table class="rk">' + CG + '<tbody>' + few.slice(0, 5).map(row).join('') + '</tbody></table>' + (few.length > 5 ? '<p class="s">ほか' + (few.length - 5) + '項目</p>' : '') : '') + '</section>'
      + '<div class="g"><section class="p"><h2>工程ごとの強みと弱み</h2><p class="s">' + (O.bui ? '工程を押すと、減点の内訳が変わります。' : '平均点の高い2つが強み、低い2つが弱みです。') + '</p><table><thead><tr><th>工程</th><th class="n">検査</th><th class="n">平均点</th><th class="n">最低</th><th></th></tr></thead><tbody>'
      + PR.map(x => '<tr class="' + (O.bui ? 'go' : '') + (x.ref ? ' ref' : '') + (O.bui && x.p === S.proc ? ' sel' : '') + '"' + (O.bui ? ' data-proc="' + esc(x.p) + '"' : '') + '><td>' + (O.bui ? '<button class="lk">' + esc(x.p) + '</button>' : '<b>' + esc(x.p) + '</b>') + '</td><td class="n">' + x.n + '</td><td class="n"><b>' + r1(x.v) + '</b></td><td class="n">' + x.min + '</td><td>' + (x.ref ? R : st.includes(x.p) ? '<span class="tag o">強み</span>' : wk.includes(x.p) ? '<span class="tag w">弱み</span>' : '') + '</td></tr>').join('') + '</tbody></table></section>'
      + '<div>' + sub + '<section class="p"><h2>平均点の推移</h2><p class="s">期間の終わりまでの4つの四半期</p>' + trend(D.rows.filter(d => d.co === S.co)) + '</section></div></div>';
  }

  /* ===== 監督 ===== */
  function vSup(L0) {
    const L = L0.filter(d => d.sup), no = L0.length - L.length, all = scs(L0);
    const noT = no ? '<p class="s" style="margin-top:8px">監督の記録がない検査が' + no + '件あります。この表には入れていません。</p>' : '';
    if (!L.length) return '<section class="p"><h2>監督ごとの結果 ' + SEC + '</h2><p>この期間の検査には、監督（工事担当）の記録がまだありません。</p></section>';
    const G = [...by(L, d => d.sup)].sort((a, b) => ja(supN(a[0]), supN(b[0])));
    if (!G.some(g => g[0] === S.sup)) S.sup = G[0][0];
    const l = G.find(g => g[0] === S.sup)[1], rf = l.length < REF.person, PS = D.procs.filter(p => L.some(d => d.p === p));
    return '<section class="p"><h2>監督ごとの結果 ' + SEC + '</h2><p class="s">氏名順です。順位は付けません。監督を押すと、下に個人票が出ます。</p><div class="scroll"><table><thead><tr><th>監督</th><th class="n">検査</th><th class="n">平均点</th><th class="n">会社平均との差</th><th class="n">改善点／検査</th><th>よくある指摘</th></tr></thead><tbody>'
      + G.map(([k, g]) => { const r = g.length < REF.person; return '<tr class="go' + (r ? ' ref' : '') + (k === S.sup ? ' sel' : '') + '" data-sup="' + esc(k) + '"><td><button class="lk">' + esc(supN(k)) + '</button> ' + (r ? R : '') + '</td><td class="n">' + g.length + '件</td><td class="n"><b>' + r1(scs(g)) + '</b></td><td class="n">' + sg(scs(g) - all) + '</td><td class="n">' + r1(fis(g)) + '件</td><td>' + mini(rank(g), 3) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="s" style="margin-top:8px">' + KEY + '</p>' + noT + '</section>'
      + '<section class="p"><h2>' + esc(supN(S.sup)) + 'の個人票 ' + (rf ? R : '') + '</h2><p class="s">検査 ' + l.length + '件・平均 ' + r1(scs(l)) + '点（会社平均 ' + r1(all) + '点）' + (rf ? '。検査が' + REF.person + '件未満なので参考です。' : '') + '</p><div class="g"><div><h3>よくある指摘 上位5つ</h3>' + mini(rank(l), 5) + '</div><div><h3>平均点の推移</h3>' + trend(D.rows.filter(d => d.co === S.co && d.sup === S.sup)) + '</div></div></section>'
      + '<section class="p"><h2>監督と工程</h2><p class="s">色が濃いほど点が低い。灰色の数字は' + REF.pair + '件未満の参考です。</p><div class="scroll"><table class="heat"><thead><tr><th>監督</th>' + PS.map(p => '<th>' + esc(p) + '</th>').join('') + '</tr></thead><tbody>'
      + G.map(([k, g]) => '<tr><th>' + esc(supN(k)) + '</th>' + PS.map(p => cellH(g.filter(d => d.p === p), all, REF.pair)).join('') + '</tr>').join('') + '</tbody></table></div></section>';
  }

  /* ===== 協力会社（業種・業者名の登録が始まるまで、本番では出さない） ===== */
  function vPart(L) {
    const TR = [...new Set(L.flatMap(d => Object.keys(d.pt || {})))].filter(t => L.some(d => tScore(d, t) !== null)); if (!TR.length) return '<section class="p"><p>協力会社の記録がまだありません。</p></section>';
    if (!TR.includes(S.tr)) S.tr = TR.includes('外装') ? '外装' : TR[0];
    const t = S.tr, X = L.map(d => ({ d, s: d.pt[t] ? tScore(d, t) : null })).filter(x => x.s !== null), all = avg(X.map(x => x.s)), sl = (a, b) => ja(a[0], b[0]), G = [...by(X, x => x.d.pt[t])].sort(sl), SG = [...by(X.filter(x => x.d.sup), x => x.d.sup)].sort(sl);
    const A = Object.fromEntries([...G, ...SG].map(([k, g]) => [k, { v: avg(g.map(x => x.s)), n: g.length }])), rd = [];
    const cell = (s, p) => { const c = X.filter(x => x.d.sup === s && x.d.pt[t] === p); return { n: c.length, v: avg(c.map(x => x.s)) }; };
    // 読み取り（定型文。参考の数字は使わない。事実と、考えられる要因の向きまで）
    const SN = SG.map(g => g[0]), PN = G.map(g => g[0]), ok = c => c.n >= REF.pair, lowAll = K => K.filter(ok).length > 1 && K.filter(ok).every(c => c.v < all);
    PN.forEach(p => { if (A[p].n >= REF.partner && A[p].v - all <= -1.5 && lowAll(SN.map(s => cell(s, p)))) rd.push('<b>' + esc(p) + '</b>は、どの監督と組んでもこの業種の平均より低い点です（協力会社側の要因が考えられます）。'); });
    SN.forEach(s => { if (A[s].n >= REF.person && A[s].v - all <= -1.5 && lowAll(PN.map(p => cell(s, p)))) rd.push('<b>' + esc(supN(s)) + '</b>は、どの協力会社と組んでもこの業種の平均より低い点です（監督側の要因が考えられます）。'); });
    SN.forEach(s => PN.forEach(p => { const c = cell(s, p), o = SN.map(x => cell(x, p)).concat(PN.map(x => cell(s, x))).filter(ok); if (ok(c) && o.length > 2 && c.v < all && o.every(x => x.v >= c.v) && c.v - (A[s].v + A[p].v - all) <= -2) rd.push('<b>' + esc(supN(s)) + 'と' + esc(p) + '</b>の組合せは、それぞれの平均から見込むより低い点です（組合せの要因が考えられます）。'); }));
    const c1 = (c, r, b) => '<td' + (r ? ' class="ref"' : b ? '' : ' style="' + heat(c.v, all) + '"') + '>' + (b ? '<b>' + r1(c.v) + '</b>' : r1(c.v)) + '<small>' + c.n + '件' + (r ? '・参考' : '') + '</small></td>';
    return (O.note && S.note ? '<div class="note"><b>この画面が本物の数字で出るのは、業種・業者名の登録を始めてからです。</b><br>試行の間は登録しないので、最初に使えるのは「会社全体」と「監督」です。<br><button class="lk" data-seen="1">この説明を閉じる</button></div>' : '')
      + '<div class="bar" style="margin-top:0"><label class="f">業種<select data-s="tr">' + TR.map(x => '<option' + (x === t ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label></div>'
      + '<section class="p"><h2>' + esc(t) + 'の協力会社ごとの結果 ' + SEC + '</h2><p class="s">点数は、' + esc(t) + 'が担当する項目だけで計算しています。</p><div class="scroll"><table><thead><tr><th>協力会社</th><th class="n">検査</th><th class="n">平均点</th><th>よくある指摘</th></tr></thead><tbody>'
      + G.map(([p, g]) => { const r = g.length < REF.partner; return '<tr' + (r ? ' class="ref"' : '') + '><td><b class="nw">' + esc(p) + '</b> ' + (r ? R : '') + '</td><td class="n">' + g.length + '件</td><td class="n"><b>' + r1(A[p].v) + '</b></td><td>' + mini(rank(g.map(x => x.d), id => D.items[id][4] === t), 3) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="s" style="margin-top:8px">' + KEY + '</p></section>'
      + '<section class="p"><h2>監督と協力会社の組合せ</h2><p class="s">色が濃いほど点が低い。灰色の数字は' + REF.pair + '件未満の参考です。</p><div class="scroll"><table class="heat"><thead><tr><th>監督</th>' + PN.map(p => '<th>' + esc(p) + '</th>').join('') + '<th>監督の平均</th></tr></thead><tbody>'
      + SN.map(s => '<tr><th>' + esc(supN(s)) + '</th>' + PN.map(p => { const c = cell(s, p); return c.n ? c1(c, c.n < REF.pair) : '<td class="s">—</td>'; }).join('') + c1(A[s], A[s].n < REF.person, true) + '</tr>').join('') + '</tbody></table></div><h3 style="margin-top:14px">読み取り</h3>' + (rd.length ? '<ul class="read"><li>' + rd.join('</li><li>') + '</li></ul>' : '<p>大きな差はありません（参考の数字は使っていません）。</p>') + '</section>';
  }

  /* ===== 工務店の比較（社内だけ。工務店には見せない） ===== */
  const POS = g => g.ref ? R : !g.ok ? '<span class="s">集計中</span>' : '<b class="no">' + g.no + '</b><span class="s">／' + g.of + '</span>';
  const DV = g => g.hv === null ? '<td class="s">—</td><td></td>' : '<td class="n"><b>' + r1(g.hv) + '</b></td><td class="dvc"><div class="dv" title="偏差値 ' + r1(g.hv) + '（まん中の線が50）"><i style="left:' + Math.min(100, Math.max(0, (g.hv - 35) / 30 * 100)) + '%"></i></div></td>';
  const DVH = '<th class="n">偏差値</th><th class="dvc"><span class="ax"><span>35</span><span>50</span><span>65</span></span></th>';
  function vComp(L0) {
    const PS = D.procs.filter(p => L0.some(d => d.p === p)); if (S.hp && !PS.includes(S.hp)) S.hp = '';
    const L = S.hp ? L0.filter(d => d.p === S.hp) : L0, H = devs(L), all = scs(L), few = !L.some(d => H.get(d) !== null);
    const len = S.b - S.a + 1, Q = inTerm(S.a - len, S.a - 1).filter(d => !S.hp || d.p === S.hp), okp = Q.length >= REF.co && L.length >= REF.co;
    const G = place(L, H, d => d.co, REF.co), nm = (a, b) => ja(name(a.k), name(b.k)), hv = (a, b) => (a.no || 1e9) - (b.no || 1e9);
    const cmp = { hv, fi: (a, b) => a.f - b.f, nm }[S.hs];
    G.sort((a, b) => a.ref - b.ref || cmp(a, b) || nm(a, b));   // 参考の会社は下に分ける
    const RA = rank(L).filter(e => !e.ref).slice(0, 10), C = G.map(g => { const o = {}; g.l.forEach(d => { d.ok.forEach(id => { (o[id] = o[id] || [0, 0])[1]++; }); d.ng.forEach(id => { o[id] = o[id] || [0, 0]; o[id][0]++; o[id][1]++; }); }); return o; });
    const mx = Math.max(.01, ...RA.map(e => Math.max(...C.map(o => o[e.id] && o[e.id][1] >= REF.item ? o[e.id][0] / o[e.id][1] : 0)))), hr = r => 'background:rgba(var(--heat),' + (r / mx * .5).toFixed(2) + ')';
    const SL = L.filter(d => d.sup), coOf = {}; SL.forEach(d => { coOf[d.sup] = d.co; });
    const PG = place(SL, H, d => d.sup, REF.person).sort((a, b) => ja(name(coOf[a.k]), name(coOf[b.k])) || ja(supN(a.k), supN(b.k))), CS = G.map(g => g.k).sort((a, b) => ja(name(a), name(b)));
    if (S.hc && !CS.includes(S.hc)) S.hc = '';
    const PF = PG.filter(g => !S.hc || coOf[g.k] === S.hc), PV = S.all || S.hc ? PF : PF.slice(0, 10), w = S.hp ? '（' + esc(S.hp) + '）' : '';
    const wait = t => '<p>' + t + 'は集計中です。同じ工程の検査が' + REF.base + '件たまると出ます。</p>';
    return '<div class="note in"><b>社内だけの画面です。</b>ほかの工務店の名前と点が出るので、工務店には見せません。<br>ここでいう「全体」は、市村塾の検査に登録がある工務店の合計です。世の中の全国平均ではありません。</div>'
      + '<div class="bar" style="margin-top:0"><label class="f">工程<select data-s="hp"><option value="">すべての工程</option>' + PS.map(p => '<option' + (p === S.hp ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label></div>'
      + '<div class="g"><section class="p"><h2>全体の傾向' + w + '</h2><div class="k" style="margin-top:12px"><div>工務店<b>' + G.length + '<small> 社</small></b><span class="s">検査 ' + L.length + '件</span></div><div>平均点<b>' + r1(all) + '<small> 点</small></b><span class="s">' + (okp ? '前の期間より ' + diff(all, scs(Q), true) : '') + '</span></div><div>改善点<b>' + r1(fis(L)) + '<small> 件／検査</small></b><span class="s">' + (okp ? '前の期間より ' + diff(fis(L), fis(Q), false) : '') + '</span></div></div><h3 style="margin:18px 0 4px">全体で多い指摘</h3>' + mini(rank(L), 5) + '<p class="s" style="margin-top:8px">' + KEY + '</p></section>'
      + '<section class="p"><h2>全体の平均点の推移' + w + '</h2><p class="s">期間の終わりまでの4つの四半期</p>' + trend(D.rows.filter(d => !S.hp || d.p === S.hp)) + '</section></div>'
      + '<section class="p"><h2>工務店の位置' + w + '</h2><p class="s">偏差値は50が全体の平均です。同じ工程どうしで比べてから平均しています。工務店を押すと、その会社の画面に移ります。</p>' + (few ? wait('偏差値と順位') : '')
      + '<div class="bar"><div class="f">並べ方<div><span class="seg">' + [['hv', '順位'], ['fi', '改善点の少ない順'], ['nm', '会社名']].map(x => '<button data-hs="' + x[0] + '" aria-pressed="' + (S.hs === x[0]) + '">' + x[1] + '</button>').join('') + '</span></div></div></div>'
      + '<div class="scroll"><table><thead><tr><th>順位</th><th>工務店</th>' + DVH + '<th class="n">平均点</th><th class="n">改善点／検査</th><th class="n">検査</th><th>いちばん多い指摘</th></tr></thead><tbody>'
      + G.map(g => '<tr class="go' + (g.ref ? ' ref' : '') + '" data-co="' + esc(g.k) + '"><td class="nw">' + POS(g) + '</td><td><button class="lk">' + esc(name(g.k)) + '</button></td>' + DV(g) + '<td class="n">' + r1(g.v) + '</td><td class="n">' + r1(g.f) + '件</td><td class="n">' + g.n + '件</td><td>' + mini(rank(g.l), 1) + '</td></tr>').join('') + '</tbody></table></div><p class="s" style="margin-top:8px">検査が' + REF.co + '件未満の工務店は参考です。順位は付けません。</p></section>'
      + '<section class="p"><h2>監督ごとの結果' + w + '</h2><p class="s">工務店と氏名の順です。順位は付けません。偏差値は50が全体の平均です。検査が' + REF.person + '件未満の監督は参考です。</p>' + (few ? wait('偏差値') : '') + (PG.length ? '<div class="bar"><label class="f">工務店<select data-s="hc"><option value="">すべて</option>' + CS.map(c => '<option value="' + esc(c) + '"' + (c === S.hc ? ' selected' : '') + '>' + esc(name(c)) + '</option>').join('') + '</select></label></div>'
        + '<div class="scroll"><table><thead><tr><th>監督</th><th>工務店</th>' + DVH + '<th class="n">平均点</th><th class="n">改善点／検査</th><th class="n">検査</th></tr></thead><tbody>'
        + PV.map(g => '<tr' + (g.ref ? ' class="ref"' : '') + '><td class="nw"><b>' + esc(supN(g.k)) + '</b> ' + (g.ref ? R : '') + '</td><td class="nw">' + esc(name(coOf[g.k])) + '</td>' + DV(g) + '<td class="n">' + r1(g.v) + '</td><td class="n">' + r1(g.f) + '件</td><td class="n">' + g.n + '件</td></tr>').join('') + '</tbody></table></div>' + (PV.length < PF.length ? '<p style="margin-top:12px"><button class="lk" data-all="1">すべて見る（' + PF.length + '人）</button></p>' : '') : '<p>監督（工事担当）の記録がまだありません。</p>') + '</section>'
      + (S.hp ? '' : '<section class="p"><h2>工程ごとの平均点</h2><p class="s">色が濃いほど点が低い。灰色の数字は' + REF.co + '件未満の参考です。</p><div class="scroll"><table class="heat"><thead><tr><th>工務店</th>' + PS.map(p => '<th>' + esc(p) + '</th>').join('') + '</tr></thead><tbody><tr class="tot"><th>全体</th>' + PS.map(p => { const l = L.filter(d => d.p === p); return '<td><b>' + r1(scs(l)) + '</b><small>' + l.length + '件</small></td>'; }).join('') + '</tr>'
        + G.map(g => '<tr><th>' + esc(name(g.k)) + '</th>' + PS.map(p => cellH(g.l.filter(d => d.p === p), all, REF.co)).join('') + '</tr>').join('') + '</tbody></table></div></section>')
      + '<section class="p"><h2>よくある指摘の比較' + w + '</h2><p class="s">全体で多い10項目の発生率です。色が濃いほど多い。灰色の数字は採点した検査が' + REF.item + '件未満の参考です。</p>' + (RA.length ? '<div class="scroll"><table class="heat it"><thead><tr><th>項目</th><th>全体</th>' + G.map(g => '<th>' + esc(name(g.k)) + '</th>').join('') + '</tr></thead><tbody>'
        + RA.map(e => '<tr><th>' + esc(e.nm) + ' ' + (e.star ? J : '') + '<div class="s">' + esc(e.proc) + '</div></th><td><b>' + pc(e.r) + '</b></td>' + C.map(o => { const c = o[e.id]; if (!c) return '<td class="s">—</td>'; const r = c[1] < REF.item; return '<td' + (r ? ' class="ref"' : ' style="' + hr(c[0] / c[1]) + '"') + '>' + pc(c[0] / c[1]) + '<small>' + c[0] + '/' + c[1] + (r ? '・参考' : '') + '</small></td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>' : '<p>' + REF.item + '件以上採点した項目に、指摘はまだありません。</p>') + '</section>';
  }

  /* ===== 画面 ===== */
  function render() {
    const T = O.parts || ['company', 'kantoku']; if (!T.includes(S.tab)) S.tab = T[0];
    const cmp = S.tab === 'hikaku', L = cmp ? inTerm(S.a, S.b) : pick(S.a, S.b), old = L.filter(d => d.old).length;
    const ms = sel => Array.from({ length: NOW - MIN + 1 }, (_, i) => NOW - i).map(m => '<option value="' + m + '"' + (m === sel ? ' selected' : '') + '>' + lab(m) + '</option>').join('');
    EL.innerHTML = '<div class="bk"><div class="bar">' + (cmp ? '' : '<label class="f">工務店<select class="co" data-s="co">' + D.cos.map(c => '<option value="' + esc(c.id) + '"' + (c.id === S.co ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>')
      + '<div class="f">期間<div><span class="seg">' + [[3, '3か月'], [6, '6か月'], [12, '1年']].map(x => '<button data-len="' + x[0] + '" aria-pressed="' + (S.b === NOW && S.b - S.a + 1 === x[0]) + '">' + x[1] + '</button>').join('') + '</span><select data-s="a" aria-label="いつから">' + ms(S.a) + '</select><span>〜</span><select data-s="b" aria-label="いつまで">' + ms(S.b) + '</select></div></div></div>'
      + '<div class="tabs" role="tablist">' + T.map(t => '<button role="tab" data-tab="' + t + '" aria-selected="' + (S.tab === t) + '">' + TABS[t] + '</button>').join('') + '</div>'
      + (old && old < L.length ? '<div class="note">点の付け方が変わる前の検査が' + old + '件まざっています（軽微・重大で採点）。平均点を比べるときは気をつけてください。</div>' : '')
      + (!D.cos.length ? '<section class="p"><p>確定した検査がまだありません。</p></section>' : !L.length ? '<section class="p"><p>' + (cmp ? '' : esc(name(S.co)) + 'は、') + lab(S.a) + '〜' + lab(S.b) + 'の確定した検査がありません。期間を変えてください。</p></section>' : { company: vCompany, kantoku: vSup, kyoryoku: vPart, hikaku: vComp }[S.tab](L))
      + (D.skip ? '<p class="s">' + ['確定した検査だけを検査日で数えています。'].concat(D.skip.c ? ['C検査 ' + D.skip.c + '件は入れていません。'] : [], D.skip.noCo ? ['工務店が分からない検査が' + D.skip.noCo + '件あり、入れていません。'] : []).join('') + '</p>' : '') + '</div>';
  }
  function onClick(e) {
    const x = e.target.closest('[data-len],[data-tab],[data-proc],[data-sup],[data-seen],[data-hs],[data-co],[data-all]'); if (!x || !EL.contains(x)) return;
    const k = Object.keys(x.dataset)[0], v = x.dataset[k], y = scrollY;
    if (k === 'len') { S.b = NOW; S.a = Math.max(MIN, NOW - v + 1); } else if (k === 'seen') S.note = false; else if (k === 'all') S.all = true; else if (k === 'co') { S.co = v; S.tab = 'company'; } else S[k] = v;
    render(); scrollTo(0, k === 'co' ? 0 : y);
    const f = [...EL.querySelectorAll('[data-' + k + ']')].find(q => q.dataset[k] === v); if (f) (f.matches('button') ? f : f.querySelector('button') || f).focus({ preventScroll: true });
    if (O.onTab && (k === 'tab' || k === 'co')) O.onTab(S.tab);
  }
  function onChange(e) {
    const k = e.target.dataset.s, v = e.target.value; if (!k) return;
    if (k === 'a') { S.a = +v; if (S.b < S.a) S.b = S.a; } else if (k === 'b') { S.b = +v; if (S.a > S.b) S.a = S.b; } else S[k] = v;
    render(); const f = EL.querySelector('[data-s="' + k + '"]'); if (f) f.focus({ preventScroll: true });
  }
  function draw(el, d, opt) {
    css(); D = d; O = opt || {};
    if (EL !== el) { EL = el; el.addEventListener('click', onClick); el.addEventListener('change', onChange); }
    const t = new Date(), was = NOW; NOW = O.now || t.getFullYear() * 12 + t.getMonth(); MIN = Math.min(NOW - 11, ...D.rows.map(x => x.m));
    if (S.b === null || (S.b === was && was !== NOW)) { S.a = NOW - 5; S.b = NOW; }
    if (!D.cos.some(c => c.id === S.co)) S.co = D.cos.length ? D.cos[0].id : '';
    render();
  }
  // 受け口 admBunseki の返事（項目IDは番号に縮めてある）を、上の D の形にする
  function unpack(r) {
    const ids = r.items.map(i => i[0]), P = Object.fromEntries(r.procs), seen = {};
    const rows = r.rows.map(x => { seen[x[0]] = 1; return { co: x[0], sup: x[1], p: P[x[2]] || x[2], m: +x[3].slice(0, 4) * 12 + +x[3].slice(5, 7) - 1, sc: x[4], fi: x[5], ok: x[6].map(i => ids[i]), ng: x[7].map(i => ids[i]), old: !!x[8] }; });
    return { at: r.at, cos: r.cos.filter(c => seen[c[0]]).map(c => ({ id: c[0], name: c[1] })).sort((a, b) => ja(a.name, b.name)), sup: r.sup, procs: r.procs.map(p => p[1]), items: Object.fromEntries(r.items.map(i => [i[0], [i[1] + (WAKU.test(i[0]) ? '（枠組）' : ''), i[2], P[i[3]] || i[3], BUI_OF[i[0]]]])), rows, skip: r.skip };
  }
  function css() {
    if (document.getElementById('bk-css')) return;
    const DK = '--ref:#8f9995;--refbar:#46514c;--heat:111,191,159', s = document.createElement('style'); s.id = 'bk-css';
    s.textContent = '.bk{--ref:#6b7470;--refbar:#c3cac6;--heat:31,95,74;font-size:16px}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .bk{' + DK + '}}:root[data-theme="dark"] .bk{' + DK + '}'
      + `.bk *{box-sizing:border-box;min-width:0}.bk h2{font-size:20px;margin:0}.bk h3{font-size:16px;margin:0}.bk p{margin:0}
.bk button{font:inherit;color:inherit}.bk button:focus-visible,.bk select:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.bk .bar{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:end;margin:0 0 14px}
.bk .f{display:flex;flex-direction:column;gap:4px;font-size:14px;color:var(--muted)}.bk .f>div{display:flex;flex-wrap:wrap;gap:8px;align-items:center;color:var(--ink);font-size:16px}
.bk select{height:44px;padding:0 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink);font-size:16px}.bk select.co{font-size:18px;font-weight:700;min-width:180px}
.bk .seg{display:flex;background:var(--line);border-radius:10px;padding:3px}.bk .seg button{border:0;background:none;min-height:40px;padding:0 16px;border-radius:8px;cursor:pointer;white-space:nowrap}.bk .seg button[aria-pressed=true]{background:var(--panel);font-weight:700}
.bk .tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:16px;overflow-x:auto}.bk .tabs button{border:0;background:none;cursor:pointer;min-height:48px;padding:0 18px;font-size:18px;color:var(--muted);border-bottom:3px solid transparent;white-space:nowrap;flex:none}.bk .tabs [aria-selected=true]{color:var(--ink);font-weight:700;border-bottom-color:var(--ink)}
.bk .p{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin-bottom:16px}.bk .p>p.s{margin:2px 0 12px}.bk .s{font-size:14px;color:var(--muted);font-weight:400}
.bk .k{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.bk .k b{display:block;font-size:34px;line-height:1.25}.bk .k small{font-size:16px;font-weight:400}
.bk .g{display:grid;gap:16px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}
.bk .tag{display:inline-block;font-size:14px;font-weight:700;line-height:1;padding:5px 9px;border-radius:6px;white-space:nowrap;font-family:inherit}.bk .tag.j{background:var(--bad-soft);color:var(--bad)}.bk .tag.r{background:var(--line);color:var(--muted)}.bk .tag.w{background:var(--warn-soft);color:var(--warn)}.bk .tag.o{background:var(--accent-soft);color:var(--accent)}
.bk .scroll{overflow-x:auto}.bk table{border-collapse:collapse;width:100%;min-width:0}.bk th,.bk td{text-align:left;padding:10px 8px;border:0;border-top:1px solid var(--line);vertical-align:middle;font-size:16px;color:inherit}.bk thead th{border:0;font-size:14px;font-weight:400;color:var(--muted);vertical-align:bottom}
.bk .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.bk .nw{white-space:nowrap}.bk .ref{color:var(--ref)}
.bk .b{height:14px}.bk .b i{display:block;height:100%;background:var(--accent);border-radius:0 4px 4px 0}.bk .ref .b i{background:var(--refbar)}
.bk .rk td:first-child{font-size:20px;font-weight:700;text-align:center;width:44px}.bk .rk .nm{font-size:17px;font-weight:700}.bk .rk .rt{font-size:20px;font-weight:700}.bk .rk col.c3{width:26%}
.bk tr.go{cursor:pointer}.bk tr.go:hover,.bk tr.sel{background:var(--accent-soft)}
.bk .lk{border:0;background:none;padding:0;min-height:44px;font-weight:700;text-align:left;cursor:pointer;text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--muted);white-space:nowrap}
.bk .heat td{text-align:center;border:2px solid var(--panel);border-radius:6px;white-space:nowrap}.bk .heat th{white-space:nowrap}.bk .heat thead th+th{text-align:center}.bk .heat small{display:block;font-size:13px;color:var(--muted)}.bk .heat.it tbody th{white-space:normal;min-width:220px}
.bk .mini{list-style:none;margin:0;padding:0;font-size:15px}.bk .mini li{padding:2px 0}.bk .read li{margin:6px 0}.bk .read{margin:8px 0 0;padding-left:1.3em}
.bk .note{background:var(--warn-soft);border-radius:12px;padding:14px 18px;margin-bottom:16px}.bk .note.in{background:var(--accent-soft)}
.bk .no{font-size:22px}.bk .dvc{width:170px;min-width:130px}.bk .ax{display:flex;justify-content:space-between}.bk .dv{position:relative;height:16px;border-radius:8px;background:linear-gradient(var(--muted),var(--muted)) 50%/2px 100% no-repeat,var(--line)}.bk .dv i{position:absolute;top:1px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 2px var(--panel)}.bk .ref .dv i{background:var(--refbar)}
.bk .heat th:first-child{position:sticky;left:0;background:var(--panel)}
.bk svg{display:block;max-width:640px}.bk svg text{fill:var(--ink);font-size:14px}.bk svg .m{fill:var(--muted)}
@media (min-width:761px){.bk .rk{table-layout:fixed}}
@media (max-width:760px){.bk .g{grid-template-columns:minmax(0,1fr)}.bk .p{padding:14px}.bk .k{gap:8px}.bk .k b{font-size:24px}.bk .k small{font-size:13px}.bk .seg button{padding:0 11px}.bk .rk thead,.bk .rk .bc{display:none}.bk .rk col{width:auto!important}.bk .rk .nm{font-size:16px}.bk .tabs button{padding:0 12px;font-size:16px}}`;
    document.head.appendChild(s);
  }
  return { draw, unpack, buiOf: BUI_OF, state: S, _t: { rank: (d, L) => { D = d; return rank(L); }, place: (d, L, k, n) => { D = d; return place(L, devs(L), k, n); } } };
})();
