"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from "@react-google-maps/api";
import { Search } from "lucide-react";

const GOOGLE_API_KEY = "AIzaSyB6AWOX0gsxcRZ8LGcGYPTUvjQEfF4wKFc";
const DEFAULT_CENTER = { lat: 11.5564, lng: 104.9282 };
const LIBRARIES: "places"[] = ["places"];

type LatLng = { lat: number; lng: number };

type Props = {
  value: LatLng | null;
  // Without it the map only shows the pin: no search, dragging or removing.
  onChange?: (coords: LatLng | null) => void;
};

const round = (n: number) => Math.round(n * 1e6) / 1e6;

// Typed coordinates as a pin, or null until both boxes hold a real position.
function parseCoords(lat: string, lng: string): LatLng | null {
  if (!lat.trim() || !lng.trim()) return null;
  const coords = { lat: round(Number(lat)), lng: round(Number(lng)) };
  return Math.abs(coords.lat) <= 90 && Math.abs(coords.lng) <= 180 ? coords : null;
}

// A map with one drop-location pin, and its latitude and longitude underneath.
export default function LocationMap({ value, onChange }: Props) {
  const t = useTranslations("request");
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_API_KEY,
    libraries: LIBRARIES,
  });
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  // Where the map opens. Kept fixed, so re-rendering the form never moves a map
  // the applicant has panned or zoomed.
  const [start] = useState(() => ({ center: value ?? DEFAULT_CENTER, zoom: value ? 15 : 13 }));

  // What is being typed in the two boxes; null shows the pin's own position.
  const [typed, setTyped] = useState<{ lat: string; lng: string } | null>(null);
  const shown = typed ?? { lat: String(value?.lat ?? ""), lng: String(value?.lng ?? "") };

  // Sets the pin from the map: the boxes follow it.
  const setPin = (coords: LatLng | null) => {
    setTyped(null);
    onChange?.(coords);
  };

  // A click or the end of a drag places the pin.
  const placePin = (e: google.maps.MapMouseEvent) => {
    if (e.latLng) setPin({ lat: round(e.latLng.lat()), lng: round(e.latLng.lng()) });
  };

  // The saved pin always matches the boxes: none until both are valid.
  const type = (axis: "lat" | "lng", text: string) => {
    const next = { ...shown, [axis]: text };
    setTyped(next);
    const coords = parseCoords(next.lat, next.lng);
    onChange?.(coords);
    if (coords) mapRef.current?.panTo(coords);
  };

  const onPlaceChanged = () => {
    const location = autocompleteRef.current?.getPlace()?.geometry?.location;
    if (!location) return;
    const coords = { lat: round(location.lat()), lng: round(location.lng()) };
    setPin(coords);
    mapRef.current?.panTo(coords);
    mapRef.current?.setZoom(17);
  };

  return (
    <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
      {onChange && isLoaded && (
        <div className="border-b border-slate-200 p-2">
          <Autocomplete
            onLoad={(ac) => {
              autocompleteRef.current = ac;
            }}
            onPlaceChanged={onPlaceChanged}
            options={{ componentRestrictions: { country: "kh" } }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={t("mapSearch")}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </Autocomplete>
        </div>
      )}

      <div className="h-64 w-full sm:h-80">
        {isLoaded ? (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "100%" }}
            center={start.center}
            zoom={start.zoom}
            onClick={onChange ? placePin : undefined}
            onLoad={(map) => {
              mapRef.current = map;
            }}
            options={{
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: false,
              // Scrolling the page doesn't zoom the map by accident.
              gestureHandling: "cooperative",
            }}
          >
            {value && <Marker position={value} draggable={!!onChange} onDragEnd={placePin} />}
          </GoogleMap>
        ) : (
          <div className="flex h-full w-full animate-pulse items-center justify-center bg-slate-100 text-sm text-slate-400">
            {t("mapLoading")}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-200 bg-slate-50 p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {(["lat", "lng"] as const).map((axis) => (
            <label key={axis} className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">
                {t(axis === "lat" ? "mapLat" : "mapLng")}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={shown[axis]}
                readOnly={!onChange}
                placeholder={String(DEFAULT_CENTER[axis])}
                onChange={(e) => type(axis, e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
          ))}
        </div>
        {onChange && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {typed?.lat.trim() && typed.lng.trim() && !value ? (
              <span className="text-red-600">{t("mapInvalid")}</span>
            ) : (
              <span className="text-slate-500">{t("mapHint")}</span>
            )}
            {(value || typed) && (
              <button
                type="button"
                onClick={() => setPin(null)}
                className="text-red-500 hover:underline"
              >
                {t("mapRemove")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
