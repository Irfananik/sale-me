const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const DEFAULT_MAX_BYTES = 100 * 1024;
const QUALITY_STEPS = [0.85, 0.72, 0.6, 0.48];

export interface ImageCompressionOptions {
  maxDimension?: number;
  fallbackDimension?: number;
  maxBytes?: number;
}

export function getDataUrlByteSize(dataUrl: string): number | null {
  const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match?.[1]) return null;

  const unpaddedBase64 = match[1].replace(/=+$/, '');
  if (unpaddedBase64.length % 4 === 1) return null;
  return Math.floor((unpaddedBase64.length * 3) / 4);
}

export async function compressImageFile(
  file: File,
  options: ImageCompressionOptions = {}
): Promise<{ dataUrl: string; sizeBytes: number }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('This image is larger than 8 MB. Choose a smaller image.');
  }

  const maxDimension = options.maxDimension ?? 512;
  const fallbackDimension = options.fallbackDimension ?? 320;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  if (
    !Number.isFinite(maxDimension) ||
    !Number.isFinite(fallbackDimension) ||
    !Number.isFinite(maxBytes) ||
    maxDimension < 1 ||
    fallbackDimension < 1 ||
    maxBytes < 1
  ) {
    throw new Error('Image compression settings are invalid.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not read the selected image.'));
      image.src = objectUrl;
    });

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('The selected image has invalid dimensions.');
    }

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image optimization is not available in this browser.');

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';

    const dimensions = [...new Set([maxDimension, fallbackDimension])];
    for (const dimension of dimensions) {
      const scale = Math.min(1, dimension / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      for (const quality of QUALITY_STEPS) {
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp;')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        const sizeBytes = getDataUrlByteSize(dataUrl);
        if (sizeBytes !== null && sizeBytes <= maxBytes) {
          return { dataUrl, sizeBytes };
        }
      }
    }

    throw new Error('Could not optimize this image below 100 KB. Choose a smaller image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
