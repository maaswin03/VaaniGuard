"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  LngLatBounds,
  Map as MLMap,
  Marker,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { worst, type Level } from "@/lib/sensors";
import { initials, lngLatOf, pathLengthM, type Area, type LngLat, type Location, type Path, type Point, type Report, type Worker } from "@/lib/control/model";

export type MapMode = "view" | "pin" | "area" | "path" | "place";
export type Selection = { kind: "location" | "path" | "area"; id: string } | null;

// Copied into public/ by scripts/copy-map-worker.mjs on npm install.
setWorkerUrl("/maplibre-gl-worker.mjs");

// Free, no-key basemaps: OpenFreeMap dark vector style, with Esri imagery as an optional satellite layer.
const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
const SATELLITE_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const PATH_COLOR = ["match", ["get", "kind"], "Tunnel", "#a78bfa", "Drift", "#60a5fa", "Cable duct", "#94a3b8", "#d4a24c"];
const AREA_COLOR = ["match", ["get", "kind"], "Mine block", "#60a5fa", "Restricted", "#ef4444", "#f2b705"];
const DEFAULT_CENTER: LngLat = [80.2707, 13.0827];

type FC = GeoJSON.FeatureCollection;
const fc = (features: GeoJSON.Feature[]): FC => ({ type: "FeatureCollection", features });

interface Props {
  basemap: "streets" | "satellite";
  areas: Area[];
  locations: Location[];
  paths: Path[];
  points: Point[];
  workers: Worker[];
  levels: Record<string, Level>;
  reports: Report[];
  mode: MapMode;
  draftArea: LngLat[];
  pathStart: string | null;
  selection: Selection;
  focus: { at: LngLat; zoom: number; key: number } | null;
  onMapClick: (at: LngLat) => void;
  onLocationClick: (id: string) => void;
  onPathClick: (id: string) => void;
  onAreaClick: (id: string) => void;
  onMove: (id: string, at: LngLat) => void;
}

export function pointPosition(p: Point, paths: Path[], locations: Location[]): LngLat | null {
  if (p.locationId) {
    const l = locations.find((x) => x.id === p.locationId);
    return l ? lngLatOf(l) : null;
  }
  const path = paths.find((x) => x.id === p.pathId);
  if (!path) return null;
  const a = locations.find((x) => x.id === path.fromId);
  const b = locations.find((x) => x.id === path.toId);
  const pa = a && lngLatOf(a);
  const pb = b && lngLatOf(b);
  const len = pathLengthM(path, locations);
  if (!pa || !pb || !len) return null;
  const t = Math.min(1, Math.max(0, (p.chainageM ?? 0) / len));
  return [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t];
}

export default function GeoMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const areaLabels = useRef(new Map<string, Marker>());
  // The map whose style has finished loading. React may create and discard a map before it loads (development
  // double-mount, hot reload), so style changes only go to a map that is both current and loaded.
  const [loaded, setLoaded] = useState<MLMap | null>(null);

  const handleClick = useEffectEvent((at: LngLat, hit: { path?: string; area?: string }) => {
    if (props.mode === "view" && hit.path) return props.onPathClick(hit.path);
    if (props.mode === "view" && hit.area) return props.onAreaClick(hit.area);
    props.onMapClick(at);
  });
  const handleMarker = useEffectEvent((id: string) => props.onLocationClick(id));
  const handleMove = useEffectEvent((id: string, at: LngLat) => props.onMove(id, at));

  useEffect(() => {
    if (!container.current) return;
    const located = props.locations.map(lngLatOf).filter((x): x is LngLat => !!x);
    const m = new MLMap({
      container: container.current,
      style: STYLE_URL,
      center: located[0] ?? DEFAULT_CENTER,
      zoom: 16,
      attributionControl: { compact: true },
    });
    // The dark style references a few pattern images it doesn't ship (for example "wood-pattern"). Supply a transparent
    // pixel through the resolver, which MapLibre consults before it warns about a missing image.
    m.setMissingStyleImageResolver((id) => {
      if (!m.hasImage(id)) m.addImage(id, { width: 1, height: 1, data: new Uint8Array(4) });
    });
    m.addControl(new NavigationControl({ showCompass: true }), "top-right");
    m.addControl(new ScaleControl({ unit: "metric" }), "bottom-left");
    if (located.length > 1) {
      const b = new LngLatBounds(located[0], located[0]);
      located.forEach((p) => b.extend(p));
      m.fitBounds(b, { padding: 80, duration: 0, maxZoom: 18 });
    }
    m.on("load", () => {
      m.addSource("satellite", { type: "raster", tiles: [SATELLITE_TILES], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri" });
      m.addLayer({ id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } });
      const empty = fc([]);
      for (const id of ["areas", "paths", "path-points", "draft"]) m.addSource(id, { type: "geojson", data: empty });
      m.addLayer({ id: "areas-fill", type: "fill", source: "areas", paint: { "fill-color": AREA_COLOR as never, "fill-opacity": ["case", ["get", "selected"], 0.18, 0.08] } });
      m.addLayer({
        id: "areas-line",
        type: "line",
        source: "areas",
        paint: { "line-color": AREA_COLOR as never, "line-width": ["case", ["get", "selected"], 2.5, 1.5], "line-dasharray": [3, 2] },
      });
      m.addLayer({
        id: "paths-casing",
        type: "line",
        source: "paths",
        layout: { "line-cap": "round" },
        paint: { "line-color": "#ffffff", "line-width": ["case", ["get", "selected"], 10, 0], "line-opacity": 0.35 },
      });
      m.addLayer({
        id: "paths-line",
        type: "line",
        source: "paths",
        layout: { "line-cap": "round" },
        paint: { "line-color": PATH_COLOR as never, "line-width": 5 },
      });
      m.addLayer({
        id: "path-points",
        type: "circle",
        source: "path-points",
        paint: {
          "circle-radius": ["case", ["get", "report"], 6, 4],
          "circle-color": ["case", ["get", "report"], "#f59e0b", "#e4e4e7"],
          "circle-stroke-color": "#07090c",
          "circle-stroke-width": 1.5,
        },
      });
      m.addLayer({ id: "draft-fill", type: "fill", source: "draft", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#f2b705", "fill-opacity": 0.12 } });
      m.addLayer({ id: "draft-line", type: "line", source: "draft", paint: { "line-color": "#f2b705", "line-width": 2 } });
      m.addLayer({
        id: "draft-vertex",
        type: "circle",
        source: "draft",
        filter: ["==", ["geometry-type"], "Point"],
        paint: { "circle-radius": 5, "circle-color": "#f2b705", "circle-stroke-color": "#07090c", "circle-stroke-width": 1.5 },
      });
      if (map.current === m) setLoaded(m);
    });
    m.on("click", (e) => {
      const near = m.queryRenderedFeatures(
        [
          [e.point.x - 6, e.point.y - 6],
          [e.point.x + 6, e.point.y + 6],
        ],
        { layers: ["paths-line", "areas-fill"].filter((l) => m.getLayer(l)) },
      );
      const path = near.find((f) => f.layer.id === "paths-line")?.properties?.id as string | undefined;
      const area = near.find((f) => f.layer.id === "areas-fill")?.properties?.id as string | undefined;
      handleClick([e.lngLat.lng, e.lngLat.lat], { path, area });
    });
    m.on("mousemove", "paths-line", () => (m.getCanvas().style.cursor = "pointer"));
    m.on("mouseleave", "paths-line", () => (m.getCanvas().style.cursor = ""));
    map.current = m;
    const pins = markers.current;
    const labels = areaLabels.current;
    return () => {
      pins.forEach((mk) => mk.remove());
      labels.forEach((mk) => mk.remove());
      pins.clear();
      labels.clear();
      m.remove();
      map.current = null;
    };
    // The map is created once; data updates are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = loaded;
    if (!m || m !== map.current || !m.getLayer("satellite")) return;
    m.setLayoutProperty("satellite", "visibility", props.basemap === "satellite" ? "visible" : "none");
  }, [props.basemap, loaded]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.getCanvas().style.cursor = props.mode === "view" ? "" : "crosshair";
  }, [props.mode]);

  useEffect(() => {
    const m = loaded;
    if (!m || m !== map.current || !m.getSource("areas")) return;
    const sel = props.selection;
    const openReportPoints = new Set(props.reports.filter((r) => !r.reviewedAt && r.pointId).map((r) => r.pointId));
    (m.getSource("areas") as GeoJSONSource).setData(
      fc(
        props.areas.map((a) => ({
          type: "Feature",
          properties: { id: a.id, kind: a.kind, selected: sel?.kind === "area" && sel.id === a.id },
          geometry: { type: "Polygon", coordinates: [[...a.outline, a.outline[0]]] },
        })),
      ),
    );
    (m.getSource("paths") as GeoJSONSource).setData(
      fc(
        props.paths.flatMap((p) => {
          const a = props.locations.find((l) => l.id === p.fromId);
          const b = props.locations.find((l) => l.id === p.toId);
          const pa = a && lngLatOf(a);
          const pb = b && lngLatOf(b);
          if (!pa || !pb) return [];
          return [
            {
              type: "Feature" as const,
              properties: { id: p.id, kind: p.kind, selected: sel?.kind === "path" && sel.id === p.id },
              geometry: { type: "LineString" as const, coordinates: [pa, pb] },
            },
          ];
        }),
      ),
    );
    (m.getSource("path-points") as GeoJSONSource).setData(
      fc(
        props.points.flatMap((p) => {
          if (!p.pathId) return [];
          const at = pointPosition(p, props.paths, props.locations);
          return at ? [{ type: "Feature" as const, properties: { id: p.id, report: openReportPoints.has(p.id) }, geometry: { type: "Point" as const, coordinates: at } }] : [];
        }),
      ),
    );
    const draft: GeoJSON.Feature[] = props.draftArea.map((v) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: v } }));
    if (props.draftArea.length >= 3) {
      draft.push({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...props.draftArea, props.draftArea[0]]] } });
    } else if (props.draftArea.length === 2) {
      draft.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: props.draftArea } });
    }
    (m.getSource("draft") as GeoJSONSource).setData(fc(draft));
  }, [loaded, props.areas, props.paths, props.points, props.locations, props.reports, props.draftArea, props.selection]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set<string>();
    for (const l of props.locations) {
      const at = lngLatOf(l);
      if (!at) continue;
      seen.add(l.id);
      const crew = props.workers.filter((w) => w.assignment?.locationId === l.id && w.helmetId);
      const status = crew.length ? worst(...crew.map((w) => props.levels[w.id])) : "idle";
      const sos = crew.some((w) => w.sos);
      const openReports = props.reports.filter((r) => r.locationId === l.id && !r.reviewedAt).length;
      const selected = props.selection?.kind === "location" && props.selection.id === l.id;
      const pending = props.pathStart === l.id;
      let mk = markers.current.get(l.id);
      if (!mk) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "vg-pin";
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          handleMarker(l.id);
        });
        mk = new Marker({ element: el, anchor: "top", offset: [0, -11] }).setLngLat(at).addTo(m);
        mk.on("dragend", () => {
          const p = mk!.getLngLat();
          handleMove(l.id, [p.lng, p.lat]);
        });
        markers.current.set(l.id, mk);
      }
      mk.setLngLat(at);
      mk.setDraggable(selected && props.mode === "view");
      renderPin(mk.getElement(), { l, status, sos, crew, openReports, selected, pending });
    }
    for (const [id, mk] of markers.current) {
      if (!seen.has(id)) {
        mk.remove();
        markers.current.delete(id);
      }
    }
  }, [props.locations, props.workers, props.levels, props.reports, props.selection, props.pathStart, props.mode]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set<string>();
    for (const a of props.areas) {
      seen.add(a.id);
      const cx = a.outline.reduce((s, p) => s + p[0], 0) / a.outline.length;
      const top = a.outline.reduce((best, p) => (p[1] > best[1] ? p : best), a.outline[0]);
      let mk = areaLabels.current.get(a.id);
      if (!mk) {
        const el = document.createElement("div");
        el.className = "vg-area-label";
        mk = new Marker({ element: el, anchor: "bottom" }).setLngLat([cx, top[1]]).addTo(m);
        areaLabels.current.set(a.id, mk);
      }
      mk.setLngLat([cx, top[1]]);
      mk.getElement().textContent = `${a.name} · ${a.kind}`;
    }
    for (const [id, mk] of areaLabels.current) {
      if (!seen.has(id)) {
        mk.remove();
        areaLabels.current.delete(id);
      }
    }
  }, [props.areas]);

  useEffect(() => {
    if (props.focus) map.current?.flyTo({ center: props.focus.at, zoom: props.focus.zoom, duration: 900 });
  }, [props.focus]);

  return <div ref={container} className="h-full w-full" />;
}

function renderPin(
  el: HTMLElement,
  o: { l: Location; status: Level | "idle"; sos: boolean; crew: Worker[]; openReports: number; selected: boolean; pending: boolean },
) {
  el.dataset.status = o.status;
  el.dataset.sos = String(o.sos);
  el.dataset.selected = String(o.selected || o.pending);
  el.dataset.shape = o.l.type === "Manhole" ? "round" : "square";
  el.title = `${o.l.id} · ${o.l.type}, ${o.l.depthM} m`;
  el.replaceChildren();
  const dot = document.createElement("span");
  dot.className = "vg-pin-dot";
  el.append(dot);
  if (o.openReports) {
    const badge = document.createElement("span");
    badge.className = "vg-pin-badge";
    badge.textContent = String(o.openReports);
    dot.append(badge);
  }
  const label = document.createElement("span");
  label.className = "vg-pin-label";
  label.textContent = o.l.id;
  el.append(label);
  if (o.crew.length) {
    const crew = document.createElement("span");
    crew.className = "vg-pin-crew";
    crew.textContent = o.crew.map((w) => initials(w.name)).join(" · ");
    el.append(crew);
  }
}
