import { ReportFormInput } from '../types';

/**
 * Validation constants strictly synchronized with firebase-blueprint.json
 * and firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  TITLE_MIN_LENGTH: 3,
  TITLE_MAX_LENGTH: 120,
  DESCRIPTION_MIN_LENGTH: 10,
  DESCRIPTION_MAX_LENGTH: 1200,
  CATEGORY_MIN_LENGTH: 2,
  CATEGORY_MAX_LENGTH: 60,
  LOCATION_MIN_LENGTH: 2,
  LOCATION_MAX_LENGTH: 140,
  MAX_IMAGE_SIZE_BYTES: 4 * 1024 * 1024, // 4 MB
  ALLOWED_IMAGE_MIMES: ['image/jpeg', 'image/png', 'image/webp'] as const,
} as const;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Strips control characters, HTML tags, and normalizes whitespace to prevent XSS or injection.
 */
export function sanitizeText(input: string, maxLength?: number): string {
  if (typeof input !== 'string') {
    return '';
  }
  const stripped = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim();

  if (typeof maxLength === 'number' && maxLength > 0 && stripped.length > maxLength) {
    return stripped.slice(0, maxLength);
  }
  return stripped;
}

export function isValidDocumentId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.ID_MAX_LENGTH &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id)
  );
}

export function validateCoordinates(latitude: number, longitude: number): ValidationResult {
  const errors: string[] = [];
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    errors.push('Latitude must be a valid number between -90 and 90.');
  }
  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    errors.push('Longitude must be a valid number between -180 and 180.');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): ValidationResult {
  const errors: string[] = [];

  if (
    !BLUEPRINT_LIMITS.ALLOWED_IMAGE_MIMES.includes(
      file.type as (typeof BLUEPRINT_LIMITS.ALLOWED_IMAGE_MIMES)[number]
    )
  ) {
    errors.push('Unsupported image format. Please upload a JPEG, PNG, or WebP image.');
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    errors.push('Uploaded image file is empty.');
  } else if (file.size > BLUEPRINT_LIMITS.MAX_IMAGE_SIZE_BYTES) {
    errors.push('Image exceeds the 4 MB maximum file size limit.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateReportInput(input: ReportFormInput): ValidationResult {
  const errors: string[] = [];

  if (input.type !== 'lost' && input.type !== 'found') {
    errors.push('Report type must be either "lost" or "found".');
  }

  const cleanTitle = sanitizeText(input.title);
  if (
    cleanTitle.length < BLUEPRINT_LIMITS.TITLE_MIN_LENGTH ||
    cleanTitle.length > BLUEPRINT_LIMITS.TITLE_MAX_LENGTH
  ) {
    errors.push(
      `Title must be between ${BLUEPRINT_LIMITS.TITLE_MIN_LENGTH} and ${BLUEPRINT_LIMITS.TITLE_MAX_LENGTH} characters.`
    );
  }

  const cleanDescription = sanitizeText(input.description);
  if (
    cleanDescription.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN_LENGTH ||
    cleanDescription.length > BLUEPRINT_LIMITS.DESCRIPTION_MAX_LENGTH
  ) {
    errors.push(
      `Description must be between ${BLUEPRINT_LIMITS.DESCRIPTION_MIN_LENGTH} and ${BLUEPRINT_LIMITS.DESCRIPTION_MAX_LENGTH} characters.`
    );
  }

  const cleanCategory = sanitizeText(input.category);
  if (
    cleanCategory.length < BLUEPRINT_LIMITS.CATEGORY_MIN_LENGTH ||
    cleanCategory.length > BLUEPRINT_LIMITS.CATEGORY_MAX_LENGTH
  ) {
    errors.push(
      `Category must be between ${BLUEPRINT_LIMITS.CATEGORY_MIN_LENGTH} and ${BLUEPRINT_LIMITS.CATEGORY_MAX_LENGTH} characters.`
    );
  }

  const cleanLocation = sanitizeText(input.locationName);
  if (
    cleanLocation.length < BLUEPRINT_LIMITS.LOCATION_MIN_LENGTH ||
    cleanLocation.length > BLUEPRINT_LIMITS.LOCATION_MAX_LENGTH
  ) {
    errors.push(
      `Location name must be between ${BLUEPRINT_LIMITS.LOCATION_MIN_LENGTH} and ${BLUEPRINT_LIMITS.LOCATION_MAX_LENGTH} characters.`
    );
  }

  const coordCheck = validateCoordinates(input.latitude, input.longitude);
  if (!coordCheck.valid) {
    errors.push(...coordCheck.errors);
  }

  if (!input.eventTimestamp || Number.isNaN(Date.parse(input.eventTimestamp))) {
    errors.push('A valid date and time is required.');
  }

  if (input.imageMimeType) {
    const allowedMimes: readonly string[] = BLUEPRINT_LIMITS.ALLOWED_IMAGE_MIMES;
    if (!allowedMimes.includes(input.imageMimeType)) {
      errors.push('Image MIME type must be image/jpeg, image/png, or image/webp.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Compresses and resizes an uploaded image file client-side using HTMLCanvasElement
 * before base64 encoding to minimize memory and network payload size.
 */
export async function compressImageToBase64(
  file: File,
  maxDimension = 640,
  quality = 0.72
): Promise<{ base64Data: string; mimeType: string; dataUrl: string }> {
  const fileCheck = validateImageFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.errors.join(' '));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image for compression.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const fallbackBase64 = resultStr.split(',')[1] || '';
          resolve({
            base64Data: fallbackBase64,
            mimeType: file.type,
            dataUrl: resultStr,
          });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, quality);
        const base64Data = dataUrl.split(',')[1] || '';

        resolve({
          base64Data,
          mimeType: outputMime,
          dataUrl,
        });
      };
      img.src = resultStr;
    };
    reader.readAsDataURL(file);
  });
}
