"use client";

import React, { useState } from "react";
import { Users, Lock, Copy, Check, Sparkles, Compass, X } from "lucide-react";
import { GlassCard, PillButton, SoftButton } from "@/components/cloud-ui";

export const MOOD_TAGS = [
  { id: "any", label: "おまかせ（全員）", emoji: "🎲", isPro: false },
  { id: "chill", label: "まったり雑談", emoji: "☕", isPro: true },
  { id: "midnight", label: "寝落ち・深夜", emoji: "🌙", isPro: true },
  { id: "hobby", label: "ゲーム・趣味", emoji: "🎮", isPro: true },
] as const;

type Props = {
  isPro: boolean;
  isIdle: boolean;
  moodTag: string;
  onSelectMoodTag: (tag: string) => void;
  privateSpaceCode: string | null;
  onCreatePrivateSpace: () => void;
  onExitPrivateSpace: () => void;
  onOpenProModal: (reason: string) => void;
};

export function MatchingModeBar({
  isPro,
  isIdle,
  moodTag,
  onSelectMoodTag,
  privateSpaceCode,
  onCreatePrivateSpace,
  onExitPrivateSpace,
  onOpenProModal,
}: Props) {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== "undefined" && privateSpaceCode
      ? `${window.location.origin}/?space=${privateSpaceCode}`
      : "";

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleTagClick = (id: string, requiresPro: boolean) => {
    if (requiresPro && !isPro) {
      onOpenProModal("気分タグ絞り込み＆優先マッチングはPRO会員限定です！");
      return;
    }
    onSelectMoodTag(id);
  };

  const handlePrivateClick = () => {
    if (!isPro) {
      onOpenProModal("友達専用「プライベートスペース」の作成はPRO会員限定です！");
      return;
    }
    onCreatePrivateSpace();
  };

  if (privateSpaceCode) {
    return (
      <GlassCard className="w-full p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: "var(--cloud-ink)" }}>
            <Users className="w-4 h-4 text-[#7c6aa2]" />
            友達専用プライベートスペース（コード: {privateSpaceCode}）
          </span>
          {isIdle && (
            <SoftButton
              type="button"
              variant="text"
              onClick={onExitPrivateSpace}
              className="!py-1.5 !px-3"
            >
              <X className="w-3.5 h-3.5" />
              ランダム通話に戻る
            </SoftButton>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="cloud-input font-mono text-xs !min-h-[42px]"
          />
          <PillButton
            type="button"
            tone="mint"
            onClick={handleCopy}
            className="flex items-center gap-1.5 whitespace-nowrap !min-h-[42px] text-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "コピー済" : "招待リンク"}
          </PillButton>
        </div>
      </GlassCard>
    );
  }

  if (!isIdle) return null;

  return (
    <GlassCard className="w-full !py-3.5 !px-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-extrabold flex items-center gap-1.5 px-1" style={{ color: "var(--cloud-ink)" }}>
          <Compass className="w-4 h-4 text-[#8d78ad]" />
          気分タグ:
        </span>
        {MOOD_TAGS.map((tag) => {
          const active = moodTag === tag.id;
          const locked = tag.isPro && !isPro;
          return (
            <PillButton
              key={tag.id}
              type="button"
              tone={active ? "lilac" : "plain"}
              onClick={() => handleTagClick(tag.id, tag.isPro)}
              className={`!min-h-[36px] !px-3.5 text-xs flex items-center gap-1.5 ${
                active ? "is-active" : ""
              } ${locked ? "is-locked" : ""}`}
            >
              <span>{tag.emoji}</span>
              <span>{tag.label}</span>
              {locked && <Lock className="w-3 h-3 text-amber-500" />}
            </PillButton>
          );
        })}
      </div>

      <PillButton
        type="button"
        tone="pink"
        onClick={handlePrivateClick}
        className="!min-h-[38px] !px-4 text-xs flex items-center gap-1.5"
      >
        <Users className="w-3.5 h-3.5 text-[#a54f69]" />
        <span>友達と話す部屋を作る</span>
        {!isPro ? (
          <Lock className="w-3 h-3 text-amber-500" />
        ) : (
          <Sparkles className="w-3 h-3 text-[#a54f69]" />
        )}
      </PillButton>
    </GlassCard>
  );
}
