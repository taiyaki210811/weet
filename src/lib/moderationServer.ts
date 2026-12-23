import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { readJsonObject, RequestBodyTooLarge } from "@/lib/requestBody";

const TOKEN = /^[a-f0-9]{64}$/;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const DAY = 86_400;
const SESSION_MESSAGE = "利用状態を確認できませんでした。もう一度ログインしてください。";
type GateResult = { status: "ok" | "banned" | "session_required" | "rate_limited" | "invalid"; expiresAt?: string | null };

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Moderation service configuration is missing");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function cookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-shimre-device" : "shimre-device";
}

function marker(value: unknown) {
  return typeof value === "string" && TOKEN.test(value) ? value : null;
}

function cookieMarker(request: Request) {
  const name = cookieName() + "=";
  return marker(request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(name))?.slice(name.length));
}

function hashSignal(type: string, raw: string | null) {
  if (!raw) return null;
  const key = process.env.SHIMRE_MODERATION_SECRET;
  if (!key || Buffer.byteLength(key) < 32) throw new Error("Moderation hashing configuration is missing");
  return createHmac("sha256", key).update(type).update("\0").update(raw).digest("hex");
}

function trustedIP(request: Request) {
  if (process.env.VERCEL !== "1") return null;
  const value = request.headers.get("x-vercel-forwarded-for")?.trim().toLowerCase();
  if (!value || !isIP(value)) return null;
  if (value.startsWith("::ffff:") && isIP(value.slice(7)) === 4) return value.slice(7);
  return isIP(value) === 6 ? new URL(`http://[${value}]`).hostname.slice(1, -1) : value;
}

function bearer(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._-]{1,8192})$/i)?.[1] ?? null;
}

// Only call after Supabase has verified this exact access token via getUser.
function sessionClaims(token: string) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as {
      session_id?: unknown; aal?: unknown;
    };
    return {
      sessionId: typeof payload.session_id === "string" && UUID.test(payload.session_id) ? payload.session_id : null,
      aal2: payload.aal === "aal2",
    };
  } catch {
    return { sessionId: null, aal2: false };
  }
}

function gateReply(data: GateResult, storageToken?: string) {
  const extra = storageToken ? { storageToken } : {};
  switch (data.status) {
    case "ok":
      return NextResponse.json({ ok: true, ...extra });
    case "banned":
      return NextResponse.json({
        code: "account_banned", error: "このアカウントまたはブラウザーは利用を停止されています。",
        expiresAt: data.expiresAt ?? null, ...extra,
      }, { status: 403 });
    case "session_required":
      return NextResponse.json({ code: "session_required", error: SESSION_MESSAGE }, { status: 403 });
    case "rate_limited":
      return NextResponse.json({ error: "登録の試行が集中しています。時間をおいて再度お試しください。" }, {
        status: 429, headers: { "Retry-After": "900" },
      });
    default:
      return NextResponse.json({ error: "確認内容が正しくありません。" }, { status: 400 });
  }
}

async function makeDecision(
  client: ReturnType<typeof adminClient>, purpose: string, userId: string | null,
  sessionId: string | null, deviceCookie: string | null, storage: string | null, visitor: string | null, ip: string | null,
) {
  const { data, error } = await client.rpc("shimre_moderation_gate", {
    purpose, subject: userId, session_key: sessionId,
    device_cookie: hashSignal("cookie", deviceCookie), device_storage: hashSignal("storage", storage),
    visitor: hashSignal("visitor:v1", visitor), network: hashSignal("network", ip),
  });
  if (error || !data || typeof data.status !== "string") {
    console.error("SHIMRE moderation database unavailable:", error?.code);
    throw new Error("Moderation database unavailable");
  }
  return data as GateResult;
}

function unavailable() {
  return NextResponse.json({ error: "利用状態を確認できません。時間をおいて再度お試しください。" }, { status: 503 });
}

export async function requireModeration(request: Request, verifiedToken: string, userId: string) {
  const { sessionId } = sessionClaims(verifiedToken);
  if (!sessionId) return gateReply({ status: "session_required" });
  try {
    const result = await makeDecision(adminClient(), "check", userId, sessionId, cookieMarker(request), null, null, null);
    return result.status === "ok" ? null : gateReply(result);
  } catch {
    return unavailable();
  }
}

async function bodyObject(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return null;
  return readJsonObject(request, 4096);
}

export async function moderationSession(request: Request) {
  let body: Record<string, unknown> | null;
  try {
    body = await bodyObject(request);
  } catch (error) {
    return NextResponse.json({ error: "確認データを読み取れませんでした。" }, {
      status: error instanceof RequestBodyTooLarge ? 413 : 400,
    });
  }
  const purpose = body?.purpose;
  if (!body || (purpose !== "login" && purpose !== "signup" && purpose !== "oauth" && purpose !== "session")) {
    return gateReply({ status: "invalid" });
  }

  try {
    const client = adminClient();
    let userId: string | null = null;
    let sessionId: string | null = null;
    if (purpose === "session") {
      const token = bearer(request);
      if (!token) return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) return NextResponse.json({ error: "ログイン状態を確認できませんでした。" }, { status: 401 });
      ({ sessionId } = sessionClaims(token));
      if (!sessionId) return gateReply({ status: "session_required" });
      userId = data.user.id;
    }

    const cookie = cookieMarker(request) ?? randomBytes(32).toString("hex");
    const storage = marker(body.storageToken) ?? randomBytes(32).toString("hex");
    const result = await makeDecision(client, purpose, userId, sessionId, cookie, storage, marker(body.visitorId), trustedIP(request));
    const response = gateReply(result, storage);
    if (result.status === "ok" || result.status === "banned") {
      response.cookies.set(cookieName(), cookie, {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
        path: "/", maxAge: DAY * 90,
      });
    }
    return response;
  } catch {
    return unavailable();
  }
}

export async function manageModeration(request: Request) {
  const token = bearer(request);
  if (!token) return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  try {
    const client = adminClient();
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "ログイン状態を確認できませんでした。" }, { status: 401 });
    const moderators = (process.env.SHIMRE_MODERATOR_IDS ?? "").split(",").map((id) => id.trim().toLowerCase());
    if (!moderators.includes(data.user.id) || !sessionClaims(token).aal2) {
      return NextResponse.json({ error: "二要素認証済みの管理者アカウントが必要です。" }, { status: 403 });
    }
    const guard = await requireModeration(request, token, data.user.id);
    if (guard) return guard;

    let body: Record<string, unknown> | null;
    try {
      body = await bodyObject(request);
    } catch (error) {
      return NextResponse.json({ error: "操作内容を読み取れませんでした。" }, {
        status: error instanceof RequestBodyTooLarge ? 413 : 400,
      });
    }
    const operation = request.method === "DELETE" ? "unban" : "ban";
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    const expiresAt = body?.expiresAt;
    if (!body || typeof body.userId !== "string" || !UUID.test(body.userId) ||
      (operation === "ban" && (!reason || reason.length > 500 ||
        (expiresAt != null && (typeof expiresAt !== "string" ||
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(expiresAt) ||
          !(Date.parse(expiresAt) > Date.now())))))) {
      return gateReply({ status: "invalid" });
    }
    const { data: result, error: rpcError } = await client.rpc("shimre_manage_user_ban", {
      moderator: data.user.id, subject: body.userId, operation,
      ban_reason: operation === "ban" ? reason : null, ends_at: operation === "ban" ? expiresAt ?? null : null,
    });
    if (rpcError) throw rpcError;
    if (!result || result.status !== "ok") return gateReply({ status: "invalid" });
    return NextResponse.json(result);
  } catch {
    return unavailable();
  }
}
