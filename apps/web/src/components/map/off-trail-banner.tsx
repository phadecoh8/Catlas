import {
  LocateFixed,
  RefreshCw,
  TriangleAlert,
  WifiOff,
} from 'lucide-react';

export const REROUTING_MESSAGE =
  'Readjusting and redirecting trail';
export const WEAK_GPS_MESSAGE =
  'GPS signal is weak. Keeping your last good position.';

export function OffTrailBanner({
  isWeakGps,
  isOffTrail,
  isRerouting,
  needsManualReroute,
  onReroute,
}: {
  isWeakGps: boolean;
  isOffTrail: boolean;
  isRerouting: boolean;
  needsManualReroute: boolean;
  onReroute: () => void;
}) {
  const messages: Array<{
    key: string;
    icon: 'weak' | 'off' | 'reroute';
    text: string;
  }> = [];

  if (isWeakGps) {
    messages.push({
      key: 'weak-gps',
      icon: 'weak',
      text: WEAK_GPS_MESSAGE,
    });
  }

  if (isRerouting) {
    messages.push({
      key: 'rerouting',
      icon: 'reroute',
      text: REROUTING_MESSAGE,
    });
  } else if (isOffTrail) {
    messages.push({
      key: 'off-trail',
      icon: 'off',
      text: needsManualReroute
        ? 'You are still off the trail. Automatic re-routes are paused.'
        : 'You are off the trail. Stay safe while we check the route.',
    });
  }

  if (messages.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="map-status-stack"
    >
      {messages.map((message) => {
        return (
          <p
            className={`map-banner map-banner-${message.icon}`}
            key={message.key}
            role="status"
          >
            {message.icon === 'weak' ? (
              <WifiOff aria-hidden="true" />
            ) : null}
            {message.icon === 'off' ? (
              <TriangleAlert aria-hidden="true" />
            ) : null}
            {message.icon === 'reroute' ? (
              <LocateFixed aria-hidden="true" />
            ) : null}
            <span>{message.text}</span>
          </p>
        );
      })}
      {needsManualReroute && !isRerouting ? (
        <button
          className="outline-action map-reroute-action"
          onClick={onReroute}
          type="button"
        >
          <RefreshCw aria-hidden="true" />
          Re-route
        </button>
      ) : null}
    </div>
  );
}
