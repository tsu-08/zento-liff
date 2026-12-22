// v5 2026-12-22：報告書作成の画面の中身を端末に覚える ZREP（すぐ出すため。ログアウト・端末停止で消す）。招待コードのあとは開こうとしていた画面へ
// ホーム画面のアプリ（LINEなし）の本人確認  v4 2026-12-15（v4：LINEの中で開く形をやめた。LIFFは読み込まない）／v3 2026-12-09（v2：ログアウト。v3：管理の画面の覚え adm_ もログアウト・端末停止で消す）
// 12/9 鶴岡：「ログインはアプリで1回。LINEは不要」。最初の1回だけ管理者が出す招待コードを入れ、
// 受け口が返す端末の合言葉（sk）をこの端末に覚える。以後は開くだけ。管理者が名簿で止めれば使えなくなる。
// LINEの中で開いたとき（今までの形）は、今までどおり LINE の IDトークン（t）を送る。
const ZAPP = (() => {
  const KEY = 'zento_sk';
  let inLine = false;
  const sk = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const app = () => !inLine && !!sk();   // アプリとして開いている
  return {
    get inLine() { return inLine; },
    get app() { return app(); },
    // 送るときの本人確認の値
    cred() { return app() ? { sk: sk() } : { t: liff.getIDToken() }; },
    // 返事が「この端末は使えない」なら合言葉を捨てて、招待コードの画面へ
    check(d) { if (d && d.ok === false && d.relogin && app()) { try { Object.keys(localStorage).filter(x => x === KEY || x.indexOf('adm_') === 0).forEach(x => localStorage.removeItem(x)); } catch (e) { } ZREP.clear(); this.join(d.error); return true; } return false; },
    // 画面のあいだの移動（アプリのときは LINE を通さない）
    url(page, f) {
      if (app()) return page + (f ? '?f=' + encodeURIComponent(f) : '');
      return 'https://liff.line.me/' + LIFF_ID + (page === 'index.html' ? '' : '/' + page) + (f ? '?f=' + encodeURIComponent(f) : '');
    },
    // 始め方。onLine：LINEの中で開いたとき（今までの処理）／onApp：アプリで合言葉があるとき
    start(onLine, onApp) {
      // v4 2026-12-15：LINEをやめた（鶴岡 12/15）。LINEの中かどうかは確かめず、合言葉があればアプリとして開き、なければ招待コードの画面
      if (sk()) { onApp(); return; }
      this.join();
    },
    // ログアウト（12/9 鶴岡：アプリ・PCとも、目立たない設定から）。この端末の鍵を捨て、受付係にもこの端末を止めるよう伝える
    logout() {
      const k = sk();
      if (k) { try { fetch(API_URL, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ liff: true, a: 'appLogout', sk: k }) }).catch(() => { }); } catch (e) { } }
      try { Object.keys(localStorage).filter(x => x === KEY || x.indexOf('tk_') === 0 || x.indexOf('adm_') === 0).forEach(x => localStorage.removeItem(x)); } catch (e) { }
      ZREP.clear();
      this.join('ログアウトしました。');
    },
    // 招待コードの画面
    join(err) {
      const el = document.getElementById('app');
      el.innerHTML = '<div class="zj"><h1>はじめての方</h1>'
        + (err ? '<p class="' + (/ログアウトしました/.test(err) ? 'zj-ok' : 'zj-err') + '">' + String(err).replace(/[&<>"']/g, '') + '</p>' : '')
        + '<p>管理者から届いた招待コードを入れてください。入れるのはこの端末で1回だけです。</p>'
        + '<input id="zjc" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="招待コード">'
        + '<button id="zjb">はじめる</button><p id="zjm" class="zj-err"></p></div>';
      const btn = document.getElementById('zjb'), inp = document.getElementById('zjc'), m = document.getElementById('zjm');
      const go = async () => {
        const code = inp.value.replace(/[\s\-ー－]/g, '').toUpperCase();
        if (!code) return;
        btn.disabled = true; m.textContent = '';
        try {
          const d = await (await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ liff: true, a: 'appJoin', code: code, dev: navigator.userAgent.slice(0, 120) }) })).json();
          if (d && d.ok && d.sk) { localStorage.setItem(KEY, d.sk); location.reload(); return; }
          m.textContent = (d && d.error) || 'コードが違うか期限切れです。管理者に新しいコードをもらってください。';
        } catch (e) { m.textContent = 'つながりませんでした。電波のよいところでもう一度押してください。'; }
        btn.disabled = false;
      };
      btn.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    }
  };
})();
// 報告書作成の画面（index.html）の中身の覚え。記録書のファイルIDごとに1つ、新しい12件まで
// pre：取り込みの一覧から先に読んでおいた分（PRE_MS の間はそのまま作業できる。一度使ったら false）
const ZREP = (() => {
  const NAME = 'zento-rep', MAX = 12, PRE_MS = 300000, key = f => 'rep/' + encodeURIComponent(f);
  const run = async fn => { try { return ('caches' in window) ? await fn(await caches.open(NAME)) : null; } catch (e) { return null; } };
  return {
    PRE_MS,
    get: f => run(async c => { const r = await c.match(key(f)); return r ? await r.json() : null; }),   // { at, pre, d }
    put: (f, d, pre) => run(async c => {
      await c.delete(key(f));
      await c.put(key(f), new Response(JSON.stringify({ at: Date.now(), pre: !!pre, d: d })));
      const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - MAX))) await c.delete(k);
    }),
    del: f => run(c => c.delete(key(f))),
    clear() { try { if ('caches' in window) caches.delete(NAME).catch(() => { }); } catch (e) { } }
  };
})();
(() => {   // 招待コードの画面の見た目（大きい文字・大きいボタン）
  const s = document.createElement('style');
  s.textContent = '.zj{max-width:480px;margin:24px auto;padding:0 16px;font-size:20px}.zj h1{font-size:26px}.zj input{width:100%;font-size:28px;padding:14px;letter-spacing:.15em;border:2px solid #9aa8a1;border-radius:12px;margin:8px 0 16px}.zj button{width:100%;font-size:24px;padding:18px;border:0;border-radius:14px;background:#1f7a6d;color:#fff}.zj button:disabled{opacity:.5}.zj-err{color:#b4541a;font-weight:700}.zj-ok{color:#1f7a6d;font-weight:700}';
  document.head.appendChild(s);
})();
