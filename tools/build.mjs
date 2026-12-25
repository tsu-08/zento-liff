// 公開用の画面を作る（main のプログラム → dist）
// ・コメントを消し、JavaScript を小さくする。関数名と一番外側の変数名は変えない（onclick や別ファイルから名前で呼ぶため）
// ・?demo=1 の見本用のデータと処理を外す（--keep-demo を付けると残す。動きの確認用）
// ・検索に出ないように noindex を付ける
// ・下の OWN と COPY に当てはまるものだけを出す。それ以外（メモ・道具・試験の画面）は出さない
// 使い方：cd tools && npm ci && node build.mjs [--keep-demo] [出力先]
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'terser';
import { parse } from 'acorn';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const KEEP_DEMO = args.includes('--keep-demo');
const OUT = resolve(args.find(a => !a.startsWith('--')) || join(ROOT, 'dist'));
if (ROOT === OUT || ROOT.startsWith(OUT + '/')) throw new Error('出力先が元のプログラムの場所になっています：' + OUT);

const SKIP = new Set(['torikomi_test.html']);                       // 公開しない画面
const OWN = f => /^[\w-]+\.(html|js)$/.test(f) || f === 'kirokusho/form.js';   // 自分たちのプログラム（小さくする）
const COPY = f => /^[\w-]+\.png$/.test(f) || f === 'manifest.json' || /^(pdfjs|kirokusho)\//.test(f);   // そのまま出す

const files = (d = '') => readdirSync(join(ROOT, d)).flatMap(n => {
  const f = d ? d + '/' + n : n;
  if (!d && (n.startsWith('.') || n === 'tools' || n === 'dist' || n === 'node_modules')) return [];
  return statSync(join(ROOT, f)).isDirectory() ? files(f) : [f];
});

// 一番外側にある見本用のもの（demo… / DEMO…）を空にする。名前は残すので、呼ぶ側はそのままでよい
function dropDemo(code) {
  const cut = [];
  for (const n of parse(code, { ecmaVersion: 'latest', sourceType: 'script' }).body) {
    if (n.type === 'FunctionDeclaration' && /^demo/i.test(n.id.name)) cut.push([n.body.start, n.body.end, '{}']);
    if (n.type === 'VariableDeclaration') for (const v of n.declarations)
      if (v.init && v.id.type === 'Identifier' && /^demo/i.test(v.id.name)) cut.push([v.init.start, v.init.end, v.id.name === 'DEMO' ? 'false' : 'null']);
  }
  return cut.sort((a, b) => b[0] - a[0]).reduce((s, [a, b, t]) => s.slice(0, a) + t + s.slice(b), code);
}
async function js(code) {
  const r = await minify(KEEP_DEMO ? code : dropDemo(code), { ecma: 2020, toplevel: false, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  return r.code;
}
// 文字列の中はさわらず、コメントと行のはじめの空白だけ消す
const css = s => s.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g, m => m.startsWith('/*') ? '' : m).replace(/\n\s*/g, '\n').trim();

async function html(src, f) {
  let out = '', at = 0;
  const markup = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*\n+/g, '\n');
  for (const m of src.matchAll(/<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    out += markup(src.slice(at, m.index)); at = m.index + m[0].length;
    if (!m[1]) continue;
    const body = m[3].trim() ? (m[1] === 'script' ? await js(m[3]) : css(m[3])) : '';
    out += '<' + m[1] + m[2] + '>' + body + '</' + m[1] + '>';
  }
  out += markup(src.slice(at));
  if (!/<meta charset="utf-8">/i.test(out)) throw new Error(f + '：<meta charset="utf-8"> がありません');
  return /<meta name="robots"/i.test(out) ? out : out.replace(/<meta charset="utf-8">/i, '$&\n<meta name="robots" content="noindex">');
}

rmSync(OUT, { recursive: true, force: true });
let before = 0, after = 0; const left = [];
for (const f of files()) {
  if (SKIP.has(f)) { left.push(f); continue; }
  const to = join(OUT, f);
  if (OWN(f)) {
    const src = readFileSync(join(ROOT, f), 'utf8'), res = f.endsWith('.html') ? await html(src, f) : await js(src);
    mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, res);
    before += src.length; after += res.length;
  } else if (COPY(f)) { mkdirSync(dirname(to), { recursive: true }); copyFileSync(join(ROOT, f), to); }
  else left.push(f);
}
writeFileSync(join(OUT, '.nojekyll'), '');
console.log('できあがり：' + OUT + '（自分たちのプログラム ' + before + ' → ' + after + ' 文字）');
console.log('公開しないもの：' + (left.join('、') || 'なし'));
