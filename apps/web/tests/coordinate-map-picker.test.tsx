import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const leafletMocks = vi.hoisted(() => {
  const marker = {
    addTo: vi.fn(),
    setLatLng: vi.fn(),
  };
  const layer = {
    addTo: vi.fn(),
  };
  const mapInstance = {
    setView: vi.fn(),
    on: vi.fn(),
    remove: vi.fn(),
    getZoom: vi.fn(() => 17),
  };

  marker.addTo.mockReturnValue(marker);
  layer.addTo.mockReturnValue(layer);
  mapInstance.setView.mockReturnValue(mapInstance);

  const map = vi.fn(() => mapInstance);
  const tileLayer = vi.fn(() => layer);
  const circleMarker = vi.fn(() => marker);

  return {
    circleMarker,
    layer,
    map,
    mapInstance,
    marker,
    tileLayer,
  };
});

vi.mock('leaflet', () => {
  return {
    default: {
      map: leafletMocks.map,
      tileLayer: leafletMocks.tileLayer,
      circleMarker: leafletMocks.circleMarker,
    },
  };
});

import {
  CoordinateMapPicker,
} from '@/components/admin/coordinate-map-picker';
import {
  DEFAULT_OSM_TILE_URL,
  OSM_ATTRIBUTION,
} from '@/lib/osm-map';

function findClickHandler(): (event: {
  latlng: {
    lat: number;
    lng: number;
  };
}) => void {
  const calls = leafletMocks.mapInstance.on.mock.calls as Array<[
    string,
    (event: {
      latlng: {
        lat: number;
        lng: number;
      };
    }) => void,
  ]>;
  const clickCall = calls.find(([eventName]) => {
    return eventName === 'click';
  });

  if (!clickCall) {
    throw new Error('Expected a click handler on the map.');
  }

  return clickCall[1];
}

beforeEach(() => {
  leafletMocks.map.mockClear();
  leafletMocks.tileLayer.mockClear();
  leafletMocks.circleMarker.mockClear();
  leafletMocks.layer.addTo.mockClear();
  leafletMocks.marker.addTo.mockClear();
  leafletMocks.marker.setLatLng.mockClear();
  leafletMocks.mapInstance.setView.mockClear();
  leafletMocks.mapInstance.on.mockClear();
  leafletMocks.mapInstance.remove.mockClear();
  leafletMocks.mapInstance.getZoom.mockClear();
});

describe('coordinate map picker', () => {
  it('loads the map only after the user asks for it', async () => {
    render(
      <CoordinateMapPicker
        lat={null}
        lng={null}
        onPick={vi.fn()}
      />,
    );

    expect(leafletMocks.map).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', {
      name: 'Pick on map',
    }));

    expect(await screen.findByRole('button', {
      name: 'Hide map',
    })).toBeTruthy();

    await waitFor(() => {
      expect(leafletMocks.map).toHaveBeenCalledTimes(1);
    });

    expect(leafletMocks.tileLayer).toHaveBeenCalledWith(
      DEFAULT_OSM_TILE_URL,
      {
        maxZoom: 19,
        attribution: OSM_ATTRIBUTION,
      },
    );
  });

  it('fills the coordinates from a map click', async () => {
    const onPick = vi.fn();

    render(
      <CoordinateMapPicker
        lat={null}
        lng={null}
        onPick={onPick}
      />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Pick on map',
    }));

    await waitFor(() => {
      expect(leafletMocks.mapInstance.on).toHaveBeenCalled();
    });

    findClickHandler()({
      latlng: {
        lat: 7.12345678,
        lng: 5.98765432,
      },
    });

    expect(onPick).toHaveBeenCalledWith({
      lat: 7.123457,
      lng: 5.987654,
    });
    expect(leafletMocks.circleMarker).toHaveBeenCalledWith(
      [
        7.123457,
        5.987654,
      ],
      expect.objectContaining({
        fillColor: '#1d4ed8',
      }),
    );
  });

  it('centres on and marks existing coordinates', async () => {
    render(
      <CoordinateMapPicker
        lat={7.8}
        lng={5.5}
        onPick={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Pick on map',
    }));

    await waitFor(() => {
      expect(leafletMocks.circleMarker).toHaveBeenCalledWith(
        [
          7.8,
          5.5,
        ],
        expect.any(Object),
      );
    });

    expect(leafletMocks.mapInstance.setView).toHaveBeenCalledWith(
      [
        7.8,
        5.5,
      ],
      17,
    );
  });

  it('removes the map when hidden', async () => {
    render(
      <CoordinateMapPicker
        lat={null}
        lng={null}
        onPick={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Pick on map',
    }));
    await screen.findByRole('button', {
      name: 'Hide map',
    });
    await waitFor(() => {
      expect(leafletMocks.map).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Hide map',
    }));

    expect(leafletMocks.mapInstance.remove).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', {
      name: 'Pick on map',
    })).toBeTruthy();
  });
});
