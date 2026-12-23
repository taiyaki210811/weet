"use client";

import type { BanNotice } from "@/lib/moderationClient";

export function ModerationBlocked({ notice, onSignOut }: { notice: BanNotice; onSignOut?: () => void }) {
  const end = notice.expiresAt ? new Date(notice.expiresAt) : null;
  return (
    <main className="auth-shell">
      <section className="glass-panel auth-card">
        <h1>アカウントの利用を停止しています</h1>
        <p role="alert">このアカウントまたはブラウザーでは、現在サービスを利用できません。</p>
        {end && Number.isFinite(end.getTime()) && (
          <p>停止期限 {end.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}（日本時間）</p>
        )}
        <p>心当たりがない場合や停止について確認したい場合は、運営にお問い合わせください。</p>
        <button className="soft-button" type="button" onClick={() => window.location.reload()}>利用状態を再確認</button>
        {onSignOut && <button className="soft-button" type="button" onClick={onSignOut}>ログアウト</button>}
      </section>
    </main>
  );
}
