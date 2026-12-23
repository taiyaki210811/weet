import { createClient, type User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { requireModeration } from "@/lib/moderationServer";
import { readJsonObject, RequestBodyTooLarge } from "@/lib/requestBody";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function createSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase configuration");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export type WeetAdmin = ReturnType<typeof createSupabaseAdmin>;

export function readBearerToken(request: Request) {
  const value = request.headers.get("authorization");
  return value?.match(/^Bearer ([A-Za-z0-9._-]{1,8192})$/i)?.[1] ?? null;
}

export function withWeetUser(
  action: (request: Request, user: User, admin: WeetAdmin) => Promise<Response>,
) {
  return async (request: Request) => {
    const token = readBearerToken(request);
    if (!token) return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });

    try {
      const admin = createSupabaseAdmin();
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) throw new ApiError(401, "ログイン状態を確認できませんでした。");
      const blocked = await requireModeration(request, token, data.user.id);
      if (blocked) return blocked;
      return await action(request, data.user, admin);
    } catch (error) {
      if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
      if (error instanceof RequestBodyTooLarge) {
        return NextResponse.json({ error: "リクエストが大きすぎます。" }, { status: 413 });
      }
      console.error("Weet API failed:", new URL(request.url).pathname, error instanceof Error ? error.name : "upstream error");
      return NextResponse.json({ error: "処理に失敗しました。時間をおいて再度お試しください。" }, { status: 500 });
    }
  };
}

export async function readWeetJson(request: Request, bytes = 4096) {
  try {
    return await readJsonObject(request, bytes);
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) throw error;
    throw new ApiError(400, "リクエスト形式が正しくありません。");
  }
}

export async function limitRequests(admin: WeetAdmin, bucket: string, userId: string, count: number, period: number) {
  const { data: allowed, error } = await admin.rpc("weet_allow_request", {
    actor_id: userId, throttle_bucket: bucket, max_requests: count, window_seconds: period,
  });
  if (error) throw error;
  if (allowed !== true) throw new ApiError(429, "リクエストが多すぎます。少し待ってからお試しください。");
}
