"use client";

import React from "react";
import {
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Heart,
  SkipForward,
  Lock,
} from "lucide-react";
import {
  AVATAR_SPECIES,
  AVATAR_STYLES,
  AvatarSpecies,
  AvatarStyle,
  THEMES,
  ThemeColor,
} from "@/types/avatar";
import { GlassCard, PillButton, SoftButton } from "@/components/cloud-ui";

type CallState = "idle" | "searching" | "connected";

type Props = {
  isPro: boolean;
  onOpenProModal: (reason: string) => void;
  species: AvatarSpecies;
  setSpecies: (s: AvatarSpecies) => void;
  theme: ThemeColor;
  setTheme: (t: ThemeColor) => void;
  avatarStyle: AvatarStyle;
  setAvatarStyle: (st: AvatarStyle) => void;
  callState: CallState;
  isAiReady: boolean;
  remainingCalls: number | null;
  reunionValid: boolean | null;
  activeReunionToken: string | null;
  myReunionAgree: boolean;
  isMuted: boolean;
  onStartSearch: () => void;
  onToggleReunionAgree: () => void;
  onSkipToNext: () => void;
  onToggleMute: () => void;
  onEndCall: () => void;
};

export function AvatarControls({
  isPro,
  onOpenProModal,
  species,
  setSpecies,
  theme,
  setTheme,
  avatarStyle,
  setAvatarStyle,
  callState,
  isAiReady,
  remainingCalls,
  reunionValid,
  activeReunionToken,
  myReunionAgree,
  isMuted,
  onStartSearch,
  onToggleReunionAgree,
  onSkipToNext,
  onToggleMute,
  onEndCall,
}: Props) {
  const handleSelectSpecies = (sp: (typeof AVATAR_SPECIES)[number]) => {
    if (sp.isPro && !isPro) {
      onOpenProModal(`限定アバター「${sp.emoji} ${sp.label}」はPRO会員限定です！`);
      return;
    }
    setSpecies(sp.id);
  };

  const handleSelectTheme = (t: ThemeColor) => {
    if (t.isPro && !isPro) {
      onOpenProModal("虹色に輝く特別カラー「Aurora」はPRO会員限定です！");
      return;
    }
    setTheme(t);
  };

  return (
    <div className="w-full space-y-3">
      {/* キャラクター（種族）選択ピッカー */}
      <GlassCard className="!py-3 !px-4 flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs font-extrabold mr-1" style={{ color: "var(--cloud-muted)" }}>
          アバター:
        </span>
        {AVATAR_SPECIES.map((sp) => {
          const locked = Boolean(sp.isPro && !isPro);
          const active = species === sp.id;
          return (
            <PillButton
              key={sp.id}
              type="button"
              tone={active ? "lilac" : "plain"}
              onClick={() => handleSelectSpecies(sp)}
              className={`!min-h-[36px] !px-3.5 text-xs flex items-center gap-1.5 ${
                active ? "is-active" : ""
              } ${locked ? "is-locked" : ""}`}
            >
              <span>{sp.emoji}</span>
              <span>{sp.label}</span>
              {locked && <Lock className="w-3 h-3 text-amber-500 ml-0.5" />}
            </PillButton>
          );
        })}
      </GlassCard>

      {/* 下部コントロールバー */}
      <GlassCard className="!py-3.5 !px-5 flex flex-wrap items-center justify-center gap-4">
        {/* パステルカラー選択 */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold mr-0.5" style={{ color: "var(--cloud-muted)" }}>
            カラー:
          </span>
          {THEMES.map((t) => {
            const locked = Boolean(t.isPro && !isPro);
            const active = theme.name === t.name;
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => handleSelectTheme(t)}
                className={`relative w-7 h-7 rounded-full border-2 transition-transform cursor-pointer flex items-center justify-center ${
                  active ? "scale-115 border-[#5b5870]" : "border-white opacity-90 hover:opacity-100"
                }`}
                style={{
                  background: t.swatch,
                  boxShadow: "3px 4px 8px rgba(143, 132, 164, 0.16), -2px -2px 6px rgba(255, 255, 255, 0.9)",
                }}
                title={locked ? `${t.name}（PRO限定）` : t.name}
              >
                {locked && <Lock className="w-3 h-3 text-white drop-shadow" />}
              </button>
            );
          })}
        </div>

        {/* Human選択時のみ表示するワイヤー質感切替 */}
        {species === "human" && (
          <>
            <div className="h-5 w-[1px] bg-[#9891a9]/20" />
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold mr-0.5" style={{ color: "var(--cloud-muted)" }}>
                質感:
              </span>
              {AVATAR_STYLES.map((s) => (
                <PillButton
                  key={s.id}
                  type="button"
                  tone={avatarStyle === s.id ? "mint" : "plain"}
                  onClick={() => setAvatarStyle(s.id)}
                  className={`!min-h-[32px] !px-3 text-xs ${
                    avatarStyle === s.id ? "is-active" : ""
                  }`}
                >
                  {s.label}
                </PillButton>
              ))}
            </div>
          </>
        )}

        <div className="h-5 w-[1px] bg-[#9891a9]/20 hidden sm:block" />

        {callState === "idle" ? (
          <SoftButton
            type="button"
            variant="primary"
            onClick={onStartSearch}
            disabled={
              !isAiReady ||
              (remainingCalls !== null && remainingCalls <= 0) ||
              reunionValid === false
            }
            className="!w-auto !mt-0 !min-h-[48px] !px-7 text-sm"
          >
            <PhoneCall className="w-4 h-4 text-[#756293]" />
            <span>
              {reunionValid === false
                ? "無効な再会パスです"
                : activeReunionToken
                ? "再会ルームに入室する"
                : remainingCalls !== null && remainingCalls <= 0
                ? "本日の上限に達しました"
                : "通話をはじめる"}
            </span>
          </SoftButton>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {callState === "connected" && (
              <>
                <PillButton
                  type="button"
                  tone={myReunionAgree ? "pink" : "plain"}
                  onClick={onToggleReunionAgree}
                  className={`!min-h-[42px] !px-4 text-xs flex items-center gap-1.5 ${
                    myReunionAgree ? "is-active text-[#a54f69]" : ""
                  }`}
                >
                  <Heart className={`w-4 h-4 ${myReunionAgree ? "fill-[#f3a5bd] text-[#d66688]" : "text-[#d66688]"}`} />
                  <span>{myReunionAgree ? "合意まち..." : "また話したい"}</span>
                </PillButton>

                <PillButton
                  type="button"
                  tone="mint"
                  onClick={onSkipToNext}
                  disabled={remainingCalls !== null && remainingCalls <= 0}
                  className="!min-h-[42px] !px-4 text-xs flex items-center gap-1.5"
                >
                  <SkipForward className="w-4 h-4 text-[#3f765f]" />
                  <span>次へ</span>
                </PillButton>
              </>
            )}

            <SoftButton
              type="button"
              onClick={onToggleMute}
              className={`!min-h-[42px] !px-3.5 ${isMuted ? "!bg-[#fff2e2] text-[#a6672b]" : ""}`}
              title="マイクミュート"
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </SoftButton>

            <PillButton
              type="button"
              tone="pink"
              onClick={onEndCall}
              className="!min-h-[42px] !px-5 text-sm flex items-center gap-1.5 text-[#a54f69]"
            >
              <PhoneOff className="w-4 h-4" />
              <span>{callState === "searching" ? "キャンセル" : "終了"}</span>
            </PillButton>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
