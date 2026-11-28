"use client";

import { useState } from "react";
import type { Lang } from "@/lib/sensors";
import {
  AREA_KINDS,
  formatDate,
  insidePolygon,
  isPast,
  LANG_NAME,
  LOCATION_TYPES,
  PATH_KINDS,
  pathLengthM,
  type AreaKind,
  type LngLat,
  type LocationType,
  type PathKind,
  type Position,
} from "@/lib/control/model";
import { useControl, type Result } from "@/lib/control/store";
import { POINT_KINDS, type PointKind } from "@/lib/control/model";
import Select from "@/components/ui/Select";
import TagScanner from "./TagScanner";
import { Button, ErrorText, Field, inputCls, Modal, Tag } from "./ui";

function isoInDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function useSubmit(onDone: () => void) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return {
    error,
    busy,
    async run(p: Promise<Result>) {
      if (busy) return;
      setBusy(true);
      const r = await p;
      setBusy(false);
      if (r.ok) onDone();
      else setError(r.error);
    },
  };
}

function useAvailableHelmets(includeId?: string | null) {
  const { state, helmetHolder, now } = useControl();
  return state.helmets.filter(
    (h) =>
      h.id === includeId ||
      (h.status === "in_service" &&
        !isPast(h.calibrationDue, now) &&
        !helmetHolder(h.id)),
  );
}

const LANG_OPTIONS = (Object.keys(LANG_NAME) as Lang[]).map((l) => ({
  value: l,
  label: LANG_NAME[l],
}));

// Add a worker, or edit one when workerId is given.
export function AddWorkerDialog({
  workerId,
  onClose,
}: {
  workerId?: string;
  onClose: () => void;
}) {
  const { state, worker, addWorker, updateWorker } = useControl();
  const existing = workerId ? worker(workerId) : undefined;
  const crews = Array.from(new Set(state.workers.map((w) => w.crew))).filter(
    Boolean,
  );
  const helmets = useAvailableHelmets();
  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [crew, setCrew] = useState(existing?.crew ?? crews[0] ?? "");
  const [lang, setLang] = useState<Lang>(existing?.lang ?? "ta");
  const [training, setTraining] = useState(
    () => existing?.trainingValidUntil ?? isoInDays(365),
  );
  const [helmetId, setHelmetId] = useState("");
  const submit = useSubmit(onClose);
  const input = { name, phone, crew, lang, trainingValidUntil: training };

  return (
    <Modal
      title={existing ? `Edit ${existing.name}` : "Add worker"}
      description={
        existing
          ? `${existing.id}. Changes apply on every screen, and the helmet switches language at once.`
          : "Add a crew member to this site. You can give them a helmet now or later."
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                existing
                  ? updateWorker(existing.id, input)
                  : addWorker({ ...input, helmetId: helmetId || undefined }),
              )
            }
          >
            {existing ? "Save changes" : "Add worker"}
          </Button>
        </>
      }
    >
      <Field label="Full name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone">
          <input
            className={inputCls}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91"
          />
        </Field>
        <Field label="Crew">
          <input
            className={inputCls}
            value={crew}
            onChange={(e) => setCrew(e.target.value)}
            placeholder="Crew A"
          />
        </Field>
      </div>
      {crews.length > 0 && (
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {crews.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCrew(c)}
              className={`rounded-full border px-2 py-0.5 text-xs ${c === crew ? "border-zinc-300 text-zinc-100" : "border-white/15 text-zinc-400 hover:text-zinc-100"}`}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Helmet language"
          hint="Language the helmet speaks to this worker."
        >
          <Select
            aria-label="Helmet language"
            value={lang}
            onChange={(v) => setLang(v as Lang)}
            options={LANG_OPTIONS}
          />
        </Field>
        <Field label="Confined-space training valid until">
          <input
            type="date"
            className={inputCls}
            value={training}
            onChange={(e) => setTraining(e.target.value)}
          />
        </Field>
      </div>
      {!existing && (
        <Field label="Helmet (optional)">
          <Select
            aria-label="Helmet"
            value={helmetId}
            onChange={setHelmetId}
            options={[
              { value: "", label: "No helmet yet" },
              ...helmets.map((h) => ({
                value: h.id,
                label: h.id,
                text: `${h.id} · ${h.serial}`,
                hint: `${h.serial} · battery ${h.battery}%`,
              })),
            ]}
          />
        </Field>
      )}
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

export function RegisterHelmetDialog({ onClose }: { onClose: () => void }) {
  const { state, registerHelmet } = useControl();
  const nextNum =
    state.helmets.reduce(
      (m, h) => Math.max(m, Number(h.id.replace(/\D/g, "")) || 0),
      0,
    ) + 1;
  const [id, setId] = useState(`HLM-${String(nextNum).padStart(2, "0")}`);
  const [serial, setSerial] = useState("");
  const [firmware, setFirmware] = useState("1.4.2");
  const [calibration, setCalibration] = useState(() => isoInDays(180));
  const [workerId, setWorkerId] = useState("");
  const submit = useSubmit(onClose);
  const workers = state.workers.filter((w) => !w.helmetId);

  return (
    <Modal
      title="Register helmet"
      description="Add a helmet to this site's inventory. In the field this is filled in by scanning the helmet's QR or NFC tag."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                registerHelmet({
                  id,
                  serial,
                  firmware,
                  calibrationDue: calibration,
                  workerId: workerId || undefined,
                }),
              )
            }
          >
            Register helmet
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Helmet ID">
          <input
            className={inputCls}
            value={id}
            onChange={(e) => setId(e.target.value)}
          />
        </Field>
        <Field label="Serial number">
          <input
            className={inputCls}
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            placeholder="VG-24-0116"
            autoFocus
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Firmware">
          <input
            className={inputCls}
            value={firmware}
            onChange={(e) => setFirmware(e.target.value)}
          />
        </Field>
        <Field label="Gas sensor calibration due">
          <input
            type="date"
            className={inputCls}
            value={calibration}
            onChange={(e) => setCalibration(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Assign to worker (optional)">
        <Select
          aria-label="Assign to worker"
          value={workerId}
          onChange={setWorkerId}
          options={[
            { value: "", label: "Keep in store" },
            ...workers.map((w) => ({
              value: w.id,
              label: w.name,
              hint: `${w.id} · ${w.crew}`,
            })),
          ]}
        />
      </Field>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

export function EditHelmetDialog({
  helmetId,
  onClose,
}: {
  helmetId: string;
  onClose: () => void;
}) {
  const { helmet, updateHelmet } = useControl();
  const h = helmet(helmetId);
  const [serial, setSerial] = useState(h?.serial ?? "");
  const [firmware, setFirmware] = useState(h?.firmware ?? "");
  const [calibration, setCalibration] = useState(h?.calibrationDue ?? "");
  const [battery, setBattery] = useState(String(h?.battery ?? 100));
  const submit = useSubmit(onClose);
  if (!h) return null;
  return (
    <Modal
      title={`Edit ${h.id}`}
      description="Device details. The helmet ID is printed on its tag and can't be changed."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                updateHelmet(h.id, {
                  serial,
                  firmware,
                  calibrationDue: calibration,
                  battery: Number(battery),
                }),
              )
            }
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Serial number">
          <input
            className={inputCls}
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="Firmware">
          <input
            className={inputCls}
            value={firmware}
            onChange={(e) => setFirmware(e.target.value)}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Gas sensor calibration due"
          hint="Recalibrated? Set the next due date."
        >
          <input
            type="date"
            className={inputCls}
            value={calibration}
            onChange={(e) => setCalibration(e.target.value)}
          />
        </Field>
        <Field label="Battery (%)">
          <input
            type="number"
            min={0}
            max={100}
            className={inputCls}
            value={battery}
            onChange={(e) => setBattery(e.target.value)}
          />
        </Field>
      </div>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

export function AssignHelmetDialog({
  workerId,
  helmetId,
  onClose,
}: {
  workerId?: string;
  helmetId?: string;
  onClose: () => void;
}) {
  const { state, worker, assignHelmet } = useControl();
  const fixedWorker = workerId ? worker(workerId) : undefined;
  const helmets = useAvailableHelmets(fixedWorker?.helmetId);
  const [chosenHelmet, setChosenHelmet] = useState(
    fixedWorker?.helmetId ?? helmetId ?? "",
  );
  const [chosenWorker, setChosenWorker] = useState(workerId ?? "");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const submit = useSubmit(onClose);
  const candidates = state.workers.filter(
    (w) => !w.helmetId || w.id === chosenWorker,
  );

  function onScanned(id: string) {
    setScanning(false);
    if (helmets.some((h) => h.id === id)) {
      setChosenHelmet(id);
      setScanError("");
    } else {
      setScanError(
        `${id} can't be assigned: it is not registered, in maintenance, overdue for calibration or carried by someone else.`,
      );
    }
  }

  return (
    <Modal
      title={
        fixedWorker ? `Helmet for ${fixedWorker.name}` : `Assign ${helmetId}`
      }
      description="Each worker carries one helmet. Every message from the helmet is tagged with its ID."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(assignHelmet(chosenWorker, chosenHelmet || null))
            }
          >
            Save
          </Button>
        </>
      }
    >
      {fixedWorker ? (
        <>
          <Field label="Helmet">
            <div className="flex gap-2">
              <Select
                aria-label="Helmet"
                value={chosenHelmet}
                onChange={setChosenHelmet}
                options={[
                  { value: "", label: "No helmet (return to store)" },
                  ...helmets.map((h) => ({
                    value: h.id,
                    label: h.id,
                    hint: `${h.serial} · battery ${h.battery}%`,
                  })),
                ]}
              />
              <Button onClick={() => setScanning((v) => !v)}>
                {scanning ? "Close scanner" : "Scan tag"}
              </Button>
            </div>
          </Field>
          {scanning && <TagScanner onFound={onScanned} />}
          <ErrorText>{scanError}</ErrorText>
        </>
      ) : (
        <Field label="Worker">
          <Select
            aria-label="Worker"
            value={chosenWorker}
            onChange={setChosenWorker}
            placeholder="Choose a worker"
            options={candidates.map((w) => ({
              value: w.id,
              label: w.name,
              hint: `${w.id} · ${w.crew}`,
            }))}
          />
        </Field>
      )}
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

// Shift start: scan the helmet's QR or NFC tag, check it, and assign it to a worker.
export function ScanTagDialog({
  initialHelmetId,
  onClose,
}: {
  initialHelmetId?: string;
  onClose: () => void;
}) {
  const { state, now, helmet, helmetHolder, assignHelmet } = useControl();
  const [helmetId, setHelmetId] = useState(initialHelmetId ?? "");
  const [chosenWorker, setChosenWorker] = useState("");
  const submit = useSubmit(onClose);
  const h = helmetId ? helmet(helmetId) : undefined;
  const holder = h ? helmetHolder(h.id) : undefined;
  const overdue = h ? isPast(h.calibrationDue, now) : false;
  const blocked = !h
    ? `No helmet ${helmetId} is registered. Register it on the Helmets page first.`
    : h.status !== "in_service"
      ? `${h.id} is in maintenance and can't go out.`
      : overdue
        ? `${h.id} is overdue for gas sensor calibration (due ${formatDate(h.calibrationDue)}).`
        : holder?.assignment
          ? `${h.id} is in use by ${holder.name} on shift.`
          : "";
  const candidates = state.workers.filter(
    (w) => !w.helmetId || w.id === holder?.id,
  );

  return (
    <Modal
      title={helmetId ? `Helmet ${helmetId}` : "Scan helmet tag"}
      description="Scan the QR or NFC tag on the helmet at shift start. Every message from the helmet then carries this worker's name."
      onClose={onClose}
      footer={
        <>
          {helmetId && (
            <Button className="mr-auto" onClick={() => setHelmetId("")}>
              Scan another
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          {helmetId && !blocked && (
            <Button
              variant="primary"
              disabled={submit.busy || !chosenWorker}
              onClick={() => submit.run(assignHelmet(chosenWorker, helmetId))}
            >
              Assign helmet
            </Button>
          )}
        </>
      }
    >
      {!helmetId ? (
        <TagScanner onFound={setHelmetId} />
      ) : (
        <>
          {h && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-white/[0.08] bg-white/[0.02] p-3 text-sm">
              <dt className="text-zinc-500">Status</dt>
              <dd>
                {h.status === "in_service" ? (
                  <Tag tone="success">In service</Tag>
                ) : (
                  <Tag tone="warning">Maintenance</Tag>
                )}
              </dd>
              <dt className="text-zinc-500">Serial</dt>
              <dd className="text-zinc-100">{h.serial}</dd>
              <dt className="text-zinc-500">Battery</dt>
              <dd
                className={h.battery < 20 ? "text-amber-400" : "text-zinc-100"}
              >
                {h.battery}%
              </dd>
              <dt className="text-zinc-500">Calibration due</dt>
              <dd className={overdue ? "text-red-400" : "text-zinc-100"}>
                {formatDate(h.calibrationDue)}
              </dd>
              <dt className="text-zinc-500">Carried by</dt>
              <dd className="text-zinc-100">
                {holder ? holder.name : "Nobody"}
              </dd>
            </dl>
          )}
          {blocked ? (
            <ErrorText>{blocked}</ErrorText>
          ) : (
            <Field
              label="Assign to"
              hint={
                holder
                  ? `Assigning it to someone else takes it from ${holder.name}.`
                  : undefined
              }
            >
              <Select
                aria-label="Assign to"
                value={chosenWorker}
                onChange={setChosenWorker}
                placeholder="Choose a worker"
                options={candidates.map((w) => ({
                  value: w.id,
                  label: w.id === holder?.id ? `${w.name} (current)` : w.name,
                  hint: `${w.id} · ${w.crew}`,
                }))}
              />
            </Field>
          )}
          <ErrorText>{submit.error}</ErrorText>
        </>
      )}
    </Modal>
  );
}

function parseCoord(v: string) {
  const n = Number(v);
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
}

export function useGps() {
  const [state, setState] = useState<{ busy: boolean; error: string }>({
    busy: false,
    error: "",
  });
  function locate(onFix: (at: LngLat) => void) {
    if (!("geolocation" in navigator)) {
      setState({
        busy: false,
        error: "This browser can't share its location.",
      });
      return;
    }
    setState({ busy: true, error: "" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({ busy: false, error: "" });
        onFix([pos.coords.longitude, pos.coords.latitude]);
      },
      (err) =>
        setState({
          busy: false,
          error:
            err.code === 1
              ? "Location permission was denied."
              : "Couldn't get a GPS fix. Try again outdoors.",
        }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  return { ...state, locate };
}

// Add a location, or edit one when editId is given.
export function AddLocationDialog({
  onClose,
  at,
  editId,
}: {
  onClose: () => void;
  at?: LngLat;
  editId?: string;
}) {
  const { state, location, addLocation, updateLocation } = useControl();
  const existing = editId ? location(editId) : undefined;
  const gps = useGps();
  const [id, setId] = useState(existing?.id ?? "");
  const [name, setName] = useState(
    existing && existing.name !== existing.id ? existing.name : "",
  );
  const [type, setType] = useState<LocationType>(existing?.type ?? "Manhole");
  const [zone, setZone] = useState(existing?.zone ?? "Zone 4");
  const [depth, setDepth] = useState(String(existing?.depthM ?? 4));
  const [ground, setGround] = useState(String(existing?.groundM ?? 0));
  const [lat, setLat] = useState(
    at ? at[1].toFixed(6) : (existing?.lat?.toFixed(6) ?? ""),
  );
  const [lng, setLng] = useState(
    at ? at[0].toFixed(6) : (existing?.lng?.toFixed(6) ?? ""),
  );
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const submit = useSubmit(onClose);
  const la = parseCoord(lat);
  const lo = parseCoord(lng);
  const point: LngLat | null = la !== null && lo !== null ? [lo, la] : null;
  const area = point
    ? state.areas.find((a) => insidePolygon(point, a.outline))
    : undefined;

  return (
    <Modal
      title={existing ? `Edit ${existing.id}` : "Add location"}
      description={
        existing
          ? "The location ID stays the same, so its workers, paths, points and reports keep their link."
          : "A confined space where crews work: a manhole, shaft, mine section, tunnel or wet well."
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() => {
              if ((lat || lng) && !point) {
                void submit.run(
                  Promise.resolve({
                    ok: false,
                    error:
                      "Enter both latitude and longitude, or leave both empty.",
                  }),
                );
                return;
              }
              const fields = {
                name,
                type,
                zone,
                depthM: depth.trim() === "" ? NaN : Number(depth),
                groundM: Number(ground) || 0,
                at: point,
                notes,
              };
              void submit.run(
                existing
                  ? updateLocation(existing.id, fields)
                  : addLocation({ id, ...fields }),
              );
            }}
          >
            {existing ? "Save changes" : "Add location"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Location ID">
          <input
            className={inputCls}
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="MH-17"
            autoFocus={!existing}
            disabled={!!existing}
          />
        </Field>
        <Field label="Type">
          <Select
            aria-label="Type"
            value={type}
            onChange={(v) => setType(v as LocationType)}
            options={LOCATION_TYPES.map((t) => ({ value: t, label: t }))}
          />
        </Field>
      </div>
      <Field label="Name (optional)">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Manhole 17"
        />
      </Field>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm font-medium text-zinc-200">Position</span>
          <button
            type="button"
            className="text-xs font-medium text-zinc-400 hover:text-zinc-100 disabled:opacity-50"
            disabled={gps.busy}
            onClick={() =>
              gps.locate(([x, y]) => {
                setLat(y.toFixed(6));
                setLng(x.toFixed(6));
              })
            }
          >
            {gps.busy ? "Getting GPS fix…" : "Use my location"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            className={inputCls}
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="Latitude, e.g. 13.0402"
            aria-label="Latitude"
          />
          <input
            className={inputCls}
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            placeholder="Longitude, e.g. 80.2215"
            aria-label="Longitude"
          />
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {gps.error ||
            (point
              ? area
                ? `Inside area: ${area.name}`
                : "Not inside any drawn area."
              : "Optional. You can also place it later on the Live map.")}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Depth (m)">
          <input
            type="number"
            min={0}
            step={0.1}
            className={inputCls}
            value={depth}
            onChange={(e) => setDepth(e.target.value)}
          />
        </Field>
        <Field label="Ground level (m)" hint="Above site datum">
          <input
            type="number"
            step={0.1}
            className={inputCls}
            value={ground}
            onChange={(e) => setGround(e.target.value)}
          />
        </Field>
        <Field label="Zone">
          <input
            className={inputCls}
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Notes">
        <input
          className={inputCls}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Access, hazards, permits"
        />
      </Field>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

// Name a newly drawn area (outline), or edit an existing one (areaId).
export function AreaDialog({
  outline,
  areaId,
  onClose,
  onSaved,
}: {
  outline?: LngLat[];
  areaId?: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { state, addArea, updateArea } = useControl();
  const existing = areaId
    ? state.areas.find((a) => a.id === areaId)
    : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [kind, setKind] = useState<AreaKind>(existing?.kind ?? "Work zone");
  const submit = useSubmit(() => {
    onSaved?.();
    onClose();
  });
  return (
    <Modal
      title={existing ? `Edit ${existing.name}` : "Name this area"}
      description={
        existing
          ? `${existing.outline.length} corners.`
          : `${outline?.length ?? 0} corners outlined. Pins inside it will belong to this area.`
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                existing
                  ? updateArea(existing.id, { name, kind })
                  : addArea({ name, kind, outline: outline ?? [] }),
              )
            }
          >
            {existing ? "Save changes" : "Save area"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Zone 5 · Storm drain"
          autoFocus
        />
      </Field>
      <Field label="Kind">
        <Select
          aria-label="Kind"
          value={kind}
          onChange={(v) => setKind(v as AreaKind)}
          options={AREA_KINDS.map((k) => ({ value: k, label: k }))}
        />
      </Field>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

// Connect two locations, or edit an existing path (pathId).
export function PathDialog({
  fromId: from,
  toId: to,
  pathId,
  onClose,
}: {
  fromId?: string;
  toId?: string;
  pathId?: string;
  onClose: () => void;
}) {
  const { state, location, addPath, updatePath } = useControl();
  const existing = pathId
    ? state.paths.find((p) => p.id === pathId)
    : undefined;
  const fromId = existing?.fromId ?? from ?? "";
  const toId = existing?.toId ?? to ?? "";
  const a = location(fromId);
  const b = location(toId);
  const [kind, setKind] = useState<PathKind>(
    existing?.kind ??
      (a?.type === "Manhole" && b?.type !== "Mine section"
        ? "Sewer pipe"
        : "Tunnel"),
  );
  const [diameter, setDiameter] = useState(
    existing ? String(existing.diameterMm ?? "") : "450",
  );
  const [material, setMaterial] = useState(existing?.material ?? "RCC");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const submit = useSubmit(onClose);
  const len =
    a && b
      ? pathLengthM(
          {
            id: "",
            fromId,
            toId,
            kind,
            diameterMm: null,
            material: "",
            notes: "",
          },
          state.locations,
        )
      : null;
  return (
    <Modal
      title={
        existing
          ? `Edit path ${fromId} → ${toId}`
          : `Connect ${fromId} → ${toId}`
      }
      description={
        len
          ? `Straight-line length ${len.toFixed(1)} m, from the GPS positions.`
          : "One of the ends has no position yet."
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() => {
              const fields = {
                kind,
                diameterMm: diameter.trim() === "" ? null : Number(diameter),
                material,
                notes,
              };
              void submit.run(
                existing
                  ? updatePath(existing.id, fields)
                  : addPath({ fromId, toId, ...fields }),
              );
            }}
          >
            {existing ? "Save changes" : "Save path"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kind">
          <Select
            aria-label="Kind"
            value={kind}
            onChange={(v) => setKind(v as PathKind)}
            options={PATH_KINDS.map((k) => ({ value: k, label: k }))}
          />
        </Field>
        <Field
          label={
            kind === "Sewer pipe" || kind === "Cable duct"
              ? "Diameter (mm)"
              : "Width (mm)"
          }
        >
          <input
            type="number"
            min={0}
            className={inputCls}
            value={diameter}
            onChange={(e) => setDiameter(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Material or lining">
        <input
          className={inputCls}
          value={material}
          onChange={(e) => setMaterial(e.target.value)}
          placeholder="RCC, HDPE, rock bolted"
        />
      </Field>
      <Field label="Notes">
        <input
          className={inputCls}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

export function AssignLocationDialog({
  workerId,
  locationId,
  onClose,
}: {
  workerId?: string;
  locationId?: string;
  onClose: () => void;
}) {
  const { state, worker, location, assignLocation, now } = useControl();
  const [wId, setWId] = useState(workerId ?? "");
  const [lId, setLId] = useState(locationId ?? "");
  const [position, setPosition] = useState<Position>("entry");
  const w = wId ? worker(wId) : undefined;
  const helmets = useAvailableHelmets();
  const [helmetId, setHelmetId] = useState("");
  const submit = useSubmit(onClose);
  const offShift = state.workers.filter(
    (x) => !x.assignment || x.id === workerId,
  );
  const present = state.workers.filter(
    (x) => x.assignment?.locationId === lId && x.id !== wId,
  );
  const hasStandby = present.some((x) => x.assignment?.position === "standby");
  const trainingExpired = w ? isPast(w.trainingValidUntil, now) : false;
  const fixedLocation = locationId ? location(locationId) : undefined;

  return (
    <Modal
      title={w?.assignment ? `Move ${w.name}` : "Assign to location"}
      description="Starts the worker's shift at a location. Their helmet begins check-ins and sends readings here."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                assignLocation(wId, lId, position, helmetId || undefined),
              )
            }
          >
            {w?.assignment ? "Move worker" : "Start shift"}
          </Button>
        </>
      }
    >
      {workerId ? (
        <div className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm">
          <span className="font-medium text-zinc-100">{w?.name}</span>
          <span className="text-zinc-500">
            {" "}
            · {w?.crew} · {w?.helmetId ?? "no helmet"}
          </span>
        </div>
      ) : (
        <Field label="Worker">
          <Select
            aria-label="Worker"
            value={wId}
            onChange={setWId}
            placeholder="Choose a worker"
            options={offShift.map((x) => ({
              value: x.id,
              label: x.name,
              hint: `${x.crew} · ${x.helmetId ?? "no helmet"}`,
            }))}
          />
        </Field>
      )}

      {fixedLocation ? (
        <div className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm">
          <span className="font-medium text-zinc-100">{fixedLocation.id}</span>
          <span className="text-zinc-500">
            {" "}
            · {fixedLocation.type} · {fixedLocation.depthM} m deep
          </span>
        </div>
      ) : (
        <Field label="Location">
          <Select
            aria-label="Location"
            value={lId}
            onChange={setLId}
            placeholder="Choose a location"
            options={state.locations.map((l) => ({
              value: l.id,
              label: l.id,
              hint: `${l.type} · ${l.depthM} m deep`,
            }))}
          />
        </Field>
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-zinc-200">
          Role at this location
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["entry", "Entry worker", "Goes inside the confined space"],
              ["standby", "Standby attendant", "Stays at the surface opening"],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-md border px-3 py-2 ${position === value ? "border-zinc-300 ring-1 ring-zinc-300" : "border-white/15"}`}
            >
              <input
                type="radio"
                name="position"
                className="sr-only"
                checked={position === value}
                onChange={() => setPosition(value)}
              />
              <div className="text-sm font-medium text-zinc-100">{label}</div>
              <div className="text-xs text-zinc-500">{hint}</div>
            </label>
          ))}
        </div>
      </fieldset>

      {w && !w.helmetId && (
        <Field
          label="Helmet"
          hint="This worker has no helmet yet. It will be assigned to them."
        >
          <Select
            aria-label="Helmet"
            value={helmetId}
            onChange={setHelmetId}
            placeholder="Choose a helmet"
            options={helmets.map((h) => ({
              value: h.id,
              label: h.id,
              hint: `${h.serial} · battery ${h.battery}%`,
            }))}
          />
        </Field>
      )}

      {trainingExpired && w && (
        <p className="text-sm text-red-400">
          Confined-space training expired on {formatDate(w.trainingValidUntil)}.
          Renew it before assigning.
        </p>
      )}
      {lId && position === "entry" && !hasStandby && (
        <p className="rounded-md border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
          No standby attendant is assigned at {lId} yet. Assign one before
          entry.
        </p>
      )}
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

const DEFECT_PRESETS = [
  "crack",
  "leak",
  "blockage",
  "root intrusion",
  "collapse",
  "corrosion",
];

// Logs a report from Site Control (no reportId), or corrects one that came from a helmet.
// The worker's own words are shown and kept as they were said.
export function ReportDialog({
  reportId,
  onClose,
}: {
  reportId?: string;
  onClose: () => void;
}) {
  const { state, saveReport } = useControl();
  const existing = reportId
    ? state.reports.find((r) => r.id === reportId)
    : undefined;
  const [workerId, setWorkerId] = useState(existing?.workerId ?? "");
  const [locationId, setLocationId] = useState(existing?.locationId ?? "");
  const [pointId, setPointId] = useState(existing?.pointId ?? "");
  const [joint, setJoint] = useState(existing?.joint ?? "");
  const [defect, setDefect] = useState(existing?.defect ?? "");
  const [size, setSize] = useState(existing?.size ?? "");
  const [leak, setLeak] = useState<"yes" | "no" | "">(
    existing?.leak === true ? "yes" : existing?.leak === false ? "no" : "",
  );
  const [notes, setNotes] = useState("");
  const submit = useSubmit(onClose);
  // Points inside this location, or along the paths that start at it.
  const pathIds = state.paths
    .filter((p) => p.fromId === locationId)
    .map((p) => p.id);
  const points = state.points.filter(
    (p) =>
      p.locationId === locationId || (p.pathId && pathIds.includes(p.pathId)),
  );
  const pathName = (id: string | null) => {
    const p = state.paths.find((x) => x.id === id);
    return p ? `${p.fromId} → ${p.toId}` : "";
  };

  return (
    <Modal
      title={existing ? `Report ${existing.id}` : "New report"}
      description={
        existing
          ? "Correct the fields if the helmet misheard. What the worker said is kept as it was."
          : "Log a defect found on an inspection, or one a worker reported by radio."
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                saveReport(existing?.id ?? null, {
                  workerId,
                  locationId,
                  pointId: pointId || null,
                  joint: joint || null,
                  defect,
                  size: size || null,
                  leak: leak === "yes" ? true : leak === "no" ? false : null,
                  notes,
                }),
              )
            }
          >
            {existing ? "Save changes" : "Save report"}
          </Button>
        </>
      }
    >
      {(existing?.saidEn || existing?.saidLocal) && (
        <div className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2">
          <div className="text-xs font-medium text-zinc-400">What the worker said</div>
          {existing.saidEn && <p className="mt-1 text-sm text-zinc-100">{existing.saidEn}</p>}
          {existing.saidLocal && (
            <p lang={existing.lang ?? undefined} className="mt-0.5 text-xs text-zinc-500">
              {existing.saidLocal}
            </p>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Location">
          <Select
            aria-label="Location"
            value={locationId}
            onChange={(v) => {
              setLocationId(v);
              setPointId("");
            }}
            placeholder="Choose a location"
            options={state.locations.map((l) => ({
              value: l.id,
              label: l.id,
              hint: l.type,
            }))}
          />
        </Field>
        <Field label="Inspection point">
          <Select
            aria-label="Inspection point"
            value={pointId}
            onChange={(v) => {
              setPointId(v);
              const p = state.points.find((x) => x.id === v);
              if (p && /^J\d+$/i.test(p.label)) setJoint(p.label.slice(1));
            }}
            disabled={!locationId}
            options={[
              { value: "", label: "None" },
              ...points.map((p) => ({
                value: p.id,
                label: p.label,
                hint: p.pathId
                  ? `${pathName(p.pathId)} · ${p.chainageM} m along`
                  : `${p.depthM} m deep`,
              })),
            ]}
          />
        </Field>
      </div>
      <Field label="Defect">
        <input
          className={inputCls}
          value={defect}
          onChange={(e) => setDefect(e.target.value)}
          placeholder="crack, leak, blockage"
        />
      </Field>
      <div className="-mt-2 flex flex-wrap gap-1.5">
        {DEFECT_PRESETS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDefect(d)}
            className={`rounded-full border px-2 py-0.5 text-xs ${d === defect ? "border-zinc-300 text-zinc-100" : "border-white/15 text-zinc-400 hover:text-zinc-100"}`}
          >
            {d}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Joint">
          <input
            className={inputCls}
            value={joint}
            onChange={(e) => setJoint(e.target.value)}
            placeholder="2"
          />
        </Field>
        <Field label="Size">
          <input
            className={inputCls}
            value={size}
            onChange={(e) => setSize(e.target.value)}
            placeholder="10 cm"
          />
        </Field>
        <Field label="Leaking">
          <Select
            aria-label="Leaking"
            value={leak}
            onChange={(v) => setLeak(v as "yes" | "no" | "")}
            options={[
              { value: "", label: "Not said" },
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ]}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Reported by">
          <Select
            aria-label="Reported by"
            value={workerId}
            onChange={setWorkerId}
            options={[
              { value: "", label: "Site Control" },
              ...state.workers.map((w) => ({
                value: w.id,
                label: w.name,
                hint: w.crew,
              })),
            ]}
          />
        </Field>
        <Field label="Notes (optional)">
          <input
            className={inputCls}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Added to the finding"
          />
        </Field>
      </div>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

// Edit an inspection point's label, kind, depth (in a location) or distance (along a path), and notes.
export function PointDialog({
  pointId,
  onClose,
}: {
  pointId: string;
  onClose: () => void;
}) {
  const { state, updatePoint } = useControl();
  const p = state.points.find((x) => x.id === pointId);
  const [label, setLabel] = useState(p?.label ?? "");
  const [kind, setKind] = useState<PointKind>(p?.kind ?? "Joint");
  const [at, setAt] = useState(
    String((p?.pathId ? p?.chainageM : p?.depthM) ?? ""),
  );
  const [notes, setNotes] = useState(p?.notes ?? "");
  const submit = useSubmit(onClose);
  if (!p) return null;
  return (
    <Modal
      title={`Edit point ${p.label}`}
      description={
        p.pathId
          ? "A point along a path, measured from its start."
          : "A point inside a location, measured below ground."
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={submit.busy}
            onClick={() =>
              submit.run(
                updatePoint(p.id, {
                  label,
                  kind,
                  notes,
                  at: at.trim() === "" ? NaN : Number(at),
                }),
              )
            }
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3">
        <Field label="Label">
          <input
            className={inputCls}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="Kind">
          <Select
            aria-label="Kind"
            value={kind}
            onChange={(v) => setKind(v as PointKind)}
            options={POINT_KINDS.map((k) => ({ value: k, label: k }))}
          />
        </Field>
        <Field label={p.pathId ? "Metres along" : "Depth (m)"}>
          <input
            type="number"
            min={0}
            step={0.1}
            className={inputCls}
            value={at}
            onChange={(e) => setAt(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Notes">
        <input
          className={inputCls}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}

// Closing an SOS records what happened. A worker brought out of the space has their shift ended.
export function CloseIncidentDialog({ workerId, onClose }: { workerId: string; onClose: () => void }) {
  const { worker, resolveSos } = useControl();
  const w = worker(workerId);
  const [outcome, setOutcome] = useState<"out" | "false_alarm">("out");
  const [note, setNote] = useState("");
  const submit = useSubmit(onClose);
  if (!w?.sos) return null;
  return (
    <Modal
      title={`Close the SOS for ${w.name}`}
      description={`${w.assignment?.locationId ?? ""} · ${w.sos.trigger}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={submit.busy} onClick={() => submit.run(resolveSos(w.id, outcome, note.trim()))}>
            Close incident
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-zinc-200">What happened?</legend>
        <div className="grid gap-2">
          {(
            [
              ["out", "The worker is out of the space", "Their shift at this location ends. Assign them again to send them back in."],
              ["false_alarm", "False alarm", "The worker is safe and carries on at the same location."],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-md border px-3 py-2.5 ${outcome === value ? "border-zinc-300 ring-1 ring-zinc-300" : "border-white/15"}`}
            >
              <input type="radio" name="outcome" className="sr-only" checked={outcome === value} onChange={() => setOutcome(value)} />
              <div className="text-sm font-medium text-zinc-100">{label}</div>
              <div className="text-xs text-zinc-500">{hint}</div>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Note (optional)">
        <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Rescued by team 2, taken to first aid" />
      </Field>
      <ErrorText>{submit.error}</ErrorText>
    </Modal>
  );
}
