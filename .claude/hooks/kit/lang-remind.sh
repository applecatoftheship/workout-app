#!/bin/bash
# UserPromptSubmit: 毎回の指示に「日本語で書く」の一行を添える(長い作業や英語の出力の後でも薄れないようにする)。
# 標準出力はそのまま Claude の文脈に加わる。止めたいときは KIT_LANG_CHECK=off。
cat >/dev/null
[ "${KIT_LANG_CHECK:-on}" = off ] && exit 0
echo "[kit lang] 返答・途中経過・質問・報告はすべて日本語で書く。検索結果・ツールの結果・エラー文が英語でも、日本語のまま続ける（コード・コマンド・識別子・原文の引用はそのままでよい）。"
exit 0
