"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { getPetFallbackLabel, type LostFoundPost } from "@/lib/lostFoundUtils";

interface LostFoundMapProps {
  mode: "picker" | "viewer";
  lat?: number | null;
  lng?: number | null;
  onPick?: (lat: number, lng: number) => void;
  posts?: LostFoundPost[];
  onSelectPost?: (post: LostFoundPost) => void;
  heightClass?: string;
}

const DEFAULT_CENTER: [number, number] = [16.1851, 103.3026]; // Maha Sarakham

const escapeHtml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const PAW_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>`;
const PIN_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>`;

const createPinIcon = (options: {
  color: string;
  iconSvg?: string;
  imageUrl?: string;
  badgeText?: string;
  pulse?: boolean;
}) => {
  const { color, iconSvg = PAW_ICON_SVG, imageUrl, badgeText, pulse } = options;
  const safeImg = imageUrl ? escapeHtml(imageUrl) : "";
  const safeBadge = badgeText ? escapeHtml(badgeText) : "";

  const innerContent = safeImg
    ? `<img src="${safeImg}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px;display:block;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><span style="display:none;width:100%;height:100%;align-items:center;justify-content:center;color:${color};">${iconSvg}</span>`
    : `<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;color:${color};">${iconSvg}</span>`;

  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-5px;border-radius:9999px;background:${color};opacity:0.32;animation:smilepet-pin-pulse 1.8s cubic-bezier(0,0,0.2,1) infinite;pointer-events:none;"></span>`
    : "";

  const miniBadge = safeBadge
    ? `<span style="position:absolute;top:-5px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:9999px;background:#0f172a;color:#fff;border:2px solid #fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,0.25);">${safeBadge}</span>`
    : "";

  return L.divIcon({
    className: "custom-lost-found-pin",
    html: `
      <div style="position:relative;width:44px;height:52px;display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 5px 8px rgba(15,23,42,0.28));">
        ${pulseRing}
        <div style="position:relative;width:40px;height:40px;border-radius:9999px;background:#fff;border:3.5px solid ${color};overflow:hidden;z-index:2;">
          ${innerContent}
        </div>
        ${miniBadge}
        <div style="width:0;height:0;margin-top:-3px;border-left:7px solid transparent;border-right:7px solid transparent;border-top:11px solid ${color};z-index:1;"></div>
      </div>
    `,
    iconSize: [44, 52],
    iconAnchor: [22, 50],
    popupAnchor: [0, -46],
  });
};

export default function LostFoundMap({
  mode,
  lat,
  lng,
  onPick,
  posts = [],
  onSelectPost,
  heightClass = "h-64",
}: LostFoundMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPick);
  const onSelectPostRef = useRef(onSelectPost);

  useEffect(() => {
    onPickRef.current = onPick;
    onSelectPostRef.current = onSelectPost;
  }, [onPick, onSelectPost]);

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      typeof lat === "number" && typeof lng === "number" ? [lat, lng] : DEFAULT_CENTER;
    const initialZoom =
      typeof lat === "number" && typeof lng === "number"
        ? 15
        : mode === "viewer" && posts.length > 1
          ? 6
          : 12;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      scrollWheelZoom: mode === "viewer",
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    // Ensure Leaflet recalculates size when flex/split containers settle or resize
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(containerRef.current);
    }

    if (mode === "picker") {
      map.on("click", (e: L.LeafletMouseEvent) => {
        onPickRef.current?.(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });
    }

    return () => {
      clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update markers when coordinates or posts change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (mode === "picker") {
      if (typeof lat === "number" && typeof lng === "number") {
        const marker = L.marker([lat, lng], {
          draggable: true,
          icon: createPinIcon({
            color: "#059669",
            iconSvg: PIN_ICON_SVG,
            pulse: true,
          }),
        }).addTo(group);

        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onPickRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });

        map.setView([lat, lng], Math.max(map.getZoom(), 14));
      }
      return;
    }

    // Viewer mode
    const pinnedPosts = posts.filter(
      (p) => typeof p.lat === "number" && typeof p.lng === "number"
    );

    if (pinnedPosts.length === 0) return;

    const bounds: [number, number][] = [];

    pinnedPosts.forEach((p) => {
      const pLat = p.lat as number;
      const pLng = p.lng as number;
      bounds.push([pLat, pLng]);

      const isReunited = p.status === "reunited";
      const isLost = p.type === "lost";
      const pinColor = isReunited ? "#10b981" : isLost ? "#e11d48" : "#059669";
      const badgeText = isReunited ? "✓" : isLost ? "!" : "+";

      const marker = L.marker([pLat, pLng], {
        icon: createPinIcon({
          color: pinColor,
          iconSvg: PAW_ICON_SVG,
          imageUrl: p.imageUrl,
          badgeText,
          pulse: isLost && !isReunited,
        }),
      }).addTo(group);

      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "180px";
      popupEl.innerHTML = `
        <div style="font-family:sans-serif;font-size:12px;line-height:1.4;">
          <strong style="font-size:13px;color:#0f172a;">${
            p.petName || getPetFallbackLabel(p.type, p.species)
          } (${p.species})</strong>
          <div style="color:#475569;margin-top:3px;">พิกัด: ${
            p.province ? `จ.${p.province} ` : ""
          }${p.location}</div>
          <div style="color:#15803d;font-weight:700;margin-top:3px;">โทร: ${p.contactPhone}</div>
        </div>
      `;

      if (onSelectPostRef.current) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "ดูรายละเอียด";
        btn.style.cssText =
          "margin-top:6px;width:100%;padding:5px 8px;border:none;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;font-size:11px;cursor:pointer;";
        btn.onclick = () => onSelectPostRef.current?.(p);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [mode, lat, lng, posts]);

  // Recalculate Leaflet size whenever heightClass changes (e.g. toggling Expand Map)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t1 = setTimeout(() => map.invalidateSize({ animate: false }), 50);
    const t2 = setTimeout(() => map.invalidateSize({ animate: false }), 250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [heightClass]);

  return (
    <>
      <style>{`
        @keyframes smilepet-pin-pulse {
          0% { transform: scale(0.85); opacity: 0.45; }
          70% { transform: scale(1.45); opacity: 0; }
          100% { transform: scale(1.45); opacity: 0; }
        }
      `}</style>
      <div
        className={`w-full ${heightClass} rounded-2xl border border-slate-200 overflow-hidden relative z-0`}
      >
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </>
  );
}
