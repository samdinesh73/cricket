const MAX_IMAGE_LENGTH = 1_500_000; // ~1MB base64 data URL cap

export function sanitizeImageUrl(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;

  if (trimmed.length > MAX_IMAGE_LENGTH) {
    throw new Error("Image is too large. Please choose an image under 1 MB.");
  }

  const isDataImage =
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed
    );
  const isHttpUrl = /^https?:\/\/.+/i.test(trimmed);

  if (!isDataImage && !isHttpUrl) {
    throw new Error(
      "Invalid image format. Upload a PNG, JPG, WebP, or GIF image."
    );
  }

  return trimmed;
}
