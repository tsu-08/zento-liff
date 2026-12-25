// v3 2026-12-25（鶴岡が使ってみて）：図面名は表題欄だけを信じて読み、決まった言葉だけで名前を出す。Bの表紙 B-3：案件名・検査名・番号をなくし、★を項目の前に、不適と対象外を同じ幅、方眼を正方形で下まで、◎→□
// v2 2026-12-25（鶴岡）：Bの欄の見出し「×」を「不適」に。様式 B-2（欄の場所は B-1 と同じ）
// 記録書作成の部品 v1 2026-12-24：①図面名の見分け KRC ②記録書の表紙 KRF（画面の処理は kirokusho.html）
// ===== ① 図面の種類。PDFの文字 → ファイル名 → OCR の順に使う。決まらなければ '' を返し、人が選ぶ =====
const KRC = (() => {
  const KIND = ['平面図', '立面図', '断面図', '矩計図', '基礎図', '構造図', '設備図', '配置図', '仕上表', 'その他'];
  const P = {
    立面図: /立面図/g,
    基礎図: /杭伏図|基礎リスト|基礎(?:伏|断面|配筋|部分|詳細|平面)?(?:配筋)?(?:詳細)?図/g,
    構造図: /竪枠図|小屋壁図|(?:根太|土台|床|小屋|母屋|屋根|柱|壁|梁|垂木|階|力壁)伏(?!図?凡例)せ?図|軸組図|耐力壁.{0,4}図|割(?:付|り付け)図|構造図|金物図|(?:床|屋根|壁)パネル図?(?!図?凡例)|(?:梁|垂木|つなぎ.{0,2}|金物|耐力壁)配置図/g,
    平面図: /平面(?:詳細)?図/g,
    配置図: /(?<!垂木|梁|つなぎ|つなぎ.|力壁|金物)配置図/g,
    断面図: /(?<!基礎|配筋)断面(?:詳細)?図/g,
    矩計図: /矩計(?:詳細)?図/g,
    設備図: /(?:電気|給排水|給水|排水|換気|空調|設備|衛生|照明|弱電)(?:設備|配線)?(?:平面)?図/g,
    仕上表: /仕上げ?(?:一覧)?表/g
  };
  // 図面のうち、検査の記録書にふつう使わないもの。名前だけ出して、種類は「その他」
  const O = [
    ['配色表', /COL.?O?RSCH|SCHEME|仕様[ごニ二]?承認日|コーディネーター/i], ['仕様の打合せ記録', /打合せ?記[録銭緑]|IC打合/, '仕上表'], ['図面リスト', /図面リスト|図面一覧|図面目録/], ['付近見取図', /付近見取|案内図/],
    ['概要書', /概要書|共通仕様書|建築概要/], ['面積表', /面積表|求積[図表]/], ['チェック表', /チェック(?:表|リスト)/], ['展開図', /展開図/], ['外構図', /外構(?:平面)?図/], ['現況図', /現況図/], ['天空率図', /天空率/], ['詳細図', /詳細図/]
  ];
  // OCRがまちがえやすい字を直し、「構造図参照」のような、ほかの図面を指す言葉を外す
  const flat = s => String(s || '').normalize('NFKC').replace(/\s/g, '').replace(/⽴/g, '立').replace(/⾯/g, '面')
    .replace(/([平立断])[画而回](?=[図較圖國])/g, '$1面').replace(/([面置伏計組礎造])[較圖國囲]/g, '$1図').replace(/[短知矩拒][計形](?=[詳図])/g, '矩計').replace(/伏[関閲]/g, '伏図').replace(/新面図/g, '断面図')
    .replace(/[ァ-ヶー一-龠・,、]{0,12}[図表]面?(?:NO\.?[0-9-]*)?(?:を|に|による)?(?:参照|準じ)/gi, '｜');
  const hits = (t, k) => (t.match(P[k]) || []).length;
  // 出す名前は、階・方角・図面の種類の言葉だけで組み立てる。読みまちがいの字は出さない
  function name(t, ks) {
    const l = [];
    [].concat(ks).forEach(k => {
      const re = new RegExp('((?:(?:[1-4一二三]|R|PH|地下)階|小屋裏|屋上)?(?:[東西南北](?:[・,、][東西南北])*(?:側|面)?)?)(' + P[k].source + ')', 'g');
      let m, one = [];
      while ((m = re.exec(t))) { const n = (m[1] + m[2]).replace(/^階伏せ?図$/, '伏図').replace(/^耐力壁.*図$/, '耐力壁の図'); if (!one.includes(n)) one.push(n); }
      if (one.length > 1) one = one.filter(n => n !== '耐力壁の図');
      const best = one.filter(n => !one.some(o => o !== n && o.endsWith(n)));   // 「1階平面図」があれば「平面図」は出さない
      l.push(...(best.length ? best : [k]).slice(0, 2));
    });
    const n = l.slice(0, 2).join('・'); return n.length <= 18 ? n : l[0].slice(0, 18);
  }
  // 表題欄の文字だけで決める。['種類','名前'] か ['','']
  function title(t) {
    t = flat(t);
    if (O[0][1].test(t)) return ['その他', O[0][0]];
    const c = Object.keys(P).map(k => [k, hits(t, k), t.search(P[k])]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    if (c.length) { const top = c.filter(x => x[1] === c[0][1]).slice(0, 2).map(x => x[0]); return [top[0], name(t, top)]; }   // 「立面図・断面図」は先に書いてある方の種類にして、名前は両方出す
    const o = O.find(x => x[1].test(t)); if (o) return [o[2] || 'その他', o[0]];
    const w = { 平面図: /平面/, 立面図: /立面/, 配置図: /配置/, 断面図: /断面/, 矩計図: /矩計/ }, b = Object.keys(w).filter(k => w[k].test(t));   // 「平面［用紙］」のように「図」の字がない表題欄
    return b.length === 1 ? [b[0], b[0]] : ['', ''];
  }
  // full＝ページ全部の文字、ttl＝下の端（表題欄のあたり）の文字。表題欄で決まらないときだけ全部の文字を見る。1つに決まらなければ ''
  function kind(full, ttl) {
    const a = title(ttl); if (a[0]) return a;
    const t = flat(full), c = {}; let m = 0;
    Object.keys(P).forEach(k => { c[k] = Math.min(hits(t, k), 4); m = Math.max(m, c[k]); });
    const b = m ? Object.keys(c).filter(k => c[k] === m) : [];
    return b.length === 1 ? [b[0], name(t, b[0])] : ['', ''];
  }
  return { KIND, kind, title, file: f => title(String(f).replace(/\.[^.]+$/, '')) };
})();

// ===== ② 表紙。A3横（1190.55×841.89）。上からの座標で書く =====
// B：右に検査項目。項目ごとに「不適」と「対象外」の2つの欄。何も書かなければ○。点数は書かない（判定の決定 v9 No.1・2）
//    案件名・検査名・番号は印刷しない（12/25 鶴岡）。左下の記録書番号で T_記録書 を引けば、案件・工程・項目の並びが分かる
// C：今までの表紙（画像）に、契約した検査の■（kirokusho-c 12/22 鶴岡「今の表紙のまま」）
const KRF = (() => {
  const W = 1190.55, H = 841.89, X = 878.6, R = 1167.8, MARK = 42, NA = 42, STYLE = 'B-3';
  const CK = { 深基礎配筋: [0, 0], 基礎配筋: [0, 1], アンカー: [0, 2], 基礎完成: [0, 3], 構造: [0, 4], パネル完了: [0, 5], ユニット完了: [0, 6], 外断熱: [1, 0], 防水: [1, 1], 壁断熱: [1, 2], 天井断熱: [1, 3], 中間気密: [1, 4], 造作下地: [1, 5], 造作完了: [1, 6], 外装: [2, 0], 竣工: [2, 1], 竣工気密: [2, 2], 外構: [2, 3], その他: [2, 4] };
  // その検査の様式に並べる項目。工法・家の条件に合わないものは外す。項目の追加・廃止はマスタを読むだけで入る
  function items(all, proc, st, off) {
    return all.filter(i => i.proc === proc && (!i.struct || i.struct.split(',').map(s => s.trim()).includes(st))
      && (!i.cond || i.cond.split(',').some(c => !(off || []).includes(c.trim())))).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  }
  const num = id => (String(id).match(/(\d+)$/) || ['', id])[1];
  function pen(page, font, rgb) {
    const K = rgb(.07, .07, .07), y = v => H - v;
    const line = (x1, y1, x2, y2, t, c) => page.drawLine({ start: { x: x1, y: y(y1) }, end: { x: x2, y: y(y2) }, thickness: t || .7, color: c || K });
    const w = (s, z) => font.widthOfTextAtSize(s, z);
    const text = (s, x, yy, z, o) => { o = o || {}; const ww = w(s, z); page.drawText(s, { x: o.c ? x - ww / 2 : o.r ? x - ww : x, y: y(yy), size: z, font, color: o.color || K }); };
    const box = (x, yy, ww, h, o) => page.drawRectangle(Object.assign({ x, y: y(yy + h), width: ww, height: h, borderWidth: .7, borderColor: K }, o || {}));
    // 幅に入る文字。入らなければ2行、それでも入らなければ小さく
    const fit = (s, x, mid, ww, z) => {
      let one = z; while (w(s, one) > ww && one > 7.4) one -= .3;   // 少し小さくすれば1行に入るなら1行で
      if (w(s, one) <= ww) return text(s, x, mid + one * .36, one);
      const cut = (q) => { for (let i = s.length - 1; i > 0; i--) if (w(s.slice(0, i), q) <= ww) return i; return 1; };
      let q = z - 1.4, i = cut(q); while (w(s.slice(i), q) > ww && q > 4) { q -= .3; i = cut(q); }
      text(s.slice(0, i), x, mid - .6, q); text(s.slice(i), x, mid + q + .2, q);
    };
    return { line, w, text, box, fit, K };
  }
  // 返り値の form は欄の位置（ページの幅・高さを1とした割合）。取り込みが欄を読むときに使う
  function drawB(page, font, rgb, d) {
    const p = pen(page, font, rgb), G = rgb(.8, .8, .8), n = d.items.length, form = [];
    const Q = 20, GX = X - 10 - Q * 41, GY = 36, GH = Q * 38;   // 方眼は1マス20ptの正方形
    for (let i = 0; i <= 41; i++) p.line(GX + i * Q, GY, GX + i * Q, GY + GH, .5, G);
    for (let i = 0; i <= 38; i++) p.line(GX, GY + i * Q, X - 10, GY + i * Q, .5, G);
    const TOP = GY, HD = 20, rows = Math.max(n, 1), two = n > 38, per = two ? Math.ceil(n / 2) : rows, rh = Math.min(22, (608 - HD) / per);
    const cols = two ? [[X - 300, 0, per], [X, per, n]] : [[X, 0, n]];
    cols.forEach(([x0, from, to]) => {
      const cw = R - X, m = to - from, h = HD + rh * m, xm = x0 + cw - NA - MARK, xn = x0 + cw - NA;
      if (two) p.box(x0, TOP, cw, h, { color: rgb(1, 1, 1) });
      p.box(x0, TOP, cw, HD, { color: rgb(.93, .93, .93) });
      p.text('検査項目', x0 + (xm - x0) / 2, TOP + 13.5, 9, { c: 1 }); p.text('不適', xm + MARK / 2, TOP + 13.5, 9, { c: 1 }); p.text('対象外', xn + NA / 2, TOP + 13.5, 9, { c: 1 });
      d.items.slice(from, to).forEach((it, k) => {
        const y = TOP + HD + rh * k, mid = y + rh / 2;
        if (it.star) p.text('★', x0 + 4, mid + 3.4, 9.5);
        p.fit(it.name, x0 + 17, mid, xm - x0 - 20, 10);
        p.line(x0, y + rh, x0 + cw, y + rh);
        form.push([it.id, num(it.id), r4(xm / W), r4(y / H), r4(MARK / W), r4(rh / H), r4(xn / W), r4(NA / W)]);
      });
      [x0, x0 + cw].forEach(x => p.line(x, TOP, x, TOP + h)); [xm, xn].forEach(x => p.line(x, TOP, x, TOP + h));
    });
    const b = TOP + HD + rh * per;
    p.text('不適・対象外は、当てはまるときだけ欄に印を付ける', X, b + 12, 8.6);
    p.text('何も書かなければ○　　★＝重要な項目　　指摘は左に書く', X, b + 23.5, 8.6);
    const lab = [['検査実施日', '年　　　　　月　　　　　日'], ['是正報告提出期日'], ['次回検査予定日'], ['立会者']];
    lab.forEach((a, i) => { const y = 688 + i * 24; p.text('□　' + a[0], X, y, 9.5); p.text('：', X + 106, y, 9.5); if (a[1]) p.text(a[1], R - 4, y, 9.5, { r: 1 }); p.line(X + 104, y + 5, R, y + 5); });
    p.text('（一社）住まいと土地の総合相談センター', X + 26, 789, 9.5); p.line(X + 26, 812, R, 812);
    p.text([d.id, 'B検査', '様式 ' + STYLE, '評価項目 ' + d.ver, n + '項目'].filter(Boolean).join('　'), GX, 818, 8.5);
    return form;
  }
  const r4 = v => Math.round(v * 10000) / 10000;
  function drawC(page, img, rgb, con) {
    page.drawImage(img, { x: 0, y: 0, width: W, height: H });
    con.forEach(k => { const a = CK[k]; if (a) page.drawRectangle({ x: 888 + a[0] * 78.9, y: H - (407.6 + a[1] * 19.8) - 7.6, width: 7.4, height: 7.4, color: rgb(.07, .07, .07) }); });
  }
  return { W, H, STYLE, CK: Object.keys(CK), items, num, drawB, drawC };
})();
if (typeof module !== 'undefined') module.exports = { KRC, KRF };
