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

1. SHIMRE 共通 Supabase で `supabase/migrations/001_weet_security.sql` を適用し、Weet の更新版を同じ作業時間帯にデプロイします。既存の `profiles`、`signal_rooms`、`signal_messages`、`reports` テーブルが必要です。共通プロフィールの所有者による読み取りは継続されます。
2. 本番環境には Supabase と Upstash Redis の接続情報、Cloudflare TURN のトークンが必要です。秘密鍵はサーバー環境変数だけに設定します。
3. 実課金を有効にする環境にはライブモードの Stripe キー、価格 ID、署名用シークレットを設定します。Webhook は `checkout.session.completed`、`checkout.session.async_payment_succeeded`、`customer.subscription.updated`、`customer.subscription.deleted` を購読します。テストイベントで SHIMRE の PRO は変更されません。決済後の戻り先を既定の `https://weet-mu.vercel.app` から変更するときは `WEET_APP_ORIGIN` を設定します。

更新前に作成したプライベートスペースと再会リンクは、新しい招待リンクを発行し直してください。通話上限はマッチ成立時に計上します。
