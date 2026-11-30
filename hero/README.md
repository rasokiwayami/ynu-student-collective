# ホーム冒頭の映像（hero.js）

サンフランシスコの街と本社の建物を上空から見下ろす画（地名の札つき）から、10本の光が1本ずつカメラの背後へ抜けて発進する。次に、旅客機を前から撮るカメラの後ろから光が来て機体を抜き去り、カメラは振り返って光を追う。国内の9大学の座標へ北から順に着弾し、遅れて来る最後の1本が、隕石のように海の上を斜め前のカメラへ迫り、横浜の街並みを越えて横浜国立大学（常盤台）へ着いて夜明けになる。光は一貫して右から左（東から西）へ進む。

- `hero.js`：全体の時間割と、地球の場面（WebGL2。夜の地球の実写、日本の海岸線、大学の座標と名前）。
- `city.js`：地上の場面（Canvas 2D。空撮風の画を下敷きにして光を重ねる）。キャンバスを左右反転し、常盤台の画像を使う最終カットでは反転を相殺する。
- `horizon.js`：映像のあと、ページ上端の帯に留まる明暗境界の光。
- `splash.js`：ページを開いた直後の短い幕。
- 場面の順番と長さは `hero.js` の `CITY_U`・`GLOBE_U`・`CITY_ALPHA`（秒で書く）で決まる。場面を足す・差し替えるときはここを変える。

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

リポジトリを静的サーバーで開いて `/hero/demo.html?play=1` にアクセスする（`?u=0.9&paused=1&bare=1` でその時点の静止画）。
