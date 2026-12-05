/** Reads (and forgets) the chat file shared to the installed app, kept on the device by public/sw.js. */
export async function takeSharedFile(): Promise<File | null> {
  if (typeof caches === "undefined") return null;
  const cache = await caches.open("wrap-partage");
  const response = await cache.match("/partage/fichier");
  if (!response) return null;
  await cache.delete("/partage/fichier");
  const name = decodeURIComponent(response.headers.get("X-File-Name") ?? "discussion.txt");
  return new File([await response.blob()], name, { type: response.headers.get("Content-Type") ?? "" });
}
