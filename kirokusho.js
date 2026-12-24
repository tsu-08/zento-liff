// 記録書作成の画面 v1 2026-12-24（鶴岡「一気に全部実装しちゃっていいよ」。17 No.192）
// PCで：案件を選ぶ → 工務店の図面（PDF・画像）を入れる → 検査ごとに要る図面を自動で選ぶ → 直す → 表紙を付けて1つのPDFに
// 図面名の読み取り（PDFの文字 → ファイル名 → OCR）もPDFづくりも、このPCの中でする。図面はほかのサービスに送らない（置き場は受け口のGoogleドライブだけ）
// AIに見せて選ぶのは将来の候補（12/22 鶴岡）。足すなら readPage のあとに1段足す
// #list（作った記録書の一覧）は iPad・スマホでも使う
const LIFF_ID = '2012275755-X1vUnCK8';
const API_URL = 'https://script.google.com/macros/s/AKfycbyljjXpJ46GLpiUFloQ3nnCi0ASy2Mhc88gn8C3z_kJo04ncJ8uJ5QWS-blT58K4ebM/exec';
const KR = (() => {
  const $ = i => document.getElementById(i), app = $('app'), BASE = new URL('kirokusho/', location.href).href;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const X = '<svg class="zi1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const GRIP = '<svg class="zi1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg>';
  const MAX = 30 * 1024 * 1024, STS = ['在来', '枠組', '鉄骨', 'ユニット'];
  // 検査ごとに使う図面の種類（初期値。画面の「直す」で変えると受け口が覚える）。今までの記録書23件に綴じてあった図面をもとにした
  const NEED0 = { 遣り方: ['配置図', '基礎図'], 基礎配筋: ['配置図', '基礎図'], 深基礎配筋: ['配置図', '基礎図'], アンカー: ['基礎図'], 基礎完成: ['基礎図'], 上棟: ['構造図'], 構造: ['構造図'], パネル完了: ['構造図'], ユニット完了: ['構造図'], 防水: ['立面図'], 断熱: ['平面図', '矩計図'], 外断熱: ['立面図', '矩計図'], 壁断熱: ['平面図', '矩計図'], 天井断熱: ['平面図', '矩計図'], 内部造作下地: ['平面図'], 造作下地: ['平面図'], 内部造作完了: ['平面図'], 造作完了: ['平面図'], 外装完了: ['立面図'], 外装: ['立面図'], 竣工: ['平面図', '立面図'], 中間気密: ['平面図'], 竣工気密: ['平面図'], 外構: ['配置図'] };
  // C検査の表紙の名前 → 工程（控え：C検査の検査名と工程名の対応 v1、12/22 の決定）
  const CPROC = { 深基礎配筋: 'HK', 基礎配筋: 'HK', アンカー: 'AC', 基礎完成: 'KK', 構造: 'JT', パネル完了: 'JT', ユニット完了: 'JT', 外断熱: 'DN', 防水: 'BS', 壁断熱: 'DN', 天井断熱: 'DN', 中間気密: 'CM', 造作下地: 'ZS', 造作完了: 'ZK', 外装: 'GK', 竣工: 'SK', 竣工気密: 'SM', 外構: 'GA', その他: 'ET' };
  let I = null, C = null, ov = null, Q = '', busy = 0;   // I＝受け口の返事（項目・工程・案件）、C＝開いている案件
  let work = { read: [0, 0], ocr: [0, 0], up: 0 }, errs = [];

  async function call(a, ...args) {
    let d;
    try {
      d = await (await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ liff: true, a, args }, ZAPP.cred())) })).json();
    } catch (e) { throw new Error('つながりませんでした。もう一度押してください。'); }
    if (ZAPP.check(d)) throw Object.assign(new Error('入り直してください。'), { login: true });
    if (!d || !d.ok) throw new Error((d && d.error) || 'うまくいきませんでした。');
    return d.data;
  }
  const toast = t => { $('toast').innerHTML = '<div class="toast">' + esc(t) + '</div>'; clearTimeout(toast.h); toast.h = setTimeout(() => $('toast').innerHTML = '', 2600); };
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
  const un64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const once = fn => { let p; return () => p || (p = fn().catch(e => { p = null; throw e; })); };
  const script = src => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = BASE + src; s.onload = ok; s.onerror = () => ng(new Error('部品を読み込めませんでした。画面を開き直してください。')); document.head.append(s); });
  const bin = async f => { const r = await fetch(BASE + f); if (!r.ok) throw new Error('部品を読み込めませんでした。画面を開き直してください。'); return new Uint8Array(await r.arrayBuffer()); };
  const lib = once(async () => { await Promise.all([script('pdf-lib.min.js'), script('fontkit.umd.min.js')]); return PDFLib; });
  const font = once(() => bin('BIZUDPGothic-Regular.ttf')), chyo = once(() => bin('c-hyoshi.png'));
  const pdfjs = once(async () => {
    const u = new URL('pdfjs/', location.href).href, L = await import(u + 'pdf.min.mjs');
    L.GlobalWorkerOptions.workerSrc = u + 'pdf.worker.min.mjs';
    return { open: d => L.getDocument({ data: d.slice(), cMapUrl: u + 'cmaps/', cMapPacked: true, isEvalSupported: false }).promise };
  });

  // ---- ページを絵にする ----
  async function canvas(page, w, crop) {   // crop：上から何割の所から下だけを描くか
    const v0 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: w / Math.max(v0.width, v0.height) }), y = Math.floor(v.height * (crop || 0));
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height) - y;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: v, transform: y ? [1, 0, 0, 1, 0, -y] : null }).promise;
    return c;
  }
  const url = (c, type, q) => new Promise(r => c.toBlob(b => { c.width = c.height = 0; r(URL.createObjectURL(b)); }, type || 'image/jpeg', q || .8));

  // ---- 図面名を読む ----
  async function pageText(page) {
    const v = page.getViewport({ scale: 1 }), t = await page.getTextContent(), m = v.transform;
    let full = '', title = '';
    t.items.forEach(i => { if (!i.str) return; full += i.str; const y = m[1] * i.transform[4] + m[3] * i.transform[5] + m[5]; if (y > v.height * .86) title += i.str; });
    return [full, title];
  }
  const ocr = once(async () => {
    await script('tesseract.min.js');
    const mk = async () => { const w = await Tesseract.createWorker('jpn', 1, { workerPath: BASE + 'worker.min.js', corePath: BASE + 'tesseract-core-simd-lstm.wasm.js', langPath: BASE.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' }); await w.setParameters({ tessedit_pageseg_mode: '11' }); return w; };
    return { ws: await Promise.all(Array.from({ length: Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)) }, mk)) };
  });
  let queue = [], running = false;
  async function ocrRun() {
    if (running) return; running = true;
    try {
      const { ws } = await ocr();
      await Promise.all(ws.map(async w => {
        for (let p; (p = queue.shift());) {
          try {
            const rd = async c => { const t = (await w.recognize(c)).data.text; c.width = c.height = 0; return t; };
            const title = await rd(await canvas(p.page, 4900, .86));
            let [k, n] = KRC.kind(await rd(await canvas(p.page, 3300)), title);
            if (!k) [k, n] = KRC.kind('', await rd(await canvas(p.page, 2400, .86)));   // 大きい字は、細かくしすぎると絵と間違えて読まない
            if (!p.k) k ? setKind(p, k, n, 'OCR') : p.how = 'OCR';   // 読めなかったことも覚えて、次に開いたとき読み直さない
            p.doc.dirty = true;
          } catch (e) { }
          p.wait = false; work.ocr[0]++; later();
          if (p.doc.dirty && !p.doc.pages.some(x => x.wait)) saveKinds(p.doc);
        }
      }));
    } catch (e) { queue.forEach(p => { p.wait = false; }); queue = []; errs.push('図面名を読む部品が動きませんでした。種類は手で選んでください。'); }
    running = false; work.ocr = [0, 0]; draw();
    if (queue.length) { work.ocr = [0, queue.length]; ocrRun(); }
  }
  // 種類が決まったら、使う図面なら記録書の中身に足す（人が中身を直したあとに決まった分も）
  function setKind(p, k, n, how) {
    p.k = k; p.t = n || ''; p.how = how;
    if (p.c !== C) return;
    Object.keys(C.sel).forEach(s => { if (needOf(s).includes(k) && !C.sel[s].includes(p.id)) C.sel[s].push(p.id); });
  }
  const saveKinds = async doc => {
    if (!doc.id) return;   // 預かりが済んだところで一緒に送る
    doc.dirty = false;
    try { await call('admKrDwgSave', { list: [{ id: doc.id, kinds: doc.pages.map(p => [p.k, p.t, p.how]) }] }); } catch (e) { doc.dirty = true; errs.push('図面の種類を覚えられませんでした。' + e.message); draw(); }
  };

  // ---- 図面を入れる・開く ----
  async function toPdf(file) {   // 写真・画像の図面はA3横に収めてPDFにする
    const u = new Uint8Array(await file.arrayBuffer());
    if (u[0] === 37 && u[1] === 80) return u;
    const png = u[0] === 137 && u[1] === 80, jpg = u[0] === 255 && u[1] === 216;
    if (!png && !jpg) throw new Error('PDFか写真（JPEG・PNG）を入れてください。');
    const L = await lib(), d = await L.PDFDocument.create(), im = png ? await d.embedPng(u) : await d.embedJpg(u);
    const land = im.width >= im.height, W = land ? KRF.W : KRF.H, H = land ? KRF.H : KRF.W, s = Math.min(W / im.width, H / im.height), p = d.addPage([W, H]);
    p.drawImage(im, { x: (W - im.width * s) / 2, y: (H - im.height * s) / 2, width: im.width * s, height: im.height * s });
    return d.save();
  }
  let seq = 0;
  async function openDoc(c, bytes, name, kinds, id) {
    const pdf = await (await pdfjs()).open(bytes), doc = { id: id || '', name, bytes, pages: [], c };
    work.read[1] += pdf.numPages;
    const fk = KRC.file(name);
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), p = { id: ++seq, n, doc, c, page, k: '', t: '', how: '', img: '' }, sv = kinds && kinds[n - 1];
      if (sv && sv[2]) { p.k = sv[0]; p.t = sv[1]; p.how = sv[2]; }
      else {
        const [k, t] = KRC.kind(...await pageText(page));
        if (k) setKind(p, k, t, '文字'); else if (fk) setKind(p, fk, '', 'ファイル名'); else { p.wait = true; queue.push(p); work.ocr[1]++; }
        doc.dirty = true;
      }
      p.img = await url(await canvas(page, 640));
      doc.pages.push(p); c.pages.push(p); work.read[0]++; later();
    }
    c.docs.push(doc);
    return doc;
  }
  async function add(files) {
    const c = C; files = [...files]; if (!files.length || !c) return;
    if (!c.saved) { try { await saveCase(); } catch (e) { return toast(e.message); } }
    busy++; draw();
    for (const f of files) {
      try {
        const bytes = await toPdf(f);
        if (bytes.length > MAX) throw new Error('30MBを超えています。分けて入れてください。');
        const doc = await openDoc(c, bytes, f.name);
        ocrRun(); work.up++; draw();
        doc.dirty = false;
        call('admKrUp', { key: c.key, name: f.name, n: doc.pages.length, kinds: doc.pages.map(p => [p.k, p.t, p.how]), data: b64(bytes) })
          .then(r => { doc.id = r.id; if (doc.dirty && !doc.pages.some(p => p.wait)) saveKinds(doc); })
          .catch(e => errs.push(f.name + '：ドライブに置けませんでした。' + e.message)).finally(() => { work.up--; draw(); });
      } catch (e) { errs.push(f.name + '：' + (/password/i.test(e.name + e.message) ? 'パスワードがかかっているため開けません。' : /^[\x00-\x7f]+$/.test(e.message || 'x') ? '開けませんでした。' : e.message)); }
    }
    busy--; work.read = [0, 0]; draw();
  }
  async function openCase(x) {
    const c = C = { key: x.key, name: x.name, bc: x.bc === 'C' ? 'C' : 'B', st: x.st || '', off: [], con: [], docs: [], pages: [], sel: {}, insp: '', recs: [], saved: false };
    ov = null; errs = []; queue = []; work.read = [0, 0]; work.ocr = [0, 0]; history.replaceState(null, '', '#case'); busy++; draw();
    let list = [];
    try {
      const d = await call('admKrCase', x.key);
      if (d.c) { Object.assign(c, d.c); c.saved = true; }
      c.recs = d.recs; list = d.dwg;
    } catch (e) { busy--; if (C === c) { C = null; draw(); toast(e.message); } return; }
    draw();
    for (const w of list) {
      if (C !== c) break;
      try { const d = await openDoc(c, un64((await call('admKrDwg', w.id)).data), w.name, w.kinds, w.id); if (d.dirty) { ocrRun(); if (!d.pages.some(p => p.wait)) saveKinds(d); } } catch (e) { errs.push(w.name + '：' + (e.login ? e.message : '開けませんでした。画面を開き直してください。')); }
    }
    busy--; work.read = [0, 0]; draw();
  }
  async function saveCase() { const c = C; await call('admKrCaseSave', { key: c.key, name: c.name, bc: c.bc, st: c.st, off: c.off, con: c.con }); c.saved = true; }
  const keep = () => { clearTimeout(keep.h); const c = C; keep.h = setTimeout(() => { if (C === c) saveCase().catch(e => toast(e.message)); }, 700); };

  // ---- いまの選択 ----
  const insps = () => C.bc === 'C' ? KRF.CK : I.procs.filter(p => I.items.some(i => i.proc === p.code)).map(p => p.name);
  const proc = () => C.bc === 'C' ? CPROC[C.insp] : (I.procs.find(p => p.name === C.insp) || {}).code;
  const needOf = k => I.need[k] || NEED0[k] || [];
  const byId = id => C.pages.find(p => p.id === id);
  const auto = () => C.pages.filter(p => needOf(C.insp).includes(p.k)).map(p => p.id);
  const sel = () => C.sel[C.insp] || auto();
  const edit = () => C.sel[C.insp] || (C.sel[C.insp] = auto());
  const miss = () => needOf(C.insp).filter(k => !sel().some(i => byId(i).k === k));
  const vary = () => C.bc === 'B' && I.items.some(i => i.proc === proc() && i.struct);
  const conds = () => C.bc === 'B' ? [...new Set(I.items.filter(i => i.proc === proc() && i.cond).flatMap(i => i.cond.split(',').map(s => s.trim())))] : [];
  const items = () => KRF.items(I.items, proc(), C.st, C.off);
  const nm = p => p.t || p.k || (p.wait ? '図面名を読んでいます' : '図面名が読めません');
  const block = () => !C.insp ? '今回の検査を選んでください' : vary() && !C.st ? '工法を選んでください' : C.bc === 'C' && !C.con.length ? '契約した検査（■）を選んでください' : '';

  // ---- 記録書のPDF ----
  async function cover(d, id) {
    const L = await lib(), pg = d.addPage([KRF.W, KRF.H]);
    if (C.bc === 'C') { KRF.drawC(pg, await d.embedPng(await chyo()), L.rgb, C.con); return []; }
    d.registerFontkit(fontkit);
    return KRF.drawB(pg, await d.embedFont(await font(), { subset: true }), L.rgb, { id, name: C.name, insp: C.insp, st: vary() ? C.st : '', ver: I.ver, items: items() });
  }
  async function build(id, pages) {
    const L = await lib(), d = await L.PDFDocument.create(), form = await cover(d, id), src = new Map();
    d.setTitle(C.name + '　記録書　' + C.insp); d.setSubject(id);
    for (const p of pages) {
      let done = false;
      try {   // 線や文字のデータのまま綴じる。A3より大きい図面はA3に縮める
        if (!src.has(p.doc)) src.set(p.doc, await L.PDFDocument.load(p.doc.bytes));
        const [q] = await d.copyPages(src.get(p.doc), [p.n - 1]), b = q.getMediaBox(), s = Math.min(1, KRF.W / Math.max(b.width, b.height), KRF.H / Math.min(b.width, b.height));
        if (s > .98 || (!b.x && !b.y)) { if (s <= .98) q.scale(s, s); d.addPage(q); done = true; }
      } catch (e) { }
      if (!done) {   // 鍵のかかったPDFなど、そのまま綴じられないページは絵にして入れる
        const c = await canvas(p.page, 3508), land = c.width >= c.height, im = await d.embedJpg(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .88))).arrayBuffer());
        const s = Math.min((land ? KRF.W : KRF.H) / c.width, (land ? KRF.H : KRF.W) / c.height), g = d.addPage([c.width * s, c.height * s]);
        g.drawImage(im, { x: 0, y: 0, width: c.width * s, height: c.height * s }); c.width = c.height = 0;
      }
    }
    return { bytes: await d.save(), form, n: d.getPageCount() };
  }
  let cvKey = '', cvUrl = '';
  async function coverShow() {
    if (!C || block() || (C.bc === 'B' && !items().length)) return;
    const k = JSON.stringify([C.key, C.name, C.bc, C.insp, C.st, C.off, C.con]);
    if (k === cvKey) return; cvKey = k;
    try {
      const L = await lib(), d = await L.PDFDocument.create(); await cover(d, '');
      const u = await url(await canvas(await (await (await pdfjs()).open(await d.save())).getPage(1), 2400), 'image/png');
      if (k !== cvKey) return; cvUrl = u; draw();
    } catch (e) { cvKey = ''; errs.push(e.message); draw(); }
  }
  async function make() {
    const c = C, pages = sel().map(byId); busy++; ov = { t: 'wait' }; draw();
    try {
      const id = (await call('admKrNo')).id, r = await build(id, pages), file = c.name + '　記録書　' + c.insp + '.pdf';
      if (r.bytes.length > MAX) throw new Error('記録書が30MBを超えました。図面を減らしてください。');
      await saveCase();
      const body = { id, key: c.key, bc: c.bc, insp: c.insp, proc: proc(), st: vary() ? c.st : '', ver: c.bc === 'B' ? I.ver : '', style: c.bc === 'B' ? KRF.STYLE : 'C', form: r.form, dwg: pages.map(p => [p.doc.id, p.n, p.k]), pages: r.n, file, data: b64(r.bytes) };
      const s = await call('admKrMake', body).catch(() => call('admKrMake', body));   // 返事が届かなかったときに1回だけ送り直す（受け口は同じ番号を二重に作らない）
      const pdf = await (await pdfjs()).open(r.bytes), imgs = [];
      for (let n = 1; n <= pdf.numPages; n++) imgs.push(await url(await canvas(await pdf.getPage(n), 1500), 'image/jpeg', .85));
      const rec = { id, key: c.key, name: c.name, bc: c.bc, insp: c.insp, pages: r.n, at: 'たった今', by: '' };
      I.recs.unshift(rec); c.recs.unshift(rec);
      ov = { t: 'done', file: s.file, bytes: r.bytes, imgs, id };
    } catch (e) { ov = null; toast(e.message); }
    busy--; draw();
  }

  // ---- 画面 ----
  const recRow = r => `<button data-a="rec" data-v="${esc(r.id)}"><b>${esc(r.name)}　${esc(r.insp)}</b><span>${esc(r.bc)}検査・${r.pages}ページ・${esc(r.at)}${r.by ? '・' + esc(r.by) : ''}</span></button>`;
  function drawTop() {
    const q = Q.replace(/\s/g, ''), hit = I.cases.filter(c => !q || (c.name + (c.co || '')).replace(/\s/g, '').includes(q)).slice(0, q ? 30 : 12);
    app.innerHTML = `<h1>記録書作成</h1><div class="two"><section><h2 style="margin-bottom:10px">案件を選ぶ</h2><input type="search" id="q" placeholder="案件名・工務店でさがす" value="${esc(Q)}" style="width:100%;margin-bottom:12px" aria-label="案件をさがす">
<div class="rows">${hit.map(c => `<button data-a="case" data-v="${esc(c.key)}"><b>${esc(c.name)}</b>${c.co ? `<span>${esc(c.co)}</span>` : ''}</button>`).join('')}${q.length > 1 ? `<button data-a="new">${zi('folder')}<b>「${esc(Q.trim())}」で新しく作る</b></button>` : ''}${!q && !hit.length ? '<p>上の欄に案件名を入れてください。</p>' : ''}</div></section>
<aside><h2>作った記録書</h2><div class="rows">${I.recs.slice(0, 8).map(recRow).join('') || '<p>まだありません</p>'}</div>${I.recs.length > 8 ? '<button data-a="all">すべて見る</button>' : ''}</aside></div>`;
  }
  function drawCase() {
    const c = C, s = c.insp ? sel() : [], need = c.insp ? needOf(c.insp) : [], ready = c.pages.length && !busy && !queue.length && !running, m = c.insp && ready ? miss() : [], bl = block(), cs = conds();
    const seg = (a, v, l, on) => `<button data-a="${a}" data-v="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
    let h = `<div class="hd"><h1 style="margin:0">${esc(c.name)}</h1><button data-a="home">案件を変える</button></div><div class="top">
<div class="f"><span>検査の種類</span><div class="seg">${seg('bc', 'B', 'B検査', c.bc === 'B')}${seg('bc', 'C', 'C検査', c.bc === 'C')}</div></div>
<label class="f"><span>今回の検査</span><select id="insp"><option value="">選んでください</option>${insps().map(k => `<option ${k === c.insp ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
${c.insp && vary() ? `<div class="f"><span>工法</span><div class="seg">${STS.map(k => seg('st', k, k, c.st === k)).join('')}</div></div>` : ''}
${c.insp && cs.length ? `<div class="f"><span>入れる項目（当てはまらない家なら押して外す）</span><div class="seg">${cs.map(k => seg('off', k, (c.off.includes(k) ? '□ ' : '■ ') + k, !c.off.includes(k))).join('')}</div></div>` : ''}
${c.bc === 'C' ? `<button data-a="con">契約した検査（■）　${c.con.length}件</button>` : ''}</div>`;
    if (errs.length) h += `<div class="warn" style="margin-bottom:14px">${[...new Set(errs)].map(e => `<div class="err">${esc(e)}</div>`).join('')}<button data-a="errx">閉じる</button></div>`;
    const bar = (t, a) => `<div>${t}　${a[0]} / ${a[1]}ページ</div><div class="pb"><i style="width:${a[1] ? a[0] / a[1] * 100 : 0}%"></i></div>`;
    const now = (work.read[1] ? bar('図面を開いています', work.read) : busy && !ov ? '<div>図面を開いています</div>' : '') + (work.ocr[1] ? bar('図面名を読んでいます', work.ocr) : '') + (work.up ? '<div>図面をドライブに置いています。この画面を閉じないでください</div>' : '');
    if (!c.pages.length && !busy) h += `<div class="drop"><b>工務店から届いた図面を、ここに入れてください</b><span class="why" style="font-size:16px">PDFか写真。何冊でもまとめて入れられます</span><button class="pri big" style="max-width:360px" data-a="pick">${zi('in')}図面を入れる</button></div>`;
    if (now) h += `<div class="now" style="margin-top:14px">${now}</div>`;
    const rank = p => need.includes(p.k) ? 2 : p.k ? 0 : 1, list = [...c.pages].sort((a, b) => rank(b) - rank(a));   // 使う種類 → 種類が決まらない → そのほか
    if (c.pages.length || c.recs.length || c.insp) h += `<div class="two" style="margin-top:14px"><section>${c.pages.length ? `<div class="hd"><h2>届いた図面　${c.pages.length}枚</h2><div class="seg"><button data-a="pick">${zi('in')}図面を足す</button>${c.sel[c.insp] ? '<button data-a="auto">自動の選択に戻す</button>' : ''}</div></div>` : ''}
${c.insp ? `<div class="hd"><div>${esc(c.insp)}で使う図面：<b>${need.length ? need.map(esc).join('・') : 'まだ決まっていません'}</b></div><button class="lk" data-a="need">直す</button></div>` : ''}
<div class="grid">${list.map(p => { const o = s.indexOf(p.id); return `<div class="card ${o >= 0 ? 'on' : ''}"><button class="pic" data-a="zoom" data-v="${p.id}" aria-label="${esc(nm(p))}を拡大"><img src="${p.img}" alt=""><span class="z">${zi('search', 22)}</span></button><div class="b"><div><div class="n">${esc(nm(p))}</div><div class="why">${esc(p.doc.name)}　${p.n}ページ目</div>${!p.k && !p.wait ? '<div class="why w">絵を押して、種類を選んでください</div>' : ''}</div><button class="t" data-a="tog" data-v="${p.id}" ${c.insp ? '' : 'disabled'}>${o >= 0 ? zi('ok') + '入っています' : '記録書に入れる'}</button></div></div>`; }).join('')}</div></section>
<aside>${c.insp ? `<h2>記録書の中身　${s.length + 1}ページ</h2>${bl ? `<div class="warn"><strong>${esc(bl)}</strong></div>` : `<button class="pic" data-a="cov" aria-label="表紙を拡大">${cvUrl && cvKey ? `<img src="${cvUrl}" alt="表紙">` : ''}<span class="z">${zi('search', 22)}</span></button>`}
<ol><li><b>1　表紙</b></li>${s.map((i, n) => `<li data-i="${i}"><button class="gr" aria-label="${esc(nm(byId(i)))}を動かす（上下の矢印キーでも動きます）">${GRIP}</button><b><span class="no">${n + 2}</span>　${esc(nm(byId(i)))}</b><button data-a="tog" data-v="${i}" aria-label="外す">${X}</button></li>`).join('')}</ol>${s.length > 1 ? '<div class="why">つかんで上下に動かすと、順番が変わります</div>' : ''}
${m.length ? `<div class="warn"><strong>${zi('warn')}${esc(m.join('・'))}がありません</strong><button class="pri" data-a="ask">催促の文を作る</button></div>` : ''}<button class="${m.length ? '' : 'pri'} big" data-a="make" ${bl || busy || work.up || !c.pages.length ? 'disabled' : ''}>${m.length ? esc(m.join('・')) + 'なしで作る' : '記録書を作る'}</button>` : '<h2>今回の検査を選んでください</h2>'}
${c.recs.length ? `<h2>この案件の記録書</h2><div class="rows">${c.recs.slice(0, 6).map(recRow).join('')}</div>` : ''}</aside></div>`;
    const sc = document.querySelector('ol')?.scrollTop; app.innerHTML = h; if (sc) document.querySelector('ol')?.scrollTo(0, sc);
    coverShow();
  }
  function over() {
    let h = ''; const c = C;
    if (ov?.t === 'zoom') { const p = ov.i ? byId(ov.i) : null, on = p && c.insp && sel().includes(p.id), n = p ? c.pages.indexOf(p) : 0; h = `<div class="over" role="dialog" aria-label="拡大"><div class="bar"><h2>${p ? esc(nm(p)) : '表紙'}</h2>${p ? `<label style="display:flex;gap:8px;align-items:center">種類<select id="kind"><option value="">選んでください</option>${KRC.KIND.map(k => `<option ${k === p.k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>` : ''}<button data-a="close">${X}閉じる</button></div><div class="view" data-a="big"><img src="${ov.u || (p ? p.img : cvUrl)}" alt=""></div><div class="bar">${p ? `<button data-a="mv" data-v="-1" ${n ? '' : 'disabled'}>前の図面</button><button class="${on ? '' : 'pri'} big" style="width:auto" data-a="tog" data-v="${p.id}" ${c.insp ? '' : 'disabled'}>${on ? '記録書から外す' : '記録書に入れる'}</button><button data-a="mv" data-v="1" ${n < c.pages.length - 1 ? '' : 'disabled'}>次の図面</button>` : '<span>絵を押すと、さらに大きくなります</span>'}</div>${p ? `<div class="bar"><span class="why">${esc(p.doc.name)}　${p.n}ページ目</span><button class="lk" data-a="drop">この図面（${p.doc.pages.length}ページ）を一覧から外す</button></div>` : ''}</div>`; }
    if (ov?.t === 'con') h = `<div class="sheet"><div role="dialog"><h2>契約した検査（■）</h2><div class="ck">${KRF.CK.map(k => `<button data-a="ck" data-v="${k}" aria-pressed="${c.con.includes(k)}">${c.con.includes(k) ? '■' : '□'}　${k}</button>`).join('')}</div><button class="pri big" data-a="close">閉じる</button></div></div>`;
    if (ov?.t === 'need') h = `<div class="sheet"><div role="dialog"><h2>${esc(c.insp)}で使う図面</h2><p style="margin:0">ほかの案件の${esc(c.insp)}にも使います。</p><div class="ck">${KRC.KIND.filter(k => k !== 'その他').map(k => `<button data-a="nk" data-v="${k}" aria-pressed="${ov.l.includes(k)}">${ov.l.includes(k) ? '■' : '□'}　${k}</button>`).join('')}</div><button class="pri big" data-a="nsave">これにする</button><button data-a="close">やめる</button></div></div>`;
    if (ov?.t === 'ask') h = `<div class="sheet"><div role="dialog"><h2>図面の催促</h2><div class="seg">${['メール', 'LINE'].map(k => `<button data-a="way" data-v="${k}" aria-pressed="${ov.w === k}">${k}</button>`).join('')}</div><label class="f"><span>いつまでに</span><input type="date" id="due" value="${ov.due}"></label><textarea id="msg" aria-label="催促の文">${esc(ov.txt)}</textarea><button class="pri big" data-a="copy">文をコピーする</button><button data-a="close">閉じる</button></div></div>`;
    if (ov?.t === 'wait') h = '<div class="over"><div></div><div class="st">記録書を作っています<div class="zload"><i></i></div></div><div></div></div>';
    if (ov?.t === 'done') h = `<div class="over" role="dialog" aria-label="できあがり"><div class="bar"><h2>記録書ができました　${ov.imgs.length}ページ</h2><button data-a="close">閉じる</button></div><div class="view pages">${ov.imgs.map((u, i) => `<img src="${u}" alt="${i + 1}ページ目">`).join('')}</div><div class="bar"><span>iPadでは、アプリの「報告書」→「記録書」から開けます</span><button class="pri big" style="width:auto" data-a="save">${zi('down')}このPCに保存する</button></div></div>`;
    $('ov').innerHTML = h; ZNAV.render('kiroku');
  }
  function drawList() {
    app.innerHTML = `<div class="hd"><h1 style="margin:0">記録書</h1><button data-a="rep">報告書へ</button></div><div class="rows">${I.recs.map(recRow).join('') || '<p>まだありません</p>'}</div>`;
  }
  function draw() {
    if (!I) return;
    if (dg?.on) return;   // つかんで動かしている間は描き直さない
    if (LIST()) drawList(); else if (C) drawCase(); else drawTop();
    over();
  }
  const LIST = () => location.hash === '#list';
  let lt = 0; const later = () => { if (!lt) lt = setTimeout(() => { lt = 0; if (!ov && document.activeElement?.id !== 'insp') draw(); }, 400); };
  const text = () => {
    const c = C, d = ov.due ? (x => `${x.getMonth() + 1}月${x.getDate()}日（${'日月火水木金土'[x.getDay()]}）`)(new Date(ov.due + 'T00:00')) : '＿月＿日', w = miss();
    return ov.w === 'LINE' ? `お世話になっております。住まいと土地の総合相談センターです。\n${c.name}の${c.insp}検査で使う図面のうち、${w.join('・')}がまだ届いていないようです。\n${d}までにPDFで送っていただけますか。\n行き違いでしたらご容赦ください。よろしくお願いいたします。`
      : `件名：【図面のお願い】${c.name} ${c.insp}検査\n\nご担当者様\n\nお世話になっております。\n一般社団法人住まいと土地の総合相談センターです。\n\n${c.name}の${c.insp}検査の準備をしております。\n次の図面がまだ届いていないようですので、お送りいただけますでしょうか。\n\n${w.map(k => '・' + k).join('\n')}（PDF）\n\nお手数ですが、${d}までにお願いいたします。\n行き違いでお送りいただいておりましたら、ご容赦ください。\n\nよろしくお願いいたします。`;
  };
  async function sharp() {   // 拡大の絵を細かく描き直す
    const o = ov, p = o.i && byId(o.i); if (!p) return;
    const u = await url(await canvas(p.page, 3000)); if (ov === o && o.i === p.id) { o.u = u; over(); }
  }
  const zoom = id => { ov = { t: 'zoom', i: id }; sharp().catch(() => { }); };
  const act = {
    case(v) { openCase(I.cases.find(c => c.key === v)); return 1; }, new() { openCase({ key: 'N:' + crypto.randomUUID().replace(/-/g, '').slice(0, 20), name: Q.trim() }); return 1; },
    home() { if (work.up || busy) return toast('図面を置き終わるまで待ってください'); C = null; ov = null; history.replaceState(null, '', location.pathname); if (!I.items.length) return boot(); },
    all() { location.hash = 'list'; }, rep() { location.href = 'kanri.html#list'; },
    rec(v) { const u = 'hokoku.html?what=kir&kid=' + encodeURIComponent(v); if (matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches) location.href = u; else window.open(u, '_blank'); },
    bc(v) { C.bc = v; if (!insps().includes(C.insp)) C.insp = ''; keep(); }, st(v) { C.st = v; keep(); }, off(v) { const i = C.off.indexOf(v); i < 0 ? C.off.push(v) : C.off.splice(i, 1); keep(); },
    con() { ov = { t: 'con' }; }, ck(v) { const i = C.con.indexOf(v); i < 0 ? C.con.push(v) : C.con.splice(i, 1); keep(); },
    pick() { $('fi').click(); return 1; }, errx() { errs = []; }, auto() { delete C.sel[C.insp]; },
    zoom(v) { zoom(+v); }, cov() { if (cvUrl) ov = { t: 'zoom', i: 0 }; }, mv(v) { zoom(C.pages[C.pages.indexOf(byId(ov.i)) + +v].id); }, close() { ov = null; },
    tog(v) { const a = edit(), i = a.indexOf(+v); i < 0 ? a.push(+v) : a.splice(i, 1); },
    async drop() {
      const d = byId(ov.i).doc; if (!d.id) return toast('ドライブに置き終わるまで待ってください');
      try { await call('admKrDwgSave', { list: [{ id: d.id, off: true }] }); } catch (e) { return toast(e.message); }
      const ids = d.pages.map(p => p.id); C.docs = C.docs.filter(x => x !== d); C.pages = C.pages.filter(p => p.doc !== d); Object.keys(C.sel).forEach(k => { C.sel[k] = C.sel[k].filter(i => !ids.includes(i)); });
      queue = queue.filter(p => p.doc !== d); ov = null; toast('一覧から外しました');
    },
    need() { ov = { t: 'need', l: [...needOf(C.insp)] }; }, nk(v) { const i = ov.l.indexOf(v); i < 0 ? ov.l.push(v) : ov.l.splice(i, 1); },
    async nsave() { const n = Object.assign({}, I.need, { [C.insp]: ov.l }); try { I.need = await call('admKrNeed', n); delete C.sel[C.insp]; ov = null; } catch (e) { toast(e.message); } },
    ask() { const d = new Date; d.setDate(d.getDate() + 3); ov = { t: 'ask', w: 'メール', due: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }; ov.txt = text(); },
    way(v) { ov.w = v; ov.txt = text(); }, make() { make(); return 1; },
    async copy() { try { await navigator.clipboard.writeText($('msg').value); toast('コピーしました'); } catch (e) { $('msg').select(); toast('文を選びました。コピーしてください'); } return 1; },
    save() { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([ov.bytes], { type: 'application/pdf' })); a.href = u; a.download = ov.file; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 1; },
    big(v, b, e) { if (e.target.tagName === 'IMG') b.classList.toggle('x'); return 1; }
  };
  document.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || !I || b.disabled) return; const y = document.querySelector('.sheet')?.scrollTop; if (await act[b.dataset.a](b.dataset.v, b, e) === 1) return; draw(); if (y) document.querySelector('.sheet')?.scrollTo(0, y); });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'insp') { C.insp = t.value; t.blur(); draw(); }
    if (t.id === 'fi') { const f = [...t.files]; t.value = ''; add(f); }
    if (t.id === 'due') { ov.due = t.value; ov.txt = text(); over(); }
    if (t.id === 'kind') { const p = byId(ov.i); Object.keys(C.sel).forEach(k => { if (!needOf(k).includes(t.value) && needOf(k).includes(p.k)) C.sel[k] = C.sel[k].filter(i => i !== p.id); }); setKind(p, t.value, '', '人'); p.doc.dirty = true; saveKinds(p.doc); draw(); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'q') { Q = e.target.value; if (e.isComposing) return; const n = e.target.selectionStart; draw(); $('q').focus(); $('q').setSelectionRange(n, n); } if (e.target.id === 'msg') ov.txt = e.target.value; });
  document.addEventListener('compositionend', e => { if (e.target.id === 'q') { Q = e.target.value; draw(); $('q').focus(); $('q').setSelectionRange(Q.length, Q.length); } });
  ['dragover', 'dragleave', 'drop'].forEach(k => document.addEventListener(k, e => { if (!C || ![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); document.body.classList.toggle('hot', k === 'dragover'); if (k === 'drop') add(e.dataTransfer.files); }));
  addEventListener('beforeunload', e => { if (work.up || busy) e.preventDefault(); });
  addEventListener('hashchange', () => { if (LIST()) boot(); });
  // 記録書の中身を、つかんで並べ替える（12/22 鶴岡）
  let dg = null; const lis = () => [...document.querySelectorAll('li[data-i]')];
  const dropEnd = () => { if (!dg) return; const d = dg; dg = null; if (d.on) { C.sel[C.insp] = lis().map(x => +x.dataset.i); draw(); } };
  document.addEventListener('pointerdown', e => { const li = e.target.closest('li[data-i]'); if (!li || e.button || e.target.closest('[data-a]') || (e.pointerType === 'touch' && !e.target.closest('.gr'))) return; dg = { li, y: e.clientY, off: e.clientY - li.getBoundingClientRect().top, on: 0 }; });
  document.addEventListener('pointermove', e => {
    if (!dg) return; const { li } = dg; if (!dg.on) { if (Math.abs(e.clientY - dg.y) < 5) return; dg.on = 1; li.classList.add('dg'); }
    li.style.transform = ''; const at = lis().filter(x => x !== li).find(x => { const b = x.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    if (at) { if (li.nextElementSibling !== at) at.before(li); } else if (li.nextElementSibling) li.parentNode.append(li);
    const r = lis(); r.forEach((x, n) => { x.querySelector('.no').textContent = n + 2; });
    let y = e.clientY - dg.off - li.getBoundingClientRect().top; if (r[0] === li) y = Math.max(y, -4); if (r.at(-1) === li) y = Math.min(y, 4); li.style.transform = `translateY(${y}px)`;
  });
  document.addEventListener('pointerup', dropEnd); document.addEventListener('pointercancel', dropEnd);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ov && ov.t !== 'wait') { ov = null; draw(); return; }
    const g = e.target.closest?.('.gr'), k = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!g || !k) return; e.preventDefault();
    const a = edit(), i = +g.closest('li').dataset.i, n = a.indexOf(i), t = n + k; if (t < 0 || t >= a.length) return; a.splice(t, 0, a.splice(n, 1)[0]); draw(); document.querySelector(`li[data-i="${i}"] .gr`)?.focus();
  });
  async function boot() {
    ZNAV.render('kiroku');
    app.innerHTML = '<div class="st">開いています<div class="zload"><i></i></div></div>';
    try { I = LIST() ? { items: [], cases: [], procs: [], need: {}, recs: await call('admKrList') } : await call('admKrInit'); C = null; draw(); }
    catch (e) { if (!e.login) { app.innerHTML = `<div class="st">${esc(e.message)}<br><button id="again" class="pri" style="margin-top:20px">もう一度</button></div>`; $('again').onclick = boot; } }
  }
  return { boot };
})();
ZAPP.start(KR.boot, KR.boot);
