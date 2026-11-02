"use client";

import "leaflet/dist/leaflet.css";
import * as L from "leaflet";
import { useEffect, useEffectEvent, useRef } from "react";
import type { Grade } from "@/lib/grade";

export type MapPin = { id: string; lat: number; lng: number; grade: Grade; picked: boolean; title: string; detail: string };

const NYC: L.LatLngTuple = [40.73, -73.95];
// Better grades, prospects and the selected building draw on top.
const layerRank = (p: MapPin, selectedId: string | null) => "DCBA".indexOf(p.grade) + (p.picked ? 4 : 0) + (p.id === selectedId ? 8 : 0);

// Pins for the buildings in the list, colored by grade (see .prospect-map in
// globals.css). Leaflet needs window, so load this with next/dynamic and
// ssr: false. Tiles come from OpenStreetMap.
export default function ProspectMap({ pins, selectedId, onSelect }: { pins: MapPin[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<{ map: L.Map; pins: L.LayerGroup; fitted: string } | null>(null);
  const select = useEffectEvent((id: string) => onSelect(id));

  useEffect(() => {
    const m = L.map(el.current!, { center: NYC, zoom: 11, scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    // Wheel zoom only once the map has focus, so the page scrolls past it.
    m.on("focus", () => m.scrollWheelZoom.enable());
    m.on("blur", () => m.scrollWheelZoom.disable());
    map.current = { map: m, pins: L.layerGroup().addTo(m), fitted: "" };
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const current = map.current;
    if (!current) return;
    current.pins.clearLayers();
    for (const p of [...pins].sort((a, b) => layerRank(a, selectedId) - layerRank(b, selectedId))) {
      const selected = p.id === selectedId;
      const tip = document.createElement("div");
      tip.append(Object.assign(document.createElement("strong"), { textContent: p.title }), Object.assign(document.createElement("div"), { textContent: p.detail }));
      L.circleMarker([p.lat, p.lng], {
        radius: selected ? 9 : p.picked ? 7 : 6,
        className: `pin pin-${p.grade}${p.picked ? " pin-picked" : ""}${selected ? " pin-selected" : ""}`,
      })
        .bindTooltip(tip, { direction: "top", offset: [0, -6] })
        .on("click", () => select(p.id))
        .addTo(current.pins);
    }
    // Refit only when the set of buildings changes, not on a new selection.
    const key = pins.map((p) => p.id).join(",");
    if (pins.length > 0 && key !== current.fitted) {
      current.map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [24, 24], maxZoom: 15 });
      current.fitted = key;
    }
  }, [pins, selectedId]);

  return <div ref={el} className="h-full w-full" aria-label="Map of the buildings in the list" />;
}
