import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Development only: the demo lab (src/app/demo-lab) posts the slides it renders
 * here, and they are written to marketing/demos/.
 */
const ROOT = path.join(process.cwd(), "marketing", "demos");
/** `?root=content` writes to content/ (social media posts) instead. */
const CONTENT = path.join(process.cwd(), "content");

/** A saved wrap, to make its video from exactly what its slides show. */
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const target = new URL(request.url).searchParams.get("path") ?? "";
  if (!/^[a-z0-9][a-z0-9_\-]*\/wrap\.json$/.test(target)) return Response.json({ error: "Chemin invalide" }, { status: 400 });
  return new Response(await readFile(path.join(ROOT, target)), { headers: { "Content-Type": "application/json" } });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const target = new URL(request.url).searchParams.get("path") ?? "";
  // A relative path of safe characters, ending in a known extension.
  if (!/^[a-z0-9][a-z0-9_\-/]*\.(png|json|txt|mp4)$/.test(target) || target.includes("..")) return Response.json({ error: "Chemin invalide" }, { status: 400 });
  const file = path.join(new URL(request.url).searchParams.get("root") === "content" ? CONTENT : ROOT, target);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await request.arrayBuffer()));
  return Response.json({ ok: true, file: path.relative(process.cwd(), file) });
}
