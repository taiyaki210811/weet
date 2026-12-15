"use client";

import React, { useState } from "react";
import { Mic2, Sparkles, Lock, Shuffle, Layers } from "lucide-react";
import { VOICE_PRESETS, VoicePreset } from "@/lib/voiceChanger";
import { TOPIC_DECKS, TopicDeckId } from "@/types/topics";
import { GlassCard, PillButton } from "@/components/cloud-ui";

export type SyncedTopic = {
  deckTitle: string;
  emoji: string;
  question: string;
  sender: "you" | "partner";
};

type Props = {
  isPro: boolean;
  voicePreset: VoicePreset;
  onSelectVoice: (preset: VoicePreset) => void;
  isConnected: boolean;
  activeTopic: SyncedTopic | null;
  onDrawTopic: (deckTitle: string, emoji: string, question: string) => void;
  onOpenProModal: (reason: string) => void;
};

export function ProFeaturesBar({
  isPro,
  voicePreset,
  onSelectVoice,
  isConnected,
  activeTopic,
  onDrawTopic,
  onOpenProModal,
}: Props) {
  const [selectedDeckId, setSelectedDeckId] = useState<TopicDeckId>("casual");

  const handleVoiceClick = (preset: VoicePreset, requiresPro: boolean) => {
    if (requiresPro && !isPro) {
      onOpenProModal("リアルタイム・ボイスチェンジャーはPRO限定機能です！");
      return;
    }
    onSelectVoice(preset);
  };

  const handleDeckSelect = (deckId: TopicDeckId, requiresPro: boolean) => {
    if (requiresPro && !isPro) {
      onOpenProModal("「恋愛」「深夜のぶっちゃけ」「エンタメ」デッキはPRO限定です！");
      return;
    }
    setSelectedDeckId(deckId);
  };

  const handleDrawCard = () => {
    const deck = TOPIC_DECKS.find((d) => d.id === selectedDeckId) || TOPIC_DECKS[0];
    const randomQ = deck.cards[Math.floor(Math.random() * deck.cards.length)];
    onDrawTopic(deck.title, deck.emoji, randomQ);
  };

  return (
    <div className="w-full space-y-3">
      {/* ボイスチェンジャー選択バー */}
      <GlassCard className="!py-3.5 !px-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-extrabold px-1" style={{ color: "var(--cloud-ink)" }}>
          <Mic2 className="w-4 h-4 text-[#8d78ad]" />
          <span>ボイスチェンジャー</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {VOICE_PRESETS.map((v) => {
            const active = voicePreset === v.id;
            const locked = v.isPro && !isPro;
            return (
              <PillButton
                key={v.id}
                type="button"
                tone={active ? "lilac" : "plain"}
                onClick={() => handleVoiceClick(v.id, v.isPro)}
                className={`!min-h-[36px] !px-3.5 text-xs flex items-center gap-1.5 ${
                  active ? "is-active" : ""
                } ${locked ? "is-locked" : ""}`}
              >
                <span>{v.emoji}</span>
                <span>{v.label}</span>
                {locked && <Lock className="w-3 h-3 text-amber-500 ml-0.5" />}
              </PillButton>
            );
          })}
        </div>
      </GlassCard>

      {/* 通話中限定：同期お題カードデッキ */}
      {isConnected && (
        <GlassCard className="!p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: "var(--cloud-ink)" }}>
              <Layers className="w-4 h-4 text-[#b36b84]" />
              <span>トークお題カード（相手の画面にも同期）</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {TOPIC_DECKS.map((deck) => {
                const active = selectedDeckId === deck.id;
                const locked = deck.isPro && !isPro;
                return (
                  <PillButton
                    key={deck.id}
                    type="button"
                    tone={active ? "pink" : "plain"}
                    onClick={() => handleDeckSelect(deck.id, deck.isPro)}
                    className={`!min-h-[32px] !px-3 text-[11px] flex items-center gap-1 ${
                      active ? "is-active" : ""
                    } ${locked ? "is-locked" : ""}`}
                  >
                    <span>{deck.emoji}</span>
                    <span>{deck.title}</span>
                    {locked && <Lock className="w-3 h-3 text-amber-500" />}
                  </PillButton>
                );
              })}

              <PillButton
                type="button"
                tone="mint"
                onClick={handleDrawCard}
                className="ml-1 !min-h-[34px] !px-3.5 text-xs flex items-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#3f765f]" />
                <span>お題を引く</span>
              </PillButton>
            </div>
          </div>

          {activeTopic ? (
            <div
              className="p-3.5 rounded-[20px] border border-white/95 flex items-center justify-between gap-3"
              style={{
                background: "linear-gradient(120deg, rgba(248, 220, 233, 0.55), rgba(255, 255, 255, 0.8), rgba(232, 225, 251, 0.55))",
                boxShadow: "inset 1px 1px 2px rgba(255, 255, 255, 0.9)",
              }}
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold mb-1" style={{ color: "var(--cloud-eyebrow)" }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {activeTopic.emoji} {activeTopic.deckTitle}（
                    {activeTopic.sender === "you" ? "あなたが引いたお題" : "相手が引いたお題"}）
                  </span>
                </div>
                <p className="text-sm font-extrabold" style={{ color: "var(--cloud-ink)" }}>
                  {activeTopic.question}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-center py-1" style={{ color: "var(--cloud-muted)" }}>
              話題に迷ったら「お題を引く」を押すと2人の画面に同時にカードが出ます！
            </p>
          )}
        </GlassCard>
      )}
    </div>
  );
}
