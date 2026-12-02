import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import clsx from 'clsx';
import L from 'leaflet';
import 'leaflet.markercluster';
import { useEffect, useRef } from 'react';

export type LatLng = { lat: number; lng: number };
export type MapPoint = LatLng & { id: string };

const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const MIN_ZOOM = 3;
const MAX_ZOOM = 14;

const PERSON_ICON = L.divIcon({
  className: 'block size-marker -translate-1/2 rounded-circle border-2 border-surface bg-accent shadow-card',
  iconSize: undefined,
});

const YOU_ICON = L.divIcon({
  className:
    'flex! w-max -translate-1/2 items-center rounded-pill border-2 border-surface bg-text px-2xs text-caption font-strong text-background shadow-card',
  html: 'You',
  iconSize: undefined,
});

function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  return L.divIcon({
    className:
      'flex! size-cluster -translate-1/2 items-center justify-center rounded-circle border-2 border-surface bg-accent text-small font-strong text-on-accent shadow-card',
    html: String(cluster.getChildCount()),
    iconSize: undefined,
  });
}

type MapViewProps = {
  label: string;
  center: LatLng;
  zoom?: number;
  points?: MapPoint[];
  you?: LatLng | null;
  onSelect?: (id: string) => void;
  onMoveEnd?: (bounds: L.LatLngBounds) => void;
  tiles?: boolean;
  interactive?: boolean;
  className?: string;
};

export function MapView({
  label,
  center,
  zoom = 12,
  points = [],
  you = null,
  onSelect,
  onMoveEnd,
  tiles = true,
  interactive = true,
  className,
}: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const callbacks = useRef({ onSelect, onMoveEnd });

  useEffect(() => {
    callbacks.current = { onSelect, onMoveEnd };
  });

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, {
      center: [center.lat, center.lng],
      zoom,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: [
        [-85, -180],
        [85, 180],
      ],
      attributionControl: false,
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      keyboard: interactive,
    });
    L.control.attribution({ prefix: false }).addAttribution(ATTRIBUTION).addTo(instance);
    if (tiles) L.tileLayer(TILES, { minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM }).addTo(instance);
    instance.on('moveend', () => callbacks.current.onMoveEnd?.(instance.getBounds()));
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, [center.lat, center.lng, zoom, tiles, interactive]);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const group = L.layerGroup().addTo(instance);
    const clusters = L.markerClusterGroup({
      iconCreateFunction: clusterIcon,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 48,
    });
    for (const point of points) {
      const marker = L.marker([point.lat, point.lng], { icon: PERSON_ICON, title: 'Open the profile preview', alt: 'Person' });
      marker.on('click', () => callbacks.current.onSelect?.(point.id));
      clusters.addLayer(marker);
    }
    group.addLayer(clusters);
    if (you) L.marker([you.lat, you.lng], { icon: YOU_ICON, keyboard: false, interactive: false }).addTo(group);
    layer.current = group;
    return () => {
      group.remove();
      layer.current = null;
    };
  }, [points, you, center.lat, center.lng, zoom, tiles, interactive]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={label}
      className={clsx('z-0 w-full overflow-hidden rounded-card bg-surface-muted! font-body!', className)}
    />
  );
}
