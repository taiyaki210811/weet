"use client";

import React, { useState } from "react";
import { ShieldAlert, Loader2 } from "lucide-react";
import { Modal, PillButton } from "@/components/cloud-ui";

import { weetFetch } from "@/lib/supabase";
import { REPORT_REASONS } from "@/lib/weetProtocol";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  roomId: string | null;
  onReported: () => void;
};

export function ReportModal({ isOpen, onClose, roomId, onReported }: Props) {
  const [selectedReason, setSelectedReason] = useState<string>(REPORT_REASONS[0]);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");

  const handleSubmit = async () => {
    setError("");
    setSubmitting(true);
    try {
      const response = await weetFetch("/api/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report",
          roomId,
          data: selectedReason,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "通報できませんでした。");
      onReported();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "通報できませんでした。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose} ariaLabel="相手を通報・ブロック" className="!max-w-[420px]">
      <div className="flex items-center gap-2 text-[#a54f69] font-extrabold text-base mb-1.5">
        <ShieldAlert className="w-5 h-5" />
        <span>相手を通報・ブロック</span>
      </div>
      <p className="text-xs mb-4 leading-relaxed" style={{ color: "var(--cloud-muted)" }}>
        通報すると通話を即座に終了し、今後この相手と2度とマッチングしなくなります。
      </p>

      <div className="space-y-2 mb-5">
        {REPORT_REASONS.map((r) => {
          const active = selectedReason === r;
          return (
            <label
              key={r}
              className={`flex items-center gap-2.5 p-3 rounded-[16px] border text-xs font-bold cursor-pointer transition ${
                active
                  ? "border-[#f4d0d9] text-[#a54f69]"
                  : "border-white/90 hover:bg-white/80"
              }`}
              style={{
                background: active ? "rgba(255, 236, 241, 0.85)" : "rgba(255, 255, 255, 0.65)",
                boxShadow: active
                  ? "inset 2px 2px 5px rgba(165, 79, 105, 0.08)"
                  : "3px 4px 10px rgba(143, 132, 164, 0.08), -2px -2px 6px rgba(255, 255, 255, 0.85)",
              }}
            >
              <input
                type="radio"
                name="reportReason"
                checked={active}
                onChange={() => setSelectedReason(r)}
                className="accent-[#d66688]"
              />
              <span>{r}</span>
            </label>
          );
        })}
      </div>

      {error && <p className="message message-error" role="alert">{error}</p>}

      <PillButton
        type="button"
        tone="pink"
        onClick={handleSubmit}
        disabled={submitting || !roomId}
        className="w-full !min-h-[48px] text-sm flex items-center justify-center gap-2 text-[#a54f69]"
      >
        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>通報して通話を終了する</span>
      </PillButton>
    </Modal>
  );
}
