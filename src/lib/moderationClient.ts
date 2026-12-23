"use client";

export type BanNotice = { expiresAt: string | null };
export const BAN_EVENT = "shimre:account-banned";
const STORAGE_KEY = "shimre-device-v1";
const TOKEN = /^[a-f0-9]{64}$/;

export class ModerationDeniedError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string) {
    super(message);
  }
}

function storedMarker() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value && TOKEN.test(value) ? value : null;
  } catch {
    return null;
  }
}

function saveMarker(value: unknown) {
  if (typeof value !== "string" || !TOKEN.test(value)) return;
  try { window.localStorage.setItem(STORAGE_KEY, value); } catch {
    // The HttpOnly marker still works when local storage is unavailable.
  }
}

let fingerprint: Promise<string | null> | undefined;
function getVisitorId() {
  fingerprint ??= (async () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 240;
      canvas.height = 60;
      const context = canvas.getContext("2d");
      if (!context || !window.crypto.subtle || !navigator.userAgent || !screen.width || !screen.height) return null;
      context.font = "16px sans-serif";
      context.textBaseline = "top";
      context.fillStyle = "#4371a0";
      context.fillRect(3, 12, 130, 22);
      context.fillStyle = "#f8bd52";
      context.fillText("SHIMRE 雲 ☁ Aa 13579", 7, 8);
      context.font = "18px serif";
      context.fillText("Web ɸ Ω ☀", 75, 30);
      const signals = JSON.stringify([
        "shimre-v1", navigator.userAgent, navigator.language, navigator.hardwareConcurrency ?? 0,
        screen.colorDepth, Math.min(screen.width, screen.height), Math.max(screen.width, screen.height),
        Intl.DateTimeFormat().resolvedOptions().timeZone, canvas.toDataURL(),
      ]);
      const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(signals));
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    } catch {
      return null;
    }
  })();
  return fingerprint;
}

type ModerationReply = { code?: string; error?: string; expiresAt?: string | null; storageToken?: string };
function notifyBan(reply: ModerationReply) {
  window.dispatchEvent(new CustomEvent<BanNotice>(BAN_EVENT, { detail: { expiresAt: reply.expiresAt ?? null } }));
}

async function verify(purpose: "login" | "signup" | "oauth" | "session", token?: string) {
  const visitorId = await getVisitorId();
  const response = await fetch("/api/moderation/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ purpose, visitorId, storageToken: storedMarker() }),
    cache: "no-store",
  });
  const reply = await response.json().catch(() => ({})) as ModerationReply;
  saveMarker(reply.storageToken);
  if (reply.code === "account_banned") notifyBan(reply);
  if (!response.ok) {
    throw new ModerationDeniedError(response.status, reply.error ?? "利用状態を確認できませんでした。", reply.code);
  }
}

export function preflightModeration(purpose: "login" | "signup" | "oauth") {
  return verify(purpose);
}

let pendingAdmission: { token: string; promise: Promise<void> } | undefined;
export function admitModerationSession(token: string) {
  if (pendingAdmission?.token === token) return pendingAdmission.promise;
  const promise = verify("session", token).finally(() => {
    if (pendingAdmission?.promise === promise) pendingAdmission = undefined;
  });
  pendingAdmission = { token, promise };
  return promise;
}

export async function moderatedFetch(url: `/api/${string}`, init?: RequestInit) {
  const response = await fetch(url, init);
  if (response.status !== 403) return response;
  const reply = await response.clone().json().catch(() => ({})) as ModerationReply;
  if (reply.code === "account_banned") notifyBan(reply);
  if (reply.code !== "session_required") return response;

  const token = new Headers(init?.headers).get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return response;
  await admitModerationSession(token);
  const retry = await fetch(url, init);
  if (retry.status === 403) {
    const renewed = await retry.clone().json().catch(() => ({})) as ModerationReply;
    if (renewed.code === "account_banned") notifyBan(renewed);
  }
  return retry;
}
