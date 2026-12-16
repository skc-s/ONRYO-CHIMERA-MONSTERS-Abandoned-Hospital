# PWA化・ネット公開手順 — 『怨霊キメラモンスターズ 廃病院編』

現状: ゲーム本体はビルド不要の静的サイト（`index.html` + `assets/`）。
manifestは `assets/manifest.webmanifest` を参照済みだが、**service workerは未登録**で、
オフライン対応・インストール後の更新制御はまだ入っていない。
同梱のルート `manifest.webmanifest` と `sw.js` は**案**であり、未適用・未検証。
公開・共有リンク作成・収益化は所有者の決定事項。この文書は手順書であり、公開の許可ではない。

## 1. 配信の前提

- **HTTPS必須**（開発時の `localhost` / `127.0.0.1` のみ例外）。PWAインストールと
  service workerはHTTPS（またはlocalhost）でしか動かない。`file://` ではPWAにならない。
- 静的ホスティングで十分（サーバー処理・DB・APIなし）。サブパス配信（例: `https://example.com/onryo/`）でも
  動くよう、**全パスを相対パス**で書くこと。現行ソースは相対パス（`assets/...`）で統一済み。
  絶対パス（`/assets/...`）に変えるとサブパスで壊れる。
- **公開URL（オリジン＋パス）は一度決めたら変えない。** セーブと設定は `localStorage` に
  オリジン単位で保存されるため、ドメインやパスが変わると既存プレイヤーのセーブは
  新しい場所からは読めない（自動移行の仕組みはない）。移転する場合は事前に告知し、
  必要ならエクスポート／インポート機能を別途実装すること（現行未実装）。
- MIMEタイプ: `.html` は `text/html; charset=utf-8`、`.js` は `text/javascript`、
  `.webmanifest` は `application/manifest+json`、`.png` は `image/png`。
  manifestのMIMEが違うとインストール条件を満たさない場合がある。

## 2. manifest

現行は `index.html` が `assets/manifest.webmanifest` を参照している（相対パスは `assets/` 基準）。
PWA化ではルートの `manifest.webmanifest`（同梱案）に差し替えることを推奨する。
差し替える場合は `index.html` の `<link rel="manifest" href="assets/manifest.webmanifest">` を
`href="manifest.webmanifest"` に変える**だけ**にし、ゲーム仕様には触れない。
どちらを使うにせよ、manifestは1つに統一し、古い方を残して二重参照しないこと。

同梱案の要点:

- `name`: 怨霊キメラモンスターズ 廃病院編 / `short_name`: 怨モン / `lang`: ja
- `id`: `./index.html`、`start_url`: `./index.html`、`scope`: `./`
  （相対指定なのでサブパス配信でもそのまま使える。`id` は公開後に変えない。
  変えると別アプリとして扱われ、インストール済みユーザーの更新が途切れる）
- `display`: `standalone`（アドレスバーなし）。`fullscreen` にすると没入感は上がるが
  端末によっては戻り方が分かりにくい。変える場合は実機確認の上で所有者に確認。
- `orientation`: `landscape`（横持ち基本。縦のまま進むボタンはゲーム内にある）
- `theme_color` / `background_color`: `#04060a`
- アイコン:
  - 192x192（any）、512x512（any）、512x512（maskable、余白入りの `icon-maskable-512.png`）、
    1024x1024（any）
  - maskableは端末の形に切り抜かれる。重要な絵柄（文字・スライム）が中央の安全圏
    （直径80%の円）に入っているか、DevToolsのmaskableプレビューで確認すること。
    同梱のmaskable版は既存512アイコンを80%に縮小して余白を足した派生であり、実機未確認。
  - iOS用に `apple-touch-icon` 180x180（`assets/icon-180.png`）を `index.html` で参照済み。
    `apple-mobile-web-app-capable` 等のmetaも設定済み。
- `description` は日本語。英語題は未決定のため、manifestやストア文面で英語タイトルを
  正式名称として名乗らないこと。
- スクリーンショット（`screenshots`）は未同梱。インストール画面を良くしたい場合は
  実画面を撮影して追加する（任意。追加する画像の権利関係は `COPYRIGHT-LICENSE.md` 参照）。

## 3. service worker（オフライン・更新）

同梱 `sw.js` は案。キャッシュ名 `onryo-mon-v19`。登録コードはまだ `index.html` にない。

### 登録

`index.html` の末尾（既存スクリプトの後）に、相対パスで登録するコードを追加する:

```html
<script>
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  });
}
</script>
```

- `file://` やサンドボックス化されたアプリ内WebViewで登録に失敗してもゲームが止まらないよう、
  必ず失敗を握りつぶすこと。
- service workerのスコープは `sw.js` の置き場所以下になる。ルートに置けばサイト全体が対象。
  サブパス配信ではそのサブパス以下が対象になる（相対登録なら自動でそうなる）。

### キャッシュ方針（同梱案の内容）

- インストール時に必要ファイル一式をプリキャッシュする
  （`index.html`、`assets/game.js`、`assets/i18n.js`、`assets/three.min.js`、アイコン、manifest）。
  **プリキャッシュ一覧が実ファイルと一致しているか必ず確認すること。**
  1つでも404があると `cache.addAll` が失敗し、オフライン対応全体が入らない。
- ページ遷移（HTML）はネットワーク優先→失敗時にキャッシュ。更新が届きやすくするため。
- その他の同一オリジンGETはキャッシュ優先→なければネットワーク（取得できたらキャッシュに追加）。
- 有効化時に古いキャッシュ（現行名以外）を削除する。
- **キャッシュ削除は `localStorage` に触れない。** セーブ・設定はキャッシュとは別領域であり、
  service workerの更新で消えることはない。逆に、キャッシュを消すコードで
  `localStorage.clear()` 等を絶対に呼ばないこと。

### 更新の出し方

1. ゲームのファイルを1つでも変えたら、`sw.js` のキャッシュ名の版数を上げる
   （例: `onryo-mon-v19` → `onryo-mon-v20`）。上げ忘れると古いファイルが配信され続ける。
2. 新しいservice workerは既定では「待機」状態になり、開いているタブが全部閉じるまで有効化されない。
   同梱案は `skipWaiting()` を自動では呼ばず、ページ側から `SKIP_WAITING` メッセージを
   受けた時に有効化する。更新通知を出す場合の流れ:
   - 登録後に `registration.addEventListener("updatefound", ...)` で新しいワーカーを検知し、
     「新しい版があります。再読み込みしますか」のような**短い**通知を出す
     （ゲームの文最小方針に合わせ、プレイ中に出して邪魔しない。タイトル画面での通知が望ましい）。
   - ユーザーが承諾したら待機中ワーカーへ `postMessage({type:"SKIP_WAITING"})` し、
     `controllerchange` で1回だけ再読み込みする。
   - 通知UIを足す場合は10言語分の文を用意し、右上システム表示に重ねないこと。
3. 更新後もセーブ・設定が保持されることを必ず確認する（`ACCEPTANCE-TEST.md` 参照）。
   セーブ形式を変える場合は旧形式からの移行を実装し、キー名は変えない。

### オフライン

- 初回オンライン起動でプリキャッシュが完了すれば、2回目以降はオフラインで起動できる想定。
  ただし**未検証**。機内モード・サーバー停止状態で実際に起動確認すること。
- ゲーム自体は外部通信を一切しない（解析・広告・CDNなし）ため、オフラインで欠ける機能はない。

## 4. セーブ・設定が消えない条件

- 保存先は `localStorage` の2キー（`HANDOFF.md` §2.8）。キー名・形式 `version:1` を変えない。
- 消える／読めなくなる条件:
  - オリジン（ドメイン・スキーム・ポート）が変わる、公開パスが変わる
  - ユーザーがブラウザのサイトデータを削除する、プライベートモードで遊ぶ
  - ブラウザの自動削除（長期間未使用時のストレージ eviction。特にiOS Safari）
  - ブラウザで遊んだセーブと、ホーム画面に追加したPWAの保存領域が分かれる場合がある
    （Android/Chromeは通常共有、iOSは分かれることがある。実機未確認）
- 対策として `navigator.storage.persist()` の要求を足すことは可能だが、現行未実装。
  足す場合は失敗してもゲームが止まらない形にし、所有者に確認すること。
- セーブのエクスポート／インポートは未実装。ドメイン移転や端末変更への対応が必要なら
  別途実装する（その際もキー名と形式は維持）。

## 5. セキュリティヘッダー／CSP

静的配信でも以下のヘッダーを推奨する（ホスティング側の設定）:

- `Strict-Transport-Security`（HTTPS強制。サブドメイン含めるかは運用判断）
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`（または `no-referrer`）
- `Permissions-Policy`（カメラ・マイク・位置情報など使わない機能を無効化）
- `Content-Security-Policy` の例（現行コードに合わせた最小構成）:

```
default-src 'self';
script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
media-src 'self' data: blob:;
connect-src 'self';
worker-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self'
```

- `index.html` にインラインの `<script>` と `<style>` があるため `'unsafe-inline'` が必要。
  外すにはインラインコードの外部ファイル化が要る（仕様変更ではないが、やるなら全画面再確認）。
- ノイズ表現に `data:image/svg+xml` を使うため `img-src` に `data:` が必要。
- `frame-ancestors` は、他サイトへの埋め込み（ゲームポータル等）を許すかどうかで決める。
  埋め込みを許すなら付けない／許可先を明記する。自サイトのみなら `'self'`。
- COOP/COEPは不要（SharedArrayBuffer不使用）。付けると埋め込みや外部リソースで問題が出やすい。
- 解析・広告・外部フォント等を足す場合はCSPとプライバシー説明の両方を更新すること
  （現行は外部送信ゼロ。`COPYRIGHT-LICENSE.md` §5参照）。

## 6. 公開前チェック

- [ ] 所有者の公開許可、公開先URL、収益化の有無、運営者名・問い合わせ先が決まっている
- [ ] `ACCEPTANCE-TEST.md` の全項目を実施し、結果を記録した
- [ ] manifestが1つに統一され、192／512／maskableアイコンが404なく読める
- [ ] service workerが登録され、オフライン起動と更新（版数上げ→通知→再読み込み→セーブ保持）を確認した
- [ ] HTTPSで配信され、MIMEタイプとセキュリティヘッダーが正しい
- [ ] サブパス配信の場合、相対パスで全ファイルが読める
- [ ] 著作権・商標の要確認事項（`COPYRIGHT-LICENSE.md`）に目を通し、所有者が判断した
- [ ] ホラー・点滅・音量の注意書き、対象年齢、利用規約・プライバシーの要否を所有者が決めた
- [ ] 公開版のファイル一式とハッシュを記録し、ロールバック用に前版を保管した

## 7. ロールバック

- 公開前に、前版のファイル一式（ZIP等）とキャッシュ名の版数を保管しておく。
- 問題が出たら前版ファイルに戻し、**キャッシュ名は前版より新しい版数**にして配信する
  （版数を戻すと、既に新版キャッシュを持つユーザーが古いキャッシュ名と衝突して混乱する）。
  例: v20で問題→前版の中身を v21 として配信。
- セーブ形式を変えた版を出した後のロールバックは、旧版が新形式セーブを読めるか確認すること。
  読めない場合はセーブが初期化される恐れがあるため、形式変更は移行実装とセットで行う。
- service worker自体が壊れた場合の最終手段として、自己解除する `sw.js`
  （`self.registration.unregister()` と全キャッシュ削除）を配信する方法があるが、
  オフライン対応も消えるため所有者判断で行う。
