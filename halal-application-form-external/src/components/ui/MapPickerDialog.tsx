"use client";

import { useCallback, useRef, useState } from "react";
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from "@react-google-maps/api";
import { Search } from "lucide-react";

const GOOGLE_API_KEY = "AIzaSyB6AWOX0gsxcRZ8LGcGYPTUvjQEfF4wKFc";
const DEFAULT_CENTER = { lat: 11.5564, lng: 104.9282 };
const LIBRARIES: "places"[] = ["places"];

type LatLng = { lat: number; lng: number };

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (coords: LatLng) => void;
  labelFn: (km: string, en: string) => string;
  // The pin to start from (mount the dialog when opening it).
  value?: LatLng | null;
  // Only show the pin: no search, dragging or confirming.
  readOnly?: boolean;
};

export default function MapPickerDialog({
  open,
  onClose,
  onSelect,
  labelFn,
  value,
  readOnly,
}: Props) {
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_API_KEY,
    libraries: LIBRARIES,
  });

  const [marker, setMarker] = useState<LatLng | null>(value ?? null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);

  // A click or the end of a drag places the pin.
  const onMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    if (!e.latLng) return;
    const lat = Math.round(e.latLng.lat() * 1e6) / 1e6;
    const lng = Math.round(e.latLng.lng() * 1e6) / 1e6;
    setMarker({ lat, lng });
  }, []);

  const onPlaceChanged = () => {
    const place = autocompleteRef.current?.getPlace();
    if (!place?.geometry?.location) return;
    const lat = Math.round(place.geometry.location.lat() * 1e6) / 1e6;
    const lng = Math.round(place.geometry.location.lng() * 1e6) / 1e6;
    setMarker({ lat, lng });
    mapRef.current?.panTo({ lat, lng });
    mapRef.current?.setZoom(17);
  };

  const handleConfirm = () => {
    if (!marker) return;
    onSelect(marker);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-800">
            {labelFn("ជ្រើសរើសទីតាំង", "Select Location")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-slate-100 text-slate-500 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Search */}
        <div className={readOnly ? "hidden" : "px-5 py-3 border-b border-slate-200"}>
          {isLoaded ? (
            <Autocomplete
              onLoad={(ac) => {
                autocompleteRef.current = ac;
              }}
              onPlaceChanged={onPlaceChanged}
              options={{ componentRestrictions: { country: "kh" } }}
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={labelFn("ស្វែងរកទីតាំង...", "Search location...")}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </Autocomplete>
          ) : (
            <div className="h-10 animate-pulse bg-slate-100 rounded-lg" />
          )}
        </div>

        {/* Map */}
        <div className="h-80 w-full">
          {isLoaded ? (
            <GoogleMap
              mapContainerStyle={{ width: "100%", height: "100%" }}
              center={marker ?? DEFAULT_CENTER}
              zoom={marker ? 15 : 13}
              onClick={readOnly ? undefined : onMapClick}
              onLoad={(map) => {
                mapRef.current = map;
              }}
              options={{
                streetViewControl: false,
                mapTypeControl: false,
                fullscreenControl: false,
              }}
            >
              {marker && <Marker position={marker} draggable={!readOnly} onDragEnd={onMapClick} />}
            </GoogleMap>
          ) : (
            <div className="h-full w-full animate-pulse bg-slate-100 flex items-center justify-center text-sm text-slate-400">
              {labelFn("កំពុងផ្ទុកផែនទី...", "Loading map...")}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-slate-50">
          <span className="text-xs text-slate-500 font-mono">
            {marker
              ? `${marker.lat}, ${marker.lng}`
              : labelFn("ចុចលើផែនទីដើម្បីជ្រើសរើសទីតាំង", "Click on the map to select a location")}
          </span>
          <button
            type="button"
            hidden={readOnly}
            onClick={handleConfirm}
            disabled={!marker}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {labelFn("ជ្រើសរើសទីតាំងនេះ", "Select this location")}
          </button>
        </div>
      </div>
    </div>
  );
}
