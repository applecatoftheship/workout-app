#!/usr/bin/env python3
"""指摘の検査を全部走らせる。 使い方: python3 checks.py [プロジェクトのフォルダ] [--list]
.claude/checks.json に書かれた検査を実行し、1 つでも落ちるか、検査の無い指摘があれば 1 で終わる。
  kind=command : run のコマンドを実行する(0 で終われば合格)
  kind=manual  : 目で確かめる項目。look(どこをどう見るか)が必須。自動では判定せず、一覧に出す
ファイルが無ければ何もしない(0)。--list は実行せずに一覧だけ出す。"""
import json, os, subprocess, sys


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    list_only = "--list" in sys.argv
    root = os.path.abspath(args[0] if args else os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd())
    path = os.path.join(root, ".claude", "checks.json")
    if not os.path.exists(path):
        return 0
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        items = data["checks"] if isinstance(data, dict) else data
        if not isinstance(items, list):
            raise ValueError("checks が配列ではありません")
    except Exception as e:  # 壊れたファイルは「検査なし」と同じ扱いにしない
        print(f"[kit checks] .claude/checks.json を読めません: {e}")
        return 1
    bad, manual, passed = [], [], 0
    for i, c in enumerate(items):
        cid = str(c.get("id") or f"#{i + 1}") if isinstance(c, dict) else f"#{i + 1}"
        fb = str(c.get("feedback") or "").strip() if isinstance(c, dict) else ""
        if not fb:
            bad.append((cid, "指摘の原文(feedback)がありません", ""))
            continue
        kind = c.get("kind")
        if kind == "command":
            cmd = str(c.get("run") or "").strip()
            if not cmd:
                bad.append((cid, "検査のコマンド(run)がありません", fb))
                continue
            if list_only:
                print(f"- {cid} [command] {fb}\n    検査: {cmd}")
                continue
            try:
                timeout = int(c.get("timeout", 120))
            except (TypeError, ValueError):
                timeout = 120
            try:
                p = subprocess.run(["bash", "-c", cmd], cwd=root, capture_output=True, text=True,
                                   errors="replace", timeout=timeout, env={**os.environ, "CI": "1"})
            except subprocess.TimeoutExpired:
                bad.append((cid, f"検査が時間切れ({timeout} 秒): {cmd}", fb))
                continue
            if p.returncode == 0:
                passed += 1
            else:
                tail = "\n".join(("      " + l) for l in (p.stdout + p.stderr).strip().splitlines()[-15:])
                bad.append((cid, f"検査が失敗(exit {p.returncode}): {cmd}\n{tail}".rstrip(), fb))
        elif kind == "manual":
            look = str(c.get("look") or "").strip()
            if not look:
                bad.append((cid, "目で確かめる方法(look)がありません", fb))
            else:
                manual.append((cid, fb, look))
                if list_only:
                    print(f"- {cid} [manual] {fb}\n    見る所: {look}")
        else:
            bad.append((cid, "kind は command か manual のどちらか", fb))
    if bad:
        print(f"[kit checks] 通っていない指摘の検査: {len(bad)} 件")
        for cid, why, fb in bad:
            print(f"- {cid}: {why}")
            if fb:
                print(f"    指摘: {fb}")
    if manual and not list_only:
        print(f"[kit checks] 目で確かめる項目: {len(manual)} 件(実際に表示して、項目ごとに ○× と根拠を報告に書く)")
        for cid, fb, look in manual:
            print(f"- {cid}: {fb}\n    見る所: {look}")
    if not bad and not list_only:
        print(f"[kit checks] コマンドの検査 {passed} 件が合格")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
