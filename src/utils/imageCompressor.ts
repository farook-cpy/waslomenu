/**
 * Client-side HTML5 Canvas image compressor.
 * Resizes uploaded dish photos to fit within 600x600 and iteratively
 * encodes as WebP until size is under 80KB.
 */
export async function compressImageToWebP(
  file: File,
  maxBytes = 80 * 1024
): Promise<{ dataUrl: string; sizeBytes: number }> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 600;
  let width = bitmap.width;
  let height = bitmap.height;

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.85;
  let dataUrl = canvas.toDataURL('image/webp', quality);

  // Estimate decoded byte size of base64 payload
  const estimateBytes = (url: string) => {
    const base64 = url.split(',')[1] ?? '';
    return Math.ceil((base64.length * 3) / 4);
  };

  while (estimateBytes(dataUrl) > maxBytes && quality > 0.2) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/webp', quality);
  }

  return {
    dataUrl,
    sizeBytes: estimateBytes(dataUrl),
  };
}
