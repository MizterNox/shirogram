// Read-only HTTP surface. Uploads and verification remain in Supabase Edge.
interface StoredImage {
  size: number;
  httpEtag: string;
  body?: ReadableStream<Uint8Array>;
}
interface Env {
  MEDIA_BUCKET: {
    get(key: string): Promise<StoredImage | null>;
    head(key: string): Promise<StoredImage | null>;
  };
}
const imagePath =
  /^\/images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "If-None-Match",
  "Access-Control-Expose-Headers": "ETag, Content-Length",
  "X-Content-Type-Options": "nosniff",
};
function failure(status: number, method: string) {
  return new Response(
    method === "HEAD"
      ? null
      : status === 404
        ? "Imagen no encontrada"
        : status === 405
          ? "Método no permitido"
          : "Servicio de imágenes no disponible",
    {
      status,
      headers: {
        ...cors,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        ...(status === 405 ? { Allow: "GET, HEAD, OPTIONS" } : {}),
      },
    },
  );
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (!imagePath.test(path)) return failure(404, request.method);
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: { ...cors, "Cache-Control": "no-store" },
      });
    if (!["GET", "HEAD"].includes(request.method))
      return failure(405, request.method);
    if (!env?.MEDIA_BUCKET) return failure(503, request.method);
    try {
      const key = path.slice(1);
      const object =
        request.method === "HEAD"
          ? await env.MEDIA_BUCKET.head(key)
          : await env.MEDIA_BUCKET.get(key);
      if (!object) return failure(404, request.method);
      const headers = new Headers({
        ...cors,
        "Content-Type": "image/jpeg",
        ETag: object.httpEtag,
        "Cache-Control": "public, max-age=300",
        "Content-Length": String(object.size),
      });
      const matches = request.headers
        .get("If-None-Match")
        ?.split(",")
        .some(
          (value) =>
            value.trim() === "*" ||
            value.trim().replace(/^W\//, "") === object.httpEtag,
        );
      if (matches) {
        if (object.body) await object.body.cancel();
        headers.delete("Content-Length");
        return new Response(null, { status: 304, headers });
      }
      if (request.method === "GET" && !object.body)
        return failure(503, request.method);
      return new Response(request.method === "HEAD" ? null : object.body, {
        status: 200,
        headers,
      });
    } catch {
      // Never echo bucket internals, signed URLs, request headers or exceptions.
      return failure(503, request.method);
    }
  },
};
