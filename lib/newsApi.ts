import { validateDataUrlImage } from '@/lib/validateDataUrlImage';

export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export async function readJsonObject(
  request: Request
): Promise<Record<string, unknown> | null> {
  let value: unknown;
  try {
    value = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function validateNewsImage(
  value: unknown
): { imageDataUrl: string; error: null } | { imageDataUrl: null; error: string } {
  if (typeof value !== 'string') {
    return { imageDataUrl: null, error: 'Image must be a valid image Data URL.' };
  }

  const validation = validateDataUrlImage(value);
  if (validation.tooLarge) {
    return { imageDataUrl: null, error: 'Image must be 100 KB or smaller.' };
  }
  if (!validation.valid) {
    return {
      imageDataUrl: null,
      error: 'Image must be JPEG, PNG, WebP, or GIF and no larger than 100 KB.',
    };
  }
  return { imageDataUrl: value, error: null };
}
