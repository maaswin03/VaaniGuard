"use client";

import { useState } from "react";
import {
  LIMIT_KEYS,
  SENSORS,
  type LimitKey,
  type SensorId,
  type Thresholds,
} from "@/lib/sensors";
import { ROLE_TITLES } from "@/lib/control/model";
import { intervalLabel, intervalOptions } from "@/lib/checkin";
import { useControl } from "@/lib/control/store";
import Select from "@/components/ui/Select";
import { Button, Card, cx, Field, inputCls, PageHeader, table } from "../ui";

const LIMIT_LABEL: Record<LimitKey, string> = {
  lowDanger: "Critical ≤",
  lowWarn: "Warning ≤",
  highWarn: "Warning ≥",
  highDanger: "Critical ≥",
};

type Draft = Record<SensorId, Partial<Record<LimitKey, string>>>;

function toDraft(
  defs: {
    id: SensorId;
    lowWarn?: number;
    lowDanger?: number;
    highWarn?: number;
    highDanger?: number;
  }[],
): Draft {
  return Object.fromEntries(
    defs.map((d) => [
      d.id,
      Object.fromEntries(
        LIMIT_KEYS.filter((k) => d[k] !== undefined).map((k) => [
          k,
          String(d[k]),
        ]),
      ),
    ]),
  ) as Draft;
}

// Only limits that differ from the demo defaults are stored.
function fromDraft(draft: Draft): Thresholds | string {
  const out: Thresholds = {};
  for (const s of SENSORS) {
    for (const k of LIMIT_KEYS) {
      if (s[k] === undefined) continue;
      const raw = draft[s.id]?.[k]?.trim() ?? "";
      const v = Number(raw);
      if (raw === "" || !Number.isFinite(v))
        return `${s.label}: enter a number for ${LIMIT_LABEL[k].replace(/ [≤≥]/, "").toLowerCase()}.`;
      if (v !== s[k]) (out[s.id] ??= {})[k] = v;
    }
  }
  return out;
}

export default function SettingsView() {
  const { state, sensors, updateSettings } = useControl();
  const [form, setForm] = useState(state.settings);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [limits, setLimits] = useState<Draft>(() => toDraft(sensors));
  const [limitsMsg, setLimitsMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [intervalMsg, setIntervalMsg] = useState("");
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setSaved("");
  };
  const customised = Object.keys(state.settings.thresholds ?? {}).length > 0;

  async function saveLimits(next: Draft) {
    const t = fromDraft(next);
    if (typeof t === "string") return setLimitsMsg({ ok: false, text: t });
    const r = await updateSettings({ thresholds: t });
    setLimitsMsg(
      r.ok
        ? {
            ok: true,
            text: "Saved. Helmets and Site Control use these limits now.",
          }
        : { ok: false, text: r.error },
    );
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Site profile, how you appear on acknowledgements, the check-in interval and safety thresholds."
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Card title="Site">
            <div className="space-y-4">
              <Field label="Site name">
                <input
                  className={inputCls}
                  value={form.siteName}
                  onChange={(e) => set("siteName", e.target.value)}
                />
              </Field>
              <Field label="Shift">
                <input
                  className={inputCls}
                  value={form.shift}
                  onChange={(e) => set("shift", e.target.value)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Your name">
                  <input
                    className={inputCls}
                    value={form.supervisor}
                    onChange={(e) => set("supervisor", e.target.value)}
                  />
                </Field>
                <Field
                  label="Role title"
                  hint="Shown on acknowledgements and the SOS record."
                >
                  <Select
                    aria-label="Role title"
                    value={form.roleTitle}
                    onChange={(v) => set("roleTitle", v)}
                    options={[...new Set([...ROLE_TITLES, form.roleTitle])].map(
                      (r) => ({ value: r, label: r }),
                    )}
                  />
                </Field>
              </div>
              {/* Saved at once and shared with the helmets, so a change on either side shows on both. */}
              <Field
                label="Check-in interval"
                hint={
                  intervalMsg ||
                  "How often helmets ask the worker if they are okay. Saved at once; helmets switch immediately, and a change made on a helmet shows here."
                }
              >
                <Select
                  aria-label="Check-in interval"
                  value={String(state.settings.checkinIntervalSec)}
                  onChange={(v) => {
                    void updateSettings({ checkinIntervalSec: Number(v) }).then(
                      (r) =>
                        setIntervalMsg(
                          r.ok
                            ? `Saved: every ${intervalLabel(Number(v))}. Helmets have switched.`
                            : r.error,
                        ),
                    );
                  }}
                  options={intervalOptions(
                    state.settings.checkinIntervalSec,
                  ).map((s) => ({
                    value: String(s),
                    label: `Every ${intervalLabel(s)}`,
                  }))}
                />
              </Field>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <div className="flex items-center gap-3">
                <Button
                  variant="primary"
                  onClick={() => {
                    // Only the fields edited here: thresholds and the check-in interval save on their own.
                    void updateSettings({
                      siteName: form.siteName,
                      shift: form.shift,
                      supervisor: form.supervisor,
                      roleTitle: form.roleTitle,
                    }).then((r) => {
                      setError(r.ok ? "" : r.error);
                      setSaved(r.ok ? "Saved." : "");
                    });
                  }}
                >
                  Save changes
                </Button>
                {saved && (
                  <span className="text-sm text-zinc-500">{saved}</span>
                )}
              </div>
            </div>
          </Card>
        </div>

        <Card
          title="Safety thresholds"
          actions={
            customised ? (
              <span className="text-xs text-amber-400">
                Changed from the demo values
              </span>
            ) : undefined
          }
          flush
        >
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Reading</th>
                  {LIMIT_KEYS.map((k) => (
                    <th key={k} className={table.th}>
                      {LIMIT_LABEL[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SENSORS.map((s) => (
                  <tr key={s.id}>
                    <td className={table.td}>
                      <span className="font-medium text-zinc-100">
                        {s.label}
                      </span>{" "}
                      <span className="text-xs text-zinc-500">{s.unit}</span>
                    </td>
                    {LIMIT_KEYS.map((k) => (
                      <td key={k} className={cx(table.td, "py-1.5")}>
                        {s[k] === undefined ? (
                          <span className="text-zinc-600">—</span>
                        ) : (
                          <input
                            type="number"
                            step={s.step}
                            aria-label={`${s.label} ${LIMIT_LABEL[k]}`}
                            className={cx(
                              inputCls,
                              "h-8 w-20 px-2 text-right tabular-nums",
                              (k === "lowDanger" || k === "highDanger") &&
                                "text-red-300",
                              (k === "lowWarn" || k === "highWarn") &&
                                "text-amber-300",
                            )}
                            value={limits[s.id]?.[k] ?? ""}
                            onChange={(e) => {
                              setLimits((d) => ({
                                ...d,
                                [s.id]: { ...d[s.id], [k]: e.target.value },
                              }));
                              setLimitsMsg(null);
                            }}
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void saveLimits(limits)}
              >
                Save thresholds
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const d = toDraft(SENSORS);
                  setLimits(d);
                  void saveLimits(d);
                }}
              >
                Restore demo values
              </Button>
              {limitsMsg && (
                <span
                  className={cx(
                    "text-xs",
                    limitsMsg.ok ? "text-zinc-400" : "text-red-400",
                  )}
                >
                  {limitsMsg.text}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500">
              Helmets warn, alert and send automatic SOS at these limits. Demo
              values only: real limits come from the site&apos;s certified gas
              monitors and safety plan.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
