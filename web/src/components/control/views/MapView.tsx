"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { worst, type Level } from "@/lib/sensors";
import {
  distanceM,
  lngLatOf,
  pathLengthM,
  POINT_KINDS,
  type Area,
  type LngLat,
  type Location,
  type Path,
  type Point,
  type PointKind,
} from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import {
  AddLocationDialog,
  AreaDialog,
  PathDialog,
  PointDialog,
  useGps,
} from "../dialogs";
import Select from "@/components/ui/Select";
import type { MapMode, Selection } from "../map/GeoMap";
import { LongSection, ShaftSection } from "../map/sections";
import {
  Button,
  Card,
  cx,
  Empty,
  ErrorText,
  inputCls,
  PageHeader,
  StatusBadge,
  Tag,
} from "../ui";

const GeoMap = dynamic(() => import("../map/GeoMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-zinc-500">
      Loading map…
    </div>
  ),
});

const HINT: Record<MapMode, string> = {
  view: "Select a pin, path or area. Drag a selected pin to correct its position.",
  pin: "Click the map where the location is.",
  area: "Click the corners of the area, then Finish.",
  path: "Click the start location, then the end location.",
  place: "Click the map where this location is.",
};

function areaM2(outline: LngLat[]) {
  const o = outline[0];
  const pts = outline.map(([lng, lat]) => [
    distanceM(o, [lng, o[1]]) * Math.sign(lng - o[0]),
    distanceM(o, [o[0], lat]) * Math.sign(lat - o[1]),
  ]);
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

function initialSelection(): Selection {
  const id = new URLSearchParams(window.location.search).get("location");
  return id ? { kind: "location", id } : null;
}

export default function MapView() {
  const c = useControl();
  const { state, levels } = c;
  const gps = useGps();
  const [mode, setMode] = useState<MapMode>("view");
  const [basemap, setBasemap] = useState<"streets" | "satellite">("streets");
  const [selection, setSelection] = useState<Selection>(initialSelection);
  const [draftArea, setDraftArea] = useState<LngLat[]>([]);
  const [pathStart, setPathStart] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [pinAt, setPinAt] = useState<LngLat | null>(null);
  const [areaOutline, setAreaOutline] = useState<LngLat[] | null>(null);
  const [pathEnds, setPathEnds] = useState<[string, string] | null>(null);
  const [focus, setFocus] = useState<{
    at: LngLat;
    zoom: number;
    key: number;
  } | null>(null);
  const [error, setError] = useState("");

  const flyTo = (at: LngLat, zoom = 18) =>
    setFocus((f) => ({ at, zoom, key: (f?.key ?? 0) + 1 }));

  function startMode(next: MapMode) {
    setMode(next);
    setDraftArea([]);
    setPathStart(null);
    setError("");
    if (next !== "place") setPlaceId(null);
  }

  function onMapClick(at: LngLat) {
    if (mode === "pin") {
      setPinAt(at);
      startMode("view");
    } else if (mode === "area") {
      setDraftArea((d) => [...d, at]);
    } else if (mode === "place" && placeId) {
      const id = placeId;
      void c
        .moveLocation(id, at)
        .then((r) =>
          r.ok ? setSelection({ kind: "location", id }) : setError(r.error),
        );
      startMode("view");
    } else if (mode === "view") {
      setSelection(null);
    }
  }

  function onLocationClick(id: string) {
    if (mode === "path") {
      if (!pathStart) setPathStart(id);
      else if (pathStart !== id) {
        setPathEnds([pathStart, id]);
        startMode("view");
      }
      return;
    }
    if (mode === "view") setSelection({ kind: "location", id });
  }

  const selLocation =
    selection?.kind === "location" ? c.location(selection.id) : undefined;
  const selPath =
    selection?.kind === "path"
      ? state.paths.find((p) => p.id === selection.id)
      : undefined;
  const selArea =
    selection?.kind === "area"
      ? state.areas.find((a) => a.id === selection.id)
      : undefined;

  return (
    <>
      <PageHeader
        title="Live map"
        description="Pin locations by GPS, outline work areas, and connect them with pipe or tunnel paths. Select anything to see its section view."
      />

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2">
        {(
          [
            ["view", "Select"],
            ["pin", "Add pin"],
            ["area", "Draw area"],
            ["path", "Connect path"],
          ] as const
        ).map(([m, label]) => (
          <Button
            key={m}
            size="sm"
            variant={mode === m ? "primary" : "secondary"}
            onClick={() => startMode(m)}
          >
            {label}
          </Button>
        ))}
        <Button
          size="sm"
          disabled={gps.busy}
          onClick={() =>
            gps.locate((at) => {
              flyTo(at);
              setPinAt(at);
            })
          }
        >
          {gps.busy ? "Getting GPS…" : "Pin my location"}
        </Button>
        <span className="mx-1 h-5 w-px bg-white/10" />
        <div className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5 text-xs">
          {(["streets", "satellite"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBasemap(b)}
              aria-pressed={basemap === b}
              className={cx(
                "rounded px-2.5 py-1 capitalize",
                basemap === b
                  ? "bg-white/10 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-100",
              )}
            >
              {b}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-zinc-400">
          {mode === "path" && pathStart
            ? `From ${pathStart}. Now click the end location.`
            : HINT[mode]}
        </span>
        {mode === "area" && (
          <>
            <Button
              size="sm"
              disabled={draftArea.length === 0}
              onClick={() => setDraftArea((d) => d.slice(0, -1))}
            >
              Undo
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={draftArea.length < 3}
              onClick={() => setAreaOutline(draftArea)}
            >
              Finish ({draftArea.length})
            </Button>
          </>
        )}
        {mode !== "view" && (
          <Button size="sm" variant="ghost" onClick={() => startMode("view")}>
            Cancel
          </Button>
        )}
      </div>
      {(error || gps.error) && (
        <div className="mb-3">
          <ErrorText>{error || gps.error}</ErrorText>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card flush className="overflow-hidden">
          <div className="h-[600px]">
            <GeoMap
              basemap={basemap}
              areas={state.areas}
              locations={state.locations}
              paths={state.paths}
              points={state.points}
              workers={state.workers}
              levels={levels}
              reports={state.reports}
              mode={mode}
              draftArea={draftArea}
              pathStart={pathStart}
              selection={selection}
              focus={focus}
              onMapClick={onMapClick}
              onLocationClick={onLocationClick}
              onPathClick={(id) => setSelection({ kind: "path", id })}
              onAreaClick={(id) => setSelection({ kind: "area", id })}
              onMove={(id, at) =>
                void c
                  .moveLocation(id, at)
                  .then((r) => setError(r.ok ? "" : r.error))
              }
            />
          </div>
        </Card>

        <div className="space-y-5">
          {selLocation ? (
            <LocationPanel
              l={selLocation}
              onClose={() => setSelection(null)}
              onPlace={() => {
                setPlaceId(selLocation.id);
                setMode("place");
              }}
            />
          ) : selPath ? (
            <PathPanel p={selPath} onClose={() => setSelection(null)} />
          ) : selArea ? (
            <AreaPanel a={selArea} onClose={() => setSelection(null)} />
          ) : (
            <SitePanel
              onSelect={(sel, at) => {
                setSelection(sel);
                if (at) flyTo(at);
              }}
              onPlace={(id) => {
                setPlaceId(id);
                setMode("place");
              }}
            />
          )}
        </div>
      </div>

      {selLocation && (
        <Card className="mt-5" title={`Shaft section · ${selLocation.id}`}>
          <ShaftSection
            location={selLocation}
            points={state.points.filter((p) => p.locationId === selLocation.id)}
            crew={state.workers.filter(
              (w) => w.assignment?.locationId === selLocation.id && w.helmetId,
            )}
            reports={state.reports}
          />
        </Card>
      )}
      {selPath && <PathSection p={selPath} />}

      {pinAt && <AddLocationDialog at={pinAt} onClose={() => setPinAt(null)} />}
      {areaOutline && (
        <AreaDialog
          outline={areaOutline}
          onClose={() => setAreaOutline(null)}
          onSaved={() => {
            startMode("view");
          }}
        />
      )}
      {pathEnds && (
        <PathDialog
          fromId={pathEnds[0]}
          toId={pathEnds[1]}
          onClose={() => setPathEnds(null)}
        />
      )}
    </>
  );
}

function PanelHeader({
  title,
  sub,
  onClose,
  right,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
      <div>
        <div className="text-sm font-semibold text-zinc-100">{title}</div>
        {sub && <div className="text-xs text-zinc-500">{sub}</div>}
      </div>
      <div className="flex items-center gap-2">
        {right}
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-zinc-400 hover:text-zinc-100"
          aria-label="Close"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right text-zinc-100">{children}</dd>
    </div>
  );
}

// Removal on the map takes two clicks: the first arms it, the second deletes.
function ConfirmButton({
  label,
  onConfirm,
  disabled,
  title,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  title?: string;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      size="sm"
      variant={armed ? "danger" : "ghost"}
      disabled={disabled}
      title={title}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? "Click again to confirm" : label}
    </Button>
  );
}

function PointList({
  points,
  unit,
  onRemove,
}: {
  points: Point[];
  unit: "depth" | "chainage";
  onRemove: (id: string) => void;
}) {
  const { state } = useControl();
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  if (points.length === 0)
    return <p className="text-xs text-zinc-500">No inspection points yet.</p>;
  return (
    <>
      {editing && (
        <PointDialog pointId={editing} onClose={() => setEditing(null)} />
      )}
      <ul className="divide-y divide-white/[0.05] rounded-md border border-white/[0.08]">
        {points.map((p) => {
          const reports = state.reports.filter(
            (r) => r.pointId === p.id && !r.reviewedAt,
          );
          return (
            <li
              key={p.id}
              className="flex items-start justify-between gap-2 px-3 py-2 text-sm"
            >
              <div className="min-w-0">
                <div className="text-zinc-100">
                  {p.label}{" "}
                  <span className="text-xs text-zinc-500">· {p.kind}</span>
                  {reports.length > 0 && (
                    <span className="ml-1.5">
                      <Tag tone="warning">{reports.length} open report</Tag>
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-500">
                  {unit === "depth"
                    ? `${p.depthM} m deep`
                    : `${p.chainageM} m along`}
                  {p.notes ? ` · ${p.notes}` : ""}
                </div>
              </div>
              <div className="flex shrink-0 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setEditing(p.id)}
                  className="text-zinc-400 hover:text-zinc-100"
                  aria-label={`Edit ${p.label}`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    removing === p.id ? onRemove(p.id) : setRemoving(p.id)
                  }
                  onBlur={() => setRemoving(null)}
                  className={
                    removing === p.id
                      ? "font-medium text-red-400"
                      : "text-zinc-500 hover:text-red-400"
                  }
                  aria-label={`Remove ${p.label}`}
                >
                  {removing === p.id ? "Confirm" : "Remove"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PointForm({
  unit,
  max,
  onAdd,
}: {
  unit: "depth" | "chainage";
  max?: number;
  onAdd: (p: {
    label: string;
    kind: PointKind;
    value: number;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<PointKind>(
    unit === "depth" ? "Landing" : "Joint",
  );
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-2 rounded-md border border-white/[0.08] bg-white/[0.02] p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (max !== undefined && Number(value) > max) {
          setError(`That is beyond the end of the path (${max.toFixed(1)} m).`);
          return;
        }
        setBusy(true);
        void onAdd({
          label,
          kind,
          value: value === "" ? NaN : Number(value),
          notes,
        }).then((r) => {
          setBusy(false);
          if (r.ok) {
            setLabel("");
            setValue("");
            setNotes("");
            setError("");
          } else setError(r.error ?? "");
        });
      }}
    >
      <div className="text-xs font-medium text-zinc-300">
        Add inspection point
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input
          className={inputCls}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="J4"
          aria-label="Label"
        />
        <Select
          aria-label="Kind"
          value={kind}
          onChange={(v) => setKind(v as PointKind)}
          options={POINT_KINDS.map((k) => ({ value: k, label: k }))}
        />
        <input
          type="number"
          min={0}
          step={0.1}
          className={inputCls}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={unit === "depth" ? "Depth m" : "Metres along"}
          aria-label={
            unit === "depth"
              ? "Depth in metres"
              : "Distance along the path in metres"
          }
        />
      </div>
      <input
        className={inputCls}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (optional)"
        aria-label="Notes"
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <Button type="submit" size="sm" variant="primary" disabled={busy}>
        Add point
      </Button>
    </form>
  );
}

function LocationPanel({
  l,
  onClose,
  onPlace,
}: {
  l: Location;
  onClose: () => void;
  onPlace: () => void;
}) {
  const c = useControl();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const crew = c.state.workers.filter(
    (w) => w.assignment?.locationId === l.id && w.helmetId,
  );
  const level: Level = worst(...crew.map((w) => c.levels[w.id]));
  const points = c.state.points
    .filter((p) => p.locationId === l.id)
    .sort((a, b) => (a.depthM ?? 0) - (b.depthM ?? 0));
  const reports = c.state.reports.filter(
    (r) => r.locationId === l.id && !r.reviewedAt,
  );
  const area = c.state.areas.find((a) => a.id === l.areaId);
  const at = lngLatOf(l);

  return (
    <Card flush>
      <PanelHeader
        title={`${l.id} · ${l.type}`}
        sub={l.name !== l.id ? l.name : undefined}
        onClose={onClose}
        right={
          crew.length ? (
            <StatusBadge level={level} sos={crew.some((w) => w.sos)} />
          ) : (
            <span className="text-xs text-zinc-500">Idle</span>
          )
        }
      />
      <div className="space-y-4 px-4 py-3">
        <dl className="space-y-1.5">
          <Row label="Position">
            {at ? (
              <span className="font-mono text-xs">
                {at[1].toFixed(6)}, {at[0].toFixed(6)}
              </span>
            ) : (
              <Button size="sm" onClick={onPlace}>
                Place on map
              </Button>
            )}
          </Row>
          <Row label="Area">
            {area ? area.name : <span className="text-zinc-500">None</span>}
          </Row>
          <Row label="Depth">{l.depthM} m</Row>
          <Row label="Ground level">{l.groundM} m</Row>
          {l.notes && <Row label="Notes">{l.notes}</Row>}
        </dl>

        <div>
          <div className="mb-1.5 text-xs font-medium text-zinc-400">
            Crew here
          </div>
          {crew.length === 0 ? (
            <p className="text-xs text-zinc-500">No one assigned.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {crew.map((w) => (
                <li key={w.id} className="flex items-center justify-between">
                  <Link
                    href={`/supervisor/workers/${w.id}`}
                    className="text-zinc-100 hover:underline"
                  >
                    {w.name}{" "}
                    <span className="text-xs text-zinc-500">
                      · {w.assignment?.position}
                    </span>
                  </Link>
                  <StatusBadge level={c.levels[w.id]} sos={!!w.sos} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {reports.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-medium text-zinc-400">
              Open reports
            </div>
            <ul className="space-y-1 text-sm text-zinc-200">
              {reports.map((r) => (
                <li key={r.id}>
                  {r.summary}
                  {r.pointId && (
                    <span className="text-xs text-zinc-500">
                      {" "}
                      · at{" "}
                      {c.state.points.find((p) => p.id === r.pointId)?.label}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-400">
            Inspection points by depth
          </div>
          <PointList
            points={points}
            unit="depth"
            onRemove={(id) => void c.removePoint(id)}
          />
          <PointForm
            unit="depth"
            onAdd={(p) =>
              c.addPoint({
                label: p.label,
                kind: p.kind,
                notes: p.notes,
                locationId: l.id,
                depthM: p.value,
              })
            }
          />
        </div>

        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex justify-end gap-2 border-t border-white/[0.05] pt-3">
          <Button size="sm" onClick={() => setEditing(true)}>
            Edit location
          </Button>
          <ConfirmButton
            label="Remove location"
            disabled={crew.length > 0}
            title={
              crew.length
                ? "Move the crew out first"
                : "Also removes its paths and inspection points"
            }
            onConfirm={() =>
              void c
                .removeLocation(l.id)
                .then((r) => (r.ok ? onClose() : setError(r.error)))
            }
          />
        </div>
      </div>
      {editing && (
        <AddLocationDialog editId={l.id} onClose={() => setEditing(false)} />
      )}
    </Card>
  );
}

function PathPanel({ p, onClose }: { p: Path; onClose: () => void }) {
  const c = useControl();
  const [editing, setEditing] = useState(false);
  const len = pathLengthM(p, c.state.locations);
  const from = c.location(p.fromId);
  const to = c.location(p.toId);
  const points = c.state.points
    .filter((x) => x.pathId === p.id)
    .sort((a, b) => (a.chainageM ?? 0) - (b.chainageM ?? 0));
  const fall =
    from && to ? from.groundM - from.depthM - (to.groundM - to.depthM) : null;
  return (
    <Card flush>
      <PanelHeader
        title={`${p.fromId} → ${p.toId}`}
        sub={p.kind}
        onClose={onClose}
      />
      <div className="space-y-4 px-4 py-3">
        <dl className="space-y-1.5">
          <Row label="Length">{len ? `${len.toFixed(1)} m` : "—"}</Row>
          {p.diameterMm && <Row label="Diameter">{p.diameterMm} mm</Row>}
          {p.material && <Row label="Material">{p.material}</Row>}
          {len && fall !== null && (
            <Row label="Fall">
              {fall.toFixed(2)} m
              {fall > 0
                ? ` (1 in ${Math.round(len / fall)})`
                : " (adverse slope)"}
            </Row>
          )}
          {p.notes && <Row label="Notes">{p.notes}</Row>}
        </dl>
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-400">
            Inspection points along the path
          </div>
          <PointList
            points={points}
            unit="chainage"
            onRemove={(id) => void c.removePoint(id)}
          />
          <PointForm
            unit="chainage"
            max={len ?? undefined}
            onAdd={(x) =>
              c.addPoint({
                label: x.label,
                kind: x.kind,
                notes: x.notes,
                pathId: p.id,
                chainageM: x.value,
              })
            }
          />
        </div>
        <div className="flex justify-end gap-2 border-t border-white/[0.05] pt-3">
          <Button size="sm" onClick={() => setEditing(true)}>
            Edit path
          </Button>
          <ConfirmButton
            label="Remove path"
            onConfirm={() =>
              void c.removePath(p.id).then((r) => r.ok && onClose())
            }
          />
        </div>
      </div>
      {editing && (
        <PathDialog pathId={p.id} onClose={() => setEditing(false)} />
      )}
    </Card>
  );
}

function PathSection({ p }: { p: Path }) {
  const c = useControl();
  const from = c.location(p.fromId);
  const to = c.location(p.toId);
  const len = pathLengthM(p, c.state.locations);
  return (
    <Card className="mt-5" title={`Long section · ${p.fromId} → ${p.toId}`}>
      {from && to && len ? (
        <LongSection
          path={p}
          from={from}
          to={to}
          lengthM={len}
          points={c.state.points.filter((x) => x.pathId === p.id)}
          reports={c.state.reports}
        />
      ) : (
        <Empty>
          Both ends need a position on the map to draw the long section.
        </Empty>
      )}
    </Card>
  );
}

function AreaPanel({ a, onClose }: { a: Area; onClose: () => void }) {
  const c = useControl();
  const [editing, setEditing] = useState(false);
  const inside = c.state.locations.filter((l) => l.areaId === a.id);
  return (
    <Card flush>
      <PanelHeader title={a.name} sub={a.kind} onClose={onClose} />
      <div className="space-y-4 px-4 py-3">
        <dl className="space-y-1.5">
          <Row label="Corners">{a.outline.length}</Row>
          <Row label="Approx. size">
            {Math.round(areaM2(a.outline)).toLocaleString()} m²
          </Row>
          <Row label="Locations inside">{inside.length}</Row>
        </dl>
        {inside.length > 0 && (
          <p className="text-sm text-zinc-300">
            {inside.map((l) => l.id).join(", ")}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-white/[0.05] pt-3">
          <Button size="sm" onClick={() => setEditing(true)}>
            Edit area
          </Button>
          <ConfirmButton
            label="Remove area"
            onConfirm={() =>
              void c.removeArea(a.id).then((r) => r.ok && onClose())
            }
          />
        </div>
      </div>
      {editing && (
        <AreaDialog areaId={a.id} onClose={() => setEditing(false)} />
      )}
    </Card>
  );
}

function SitePanel({
  onSelect,
  onPlace,
}: {
  onSelect: (sel: Selection, at?: LngLat) => void;
  onPlace: (id: string) => void;
}) {
  const c = useControl();
  const placed = c.state.locations.filter((l) => lngLatOf(l));
  const unplaced = c.state.locations.filter((l) => !lngLatOf(l));
  return (
    <>
      <Card title="Areas" flush>
        {c.state.areas.length === 0 ? (
          <Empty>No areas yet. Use Draw area to outline one.</Empty>
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {c.state.areas.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-white/[0.04]"
                  onClick={() =>
                    onSelect({ kind: "area", id: a.id }, a.outline[0])
                  }
                >
                  <span className="text-sm text-zinc-100">{a.name}</span>
                  <span className="text-xs text-zinc-500">
                    {a.kind} ·{" "}
                    {c.state.locations.filter((l) => l.areaId === a.id).length}{" "}
                    locations
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Locations" flush>
        <ul className="divide-y divide-white/[0.05]">
          {placed.map((l) => {
            const crew = c.state.workers.filter(
              (w) => w.assignment?.locationId === l.id && w.helmetId,
            );
            return (
              <li key={l.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left hover:bg-white/[0.04]"
                  onClick={() =>
                    onSelect({ kind: "location", id: l.id }, lngLatOf(l)!)
                  }
                >
                  <span>
                    <span className="text-sm text-zinc-100">{l.id}</span>
                    <span className="text-xs text-zinc-500">
                      {" "}
                      · {l.type}, {l.depthM} m
                      {crew.length
                        ? ` · ${crew.map((w) => w.name.split(" ")[0]).join(", ")}`
                        : ""}
                    </span>
                  </span>
                  {crew.length ? (
                    <StatusBadge
                      level={worst(...crew.map((w) => c.levels[w.id]))}
                      sos={crew.some((w) => w.sos)}
                    />
                  ) : (
                    <span className="text-xs text-zinc-500">Idle</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
      {unplaced.length > 0 && (
        <Card title="Not on the map yet" flush>
          <ul className="divide-y divide-white/[0.05]">
            {unplaced.map((l) => (
              <li
                key={l.id}
                className="flex items-center justify-between px-4 py-2"
              >
                <span className="text-sm text-zinc-100">
                  {l.id}{" "}
                  <span className="text-xs text-zinc-500">· {l.type}</span>
                </span>
                <Button size="sm" onClick={() => onPlace(l.id)}>
                  Place on map
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
