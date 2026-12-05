import type { MetadataRoute } from "next";

/** The chat files WhatsApp hands over when a discussion is exported. */
const CHAT_FILES = [".txt", ".zip", "text/plain", "application/zip", "application/x-zip-compressed", "application/octet-stream"];

/**
 * Installed from the browser (Android), WrapCraft appears in the share menu:
 * in WhatsApp, "Exporter la discussion" can send the file straight here. The
 * service worker (public/sw.js) keeps it on the device for the import page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "WrapCraft",
    short_name: "WrapCraft",
    description: "Votre année en stories, faite avec vos vrais chiffres.",
    lang: "fr",
    start_url: "/creer",
    scope: "/",
    display: "standalone",
    background_color: "#faf5ee",
    theme_color: "#ff5c39",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/partage",
      method: "POST",
      enctype: "multipart/form-data",
      params: { files: [{ name: "chat", accept: CHAT_FILES }] },
    },
  };
}
