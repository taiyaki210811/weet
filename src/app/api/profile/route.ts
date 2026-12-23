import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireModeration } from "@/lib/moderationServer";
import { readBody, readJsonObject, RequestBodyTooLarge } from "@/lib/requestBody";
import { hasImageSignature } from "@/lib/validateMedia";
import { createSupabaseAdmin, readBearerToken } from "@/lib/weetServer";

const AVATAR_BUCKET = "shimre-avatars";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CHANGES_PER_WEEK = 2;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

type ProfileLimits = {
  nickname_changes?: unknown;
  avatar_changes?: unknown;
};

function pruneRecentTimestamps(raw: unknown, nowMs: number): string[] {
  if (!Array.isArray(raw)) return [];
  const cutoff = nowMs - WEEK_MS;
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => ({ item, ms: Date.parse(item) }))
    .filter(({ ms }) => Number.isFinite(ms) && ms > cutoff)
    .sort((a, b) => a.ms - b.ms)
    .map(({ item }) => item);
}

function getNextAvailableIso(timestamps: string[]): string | null {
  if (timestamps.length < MAX_CHANGES_PER_WEEK) return null;
  const oldestMs = Date.parse(timestamps[0]);
  if (!Number.isFinite(oldestMs)) return null;
  return new Date(oldestMs + WEEK_MS).toISOString();
}

function formatJstDateTime(iso: string | null): string {
  if (!iso) return "1週間後";
  return new Date(iso).toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildProfileResponse(
  userMetadata: Record<string, unknown>,
  appMetadata: Record<string, unknown>,
  email: string | undefined,
  nowMs: number
) {
  const limits = (appMetadata.shimre_profile_limits ?? {}) as ProfileLimits;
  const nicknameChanges = pruneRecentTimestamps(limits.nickname_changes, nowMs);
  const avatarChanges = pruneRecentTimestamps(limits.avatar_changes, nowMs);

  const rawName = userMetadata.full_name;
  const nickname =
    typeof rawName === "string" && rawName.trim() ? rawName.trim() : "";

  const rawAvatar = userMetadata.avatar_url ?? userMetadata.picture;
  const avatarUrl =
    typeof rawAvatar === "string" && rawAvatar.trim() ? rawAvatar.trim() : null;

  return {
    nickname,
    email: email ?? "",
    avatarUrl,
    nicknameChangesRemaining: Math.max(0, MAX_CHANGES_PER_WEEK - nicknameChanges.length),
    nicknameNextAvailableAt: getNextAvailableIso(nicknameChanges),
    avatarChangesRemaining: Math.max(0, MAX_CHANGES_PER_WEEK - avatarChanges.length),
    avatarNextAvailableAt: getNextAvailableIso(avatarChanges),
  };
}

async function ensureAvatarBucket(supabaseAdmin: ReturnType<typeof createSupabaseAdmin>) {
  const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
  if (listError) {
    throw new Error(`ストレージバケットを確認できませんでした: ${listError.message}`);
  }
  const exists = buckets?.some((bucket) => bucket.id === AVATAR_BUCKET || bucket.name === AVATAR_BUCKET);
  if (exists) return;

  const { error: createError } = await supabaseAdmin.storage.createBucket(AVATAR_BUCKET, {
    public: true,
    fileSizeLimit: MAX_AVATAR_BYTES,
    allowedMimeTypes: Object.keys(ALLOWED_MIME_EXT),
  });
  if (createError && !createError.message.toLowerCase().includes("already exists")) {
    throw new Error(`アバター用バケットを作成できませんでした: ${createError.message}`);
  }
}

export async function GET(request: Request) {
  const token = readBearerToken(request);
  if (!token) {
    return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  }

  try {
    const supabaseAdmin = createSupabaseAdmin();
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "ログイン状態を確認できませんでした。" }, { status: 401 });
    }
    const blocked = await requireModeration(request, token, authData.user.id);
    if (blocked) return blocked;

    const { data: adminUser, error: adminError } = await supabaseAdmin.auth.admin.getUserById(
      authData.user.id
    );
    if (adminError || !adminUser.user) {
      return NextResponse.json({ error: "プロフィールを取得できませんでした。" }, { status: 500 });
    }

    const nowMs = Date.now();
    return NextResponse.json(
      buildProfileResponse(
        adminUser.user.user_metadata ?? {},
        adminUser.user.app_metadata ?? {},
        adminUser.user.email,
        nowMs
      )
    );
  } catch (error: unknown) {
    console.error("WEET GET /api/profile failed:", error);
    return NextResponse.json(
      { error: "プロフィールを取得できませんでした。" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const token = readBearerToken(request);
  if (!token) {
    return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  }

  try {
    const supabaseAdmin = createSupabaseAdmin();
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "ログイン状態を確認できませんでした。" }, { status: 401 });
    }
    const blocked = await requireModeration(request, token, authData.user.id);
    if (blocked) return blocked;

    const { data: adminUser, error: adminError } = await supabaseAdmin.auth.admin.getUserById(
      authData.user.id
    );
    if (adminError || !adminUser.user) {
      return NextResponse.json({ error: "ユーザー情報を取得できませんでした。" }, { status: 500 });
    }

    const user = adminUser.user;
    const userMetadata = { ...(user.user_metadata ?? {}) };
    const appMetadata = user.app_metadata ?? {};
    const userMetadataChanges: Record<string, string> = {};
    const limits = { ...((appMetadata.shimre_profile_limits ?? {}) as ProfileLimits) };
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    let nicknameChanges = pruneRecentTimestamps(limits.nickname_changes, nowMs);
    let avatarChanges = pruneRecentTimestamps(limits.avatar_changes, nowMs);

    let nextNicknameInput: string | null = null;
    let avatarFile: File | null = null;

    const contentType = request.headers.get("content-type") ?? "";
    try {
      if (contentType.toLowerCase().startsWith("multipart/form-data;")) {
        const bytes = await readBody(request, MAX_AVATAR_BYTES + 16_000);
        const formData = await new Response(bytes, {
          headers: { "Content-Type": contentType },
        }).formData();
        const rawNickname = formData.get("nickname");
        if (typeof rawNickname === "string") nextNicknameInput = rawNickname;
        const rawFile = formData.get("avatar");
        if (rawFile instanceof File && rawFile.size > 0) avatarFile = rawFile;
      } else {
        const body = await readJsonObject(request, 16_000);
        if (typeof body.nickname === "string") nextNicknameInput = body.nickname;
      }
    } catch (error) {
      if (error instanceof RequestBodyTooLarge) {
        return NextResponse.json({ error: "プロフィール変更データが大きすぎます。" }, { status: 413 });
      }
      return NextResponse.json({ error: "変更内容を読み取れませんでした。" }, { status: 400 });
    }

    if (nextNicknameInput === null && !avatarFile) {
      return NextResponse.json({ error: "変更する内容を指定してください。" }, { status: 400 });
    }

    // 1. ニックネームの検証と回数制限
    if (nextNicknameInput !== null) {
      const trimmed = nextNicknameInput.trim();
      const charCount = Array.from(trimmed).length;
      if (charCount < 2 || charCount > 20) {
        return NextResponse.json(
          { error: "ニックネームは空白を除いて2〜20文字で入力してください。" },
          { status: 400 }
        );
      }

      const currentNickname =
        typeof userMetadata.full_name === "string" ? userMetadata.full_name.trim() : "";

      if (trimmed !== currentNickname) {
        // 初回登録（未設定）は回数消費しない。2回目以降の変更のみ1週間2回まで
        if (currentNickname.length > 0) {
          if (nicknameChanges.length >= MAX_CHANGES_PER_WEEK) {
            const nextAt = getNextAvailableIso(nicknameChanges);
            return NextResponse.json(
              {
                error: `ニックネームの変更は1週間に2回までです。次回は ${formatJstDateTime(nextAt)} 以降に変更できます。`,
              },
              { status: 429 }
            );
          }
          nicknameChanges = [...nicknameChanges, nowIso];
        }
        userMetadataChanges.full_name = trimmed;
      }
    }

    let uploadedPath: string | null = null;
    let previousOwnedPath: string | null = null;

    // 2. プロフィール画像の検証・アップロード・回数制限
    if (avatarFile) {
      const ext = Object.hasOwn(ALLOWED_MIME_EXT, avatarFile.type) ? ALLOWED_MIME_EXT[avatarFile.type] : null;
      if (!ext) {
        return NextResponse.json(
          { error: "プロフィール画像は JPG / PNG / WebP / GIF 形式のみ対応しています。" },
          { status: 400 }
        );
      }
      if (avatarFile.size > MAX_AVATAR_BYTES) {
        return NextResponse.json(
          { error: "プロフィール画像は 5MB 以内のファイルを選択してください。" },
          { status: 400 }
        );
      }

      const currentAvatarUrl =
        typeof userMetadata.avatar_url === "string" && userMetadata.avatar_url.trim()
          ? userMetadata.avatar_url.trim()
          : typeof userMetadata.picture === "string" && userMetadata.picture.trim()
            ? userMetadata.picture.trim()
            : "";

      if (currentAvatarUrl.length > 0) {
        if (avatarChanges.length >= MAX_CHANGES_PER_WEEK) {
          const nextAt = getNextAvailableIso(avatarChanges);
          return NextResponse.json(
            {
              error: `プロフィール画像の変更は1週間に2回までです。次回は ${formatJstDateTime(nextAt)} 以降に変更できます。`,
            },
            { status: 429 }
          );
        }
        avatarChanges = [...avatarChanges, nowIso];
      }

      const bytes = new Uint8Array(await avatarFile.arrayBuffer());
      if (!hasImageSignature(bytes, avatarFile.type)) {
        return NextResponse.json({ error: "プロフィール画像の形式を確認できませんでした。" }, { status: 400 });
      }

      await ensureAvatarBucket(supabaseAdmin);

      const filePath = `${user.id}/avatar-${randomUUID()}.${ext}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from(AVATAR_BUCKET)
        .upload(filePath, bytes, { contentType: avatarFile.type, upsert: false });

      if (uploadError) {
        console.error("WEET avatar upload failed:", uploadError.message);
        return NextResponse.json({ error: "画像をアップロードできませんでした。" }, { status: 500 });
      }
      uploadedPath = filePath;

      // Legacy paths came from user metadata. Only consider this user's avatar files.
      const oldPath = userMetadata.shimre_avatar_path;
      if (typeof oldPath === "string" && oldPath.startsWith(`${user.id}/`) &&
          /^avatar-(?:[0-9]+|[a-f0-9-]{36})\.(?:jpg|png|webp|gif)$/.test(oldPath.slice(user.id.length + 1))) {
        previousOwnedPath = oldPath;
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from(AVATAR_BUCKET)
        .getPublicUrl(filePath);

      userMetadataChanges.avatar_url = publicUrlData.publicUrl;
      userMetadataChanges.shimre_avatar_path = filePath;
    }

    const { data: updatedData, error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      {
        user_metadata: userMetadataChanges,
        app_metadata: {
          shimre_profile_limits: {
            nickname_changes: nicknameChanges,
            avatar_changes: avatarChanges,
          },
        },
      }
    );

    if (updateError || !updatedData.user) {
      console.error("WEET profile update failed:", updateError?.message);
      return NextResponse.json({ error: "プロフィールを保存できませんでした。" }, { status: 500 });
    }
    if (uploadedPath && previousOwnedPath && previousOwnedPath !== uploadedPath) {
      const { error: cleanupError } = await supabaseAdmin.storage.from(AVATAR_BUCKET).remove([previousOwnedPath]);
      if (cleanupError) console.error("WEET previous avatar cleanup failed:", cleanupError.message);
    }

    return NextResponse.json(
      buildProfileResponse(
        updatedData.user.user_metadata ?? {},
        updatedData.user.app_metadata ?? {},
        updatedData.user.email,
        nowMs
      )
    );
  } catch (error: unknown) {
    console.error("WEET PATCH /api/profile failed:", error);
    return NextResponse.json(
      { error: "プロフィールを保存できませんでした。" },
      { status: 500 }
    );
  }
}
