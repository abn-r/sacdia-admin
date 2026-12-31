"use client";

import { APIProvider, Map, Marker } from "@vis.gl/react-google-maps";
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

export type ClubCoordinates = { lat: number; lng: number };

/** Valid coordinates from the club's JSON column, or null (missing, zero or out of range). */
export function clubCoordinates(value: unknown): ClubCoordinates | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { lat?: unknown; lng?: unknown };
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** The Maps key, or null: without it the club data card has no map column. */
export function mapsApiKey(): string | null {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || null;
}

/**
 * Read-only map of where the club meets, with the coordinates and a link that
 * opens them in Google Maps. Fills the box it is given.
 */
export function ClubLocationMap({ coords, apiKey }: { coords: ClubCoordinates; apiKey: string }) {
  const t = useTranslations("people.clubDetail.general");
  const label = `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;
  const href = `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;

  return (
    <div className="relative h-full min-h-60 bg-muted">
      <div className="absolute inset-0" role="img" aria-label={t("mapLabel")}>
        <APIProvider apiKey={apiKey}>
          <Map
            defaultCenter={coords}
            defaultZoom={16}
            disableDefaultUI
            gestureHandling="cooperative"
            clickableIcons={false}
            style={{ width: "100%", height: "100%" }}
          >
            <Marker position={coords} />
          </Map>
        </APIProvider>
      </div>
      <div className="absolute inset-x-2.5 bottom-2.5 flex min-h-[34px] items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1 text-muted-foreground text-xs shadow-md">
        <span className="tabular-nums">{label}</span>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
        >
          {t("openInMaps")}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
