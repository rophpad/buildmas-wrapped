import { createHash, randomBytes } from "node:crypto";
import { UUID } from "@/lib/server/validation";

function cloudinaryConfig() {
  const raw = process.env.CLOUDINARY_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "cloudinary:") return null;
    return { cloudName: url.hostname, apiKey: decodeURIComponent(url.username), apiSecret: decodeURIComponent(url.password) };
  } catch {
    return null;
  }
}

/**
 * Signed parameters for one photo upload straight from the browser to
 * Cloudinary, inside the wrap's folder. Without Cloudinary, photos stay in the
 * wrap as data URLs.
 */
export async function POST(request: Request) {
  const config = cloudinaryConfig();
  if (!config) return Response.json({ configured: false });
  const { wrapId } = ((await request.json().catch(() => ({}))) ?? {}) as { wrapId?: string };
  if (!wrapId || !UUID.test(wrapId)) return Response.json({ error: "Wrap invalide" }, { status: 400 });
  const params = {
    allowed_formats: "jpg,png,webp",
    public_id: `wraps/${wrapId}/${randomBytes(8).toString("hex")}`,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const toSign = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const signature = createHash("sha1").update(toSign + config.apiSecret).digest("hex");
  return Response.json({
    configured: true,
    url: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    fields: { ...params, api_key: config.apiKey, signature },
  });
}
