// アプリの共通メニュー v2 2026-12-10（v2：検査タブ（防水試作）を一番左に。試作の間は管理できる人だけに出す）v1 2026-12-09（見本 v4：白黒のピクトグラム、作業の順に左から）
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
    ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 8h5M16 12h5M17 16h4"/>'
  };
  const ITEMS = [
    { k: 'kensa', t: '検査', href: 'kensa.html', ic: 'cam', need: 'adm' },
    { k: 'in', t: '取り込み', href: 'torikomi.html', ic: 'in' },
    { k: 'work', t: '報告書作成', href: 'torikomi.html#work', ic: 'pen' },
    { k: 'appr', t: '承認', href: 'kanri.html#appr', ic: 'ok', need: 'appr' },
    { k: 'list', t: '報告書', href: 'kanri.html#list', ic: 'doc', need: 'adm' },
    { k: 'week', t: '集計', href: 'kanri.html#week', ic: 'chart', need: 'adm', pc: true },
    { k: 'master', t: 'マスタ', href: 'kanri.html#master', ic: 'db', need: 'adm', pc: true },
    { k: 'people', t: '人', href: 'kanri.html#people', ic: 'ppl', need: 'adm', pc: true }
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
    if (p === 'kanri.html') return ['appr', 'list', 'week', 'master', 'people', 'log'].indexOf(h) >= 0 ? (h === 'log' ? 'master' : h) : active;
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
    if (!me()) askMe();
    const vis = ITEMS.filter(i => !i.need || m[i.need]);
    let el = document.getElementById('znav');
    if (!el) { el = document.createElement('nav'); el.id = 'znav'; document.body.appendChild(el); document.body.classList.add('has-znav'); }
    const b = i => { const n = get('adm_badge_' + i.k) || 0; return n ? '<span class="zb">' + (n > 99 ? '99+' : n) + '</span>' : ''; };
    el.innerHTML = vis.map(i => '<a href="' + i.href + '" class="zi' + (i.pc ? ' zpc' : '') + (i.k === cur ? ' on' : '') + '"' + (i.k === cur ? ' aria-current="page"' : '') + '><span class="zic">' + svg(i.ic) + b(i) + '</span><span class="zt">' + i.t + '</span></a>'
      + (i.k === 'list' && vis.some(x => x.pc) ? '<div class="zsep">PCだけ</div>' : '')).join('');
  }
  function badge(k, n) { put('adm_badge_' + k, n || 0); render(); }
  window.addEventListener('hashchange', () => render());
  (() => {
    const s = document.createElement('style');
    s.textContent = '#znav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;background:#fff;border-top:1px solid #d9dfdc;padding:4px 2px calc(4px + env(safe-area-inset-bottom))}'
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
  return { render, badge };
})();
