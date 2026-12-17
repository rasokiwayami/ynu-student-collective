# ホーム冒頭の映像（hero.js）

18.5秒でサンフランシスコから横浜まで、右から左へ進む光を追う映像。まず[手元のデモ](#手元で見る)で直したい場面を確認する。

| 時間 | 場面 | 編集する場所 |
| --- | --- | --- |
| 0〜6.2秒 | 本社の街から10本の光が上がり、雲の中で旅客機を追い越す | [city.js](city.js) の地上の場面（Canvas 2D） |
| 6.2〜12.5秒 | 太平洋を渡り、北から順に国内9大学に届く | [hero.js](hero.js) の地球・海岸線・大学の座標（WebGL2） |
| 12.5〜18.5秒 | 海から横浜を越え、常盤台に届いて夜が明ける | `city.js`。地上の場面の左右反転を最終カットで相殺する |

場面の長さと切り替えは `hero.js` の `CITY_U`・`GLOBE_U`・`CITY_ALPHA` で調整する。冒頭の幕は [splash.js](splash.js)、再生後に上端に残る光は [horizon.js](horizon.js) にある。

```js
import { mountHero, TIMELINE } from "./hero/hero.js";
const hero = mountHero(container, { textureUrl });  // container いっぱいに描く
hero.setJourney(u);   // 進み具合 0..1
hero.setDawn(d);      // 朝の強さ 0..1
hero.setPaused(true); // 描画ループを止める
await hero.ready;     // 場面の画像がそろったら解決する（読み込めなかった場合も解決する）
hero.setCopyTop(px);  // 映像のあとに文字を重ねるとき、その上端（px）。縦長の最後の場面が、そこから下を暗くする。外すときは null
hero.destroy();
```

- 全体の尺は `TOTAL`（秒）、文章の3幕の区切りは `TIMELINE`。`assets/site.js` の `ACTS` と同じ値にする。
- 大学の座標と着弾の順は `CAMPUSES`、カメラの動きは `CAM_DIST`・`CAM_ELEV`・`CAM_AZIM` と注視点の定数で決まる。場面を足す・差し替えるときはここを変える。
- `setJourney` を一度も呼ばなければ、最後の画面（横浜の夜明け）を映す。動きを減らす設定では静止し、画面外と非表示タブでは描画を休止する。
- 解像度は devicePixelRatio 2 まで。WebGL2 が使えない端末では黒い背景だけになる。

## 素材

| 素材 | 場所 | 出典・利用条件 |
|---|---|---|
| 夜の地球の画像 | `assets/media/earth-blackmarble.jpg` | NASA Earth Observatory「Black Marble 2012」（パブリックドメイン） |
| 本社の空撮風の画 | `assets/media/hq-aerial.jpg` | 画像生成で作った想像図。実際の建物・街の写真ではない |
| 常盤台キャンパスの夜明け前の俯瞰画 | `assets/media/ynu-aerial.jpg` | 常盤台キャンパスの地形や配置を参考に、画像生成で作った空撮風のイメージ。実際の空撮写真ではない |
| 旅客機・雲の上の空・夜明け前の海の画 | `assets/media/sky-airliner.jpg`・`sky-ahead.jpg`・`sea-approach.jpg` | 画像生成で作った想像図。実際の写真ではない |
| 日本の海岸線 | `hero/japan.js` | Natural Earth 1:10m（パブリックドメイン）から日本を抜き出して間引いたもの |

街の灯りの細かい粒は、画像の明るさをもとにシェーダーで足した表現で、実際の灯りの位置ではない。

## 手元で見る

リポジトリのルートで次のコマンドを実行する。サイト全体を確認する場合の `docs/` 用サーバーとは配信する場所が異なる。

```sh
python3 -m http.server 8001 --bind 127.0.0.1
```

[全体を再生](http://127.0.0.1:8001/hero/demo.html?play=1) または [終盤で静止](http://127.0.0.1:8001/hero/demo.html?u=0.9&paused=1&bare=1) で確認する。最後の場面を変えたら、[共有カードの再生成](../README.md#手元で見る)まで行う。終了は Ctrl+C。
