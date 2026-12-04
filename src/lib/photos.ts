"use client";

/** Resizes a photo in the browser (max 1080 px) before it goes anywhere. */
async function resize(file: File, max = 1080): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Photo illisible"))), "image/jpeg", 0.86));
}

function toDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

type Signature = { configured: false } | { configured: true; url: string; fields: Record<string, string> };

/**
 * Returns a URL for the photo: Cloudinary (signed upload straight from the
 * browser) when configured, otherwise a data URL kept in the wrap.
 */
export async function uploadPhoto(file: File, wrapId: string): Promise<string> {
  const blob = await resize(file);
  try {
    const response = await fetch("/api/photos/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wrapId }),
    });
    const signature = (await response.json()) as Signature;
    if (response.ok && signature.configured) {
      const form = new FormData();
      Object.entries(signature.fields).forEach(([k, v]) => form.append(k, v));
      form.append("file", blob);
      const upload = await fetch(signature.url, { method: "POST", body: form });
      const json = (await upload.json()) as { secure_url?: string };
      if (json.secure_url) return json.secure_url;
    }
  } catch {
    // Offline or not configured: keep the photo on the device.
  }
  return toDataUrl(blob);
}
