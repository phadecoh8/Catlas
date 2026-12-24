'use client';

import {
  useId,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ImagePlus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  EventUploadKind,
  PlaceUploadKind,
} from '@/lib/cloudinary/server';
import {
  uploadPhoto,
} from '@/lib/cloudinary/upload';

type PlacePhotoFieldProps = {
  kind: PlaceUploadKind | EventUploadKind;
  photoUrl: string | null;
  label?: string;
  noun?: string;
  helpText?: string;
  previewClassName?: string;
  onError: (message: string) => void;
  onChange: (photo: {
    url: string | null;
    publicId: string | null;
  }) => void;
};

export function PlacePhotoField({
  kind,
  photoUrl,
  label = 'Photo',
  noun = 'photo',
  helpText = 'JPEG, PNG or WebP, up to 5 MB.',
  previewClassName = 'h-40',
  onError,
  onChange,
}: PlacePhotoFieldProps) {
  const inputId = useId();
  const [isUploading, setIsUploading] = useState(false);

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];

    event.currentTarget.value = '';

    if (!file) {
      return;
    }

    onError('');
    setIsUploading(true);

    try {
      const uploaded = await uploadPhoto(file, kind);

      onChange({
        url: uploaded.url,
        publicId: uploaded.publicId,
      });
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : `We could not upload the ${noun}.`,
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="grid gap-3">
      <span className="text-[13px] font-bold">{label}</span>
      {photoUrl ? (
        <img
          alt={`Selected ${noun}`}
          className={
            `${previewClassName} w-full rounded-lg ` +
            'border border-[var(--color-border)] object-cover'
          }
          src={photoUrl}
        />
      ) : (
        <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-[var(--color-border)] text-[var(--color-muted)]">
          <ImagePlus aria-hidden="true" className="h-6 w-6" />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <label
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
          htmlFor={inputId}
        >
          <Upload aria-hidden="true" className="h-4 w-4" />
          {isUploading
            ? `Uploading ${noun}...`
            : photoUrl
              ? `Replace ${noun}`
              : `Upload ${noun}`}
          <input
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={isUploading}
            id={inputId}
            onChange={(event) => void handleFileChange(event)}
            type="file"
          />
        </label>
        {photoUrl ? (
          <button
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
            disabled={isUploading}
            onClick={() => onChange({
              url: null,
              publicId: null,
            })}
            type="button"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            Remove {noun}
          </button>
        ) : null}
      </div>
      <span className="text-xs text-[var(--color-muted)]">
        {helpText}
      </span>
    </div>
  );
}
