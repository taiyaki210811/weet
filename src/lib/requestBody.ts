export class RequestBodyTooLarge extends Error {}

export async function readBody(request: Request | Response, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(request.headers.get("content-length")) > maxBytes) {
    void request.body?.cancel().catch(() => {});
    throw new RequestBodyTooLarge();
  }

  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxBytes) {
          void reader.cancel().catch(() => {});
          throw new RequestBodyTooLarge();
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }

  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readJsonObject(request: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const body: unknown = JSON.parse(new TextDecoder().decode(await readBody(request, maxBytes)));
  if (typeof body !== "object" || !body || Array.isArray(body)) {
    throw new Error("Expected a JSON object");
  }
  return body as Record<string, unknown>;
}
