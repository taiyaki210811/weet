"use client";

import { useState } from "react";
import { uiSounds } from "../../lib/uiSounds";

type Props = {
  primaryLabel: string;
  primaryIcon?: string;
  onPrimaryClick: () => void;
  searchLabel?: string;
  searchPlaceholder?: string;
  onSearchChange?: (term: string) => void;
};

export function FloatingDock({
  primaryLabel,
  primaryIcon = "☁",
  onPrimaryClick,
  searchLabel = "検索する",
  searchPlaceholder = "検索...",
  onSearchChange,
}: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  return (
    <div className={`floating-dock-wrap${searchOpen ? " search-open" : ""}`}>
      {searchOpen && (
        <label className="dock-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            autoFocus
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              onSearchChange?.(event.target.value);
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
          <button
            type="button"
            aria-label="検索を閉じる"
            onClick={() => {
              setSearchTerm("");
              onSearchChange?.("");
              setSearchOpen(false);
            }}
          >
            ×
          </button>
        </label>
      )}
      <nav className="floating-dock" aria-label="メインメニュー">
        <button
          type="button"
          className="dock-button"
          onClick={() => {
            uiSounds.playPop();
            onPrimaryClick();
          }}
        >
          <span className="cloud-btn-inner">
            <span aria-hidden="true">{primaryIcon}</span>
            {primaryLabel}
          </span>
        </button>
        <button
          type="button"
          className={`dock-button dock-search-button${searchOpen ? " active" : ""}`}
          onClick={() => {
            uiSounds.playPop();
            if (searchOpen) {
              setSearchTerm("");
              onSearchChange?.("");
            }
            setSearchOpen((open) => !open);
          }}
        >
          <span className="cloud-btn-inner">
            <span aria-hidden="true">⌕</span>
            {searchOpen ? "検索中" : searchLabel}
          </span>
        </button>
      </nav>
    </div>
  );
}
