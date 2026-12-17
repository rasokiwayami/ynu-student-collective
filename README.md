# OpenAI Student Collective 横浜国立大学のサイト

横浜国立大学のCampus Leadが運営する活動のサイトです。日本語と英語で載せています。OpenAIや大学の公式のページではありません。

## ページ

| ページ | 場所 | 載せるもの |
|---|---|---|
| ホーム | `/` | 冒頭の映像、理念の4章、次の回の日時・残り時間・参加登録 |
| 開催案内 | `events/` | 次の回のポスターと参加登録 |
| 制作例 | `projects/` | その場で動かせる制作例（てのひら分子、ToDoku） |
| 活動紹介 | `archive/` | 過去の回の写真。回ごとのページは `archive/<日付>/` |
| 運営・連絡先 | `about/` | プログラムの仕組み、運営する学生、連絡先 |

英語版は同じ構成で `en/` の下にあります。

## 更新の仕方

1. [掲載内容](content/site.json)を直します。ボタンや小見出しなどの固定文言は [画面の文言](content/ui.json) にあります。日本語（`ja`）と英語（`en`）で意味をそろえます。
2. [手元で生成と点検](#手元で見る)を行います。`build.py` は既存の `docs/` を削除してから作り直すため、手編集したい内容は先に元データへ反映します。
3. 差分を確認します。公開する場合は、送信先のリポジトリ、ブランチ、配信対象のフォルダと公開の承認を確認します。

| 直したいこと | 場所（`content/site.json`） |
|---|---|
| LINEオープンチャットのURL、問い合わせフォーム、メール | `replace`（空のあいだは「準備中」と出る） |
| 冒頭の映像のあとに出る題名・説明・ボタン | `journey` |
| 理念の4章 | `manifesto.chapters`。3章の3つの段階は `vision.arc` |
| 次の回・これからの回 | `events`。日時が決まった回は `state: "set"`、調整中は `"plan"`。`home: true` の回が、ホームの登録ボタンと開催案内の先頭に出る。ポスターは `assets/media/` に置き、`poster` にファイル名・大きさ・代替文を書く |
| 終わった回の記録 | `records` の先頭に足す。写真は `assets/photos/` に置き、ファイル名と代替文を書く |
| Campus Leadの制作例 | `showcase`（てのひら分子、ToDoku） |
| 参加者の作品 | `works` に足す（形は `_works_example`）。画面の画像は `assets/works/` に置く |
| 運営する学生の名前・所属・写真 | `leads`。写真は `assets/photos/` に置き、`photo` にファイル名、`photo_size` に大きさを書く |
| 運営・連絡先の本文 | `about` |
| ページの題名（メニューの語と見出し） | `pages` |
| サイトを置くURL | `site.base_url` |
| リンクを共有したときに出る説明と画像 | `site.share_description`、`site.share_image`（画像の作り直しは下の「手元で見る」） |

載せてよいのは確かめた事実だけです。人数・特典・日程を推測で書かないでください。「OpenAI Student Collective」は省略せず、OpenAIや大学が開く会と読める書き方をしないでください。参加者が写った写真と作品は、本人に知らせてから載せます。

## 作り

- `build.py`（Python 3 の標準ライブラリだけで動く）が、1つのデータから日英の全ページを作ります。上下の帯とメニューは全ページ共通です。
- `docs/` が配信する中身です。GitHub Pagesでブランチから配信する構成例は `main` の `/docs` です。手元の生成結果だけでは、実際の公開先や公開状況はわかりません。
- ページどうしのリンクはすべて相対なので、`/ynu-student-collective/` の下でも、独自ドメインの直下でも、そのまま動きます。置き場を変えたときに直すのは `site.base_url`（検索や共有のためのURL）だけです。
- `docs/404.html` は、見つからないURLに GitHub Pages が出すページです。どの階層のURLでも同じHTMLが出るので、スタイルを内に持ち、リンクを `site.base_url` からの絶対URLで書いています（文言は `content/ui.json` の `notfound_*`）。
- 見た目は `assets/style.css`、動きは `assets/site.js`。外部CDNから読み込むファイルはありません。
- ホーム冒頭の映像は `hero/`（WebGL2 と Canvas 2D）。場面の構成と調整の仕方は [hero/README.md](hero/README.md) にあります。画面の外では描画を休み、動きを減らす設定（`prefers-reduced-motion`）では再生せずに映像の最後の画面を出します。
- 本文は、スクロールに合わせて現れます。動きを減らす設定と `?static=1`（画面写真用）では、最初からすべて表示します。
- 「てのひら分子」は `assets/lab/molecule.js`（WebGL2 / Canvas 2D）。「触って回す」を押したときだけ枠内の回転・拡大を受け付け、縦スクロールを妨げません。カメラを使う手の操作は、全画面版を開いて本人が始めたときだけ動きます。

## 素材の出典と利用条件

| 素材 | 場所 | 出典・利用条件 |
|---|---|---|
| 夜の地球の画像 | `assets/media/earth-blackmarble.jpg` | NASA Earth Observatory「Black Marble 2012」（パブリックドメイン） |
| 日本の海岸線 | `hero/japan.js` | Natural Earth 1:10m（パブリックドメイン） |
| 街・空・海・常盤台の俯瞰の画 | `assets/media/hq-aerial.jpg`・`sky-*.jpg`・`sea-approach.jpg`・`ynu-aerial.jpg` | 画像生成で作った想像図。実際の写真ではない（詳細は [hero/README.md](hero/README.md)） |
| 共有カードの画像 | `assets/media/share.jpg` | 冒頭の映像の1場面（上の常盤台の想像図に光を描いたもの）。`share.cjs` で作る |
| 分子の立体構造データ（7種） | `assets/lab/molecules/*.sdf` | National Library of Medicine「PubChem」3D Conformer（公的データ。フラーレンC60は計算で生成） |
| ToDokuの画面と操作の録画 | `assets/works/todoku-*` | Campus Leadほか計2名の制作物（授業・課題のデータは架空の練習用） |
| 過去の回の写真・運営する学生の写真 | `assets/photos/*` | 本人の撮影・提供 |

## 手元で見る

ルートで `python3 build.py && python3 check.py` を実行します。既定の14ページについてリンク、禁止表現、免責表示、登録先を点検します。

**画面を確認する場合**は次を実行し、[日本語版](http://127.0.0.1:8000/)と[英語版](http://127.0.0.1:8000/en/)を開きます。ファイルを直接開くと映像や3D描画が出ません。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

別の端末で `node shots.cjs http://127.0.0.1:8000/` を実行すると、幅1,440pxと390pxで全ページを撮り、横のはみ出しとエラーを調べます。画像は `shots/` に入ります。画面写真と共有カードの作成にはPlaywrightが必要です。別の場所にあれば `PW` にパッケージの配置先を指定します。

**共有カードを作り直す場合**は、[冒頭の映像](hero/README.md#手元で見る)の最終場面を確認します。ルートを8001番で配信した状態で、別の端末から `node share.cjs http://127.0.0.1:8001/` を実行します。`assets/media/share.jpg` を更新したら、再度ビルドして点検します。

確認後は各サーバーを起動した端末で Ctrl+C を押します。
