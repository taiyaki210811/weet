"use client";

import { useState } from "react";
import { CloudMascot } from "./CloudMascot";
import { uiSounds } from "@/lib/uiSounds";

export type HeaderMenuItem = {
  key: string;
  label: string;
  icon: string;
  note?: string;
  badgeCount?: number;
  active?: boolean;
  onSelect: () => void;
};

type Props = {
  appName: string;
  logoUrl?: string;
  avatarUrl?: string | null;
  unreadCount?: number;
  menuHeading?: string;
  menuItems?: HeaderMenuItem[];
  onBrandClick?: () => void;
  onSignOut?: () => void;
};

export function AppHeader({
  appName,
  logoUrl,
  avatarUrl = null,
  unreadCount = 0,
  menuHeading = "マイメニュー",
  menuItems = [],
  onBrandClick,
  onSignOut,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="app-header">
      <button
        type="button"
        className="header-cloud"
        style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0 }}
        aria-label="ホーム"
        onClick={() => {
          uiSounds.playPop();
          onBrandClick?.();
        }}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={`${appName} ロゴ`}
            className="w-11 h-11 rounded-2xl object-cover shadow-[0_6px_20px_rgba(139,92,246,0.18)] ring-2 ring-white/90"
          />
        ) : (
          <CloudMascot size="sm" />
        )}
      </button>

      <button
        type="button"
        className="header-wordmark"
        style={{ border: 0, cursor: "pointer", padding: 0 }}
        onClick={() => {
          uiSounds.playPop();
          onBrandClick?.();
        }}
      >
        {appName}
      </button>

      <div className="profile-menu-wrap">
        <button
          type="button"
          className="avatar-button"
          aria-label="プロフィールメニュー"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => {
            uiSounds.playPop();
            setMenuOpen((open) => !open);
          }}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="avatar-image" src={avatarUrl} alt="" width={42} height={42} />
          ) : (
            <span aria-hidden="true">🙂</span>
          )}
          {unreadCount > 0 && (
            <span className="notification-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
          )}
        </button>

        {menuOpen && (
          <>
            <button
              type="button"
              className="menu-dismiss"
              aria-label="メニューを閉じる"
              onClick={() => setMenuOpen(false)}
            />
            <nav className="glass-panel profile-menu" aria-label="プロフィールメニュー" role="menu">
              <p className="menu-heading">{menuHeading}</p>
              {menuItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  style={{ width: "100%", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}
                  className={`profile-menu-item${item.active ? " current" : ""}`}
                  onClick={() => {
                    uiSounds.playPop();
                    setMenuOpen(false);
                    item.onSelect();
                  }}
                >
                  <span className="menu-item-icon" aria-hidden="true">{item.icon}</span>
                  <span>
                    <strong>{item.label}</strong>
                    {item.note && <small>{item.note}</small>}
                  </span>
                  {item.badgeCount && item.badgeCount > 0 ? (
                    <span className="menu-unread-count">{item.badgeCount}</span>
                  ) : null}
                </button>
              ))}
              {onSignOut && (
                <button
                  type="button"
                  className="profile-menu-logout"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                >
                  ログアウト
                </button>
              )}
            </nav>
          </>
        )}
      </div>
    </header>
  );
}
