import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError, limitRequests, readWeetJson, withWeetUser } from "@/lib/weetServer";
import { REUNION_INVITE } from "@/lib/weetProtocol";

export const POST = withWeetUser(async (request, user, admin) => {
  const { action, token } = await readWeetJson(request);

  if (action === "verify") {
    if (typeof token !== "string" || !REUNION_INVITE.test(token)) return NextResponse.json({ valid: false });
    await limitRequests(admin, "verify", user.id, 20, 60);
    const { data, error } = await admin.from("weet_invites")
      .select("token")
      .eq("token", token)
      .or(`owner_id.eq.${user.id},partner_id.eq.${user.id}`)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
    return NextResponse.json({ valid: Boolean(data) });
  }

  if (action !== "private") throw new ApiError(400, "操作が正しくありません。");
  await limitRequests(admin, "private", user.id, 8, 3600);
  const { data: profile, error: profileError } = await admin
    .from("profiles").select("is_pro,is_banned").eq("id", user.id).maybeSingle();
  if (profileError) throw profileError;
  if (!profile?.is_pro || profile.is_banned) throw new ApiError(403, "プライベートスペースの作成はPRO限定です。");

  const id = `space_${randomUUID().replace(/-/g, "")}`;
  const { error } = await admin.from("weet_invites").insert({
    token: id,
    owner_id: user.id,
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) throw error;
  return NextResponse.json({ token: id });
});
