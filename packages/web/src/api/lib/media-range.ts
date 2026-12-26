import { GetObjectCommand } from "@aws-sdk/client-s3";
import { MEDIA_BUCKET, mediaClient } from "./media-storage";

/**
 * Un son ou une vidéo du stockage, avec les plages demandées par le lecteur.
 *
 * Sans « Accept-Ranges », le navigateur ne peut pas avancer dans le fichier :
 * il repart au début (vu le 26 déc. 2026 sur la première vidéo conte), et
 * Safari peut refuser de jouer.
 */
export async function openMedia(asked: string | undefined, key: string, type: "audio/mpeg" | "video/mp4"): Promise<Response> {
  const range = asked && /^bytes=\d*-\d*$/.test(asked) && asked !== "bytes=-" ? asked : undefined;
  try {
    const obj = await mediaClient.send(new GetObjectCommand({ Bucket: MEDIA_BUCKET, Key: key, ...(range ? { Range: range } : {}) }));
    if (!obj.Body) return Response.json({ error: "not found" }, { status: 404 });
    return new Response(obj.Body.transformToWebStream(), {
      status: range && obj.ContentRange ? 206 : 200,
      headers: {
        "Content-Type": type,
        "Accept-Ranges": "bytes",
        ...(obj.ContentLength ? { "Content-Length": String(obj.ContentLength) } : {}),
        ...(range && obj.ContentRange ? { "Content-Range": obj.ContentRange } : {}),
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    // Une plage hors du fichier : le stockage répond 416, on le relaie.
    if ((err as { name?: string }).name === "InvalidRange") return new Response(null, { status: 416 });
    return Response.json({ error: "not found" }, { status: 404 });
  }
}
