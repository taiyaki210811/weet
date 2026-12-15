"use client";

import React, { useState } from "react";
import { Crown, Check, Loader2, CreditCard, Settings } from "lucide-react";
import { UserProfile } from "@/types/plan";
import { Modal, SoftButton } from "@/components/cloud-ui";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  highlightReason?: string | null;
};

export function ProUpgradeModal({
  isOpen,
  onClose,
  profile,
  highlightReason,
}: Props) {
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // 本番Stripe決済ページへ遷移
  const handleStripeCheckout = async () => {
    setCheckoutLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profile.id,
          email: profile.email,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "決済画面の起動に失敗しました");
      }
      window.location.href = data.url;
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "決済エラーが発生しました");
      setCheckoutLoading(false);
    }
  };

  // PRO会員向け：Stripeの解約・支払い管理画面へ遷移
  const handleManageSubscription = async () => {
    setCheckoutLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: profile.email }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "管理画面を開けませんでした");
      }
      window.location.href = data.url;
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "エラーが発生しました");
      setCheckoutLoading(false);
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose} ariaLabel="PROメンバーシップ">
      <div className="flex flex-col items-center text-center mb-5">
        <div className="brand-mark !mb-2.5">
          <Crown className="w-6 h-6 text-[#d08e3f]" />
        </div>
        <p className="eyebrow">SHIMRE 共通 PRO</p>
        <h2 className="text-lg font-extrabold" style={{ color: "var(--cloud-ink)" }}>
          PROメンバーシップ
        </h2>
        {highlightReason ? (
          <p className="mt-2 cloud-chip cloud-chip-pink !min-h-0 !py-1.5 text-xs font-bold">
            {highlightReason}
          </p>
        ) : (
          <p className="text-xs mt-1.5" style={{ color: "var(--cloud-muted)" }}>
            もっと長く、もっと自由に匿名アバター通話を楽しもう
          </p>
        )}
      </div>

      <div
        className="space-y-2.5 p-4 rounded-[22px] border border-white/95 mb-5 text-xs"
        style={{
          background: "rgba(255, 255, 255, 0.62)",
          boxShadow: "inset 2px 2px 6px rgba(143, 132, 164, 0.08), inset -2px -2px 6px rgba(255, 255, 255, 0.9)",
        }}
      >
        <div className="flex items-center gap-2 font-bold">
          <Check className="w-4 h-4 text-amber-500 shrink-0" />
          <span>1日の通話上限が 25回 → 120回 に大幅アップ</span>
        </div>
        <div className="flex items-center gap-2 font-bold">
          <Check className="w-4 h-4 text-amber-500 shrink-0" />
          <span>1回の最大通話時間が 2分30秒 → 10分 に延長</span>
        </div>
        <div className="flex items-center gap-2 font-bold">
          <Check className="w-4 h-4 text-pink-500 shrink-0" />
          <span>「また話したい♡」＆ 再会パス発行のロック解除</span>
        </div>
        <div className="flex items-center gap-2 font-bold">
          <Check className="w-4 h-4 text-sky-500 shrink-0" />
          <span>友達と2人きりで話せる「プライベートスペース」作成</span>
        </div>
        <div className="flex items-center gap-2 font-bold">
          <Check className="w-4 h-4 text-violet-500 shrink-0" />
          <span>ボイスチェンジャー・限定アバター・全お題・優先マッチング解放</span>
        </div>
      </div>

      {errorMsg && (
        <p className="message message-error mb-3" role="alert">
          {errorMsg}
        </p>
      )}

      <div>
        {profile.is_pro ? (
          <SoftButton
            type="button"
            variant="default"
            onClick={handleManageSubscription}
            disabled={checkoutLoading}
            className="w-full !min-h-[50px] text-sm"
          >
            {checkoutLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Settings className="w-4 h-4" />
            )}
            <span>プランの確認・解約（Stripe管理画面）</span>
          </SoftButton>
        ) : (
          <SoftButton
            type="button"
            variant="primary"
            onClick={handleStripeCheckout}
            disabled={checkoutLoading}
            className="text-sm"
          >
            {checkoutLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CreditCard className="w-4 h-4 text-[#756293]" />
            )}
            <span>StripeでPROにアップグレード</span>
          </SoftButton>
        )}
      </div>
    </Modal>
  );
}
