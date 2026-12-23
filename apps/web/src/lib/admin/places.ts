import {
  z,
} from 'zod';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';

export const BUILDING_SELECT =
  'id,name,description,photo_url,photo_public_id,lat,lng,' +
  'opening_hours,created_at,updated_at';

export const LOCATION_SELECT =
  'id,building_id,name,category,description,photo_url,' +
  'photo_public_id,lat,lng,visitor_accessible,created_at,' +
  'updated_at,buildings(name)';

export const INDOOR_PLACE_SELECT =
  'id,building_id,floor,name,type,description,photo_url,' +
  'photo_public_id,created_at,updated_at,buildings(name)';

export type RelationRow = {
  name: string | null;
};

export type BuildingRow = {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  photo_public_id: string | null;
  lat: number | null;
  lng: number | null;
  opening_hours: string | null;
  created_at: string;
  updated_at: string;
};

export type LocationRow = {
  id: string;
  building_id: string;
  name: string;
  category: string | null;
  description: string | null;
  photo_url: string | null;
  photo_public_id: string | null;
  lat: number | null;
  lng: number | null;
  visitor_accessible: boolean;
  created_at: string;
  updated_at: string;
  buildings: RelationRow | RelationRow[] | null;
};

export type IndoorPlaceRow = {
  id: string;
  building_id: string;
  floor: string;
  name: string;
  type: string | null;
  description: string | null;
  photo_url: string | null;
  photo_public_id: string | null;
  created_at: string;
  updated_at: string;
  buildings: RelationRow | RelationRow[] | null;
};

export type BuildingItem = {
  id: string;
  name: string;
  description: string;
  photoUrl: string | null;
  photoPublicId: string | null;
  lat: number | null;
  lng: number | null;
  openingHours: string;
  createdAt: string;
  updatedAt: string;
};

export type LocationItem = {
  id: string;
  buildingId: string;
  buildingName: string;
  name: string;
  category: string;
  description: string;
  photoUrl: string | null;
  photoPublicId: string | null;
  lat: number | null;
  lng: number | null;
  visitorAccessible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type IndoorPlaceItem = {
  id: string;
  buildingId: string;
  buildingName: string;
  floor: string;
  name: string;
  type: string;
  description: string;
  photoUrl: string | null;
  photoPublicId: string | null;
  createdAt: string;
  updatedAt: string;
};

function optionalText(maxLength: number) {
  return z.string()
    .trim()
    .max(maxLength)
    .nullable()
    .optional()
    .transform((value) => {
      if (value === undefined || value === null || value.length === 0) {
        return null;
      }

      return value;
    });
}

const photoUrlSchema = z.string()
  .trim()
  .url()
  .max(500)
  .refine((value) => value.startsWith('https://'))
  .nullable()
  .optional()
  .transform((value) => value ?? null);

const photoPublicIdSchema = z.string()
  .trim()
  .min(1)
  .max(255)
  .nullable()
  .optional()
  .transform((value) => value ?? null);

function coordinateSchema(minimum: number, maximum: number) {
  return z.number()
    .min(minimum)
    .max(maximum)
    .nullable()
    .optional()
    .transform((value) => {
      if (value === undefined || value === null) {
        return null;
      }

      return value;
    });
}

type PlacePairingFields = {
  lat: number | null;
  lng: number | null;
  photoUrl: string | null;
  photoPublicId: string | null;
};

type PhotoPairingFields = {
  photoUrl: string | null;
  photoPublicId: string | null;
};

function checkPhotoPairing(
  value: PhotoPairingFields,
  context: z.RefinementCtx,
) {
  if ((value.photoUrl === null) !== (value.photoPublicId === null)) {
    context.addIssue({
      code: 'custom',
      message: 'The photo upload reference is incomplete.',
      path: ['photoUrl'],
    });
  }
}

function checkPairedFields(
  value: PlacePairingFields,
  context: z.RefinementCtx,
) {
  if ((value.lat === null) !== (value.lng === null)) {
    context.addIssue({
      code: 'custom',
      message: 'Add both latitude and longitude, or leave both empty.',
      path: ['lat'],
    });
  }

  checkPhotoPairing(value, context);
}

export const buildingInputSchema = z.object({
  name: z.string()
    .trim()
    .min(1)
    .max(120),
  description: optionalText(2000),
  photoUrl: photoUrlSchema,
  photoPublicId: photoPublicIdSchema,
  lat: coordinateSchema(-90, 90),
  lng: coordinateSchema(-180, 180),
  openingHours: optionalText(200),
})
  .superRefine(checkPairedFields);

export const locationInputSchema = z.object({
  buildingId: z.string()
    .uuid(),
  name: z.string()
    .trim()
    .min(1)
    .max(120),
  category: optionalText(80),
  description: optionalText(2000),
  photoUrl: photoUrlSchema,
  photoPublicId: photoPublicIdSchema,
  lat: coordinateSchema(-90, 90),
  lng: coordinateSchema(-180, 180),
  visitorAccessible: z.boolean()
    .default(false),
})
  .superRefine(checkPairedFields);

export const indoorPlaceInputSchema = z.object({
  buildingId: z.string()
    .uuid(),
  floor: z.string()
    .trim()
    .min(1)
    .max(80),
  name: z.string()
    .trim()
    .min(1)
    .max(120),
  type: optionalText(80),
  description: optionalText(2000),
  photoUrl: photoUrlSchema,
  photoPublicId: photoPublicIdSchema,
})
  .superRefine(checkPhotoPairing);

export const placeIdSchema = z.string()
  .uuid();

export type BuildingInput = z.infer<typeof buildingInputSchema>;
export type LocationInput = z.infer<typeof locationInputSchema>;
export type IndoorPlaceInput = z.infer<typeof indoorPlaceInputSchema>;

export function adminRestHeaders(
  config: SupabaseConfig,
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    ...extra,
  };
}

export function relationName(
  relation: RelationRow | RelationRow[] | null,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;

  return row?.name?.trim() ?? '';
}

export function mapBuilding(row: BuildingRow): BuildingItem {
  return {
    id: row.id,
    name: row.name,
    description: row.description?.trim() ?? '',
    photoUrl: row.photo_url,
    photoPublicId: row.photo_public_id,
    lat: row.lat,
    lng: row.lng,
    openingHours: row.opening_hours?.trim() ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapLocation(row: LocationRow): LocationItem {
  return {
    id: row.id,
    buildingId: row.building_id,
    buildingName: relationName(row.buildings),
    name: row.name,
    category: row.category?.trim() ?? '',
    description: row.description?.trim() ?? '',
    photoUrl: row.photo_url,
    photoPublicId: row.photo_public_id,
    lat: row.lat,
    lng: row.lng,
    visitorAccessible: row.visitor_accessible === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapIndoorPlace(row: IndoorPlaceRow): IndoorPlaceItem {
  return {
    id: row.id,
    buildingId: row.building_id,
    buildingName: relationName(row.buildings),
    floor: row.floor.trim(),
    name: row.name,
    type: row.type?.trim() ?? '',
    description: row.description?.trim() ?? '',
    photoUrl: row.photo_url,
    photoPublicId: row.photo_public_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function buildingInsertBody(
  schoolId: string,
  input: BuildingInput,
) {
  return {
    school_id: schoolId,
    name: input.name,
    description: input.description,
    photo_url: input.photoUrl,
    photo_public_id: input.photoPublicId,
    lat: input.lat,
    lng: input.lng,
    opening_hours: input.openingHours,
  };
}

export function buildingUpdateBody(input: BuildingInput) {
  return {
    name: input.name,
    description: input.description,
    photo_url: input.photoUrl,
    photo_public_id: input.photoPublicId,
    lat: input.lat,
    lng: input.lng,
    opening_hours: input.openingHours,
  };
}

export function locationInsertBody(
  schoolId: string,
  input: LocationInput,
) {
  return {
    school_id: schoolId,
    building_id: input.buildingId,
    name: input.name,
    category: input.category,
    description: input.description,
    photo_url: input.photoUrl,
    photo_public_id: input.photoPublicId,
    lat: input.lat,
    lng: input.lng,
    visitor_accessible: input.visitorAccessible,
  };
}

export function locationUpdateBody(input: LocationInput) {
  return {
    building_id: input.buildingId,
    name: input.name,
    category: input.category,
    description: input.description,
    photo_url: input.photoUrl,
    photo_public_id: input.photoPublicId,
    lat: input.lat,
    lng: input.lng,
    visitor_accessible: input.visitorAccessible,
  };
}

export function indoorPlaceInsertBody(
  schoolId: string,
  input: IndoorPlaceInput,
) {
  return {
    school_id: schoolId,
    building_id: input.buildingId,
    floor: input.floor,
    name: input.name,
    type: input.type,
    description: input.description,
    photo_url: input.photoUrl,
    photo_public_id: input.photoPublicId,
  };
}

export function indoorPlaceUpdateBody(input: IndoorPlaceInput) {
  return {
    building_id: input.buildingId,
    floor: input.floor,
    name: input.name,
    type: input.type,
    description: input.description,
    photo_url: input.photoUrl,
    photo_public_id: input.photoPublicId,
  };
}
