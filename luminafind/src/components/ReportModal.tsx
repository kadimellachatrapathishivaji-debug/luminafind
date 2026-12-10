import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, ShieldQuestion, Upload, X } from 'lucide-react';
import { ItemType, ReportFormInput } from '../types';
import { PRESET_LOCATIONS } from '../utils/geo';
import { compressImageToBase64, validateReportInput } from '../utils/validation';

interface ReportModalProps {
  isOpen: boolean;
  defaultType: ItemType;
  onClose: () => void;
  onSubmitReport: (input: ReportFormInput) => Promise<void>;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  defaultType,
  onClose,
  onSubmitReport,
}) => {
  const [type, setType] = useState<ItemType>(defaultType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Timepieces');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState(PRESET_LOCATIONS[0].name);
  const [latitude, setLatitude] = useState<number>(PRESET_LOCATIONS[0].latitude);
  const [longitude, setLongitude] = useState<number>(PRESET_LOCATIONS[0].longitude);
  const [eventTimestamp, setEventTimestamp] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [finderDetailOne, setFinderDetailOne] = useState('');
  const [finderDetailTwo, setFinderDetailTwo] = useState('');
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const firstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setType(defaultType);
  }, [defaultType]);

  // Escape-key handler & initial focus management
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePresetLocationChange = (presetName: string) => {
    setLocationName(presetName);
    const found = PRESET_LOCATIONS.find((loc) => loc.name === presetName);
    if (found) {
      setLatitude(found.latitude);
      setLongitude(found.longitude);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessages([]);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressImageToBase64(file);
      setImageBase64(compressed.base64Data);
      setImageMimeType(compressed.mimeType);
      setImageUrl(compressed.dataUrl);
      setUploadedFileName(file.name);
    } catch (err) {
      setErrorMessages([
        err instanceof Error ? err.message : 'Failed to process image file.',
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessages([]);

    const isoTime = new Date(eventTimestamp).toISOString();
    const customVerificationDetails =
      type === 'found'
        ? [finderDetailOne.trim(), finderDetailTwo.trim()].filter((d) => d.length >= 3)
        : undefined;

    const payload: ReportFormInput = {
      type,
      title,
      description,
      category,
      locationName,
      latitude: Number(latitude),
      longitude: Number(longitude),
      eventTimestamp: isoTime,
      imageBase64,
      imageMimeType,
      imageUrl,
      customVerificationDetails,
    };

    const validation = validateReportInput(payload);
    if (!validation.valid) {
      setErrorMessages(validation.errors);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitReport(payload);
      setTitle('');
      setDescription('');
      setFinderDetailOne('');
      setFinderDetailTwo('');
      setImageUrl('');
      setImageBase64(undefined);
      setImageMimeType(undefined);
      setUploadedFileName(null);
      onClose();
    } catch (err) {
      setErrorMessages([
        err instanceof Error ? err.message : 'Failed to submit report.',
      ]);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto"
    >
      <div className="liquid-glass w-full max-w-2xl rounded-3xl p-6 sm:p-8 space-y-6 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800/80 pb-4">
          <div>
            <h2
              id="report-modal-title"
              className="text-xl font-bold text-slate-950 dark:text-white"
            >
              {type === 'found'
                ? 'Upload Found Item Photo & Set Verification Details'
                : 'Report Lost Item to Detective Pipeline'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {type === 'found'
                ? 'Upload a picture of the item you found and specify hidden details that claimants must answer to verify ownership.'
                : 'Stage 1 Vision & Intake will extract structured cues and trigger Stage 2 Spatio-Temporal matching.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="p-2 rounded-xl liquid-glass-subtle text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {errorMessages.length > 0 && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-800 dark:text-red-300 space-y-1"
          >
            {errorMessages.map((msg) => (
              <p key={msg}>• {msg}</p>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Report Type Segmented Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
              Report Status
            </span>
            <div className="grid grid-cols-2 gap-3">
              {(['lost', 'found'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`py-2.5 px-4 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                    type === t
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'liquid-glass-subtle text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {t === 'lost'
                    ? 'I Lost an Item (Owner)'
                    : 'I Found an Item (Upload Photo & Ask Details)'}
                </button>
              ))}
            </div>
          </div>

          {/* Photo Upload with Live Thumbnail Preview */}
          <div className="p-4 rounded-2xl liquid-glass-subtle space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Item Photograph (Upload Picture of Item Found or Lost)
                </span>
                <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                  JPEG, PNG, or WebP · Max 4 MB · Automatically compressed client-side
                </span>
              </div>

              <label
                htmlFor="report-image-upload"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{uploadedFileName ? 'Change Uploaded Photo' : 'Upload Item Photo'}</span>
                <input
                  id="report-image-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-4 aspect-4/3 rounded-xl overflow-hidden bg-slate-200/70 dark:bg-slate-800/70 border border-slate-300/70 dark:border-slate-700 relative">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Selected item preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-xs text-slate-500 p-2 text-center">
                    <Camera className="w-6 h-6 mb-1" aria-hidden="true" />
                    <span>No Photo Uploaded Yet</span>
                  </div>
                )}
              </div>

              <div className="sm:col-span-8 space-y-2">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {uploadedFileName
                    ? `Uploaded photo: ${uploadedFileName}`
                    : 'Click "Upload Item Photo" to select a picture of the item from your device.'}
                </p>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl('');
                      setImageBase64(undefined);
                      setImageMimeType(undefined);
                      setUploadedFileName(null);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg liquid-glass-subtle text-slate-700 dark:text-slate-300 hover:opacity-90 cursor-pointer"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="report-title-input"
                className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Item Title (3–120 chars)
              </label>
              <input
                ref={firstInputRef}
                id="report-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Black Leather Wallet or Silver Wristwatch"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-category-select"
                className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Category
              </label>
              <select
                id="report-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="Timepieces">Timepieces</option>
                <option value="Bags & Luggage">Bags &amp; Luggage</option>
                <option value="Audio Hardware">Audio Hardware</option>
                <option value="Documents & Keys">Documents &amp; Keys</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-description-input"
              className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              Public Description of the Item (10–1200 chars)
            </label>
            <textarea
              id="report-description-input"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe where you found or lost the item and its general appearance..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Finder's Ownership Verification Questions (Shown when reporting a Found item) */}
          {type === 'found' && (
            <div className="p-4 rounded-2xl liquid-glass-subtle space-y-3 border border-sky-500/30">
              <div className="flex items-center gap-2">
                <ShieldQuestion
                  className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-slate-950 dark:text-white">
                  Ask Ownership Verification Details (For Claimants)
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                When another user comes to claim this found item, our Stage 3 Ownership Verification Agent will ask them these exact questions to verify they are the real owner.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="finder-detail-1"
                    className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Verification Question / Hidden Detail #1
                  </label>
                  <input
                    id="finder-detail-1"
                    type="text"
                    value={finderDetailOne}
                    onChange={(e) => setFinderDetailOne(e.target.value)}
                    placeholder="e.g. What initials are engraved on the caseback?"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="finder-detail-2"
                    className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Verification Question / Hidden Detail #2
                  </label>
                  <input
                    id="finder-detail-2"
                    type="text"
                    value={finderDetailTwo}
                    onChange={(e) => setFinderDetailTwo(e.target.value)}
                    placeholder="e.g. What color cable or tag is attached inside?"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Location & Coordinates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="report-location-select"
                className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Annamacharya College (Boyanapalli) Campus Building / Location
              </label>
              <select
                id="report-location-select"
                value={locationName}
                onChange={(e) => handlePresetLocationChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.name} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-timestamp-input"
                className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Date &amp; Time
              </label>
              <input
                id="report-timestamp-input"
                type="datetime-local"
                value={eventTimestamp}
                onChange={(e) => setEventTimestamp(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label
                htmlFor="report-lat-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Latitude (-90 to 90)
              </label>
              <input
                id="report-lat-input"
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="report-lng-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Longitude (-180 to 180)
              </label>
              <input
                id="report-lng-input"
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-800 dark:text-slate-200 hover:opacity-90 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isSubmitting
                  ? 'Running 4-Agent Intake...'
                  : 'Run Detective Pipeline & Submit'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
