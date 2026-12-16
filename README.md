# 怨霊キメラモンスターズ 廃病院編（怨モン）

相棒スライムと廃病院を脱出する3Dホラーゲーム。怨霊を仲間にし、キメラ合体で生き延びる。
スマホは横持ち基本、PCでもプレイ可能。10言語対応。オートセーブあり（続きから再開可能）。

このZIPは、別のAI／開発者がネット公開・PWA化するための**最終引き継ぎ一式**です。
まず `HANDOFF.md` と `PROMPT-FOR-NEXT-AI.md` を読んでください。

## 起動方法

ビルド不要の静的サイトです。任意の静的サーバーでこのフォルダを配信してください。

```sh
python3 -m http.server 8000
# ブラウザで http://localhost:8000/ を開く
```

タイトルは描画シーン（暗い廃病院の廊下・奥の怨霊・手前の青い相棒スライム）です。
キービジュアル画像は同梱していません。

`file://` で直接開くと、ブラウザによってはスクリプト読み込みや
localStorage（オートセーブ）が制限される場合があります。HTTP(S)配信を推奨します。
現状service workerは未登録で、オフライン対応は未適用です。
PWA化・公開手順は [PWA-PUBLISH.md](PWA-PUBLISH.md)、
著作権・商用利用の調査は [COPYRIGHT-LICENSE.md](COPYRIGHT-LICENSE.md)、
公開前確認は [ACCEPTANCE-TEST.md](ACCEPTANCE-TEST.md) を参照してください。

## 構成

- `index.html` — エントリーポイント（CSS・UI・タイトル描画シーン）
- `assets/game.js` — ゲーム本体
- `assets/i18n.js` — 翻訳辞書（日本語以外の9言語）
- `assets/three.min.js` — Three.js r186（同梱・MIT。`THIRD-PARTY-LICENSES.txt` 参照）
- `assets/icon-*.png` — アイコン（「怨」赤・「モン」白＋相棒スライム。
  `icon-maskable-512.png` はmaskable用派生）
- `assets/manifest.webmanifest` — 現行manifest（index.htmlが参照中）
- `manifest.webmanifest` / `sw.js` — PWA用（未適用・未登録。PWA-PUBLISH.md参照）
- `HANDOFF.md` — 現行仕様・やらないこと・不安点・既知バグ再発チェック
- `PWA-PUBLISH.md` — PWA化・ネット公開手順
- `COPYRIGHT-LICENSE.md` — 著作権・商用利用の棚卸しと要確認事項
- `ACCEPTANCE-TEST.md` — 公開前の受け入れテスト
- `PROMPT-FOR-NEXT-AI.md` — 次のAIへそのまま貼れる依頼文
- `THIRD-PARTY-LICENSES.txt` — 第三者ライセンス全文
- `VERSION.txt` / `SHA256SUMS.txt` — バージョン情報・ファイル一覧・ハッシュ
