import { NextResponse } from "next/server";
import { ApiError, limitRequests, readWeetJson, withWeetUser } from "@/lib/weetServer";
import { isObject, ROOM_ID } from "@/lib/weetProtocol";

export const POST = withWeetUser(async (request, user, admin) => {
  const { roomId } = await readWeetJson(request);
  if (typeof roomId !== "string" || !ROOM_ID.test(roomId)) throw new ApiError(400, "ルームを確認できません。");

  const { data, error } = await admin.rpc("weet_room_action", {
    actor_id: user.id, room_id: roomId, action: "turn", message_type: null, payload: null,
  });
  if (error) throw error;
  if (data.status !== "open") throw new ApiError(403, "通話への参加を確認できません。");
  await limitRequests(admin, "turn", user.id, 12, 300);

  const tokenId = process.env.CLOUDFLARE_TURN_TOKEN_ID;
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN;
  if (!tokenId || !apiToken) throw new Error("Missing TURN configuration");
  const response = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(tokenId)}/credentials/generate-ice-servers`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 720, customIdentifier: user.id }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!response.ok) throw new ApiError(502, "通話サーバーに接続できません。");
  const result: unknown = await response.json();
  if (!isObject(result)) throw new ApiError(502, "通話サーバーに接続できません。");
  const rawServers = Array.isArray(result.iceServers) ? result.iceServers : [result.iceServers];
  const iceServers = rawServers.flatMap((item: unknown) => {
    if (!isObject(item) || typeof item.username !== "string" || typeof item.credential !== "string") return [];
    const urls = (Array.isArray(item.urls) ? item.urls : [item.urls])
      .filter((url: unknown): url is string => typeof url === "string" && /^turns?:/i.test(url));
    return urls.length ? [{ urls, username: item.username, credential: item.credential }] : [];
  });
  if (!iceServers.length) throw new ApiError(502, "通話サーバーに接続できません。");
  return NextResponse.json({ iceServers });
});
