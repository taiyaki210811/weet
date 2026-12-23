export const REPORT_REASONS = [
  "暴言・誹謗中傷・ハラスメント",
  "不快・卑猥な発言や音声",
  "スパム・宣伝・荒らし行為",
  "その他規約違反",
] as const;

export const PRIVATE_INVITE = /^space_[a-f0-9]{32}$/;
export const REUNION_INVITE = /^pass_[a-f0-9]{32}$/;
export const ROOM_ID = /^room_[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateSignal(type: unknown, data: unknown) {
  if (type === "leave") return true;
  if (!isObject(data)) return false;
  if (type === "offer" || type === "answer") {
    return data.type === type && typeof data.sdp === "string" && data.sdp.length > 0 && data.sdp.length <= 30_000;
  }
  if (type !== "candidate" || typeof data.candidate !== "string") return false;
  return data.candidate.length <= 2048 &&
    /\btyp relay(?:\s|$)/i.test(data.candidate) &&
    (data.sdpMid == null || (typeof data.sdpMid === "string" && data.sdpMid.length <= 100)) &&
    (data.sdpMLineIndex == null || (Number.isInteger(data.sdpMLineIndex) && Number(data.sdpMLineIndex) >= 0 &&
      Number(data.sdpMLineIndex) <= 32)) &&
    (data.usernameFragment == null || (typeof data.usernameFragment === "string" && data.usernameFragment.length <= 256));
}
