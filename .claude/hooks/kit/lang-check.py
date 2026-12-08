#!/usr/bin/env python3
"""Stop / SubagentStop: 最後の返答が日本語で書かれているかを調べ、英語なら差し戻す(exit 2)。
入力(JSON)の last_assistant_message を見る。コード・コマンド・URL・ファイル名は除いて数える。
短い返答(文字が少ない)は判定しない。止めたいときは環境変数 KIT_LANG_CHECK=off。
使い方(手で試す): echo '{"last_assistant_message":"..."}' | python3 lang-check.py"""
import json, os, re, sys

MIN_LETTERS = 60      # これより文字が少ない返答は判定しない
CODE_LINE = re.compile(r"[{}]|;\s*$|=>|^\s*(import|from|const|let|var|def|function|class|return|if|for|while|export)\b.*[({:=]|^\s*[$>#] ")
MIN_JA_RATIO = 0.2    # 文字のうち、かな・漢字がこの割合より少なければ「日本語ではない」とみなす


def ja_ratio(msg):
    t = re.sub(r"```.*?```", " ", msg, flags=re.S)        # コードブロック
    t = re.sub(r"`[^`\n]*`", " ", t)                       # インラインコード
    t = "\n".join(l for l in t.splitlines() if not CODE_LINE.search(l))   # 囲みの無いコードの行
    t = re.sub(r"https?://\S+", " ", t)                    # URL
    t = re.sub(r"[\w~.-]*[/\\][\w~./\\-]*", " ", t)        # パス
    t = re.sub(r"\b[\w-]+\.[A-Za-z]{1,5}\b", " ", t)       # ファイル名
    letters = [c for c in t if c.isalpha()]
    ja = sum(1 for c in letters if "぀" <= c <= "ヿ" or "一" <= c <= "鿿")
    return len(letters), (ja / len(letters) if letters else 1.0)


def main():
    if os.environ.get("KIT_LANG_CHECK", "on") == "off":
        return 0
    try:
        d = json.load(sys.stdin)
    except Exception:
        return 0                                           # 入力が読めないときは止めない
    msg = d.get("last_assistant_message") if isinstance(d, dict) else None
    if not isinstance(msg, str):
        return 0
    n, ratio = ja_ratio(msg)
    if n < MIN_LETTERS or ratio >= MIN_JA_RATIO:
        return 0
    sys.stderr.write(
        "[kit lang] 直前の返答が日本語で書かれていません(かな・漢字の割合 %d%%)。"
        "同じ内容を日本語で書き直してください。コード・コマンド・識別子・原文の引用はそのままで構いません。"
        "以後の途中経過と報告も日本語で書いてください。\n" % round(ratio * 100))
    return 2


if __name__ == "__main__":
    sys.exit(main())
