// アプリの共通メニュー v7 2026-12-25（v7：検査タブをログインした人みんなに。2月から現場の検査は検査アプリ（12/25 鶴岡））
// アプリの共通メニュー v6 2026-12-24（v6：PCだけのメニューに「記録書作成」。12/22 鶴岡）
// アプリの共通メニュー v5 2026-12-24（v5：「人」の名前を「利用者」に。12/24 鶴岡「人って名前はおかしい」）
// アプリの共通メニュー v4 2026-12-22（v4：画面の中のアイコンもここの白黒の線画にそろえる zi('名前')。絵文字は使わない。12/9・12/22 鶴岡）
// アプリの共通メニュー v3 2026-12-15（v3：検査タブ（防水試作）を一番左に。試作の間は管理できる人だけ）
// アプリの共通メニュー v2 2026-12-09（v2：知らせのタブ。報告書のタブは全員に）
// アプリの共通メニュー v1 2026-12-09（見本 v4：白黒のピクトグラム、作業の順に左から）
// スマホ・iPad：下のタブ（取り込み→報告書作成→承認→報告書）。PC（横幅900px以上）：左の縦メニュー＋PCだけ 集計・マスタ・人。
// タブを押さなくても、取り込み→報告書作成→確定 は画面の中のボタンだけで進める（タブは近道）。
// 役割（承認できるか・管理できるか）は受付係の admMe で知り、この端末に覚える（adm_me。ログアウトで消える）。
const ZNAV = (() => {
  const IC = {
    cam: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="4"/>',
    in: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
    chart: '<path d="M4 20h16M7 17v-5M12 17V7M17 17v-8"/>',
    db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
    ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 8h5M16 12h5M17 16h4"/>',
    make: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M12.5 11.5v6M9.5 14.5h6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.3a2.8 2.8 0 115 1.7c-.9.9-2.2 1.3-2.2 2.8M12 17.2v.1"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.9 2.9l-.1-.1a1.7 1.7 0 00-2.8 1.2V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-2.9-1.2l-.1.1a2 2 0 11-2.8-2.9l.1-.1a1.7 1.7 0 00-1.2-2.8H3a2 2 0 110-4h.1a1.7 1.7 0 001.2-2.9l-.1-.1a2 2 0 112.9-2.8l.1.1a1.7 1.7 0 002.8-1.2V3a2 2 0 114 0v.1a1.7 1.7 0 002.9 1.2l.1-.1a2 2 0 112.8 2.9l-.1.1a1.7 1.7 0 001.2 2.8h.1a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3M9 21h6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    warn: '<path d="M12 4L2.5 20h19z"/><path d="M12 10v5M12 17.6v.1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    folder: '<path d="M3 6h6l2 2.5h10V19H3z"/>',
    clip: '<path d="M20 11.5l-8.3 8.3a5 5 0 01-7-7L13 4.5a3.3 3.3 0 014.7 4.7l-8.3 8.3a1.7 1.7 0 01-2.4-2.4L14.5 7.6"/>',
    swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
    mail: '<path d="M3 6h18v13H3z"/><path d="M3 7l9 7 9-7"/>',
    key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8L20 3M16 7l3 3"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M11 18.5h2"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>'
  };
  const ITEMS = [
    { k: 'kensa', t: '検査', href: 'kensa.html', ic: 'cam' },
    { k: 'in', t: '取り込み', href: 'torikomi.html', ic: 'in' },
    { k: 'work', t: '報告書作成', href: 'torikomi.html#work', ic: 'pen' },
    { k: 'appr', t: '承認', href: 'kanri.html#appr', ic: 'ok', need: 'appr' },
    { k: 'list', t: '報告書', href: 'kanri.html#list', ic: 'doc' },
    { k: 'news', t: '知らせ', href: 'kanri.html#news', ic: 'bell' },
    { k: 'kiroku', t: '記録書作成', href: 'kirokusho.html', ic: 'make', need: 'adm', pc: true },
    { k: 'week', t: '集計', href: 'kanri.html#week', ic: 'chart', need: 'adm', pc: true },
    { k: 'master', t: 'マスタ', href: 'kanri.html#master', ic: 'db', need: 'adm', pc: true },
    { k: 'people', t: '利用者', href: 'kanri.html#people', ic: 'ppl', need: 'adm', pc: true }
  ];
  const svg = k => '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  let active = '', asked = false;
  function me() { return get('adm_me'); }
  function current() {
    const p = location.pathname.split('/').pop() || 'torikomi.html', h = location.hash.replace('#', '');
    if (p === 'torikomi.html' || p === '') return h === 'work' ? 'work' : 'in';
    if (p === 'kensa.html') return 'kensa';
    if (p === 'kirokusho.html') return h === 'list' ? 'list' : 'kiroku';
    if (p === 'kanri.html') return ['appr', 'list', 'news', 'week', 'master', 'people', 'log'].indexOf(h) >= 0 ? (h === 'log' ? 'master' : h) : active;
    return active;
  }
  async function askMe() {
    if (asked) return; asked = true;
    try {
      if (typeof ZAPP === 'undefined' || typeof API_URL === 'undefined') return;
      const cred = ZAPP.cred(); if (!cred.sk && !cred.t) return;
      const d = await (await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ liff: true, a: 'admMe', args: [] }, cred)) })).json();
      if (d && d.ok && d.data) { put('adm_me', d.data); render(); }
    } catch (e) { }
  }
  function render(k) {
    if (k) active = k;
    const m = me() || {}, cur = current();
    if (!me()) askMe(); else setTimeout(askNews, 3000);
    const vis = ITEMS.filter(i => !i.need || m[i.need]);
    let el = document.getElementById('znav');
    if (!el) { el = document.createElement('nav'); el.id = 'znav'; document.body.appendChild(el); document.body.classList.add('has-znav'); }
    const b = i => { const n = get('adm_badge_' + i.k) || 0; return n ? '<span class="zb">' + (n > 99 ? '99+' : n) + '</span>' : ''; };
    el.innerHTML = vis.map((i, n) => (i.pc && !(vis[n - 1] || {}).pc ? '<div class="zsep">PCだけ</div>' : '') + '<a href="' + i.href + '" class="zi' + (i.pc ? ' zpc' : '') + (i.k === cur ? ' on' : '') + '"' + (i.k === cur ? ' aria-current="page"' : '') + '><span class="zic">' + svg(i.ic) + b(i) + '</span><span class="zt">' + i.t + '</span></a>').join('');
  }
  // 知らせの赤い数字：5分に1回まで、裏で受付係に聞く（まだ見ていない件数）
  async function askNews() {
    const t = get('adm_news_at') || 0; if (Date.now() - t < 300000) return; put('adm_news_at', Date.now());
    try {
      const cred = ZAPP.cred(); if (!cred.sk && !cred.t) return;
      const d = await (await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ liff: true, a: 'admNews', args: [] }, cred)) })).json();
      if (d && d.ok) { put('adm_news', d.data || []); newsBadge(); }
    } catch (e) { }
  }
  function tt(v) { const d = new Date(String(v || '').replace(/^(\d{4})\/(\d\d)\/(\d\d)/, '$1-$2-$3').replace(' ', 'T')); return isNaN(d) ? 0 : d.getTime(); }
  function newsBadge() { const L = get('adm_news') || [], s = tt(get('adm_news_seen')); put('adm_badge_news', L.filter(x => tt(x.at) > s).length); render(); }
  function badge(k, n) { put('adm_badge_' + k, n || 0); render(); }
  window.addEventListener('hashchange', () => render());
  (() => {
    const s = document.createElement('style');
    s.textContent = '.zi1{width:1.25em;height:1.25em;vertical-align:-.25em;margin-right:.3em;flex:none}.tb .zi1,.ic .zi1,.gear .zi1,a[title] > .zi1:only-child{margin-right:0}a[title] > .zi1:only-child{color:#5d6b65}'
      + '.zload{height:4px;border-radius:2px;overflow:hidden;background:rgba(118,118,128,.2);margin:14px 0 0}.zload i{display:block;width:35%;height:100%;border-radius:2px;background:currentColor;opacity:.55;animation:zload 1.2s ease-in-out infinite}@keyframes zload{from{transform:translateX(-100%)}to{transform:translateX(300%)}}'
      + '#znav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;background:#fff;border-top:1px solid #d9dfdc;padding:4px 2px calc(4px + env(safe-area-inset-bottom))}'
      + '#znav .zi{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0;color:#6b7772;text-decoration:none;font-size:12px;font-family:inherit}'
      + '#znav .zi.on{color:#1d2421;font-weight:700}#znav .zic{position:relative;display:block;height:26px}'
      + '#znav .zb{position:absolute;top:-6px;right:-12px;min-width:20px;height:20px;border-radius:10px;background:#c62828;color:#fff;font-size:12px;font-weight:700;line-height:20px;text-align:center;padding:0 5px}'
      + '#znav .zpc,#znav .zsep{display:none}body.has-znav{padding-bottom:84px}'
      + '@media (min-width:900px){#znav{top:0;right:auto;bottom:0;width:200px;flex-direction:column;border-top:0;border-right:1px solid #d9dfdc;padding:16px 0}'
      + '#znav .zi{flex:none;flex-direction:row;gap:12px;padding:12px 20px;font-size:16px;border-left:4px solid transparent}#znav .zi.on{background:#eef1ef;border-left-color:#1d2421}'
      + '#znav .zpc{display:flex}#znav .zsep{display:block;margin:12px 16px 4px;padding-top:12px;border-top:1px solid #d9dfdc;font-size:12px;color:#6b7772}'
      + '#znav .zb{top:-8px;right:auto;left:-12px}body.has-znav{padding-bottom:0;padding-left:200px}}'
      + '@media (prefers-color-scheme: dark){#znav{background:#1d2421;border-color:#2f3935}#znav .zi{color:#9aa6a0}#znav .zi.on{color:#e7ece9;background:#223a31}}';
    document.head.appendChild(s);
  })();
  const icon = (k, size) => '<svg class="zi1"' + (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
  return { render, badge, newsBadge, icon };
})();
// 画面の中の白黒アイコン。色は文字と同じ（currentColor）、大きさは文字に合わせる（size を渡すと px）
const zi = ZNAV.icon;
document.querySelectorAll('[data-zi]').forEach(e => { e.outerHTML = zi(e.dataset.zi, e.dataset.size); });
