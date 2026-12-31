import {
  Armchair,
  BookOpen,
  Building2,
  FlaskConical,
  MapPin,
  MonitorCheck,
  Presentation,
  ShoppingBasket,
  Wifi,
  type LucideIcon,
} from 'lucide-react';

export type PlaceIconTone = 'blue' | 'green' | 'orange' | 'purple';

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

  if (normalized.includes('cbt')) {
    return {
      Icon: MonitorCheck,
      tone: 'green',
    };
  }

  if (normalized.includes('ict')) {
    return {
      Icon: Wifi,
      tone: 'blue',
    };
  }

  if (normalized.includes('mini mart') || normalized.includes('mart')) {
    return {
      Icon: ShoppingBasket,
      tone: 'orange',
    };
  }

  if (normalized.includes('relax')) {
    return {
      Icon: Armchair,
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
