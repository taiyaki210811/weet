This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Weet の本番更新

1. SHIMRE 共通 Supabase で `supabase/migrations/` の SQL を番号順に適用し、Weet の更新版を同じ作業時間帯にデプロイします。既存の `profiles`、`signal_rooms`、`signal_messages`、`reports` テーブルが必要です。共通プロフィールの所有者による読み取りは継続されます。
2. 本番環境には Supabase の接続情報と Cloudflare TURN のトークンが必要です。秘密鍵はサーバー環境変数だけに設定します。
3. 実課金を有効にする環境にはライブモードの Stripe キー、価格 ID、署名用シークレットを設定します。Webhook は `checkout.session.completed`、`checkout.session.async_payment_succeeded`、`customer.subscription.updated`、`customer.subscription.deleted` を購読します。テストイベントで SHIMRE の PRO は変更されません。決済後の戻り先を既定の `https://weet-mu.vercel.app` から変更するときは `WEET_APP_ORIGIN` を設定します。

更新前に作成したプライベートスペースと再会リンクは、新しい招待リンクを発行し直してください。通話上限はマッチ成立時に計上します。

## 共通アカウントの利用停止

Weet と WENOW のサーバー環境に同じ `SHIMRE_MODERATION_SECRET` を設定します。値には `openssl rand -hex 32` などで生成した専用のシークレットを使います。管理操作を許可するユーザーの UUID を、操作に使うアプリの `SHIMRE_MODERATOR_IDS` にカンマ区切りで設定します。公開環境変数には設定しません。

既存の共有 Supabase では、Weet の `002_weet_request_limits.sql` と WENOW の `004_wenow_security.sql` が適用済みであることを確認し、`003_shimre_moderation.sql` を共有データベースに一度だけ適用します。両アプリを同じ作業時間帯に更新します。先に DB を移行する場合は、その実行時だけスクリプト末尾の `commit;` の直前に `update shimre_moderation.admission_policy set require_verified_session = false where singleton;` を入れます。この互換状態でも停止済みアカウントは拒否されます。両方の公開後、SQL Editor で同じフラグを `true` に戻し、セッション確認を必須にします。通常のマイグレーションでは最初から必須です。

### 管理 API

TOTP の MFA を完了した Supabase セッション（`aal2`）が必要です。管理者の端末から Supabase SDK の `auth.mfa.listFactors()` と `auth.mfa.challengeAndVerify()` を使い、MFA 済みのアクセストークンを取得できます。管理者向け MFA 登録画面はこの変更に含まれません。

管理端末で `APP_URL`、`ACCESS_TOKEN`、`TARGET_USER` を設定します。アカウント停止には `POST /api/moderation/bans`、解除には `DELETE /api/moderation/bans` を使います。`expiresAt` は UTC の ISO 8601 形式で、永久停止は `null` です。

```sh
cookie_jar="$(mktemp)"
curl --fail-with-body --cookie-jar "$cookie_jar" \
  -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d '{"purpose":"session"}' "$APP_URL/api/moderation/session"
curl --fail-with-body --cookie "$cookie_jar" \
  -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d "{\"userId\":\"$TARGET_USER\",\"reason\":\"利用規約違反\",\"expiresAt\":null}" \
  "$APP_URL/api/moderation/bans"
# 解除
curl --fail-with-body --cookie "$cookie_jar" -X DELETE \
  -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d "{\"userId\":\"$TARGET_USER\"}" "$APP_URL/api/moderation/bans"
rm -f "$cookie_jar"
```

停止理由と操作履歴は非公開の `shimre_moderation` スキーマに記録します。元の停止を解除・失効すると、それを根拠にした連鎖停止も失効します。個別に解除したアカウントは同じ停止へ自動で再紐づけされません。ログイン前の照合では本人を特定できないため、元のブラウザー停止が続いている場合は有効なセッションでの照合が必要です。

ブラウザーごとに Cookie と LocalStorage に別々のランダム識別子を発行します。DB にはその HMAC と、最小限のブラウザー特徴をまとめた端末 ID の HMAC、Vercel が付与した IP の HMAC を保持します。端末指紋のみの照合は直近30日、IP の補強は直近7日が対象です。IP だけでアカウントを停止することはありません。端末の記録は通常90日、停止に関連する最終観測は最長180日で削除対象となり、認証リクエストを契機に日次で整理します。

メール登録と Google 認証の前にアプリ側で確認し、Supabase が発行したセッションはアプリ利用前に再確認します。アプリの外から Supabase Auth を直接利用した場合や OAuth の途中では、ブラウザー識別子が認証基盤へ渡らないため、Auth レコードの作成自体を止められない場合があります。その場合も、同じ IP から短時間に作られた未確認アカウントは初回利用時に制限され、確認済みセッションがなければ Weet の通話 API や WENOW の認証済み書き込みには進めません。Cookie と LocalStorage はアプリのドメインごとに保存されるため、別ドメイン間の判定には共通アカウントと取得できる端末シグナルを使います。
