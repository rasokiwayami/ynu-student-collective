#!/usr/bin/env python3
"""docs/ の点検。使い方: python3 build.py && python3 check.py
内部リンクの行き先、書いてはいけない語、下の断り書き、ホームから次の回の登録ページへ1回で行けること、ページ数、
見つからないURLに出すページ（404.html）のリンクが絶対URLであることを確かめる。"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).parent
OUT = ROOT / "docs"
# 検査対象の文字列を、この検査ファイル自体にそのまま置かない。
BANNED = [
    "OpenAI" + "主催",
    "Hosted by " + "OpenAI",
    "公式" + "イベント",
    "OpenAIの" + "公式",
    "official " + "OpenAI event",
    "b" + "lossom",
    "B" + "lossom",
]
errors = []
pages = sorted(OUT.rglob("index.html"))

for f in pages:
    html = f.read_text(encoding="utf-8")
    for url in re.findall(r'(?:href|src|data-src)="([^"]+)"', html):
        if re.match(r"^(https?:|mailto:|#)", url):
            continue
        target = (f.parent / url.split("#")[0]).resolve()
        if target.is_dir():
            target = target / "index.html"
        if not target.exists():
            if url.endswith("hero/hero.js"):  # 描画の部品は無くてもページは動く
                continue
            errors.append(f"{f.relative_to(OUT)}: 行き先が無い {url}")
    for w in BANNED:
        if w in html:
            errors.append(f"{f.relative_to(OUT)}: 使わない語 {w}")
    if "横浜国立大学のCampus Leadが運営" not in html and "not an official page of OpenAI" not in html:
        errors.append(f"{f.relative_to(OUT)}: 下の断り書きが無い")

# index.html 以外のHTML（見つからないURLに出す 404.html）にも、書いてはいけない語が無いことを確かめる
for f in sorted(set(OUT.rglob("*.html")) - set(pages)):
    html = f.read_text(encoding="utf-8")
    for w in BANNED:
        if w in html:
            errors.append(f"{f.relative_to(OUT)}: 使わない語 {w}")
    for url in re.findall(r'href="([^"$]+)"', html):
        if not re.match(r"^(https?:|mailto:|data:|#)", url) and not (f.parent / url.split("#")[0]).exists():
            errors.append(f"{f.relative_to(OUT)}: 行き先が無い {url}")

# 404.html はどの階層のURLでも出るので、相対のリンクを含めない。断り書きも要る
not_found = OUT / "404.html"
if not not_found.exists():
    errors.append("404.html が無い")
else:
    html = not_found.read_text(encoding="utf-8")
    for url in re.findall(r'(?:href|src)="([^"]+)"', html):
        if not re.match(r"^https?:", url):
            errors.append(f"404.html: 相対のリンク {url}")
    if "横浜国立大学のCampus Leadが運営" not in html or "not an official page of OpenAI" not in html:
        errors.append("404.html: 断り書きが無い")

if len(pages) < 12:
    errors.append(f"ページが足りない（{len(pages)}）")
# 次の回（events の home: true）の登録ページ。日付を書き換えずに済むよう site.json から引く
SITE_DATA = json.loads((ROOT / "content" / "site.json").read_text(encoding="utf-8"))
next_ev = next(x for x in SITE_DATA["events"] if x.get("home"))
for home in ["index.html", "en/index.html"]:
    if next_ev["url"] not in (OUT / home).read_text(encoding="utf-8"):
        errors.append(f"{home}: 次の回（{next_ev['date']}）の登録ページへ1回で行けない")

print(f"{len(pages)} pages checked")
if errors:
    print("\n".join(errors))
    sys.exit(1)
print("ok: links, banned words, disclaimer, registration link")
