import { describe, it, expect } from 'vitest';
import {
  isValidDocumentId,
  sanitizeText,
  validateCoordinates,
  validateImageFile,
  validateReportInput,
} from '../utils/validation';

describe('Security Validation & Input Sanitization', () => {
  it('strips HTML tags and control characters from user text inputs', () => {
    const raw = '  <script>alert("xss")</script>Brushed Silver <b>Chronograph</b>\u0000  ';
    const cleaned = sanitizeText(raw);
    expect(cleaned).toBe('alert("xss")Brushed Silver Chronograph');
    expect(cleaned).not.toContain('<script>');
  });

  it('truncates sanitized strings to the specified blueprint maxLength', () => {
    const longText = 'A'.repeat(200);
    expect(sanitizeText(longText, 120).length).toBe(120);
  });

  it('validates document IDs against blueprint regex and 128-char bound', () => {
    expect(isValidDocumentId('item_lost_chronograph_01')).toBe(true);
    expect(isValidDocumentId('invalid/path/injection')).toBe(false);
    expect(isValidDocumentId('a'.repeat(129))).toBe(false);
  });

  it('enforces geographic coordinate bounds (-90..90 lat, -180..180 lng)', () => {
    expect(validateCoordinates(37.7955, -122.3937).valid).toBe(true);
    expect(validateCoordinates(95, -122.3937).valid).toBe(false);
    expect(validateCoordinates(37.7955, -195).valid).toBe(false);
  });

  it('accepts valid JPEG/PNG/WebP files under 4 MB and rejects invalid MIME types or oversized files', () => {
    expect(
      validateImageFile({ type: 'image/jpeg', size: 1024 * 500 }).valid
    ).toBe(true);
    expect(
      validateImageFile({ type: 'image/webp', size: 1024 * 1024 * 2 }).valid
    ).toBe(true);
    expect(
      validateImageFile({ type: 'application/pdf', size: 1024 * 100 }).valid
    ).toBe(false);
    expect(
      validateImageFile({ type: 'image/png', size: 5 * 1024 * 1024 }).valid
    ).toBe(false);
  });

  it('validates a complete report input payload against firebase-blueprint constraints', () => {
    const validReport = {
      type: 'lost' as const,
      title: 'Brushed Silver Tachymeter Watch',
      description: 'Lost near the Ferry Building coffee stand with engraved initials E.V.',
      category: 'Timepieces',
      locationName: 'Ferry Building Marketplace, San Francisco',
      latitude: 37.7955,
      longitude: -122.3937,
      eventTimestamp: '2026-12-09T09:15:00.000Z',
    };

    expect(validateReportInput(validReport).valid).toBe(true);

    const invalidReport = {
      ...validReport,
      title: 'A',
      description: 'Too short',
      latitude: 120,
    };

    const result = validateReportInput(invalidReport);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });
});
