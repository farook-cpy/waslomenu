import { compressImageToWebP } from '../utils/imageCompressor';
import { apiRequest } from './apiClient';

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Validates and compresses a dish photo to <80KB WebP, then uploads via the
 * authenticated server endpoint (/api/upload) so S3 credentials never leave the server.
 */
export async function uploadDishImage(
  file: File,
  itemCode: string
): Promise<{ url: string; sizeBytes: number; storedInCloud: boolean }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are allowed.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image file must be under 10 MB.');
  }

  const { dataUrl, sizeBytes } = await compressImageToWebP(file);
  const res = await apiRequest<{ url: string; sizeBytes: number; storedInCloud: boolean }>(
    '/api/upload',
    {
      method: 'POST',
      body: { dataUrl, itemCode },
    }
  );

  if (res.ok && res.data.url) {
    return res.data;
  }

  return { url: dataUrl, sizeBytes, storedInCloud: false };
}
