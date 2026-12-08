#!/bin/bash
# Stop: Claude が「終わりました」と言う前に、次の 2 つを走らせる。
#   1) プロジェクトの検証スクリプト(.claude/verify.sh)
#   2) 指摘の検査(.claude/checks.json を、同じフォルダの checks.py で実行)
# どちらかが失敗したら exit 2 で差し戻し、失敗内容を Claude に返す。
# 前回の合格時からファイルが変わっていなければ走らせない(質問だけのターンで無駄に回さない)。
cat >/dev/null
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="${CLAUDE_PROJECT_DIR:-$PWD}"
verify="$root/.claude/verify.sh"
checks="$root/.claude/checks.json"
[ -f "$verify" ] || [ -f "$checks" ] || exit 0
cd "$root" || exit 0
stamp_file="$root/.claude/.verify-stamp"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  stamp=$( { git rev-parse HEAD 2>/dev/null; git status --porcelain; git diff HEAD 2>/dev/null; \
             git ls-files -o --exclude-standard -z | head -c 200000 | xargs -0 cksum 2>/dev/null; } | cksum )
  [ -f "$stamp_file" ] && [ "$(cat "$stamp_file")" = "$stamp" ] && exit 0
else
  stamp=""
fi
if [ -f "$verify" ]; then
  out=$(CI=1 bash "$verify" 2>&1); code=$?
  if [ $code -ne 0 ]; then
    {
      echo "[kit verify] .claude/verify.sh が失敗しました (exit $code)。直してから完了にしてください。"
      echo "--- 出力の末尾 ---"
      printf '%s\n' "$out" | tail -n 60
    } >&2
    exit 2
  fi
fi
if [ -f "$checks" ]; then
  out=$(python3 "$here/checks.py" "$root" 2>&1); code=$?
  if [ $code -ne 0 ]; then
    {
      echo "[kit checks] 指摘の検査が通っていません。直してから完了にしてください。検査の項目を消したり緩めたりしないこと。"
      printf '%s\n' "$out" | tail -n 80
    } >&2
    exit 2
  fi
fi
[ -n "$stamp" ] && printf '%s' "$stamp" > "$stamp_file"
exit 0
