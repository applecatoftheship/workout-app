#!/bin/bash
# 完了前の検証（開発環境キットの verify-on-stop フックが、Claude Code の作業の終わりに毎回走らせる）。
# 1つでも失敗したら完了にできない。CLAUDE.md の「品質基準」（vitest・build）と同じ物に、lint を足した。
set -e
cd "$(dirname "$0")/.."
echo "== テスト（vitest）"
npx vitest run --reporter=dot
echo "== 型チェックとビルド（tsc -b && vite build）"
npm run build --silent
echo "== lint（oxlint、エラーのみで失敗）"
npx oxlint src
