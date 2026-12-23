'use client';

import {
  Gauge,
} from 'lucide-react';
import {
  useLowData,
} from '@/hooks/use-low-data';

export function LowDataToggle() {
  const {
    lowData,
    isSlowConnection,
    setLowData,
  } = useLowData();
  const description = isSlowConnection && !lowData
    ? 'Slow connection detected. Load the map only after you tap'
    : 'Load the map only after you tap. Uses less data.';

  return (
    <label className="preference-row">
      <span className="preference-icon orange">
        <Gauge aria-hidden="true" />
      </span>
      <span className="preference-copy">
        <strong>Low data mode</strong>
        <span>{description}</span>
      </span>
      <input
        checked={lowData}
        onChange={(event) => {
          setLowData(event.target.checked);
        }}
        type="checkbox"
      />
    </label>
  );
}
