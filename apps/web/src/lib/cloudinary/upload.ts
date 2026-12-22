import type {
  PlaceUploadKind,
} from '@/lib/cloudinary/server';

export type UploadedPhoto = {
  url: string;
  publicId: string;
};

type SignResponse = {
  cloudName?: string;
  apiKey?: string;
  timestamp?: number;
  folder?: string;
  signature?: string;
  error?: {
    message?: string;
  };
};

type CloudinaryUploadResponse = {
  secure_url?: string;
  public_id?: string;
};

const ALLOWED_PHOTO_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export async function uploadPlacePhoto(
  file: File,
  kind: PlaceUploadKind,
): Promise<UploadedPhoto> {
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP image.');
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error('Choose a photo that is 5 MB or smaller.');
  }

  let signResponse: Response;

  try {
    signResponse = await fetch('/api/admin/uploads/sign', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        kind,
      }),
    });
  } catch {
    throw new Error(
      'We could not reach the photo service. Check your connection and try again.',
    );
  }

  const signResult = (await signResponse.json()
    .catch(() => null)) as SignResponse | null;

  if (!signResponse.ok) {
    throw new Error(
      signResult?.error?.message
      ?? 'We could not start the photo upload.',
    );
  }

  if (
    !signResult?.cloudName
    || !signResult.apiKey
    || typeof signResult.timestamp !== 'number'
    || !signResult.folder
    || !signResult.signature
  ) {
    throw new Error('We could not start the photo upload.');
  }

  const form = new FormData();

  form.append('file', file);
  form.append('api_key', signResult.apiKey);
  form.append('timestamp', String(signResult.timestamp));
  form.append('folder', signResult.folder);
  form.append('signature', signResult.signature);

  let uploadResponse: Response;

  try {
    uploadResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${signResult.cloudName}/image/upload`,
      {
        method: 'POST',
        body: form,
      },
    );
  } catch {
    throw new Error(
      'We could not reach the photo service. Check your connection and try again.',
    );
  }

  const uploadResult = (await uploadResponse.json()
    .catch(() => null)) as CloudinaryUploadResponse | null;

  if (
    !uploadResponse.ok
    || !uploadResult?.secure_url
    || !uploadResult.public_id
  ) {
    throw new Error('We could not upload the photo. Try again.');
  }

  return {
    url: uploadResult.secure_url,
    publicId: uploadResult.public_id,
  };
}
