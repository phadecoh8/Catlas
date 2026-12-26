import {
  createHash,
} from 'node:crypto';

export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

export type PlaceUploadKind =
  | 'buildings'
  | 'locations'
  | 'indoor-places';

export type EventUploadKind = 'event-banners' | 'announcement-banners';

export type NewsletterUploadKind = 'newsletter-covers';

export type UploadKind =
  | PlaceUploadKind
  | EventUploadKind
  | NewsletterUploadKind
  | 'avatars';

export type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

function firstValue(
  ...values: Array<string | undefined>
): string | undefined {
  return values.find((value) => Boolean(value?.trim()))?.trim();
}

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = firstValue(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_CLOUD_NAME,
  );
  const apiKey = firstValue(process.env.CLOUDINARY_API_KEY);
  const apiSecret = firstValue(process.env.CLOUDINARY_API_SECRET);

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return {
    cloudName,
    apiKey,
    apiSecret,
  };
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${String(params[key])}`)
    .join('&');

  return createHash('sha1')
    .update(`${payload}${apiSecret}`)
    .digest('hex');
}

export function createUploadSignature(
  config: CloudinaryConfig,
  input: {
    kind: UploadKind;
    schoolId?: string;
    userId?: string;
  },
): UploadSignature {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = input.kind === 'avatars'
    ? `catlas/avatars/${input.userId}`
    : input.kind === 'newsletter-covers'
      ? 'catlas/newsletter/covers'
      : `catlas/${input.schoolId}/${input.kind}`;
  const signature = signCloudinaryParams(
    {
      folder,
      timestamp,
    },
    config.apiSecret,
  );

  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    folder,
    signature,
  };
}

async function destroyPublicId(
  publicId: string,
  config: CloudinaryConfig,
): Promise<void> {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    {
      public_id: publicId,
      timestamp,
    },
    config.apiSecret,
  );
  const body = new URLSearchParams({
    public_id: publicId,
    api_key: config.apiKey,
    timestamp: String(timestamp),
    signature,
  });

  try {
    await fetch(
      `https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
  } catch {
    // Best-effort cleanup. The database change is already saved.
  }
}

export async function destroyCloudinaryAsset(
  publicId: string,
  schoolId: string,
): Promise<void> {
  const config = getCloudinaryConfig();

  if (!config) {
    return;
  }

  const schoolPrefix = `catlas/${schoolId}/`;

  if (!publicId.startsWith(schoolPrefix)) {
    return;
  }

  await destroyPublicId(publicId, config);
}

export async function destroyAvatarAsset(
  publicId: string,
  userId: string,
): Promise<void> {
  const config = getCloudinaryConfig();

  if (!config) {
    return;
  }

  const avatarPrefix = `catlas/avatars/${userId}/`;

  if (!publicId.startsWith(avatarPrefix)) {
    return;
  }

  await destroyPublicId(publicId, config);
}
