#!/usr/bin/env bash
# main の画面を公開用に作り、公開の置き場 zento-app の main へ出す（出すのは build.mjs が作ったものだけ）
# 使い方：main に入れたあと  bash tools/publish.sh
# 終わったら https://tsu-08.github.io/zento-app/ に数分で出る。受け口の LIFF_LATEST は、出たのを確かめてから上げる
set -euo pipefail
cd "$(dirname "$0")/.."
TO=https://github.com/tsu-08/zento-app
git fetch -q origin main
SHA=$(git rev-parse --short origin/main)
W=$(mktemp -d); trap 'git worktree remove --force "$W/src" 2>/dev/null || true; rm -rf "$W"' EXIT
git worktree add -q --detach "$W/src" origin/main        # 手元の直しかけは混ざらない
(cd "$W/src/tools" && npm ci --ignore-scripts --silent && node build.mjs "$W/dist")
if grep -rlE '<!--' "$W/dist" --include='*.html'; then echo '公開用の画面にコメントが残っています。止めました。' >&2; exit 1; fi
git -c init.defaultBranch=main clone -q "$TO" "$W/app"
cd "$W/app"
git symbolic-ref HEAD refs/heads/main
git rm -rqf --ignore-unmatch .
cp -R "$W/dist/." .
git add -A
if git diff --cached --quiet; then echo "変わりなし（$SHA）"; exit 0; fi
git commit -q -m "画面 $SHA"
git push -q origin HEAD:main
echo "出しました：$SHA"
