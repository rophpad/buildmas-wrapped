"use client";

/*
 * A slide is 1080 × 1920: a photo that fills it needs that many pixels, and a
 * wide photo cropped into a tall frame needs more than the frame is wide.
 * Sent to the photo host, a photo keeps up to 1920 px on its long side. Kept
 * inside the wrap itself it is a little smaller, so several still fit in one.
 */
const HOSTED = { max: 1920, quality: 0.9 };
const INLINE = { max: 1440, quality: 0.84 };

/** Resizes a photo in the browser before it goes anywhere. */
async function resize(file: File, { max, quality }: { max: number; quality: number }): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const context = canvas.getContext("2d")!;
  // The browser's best resampling: fine detail stays clean when a large photo shrinks.
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Photo illisible"))), "image/jpeg", quality));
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
      form.append("file", await resize(file, HOSTED));
      const upload = await fetch(signature.url, { method: "POST", body: form });
      const json = (await upload.json()) as { secure_url?: string };
      if (json.secure_url) return json.secure_url;
    }
  } catch {
    // Offline or not configured: keep the photo on the device.
  }
  return toDataUrl(await resize(file, INLINE));
}
