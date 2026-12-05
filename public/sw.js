/*
 * WrapCraft's service worker does one thing: it takes the chat file WhatsApp
 * shares to the installed app (manifest share_target, POST /partage) and keeps
 * it on the device, in Cache Storage, for the import page to read. The file is
 * never sent to the server. Every other request goes to the network as usual.
 */
const SHARED = "wrap-partage";
const KEY = "/partage/fichier";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function pick(files) {
  // With media, WhatsApp shares several files: the chat is the .txt (or a .zip).
  return files.find((f) => /\.(txt|zip)$/i.test(f.name)) || files[0] || null;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== "/partage") return;
  event.respondWith(
    (async () => {
      try {
        const form = await event.request.formData();
        const file = pick(form.getAll("chat").filter((f) => typeof f === "object" && "name" in f));
        if (!file) return Response.redirect("/creer/whatsapp?partage=vide", 303);
        const cache = await caches.open(SHARED);
        await cache.put(KEY, new Response(file, { headers: { "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name || "discussion.txt") } }));
        return Response.redirect("/creer/whatsapp?partage=1", 303);
      } catch {
        return Response.redirect("/creer/whatsapp?partage=vide", 303);
      }
    })(),
  );
});
