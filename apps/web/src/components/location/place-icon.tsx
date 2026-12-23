import {
  BookOpen,
  Building2,
  FlaskConical,
  MapPin,
  Presentation,
  type LucideIcon,
} from 'lucide-react';

export type PlaceIconTone = 'blue' | 'orange' | 'purple';

export type PlaceIconChoice = {
  Icon: LucideIcon;
  tone: PlaceIconTone;
};

export function placeIconFor(
  label: string,
  kind: 'building' | 'location' = 'location',
): PlaceIconChoice {
  const normalized = label.toLowerCase();

  if (normalized.includes('lab')) {
    return {
      Icon: FlaskConical,
      tone: 'orange',
    };
  }

  if (normalized.includes('librar')) {
    return {
      Icon: BookOpen,
      tone: 'purple',
    };
  }

  if (
    normalized.includes('lecture')
    || normalized.includes('theatre')
    || normalized.includes('hall')
  ) {
    return {
      Icon: Presentation,
      tone: 'blue',
    };
  }

  if (kind === 'building' || normalized.includes('building')) {
    return {
      Icon: Building2,
      tone: 'blue',
    };
  }

  return {
    Icon: MapPin,
    tone: 'blue',
  };
}
