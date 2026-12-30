export interface DataUrlImageValidation {
  valid: boolean;
  sizeBytes?: number;
  tooLarge?: boolean;
}

export function validateDataUrlImage(
  dataUrl: string,
  maxBytes = 100 * 1024
): DataUrlImageValidation {
  const match =
    /^data:image\/(?:webp|jpeg|png|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match?.[1]) return { valid: false };

  const base64 = match[1];
  const unpaddedBase64 = base64.replace(/=+$/, '');
  const paddingLength = base64.length - unpaddedBase64.length;
  const remainder = unpaddedBase64.length % 4;
  if (
    remainder === 1 ||
    (paddingLength === 1 && remainder !== 3) ||
    (paddingLength === 2 && remainder !== 2)
  ) {
    return { valid: false };
  }
  if (base64.length > Math.ceil(maxBytes / 3) * 4) {
    return { valid: false, tooLarge: true };
  }
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.toString('base64').replace(/=+$/, '') !== unpaddedBase64) {
    return { valid: false };
  }

  const sizeBytes = bytes.byteLength;
  return {
    valid: sizeBytes <= maxBytes,
    sizeBytes,
    tooLarge: sizeBytes > maxBytes,
  };
}
