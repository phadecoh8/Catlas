'use client';

import {
  useId,
  useState,
  type ChangeEvent,
} from 'react';
import {
  useRouter,
} from 'next/navigation';
import {
  Upload,
  UserRound,
} from 'lucide-react';
import {
  uploadPhoto,
} from '@/lib/cloudinary/upload';

type AccountUpdateResponse = {
  profile?: {
    avatarUrl?: string;
  };
  error?: {
    message?: string;
  };
};

export function AvatarUpload({
  avatarUrl,
  name,
}: {
  avatarUrl: string;
  name: string;
}) {
  const router = useRouter();
  const inputId = useId();
  const [previewUrl, setPreviewUrl] = useState(avatarUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];

    event.currentTarget.value = '';
    setErrorMessage('');
    setSuccessMessage('');

    if (!file) {
      return;
    }

    setIsUploading(true);

    try {
      const uploaded = await uploadPhoto(file, 'avatars');
      const response = await fetch('/api/auth/account', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          avatarUrl: uploaded.url,
          avatarPublicId: uploaded.publicId,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | AccountUpdateResponse
        | null;

      if (!response.ok) {
        setErrorMessage(
          result?.error?.message
          ?? 'We could not update your profile photo.',
        );
        return;
      }

      setPreviewUrl(result?.profile?.avatarUrl || uploaded.url);
      setSuccessMessage('Profile photo updated.');
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'We could not update your profile photo.',
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="account-avatar-uploader">
      <div className="account-avatar-wrap">
        <div className="account-avatar-large">
          {previewUrl ? (
            <img
              alt={`${name || 'Your'} profile photo`}
              src={previewUrl}
            />
          ) : (
            <UserRound aria-hidden="true" />
          )}
        </div>
        <label
          className="account-avatar-upload"
          htmlFor={inputId}
        >
          <Upload aria-hidden="true" />
          <span className="sr-only">
            {isUploading ? 'Uploading profile photo' : 'Change profile photo'}
          </span>
        </label>
        <input
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={isUploading}
          id={inputId}
          onChange={(event) => {
            void handleFileChange(event);
          }}
          type="file"
        />
      </div>
      {errorMessage ? (
        <p className="account-form-message account-form-error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      {successMessage ? (
        <p
          className="account-form-message account-form-success"
          role="status"
        >
          {successMessage}
        </p>
      ) : null}
    </div>
  );
}
