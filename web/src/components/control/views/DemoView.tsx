"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useControl } from "@/lib/control/store";
import Icon from "../Icon";
import { Button, Card, Modal, PageHeader } from "../ui";

// Tools for showing the prototype: play an SOS incident, open the helmet simulator, or restore the sample site.
export default function DemoView() {
  const { state, runSosDemo, resetDemo } = useControl();
  const router = useRouter();
  const [note, setNote] = useState("");
  // Which reset is being confirmed: load the sample site, or clear everything.
  const [confirm, setConfirm] = useState<"sample" | "clear" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onShift = state.workers.filter((w) => w.assignment && w.helmetId).length;

  return (
    <>
      <PageHeader
        title="Demo"
        description="Tools for showing the prototype. Everything here works on the sample site and affects everyone using it."
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Run the SOS scenario">
          <p className="text-sm leading-relaxed text-zinc-400">
            An entry worker misses two check-ins and stops moving with methane at warning level. Their helmet raises SOS, and you can
            acknowledge it, send the rescue team and close the incident.
          </p>
          <div className="mt-5 flex items-center gap-3">
            <Button
              variant="danger"
              onClick={() => {
                const id = runSosDemo();
                if (id) router.push(`/supervisor/workers/${id}`);
                else setNote("No entry worker is on shift with a live helmet. Assign one first.");
              }}
            >
              Start SOS
            </Button>
            <span className="text-xs text-zinc-500">{onShift} workers on shift</span>
          </div>
          {note && <p className="mt-3 text-sm text-red-400">{note}</p>}
        </Card>

        <Card title="Open the helmet simulator">
          <p className="text-sm leading-relaxed text-zinc-400">
            The browser helmet acts as whichever registered helmet you pick at its top, worn by the worker it is assigned to. Speak to it, change a gas reading or miss a check-in, and
            watch it arrive here.
          </p>
          <Link
            href="/helmet"
            target="_blank"
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-3.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.08]"
          >
            Open in a new tab <Icon name="external" size={14} />
          </Link>
        </Card>

        <Card title="Site data">
          <p className="text-sm leading-relaxed text-zinc-400">
            Load the sample site (12 workers, helmets, manholes along Lake View Road, a map and reports), or clear everything and start
            empty. Either way, all current data is deleted.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => setConfirm("sample")}>Load sample site</Button>
            <Button variant="ghost" onClick={() => setConfirm("clear")}>
              Clear all data
            </Button>
          </div>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        </Card>
      </div>

      {confirm && (
        <Modal
          title={confirm === "sample" ? "Load the sample site?" : "Clear all data?"}
          description={
            confirm === "sample"
              ? "Deletes every worker, helmet, location, map drawing, report, alert and conversation, and loads the sample site."
              : "Deletes every worker, helmet, location, map drawing, report, alert and conversation, and resets the settings. The site starts empty."
          }
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void resetDemo(confirm === "sample").then((r) => {
                    setBusy(false);
                    setConfirm(null);
                    if (r.ok) router.push("/supervisor");
                    else setError(r.error);
                  });
                }}
              >
                {busy ? "Working…" : confirm === "sample" ? "Load sample site" : "Clear everything"}
              </Button>
            </>
          }
        >
          <p className="text-sm text-zinc-400">This affects everyone using this site, including connected helmets.</p>
        </Modal>
      )}
    </>
  );
}
