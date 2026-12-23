import { NextResponse } from "next/server";
import { ApiError, limitRequests, readWeetJson, withWeetUser } from "@/lib/weetServer";
import { PRIVATE_INVITE, REUNION_INVITE, REPORT_REASONS, ROOM_ID, validateSignal } from "@/lib/weetProtocol";

export const POST = withWeetUser(async (request, user, admin) => {
  const body = await readWeetJson(request, 36_000);
  const { action, roomId, type, data, privateCode, reunionToken } = body;

  if (action === "match" || action === "cancel") {
    if (action === "match" && (
      (privateCode != null && (typeof privateCode !== "string" || !PRIVATE_INVITE.test(privateCode))) ||
      (reunionToken != null && (typeof reunionToken !== "string" || !REUNION_INVITE.test(reunionToken))) ||
      (privateCode != null && reunionToken != null)
    )) throw new ApiError(400, "招待リンクが正しくありません。");

    await limitRequests(admin, "match", user.id, 75, 60);
    const { data: result, error } = await admin.rpc("weet_match", {
      actor_id: user.id,
      action,
      mood: typeof body.moodTag === "string" && body.moodTag.length <= 12 ? body.moodTag : "any",
      invite_token: action === "match" ? privateCode ?? reunionToken ?? null : null,
    });
    if (error) throw error;
    if (result.status === "limit") throw new ApiError(429, "本日の通話上限に達しました。");
    if (result.status === "forbidden") throw new ApiError(403, "このアカウントでは通話を開始できません。");
    if (result.status === "invalid_invite") throw new ApiError(403, "招待リンクの期限または参加資格を確認してください。");
    return NextResponse.json(result);
  }

  if (typeof roomId !== "string" || !ROOM_ID.test(roomId)) throw new ApiError(400, "ルームを確認できません。");

  if (action === "send") {
    if (!validateSignal(type, data)) throw new ApiError(400, "通話メッセージが正しくありません。");
  } else if (action === "agree") {
    if (typeof data !== "boolean") throw new ApiError(400, "再会への同意を確認できません。");
  } else if (action === "report") {
    if (!REPORT_REASONS.some((reason) => reason === data)) throw new ApiError(400, "通報理由を確認できません。");
  } else if (action !== "poll") {
    throw new ApiError(400, "操作が正しくありません。");
  }

  await limitRequests(admin, "room", user.id, 150, 60);
  const { data: result, error } = await admin.rpc("weet_room_action", {
    actor_id: user.id,
    room_id: roomId,
    action,
    message_type: action === "send" ? type : null,
    payload: action === "poll" || type === "leave" ? null : data ?? null,
  });
  if (error) throw error;
  if (result.status === "forbidden") throw new ApiError(403, "この操作は許可されていません。");
  if (result.status === "invalid_message") throw new ApiError(409, "通話メッセージを受け付けられません。");
  if (action === "report" && result.status !== "reported") throw new ApiError(404, "通報できる通話が見つかりません。");
  return NextResponse.json(result);
});
