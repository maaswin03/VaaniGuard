# VaaniGuard Saathi

A voice-first safety companion for sewer and mine workers. A helmet that listens, speaks and senses, plus a control screen for the person overseeing the crew.

Workers in sewers and mines have both hands busy, work in darkness and noise, and often lose phone signal. VaaniGuard lets them report problems, ask safety questions and get warnings by speaking, in their own language mixed with English. The helmet speaks warnings out loud and raises SOS when something goes wrong.

The full concept is in [idea.md](idea.md).

## What's in this proof of concept

The hackathon prototype has two parts:

| Part | Route | Status |
| --- | --- | --- |
| **Home page**: landing page with an animated voice orb acting out a voice report, a gas warning and an automatic SOS (Tamil, then Hindi), Speak · Warn · Rescue, the languages, and links to both sides | `/` | Done |
| **Helmet simulator**: stands in for the helmet hardware in the browser | `/helmet` | Working, linked live to Site Control |
| **Site Control**: the supervisor's dashboard | `/supervisor` | Working, on a Supabase database |

### Helmet simulator

- **3D helmet** you can rotate and zoom, with labelled parts that react to what's happening:
  - Headlamp with a working beam, and a camera mounted below it
  - Clip-on monitor on the right side. Its screen shows live H₂S, CH₄, CO, O₂, temperature and humidity readings
  - Ear-cup speakers that animate while the helmet talks, and a boom microphone that glows while listening
  - Earlobe pulse-oximeter clip for heart rate and SpO₂. Its LED blinks at the heart rate
  - Status light on top: green, amber or red, flashing red during SOS
- **Sensor sliders** with safe, warning and danger zones for 4 gases, temperature, humidity, heart rate and SpO₂, plus a moving/still switch
- **Language picker**: Tamil or Hindi. Spoken lines and warnings switch language, with an English line underneath
- **Voice bar** with the current spoken line, a speaker test button and a mic button
- **Check-in timer** that asks "Are you okay?" in the chosen language and counts the seconds without a reply
- **SOS button** and **automatic SOS** (see below), a **network on/off switch** to show offline behaviour, and a **session log**
- **Helmet tag**: the QR code printed on the helmet (and the ID on its NFC tag), scanned in Site Control at shift start

#### Automatic SOS

These rules run on the helmet every second, with or without a network, so a dead link never stops an SOS:

| Rule | Example trigger shown in Site Control |
| --- | --- |
| Any reading at danger level (sent the moment the reading crosses it) | Automatic: H₂S at danger level (16 ppm) |
| A warning reading and a missed check-in | Automatic: CH₄ at warning level and no reply to check-in |
| A warning reading and no movement for 20 s | Automatic: CH₄ at warning level and no movement for 20 s |
| A missed check-in and no movement | Automatic: No reply to check-in and no movement |
| Two missed check-ins in a row (asked, then asked again after 30 s) | Automatic: No reply to two check-ins |

The helmet says why ("Danger! Hydrogen sulphide is too high… SOS sent automatically") and sends the SOS with the trigger, location and readings. It fires once per episode: if the worker cancels it, or the supervisor closes the incident, it waits until the condition clears before it can fire again. Closing the incident in Site Control also clears SOS on the helmet.

All sensor readings and thresholds are simulated and labelled as such. The thresholds are demo values, not certified limits.

### Site Control

A dark, multi-page console for the supervisor, with a left navigation. It reads and writes a Supabase database and updates live in every open window.

| Page | What it does |
| --- | --- |
| **Overview** | Active SOS incidents, key numbers (workers on shift, inside confined spaces, open alerts, helmets available), the crew on shift with live readings, open alerts and reports to review |
| **Live map** | Real map (dark streets or satellite) of GPS-pinned locations, work areas and pipe or tunnel paths, with each location's status, crew and open reports. See [Live map](#live-map) below |
| **SOS** | Raise an SOS for everyone on shift at a location (each helmet sounds its alarm and says "come out now" in the worker's language), handle active incidents, and see the history of every incident: who raised it (worker, helmet rules, Site Control), response times and outcome |
| **Alerts** | All alerts with status and severity filters. Acknowledging records the supervisor's role title and the time |
| **Reports** | Defect reports with the finding (defect, joint, size, leaking), the inspection point, the helmet that sent it, and what the worker said in Tamil or Hindi with the English translation. Search, log a new report, correct one, mark reviewed or reopen, delete |
| **Workers** | Roster with search and filters. Add or edit a worker (the helmet switches language at once), give them a helmet, assign them to a location as entry worker or standby attendant, move them, end their shift, or remove them |
| **Worker page** | Live readings with trend lines, assignment, helmet, profile, conversation in Tamil or Hindi with English underneath, and reply by voice or quick replies. During an SOS: an incident panel with trigger, standby attendant, timeline, and Acknowledge, Dispatch rescue team and Close incident |
| **Helmets** | Inventory with status, battery, firmware and calibration due. **Scan helmet tag** (camera QR, NFC on Android Chrome, or typed ID) to check a helmet and assign it at shift start. Register, edit (serial, firmware, calibration date, battery) or delete a helmet, assign or return it, send it to maintenance |
| **Locations** | Manholes, shafts, mine sections, tunnels and wet wells with their GPS position and area. Add, edit or remove a location (with GPS), see who is working there, assign a worker |
| **Settings** | Site name, shift, your name and role title, check-in interval and editable safety thresholds. The check-in interval is one site-wide setting: change it here or on a helmet and both update at once |
| **Demo** | Run the SOS scenario, open the helmet simulator, or reset the sample data |

Safety rules built into assignment:

- A worker needs a helmet before starting a shift.
- A helmet that is in maintenance or overdue for calibration can't be handed out.
- A helmet in use on shift can't be taken away or sent to maintenance.
- A worker whose confined-space training has expired can't be assigned.
- Sending someone in without a standby attendant at that location shows a warning.

A red SOS banner shows on every page until the incident is closed. Closing an incident asks what happened: **the worker is out of the space** (their shift at that location ends) or **false alarm** (they carry on). Every incident is kept in the `incidents` table for the SOS history. "Helmet not sending" means Site Control has had no readings from that helmet for over 10 seconds (in the prototype: the simulator tab is closed, set offline or paused by the browser in the background). The **Demo** page runs the SOS scenario (a worker misses two check-ins and stops moving with methane at warning level) and loads the sample site or clears all data.

#### Live map

- **Pin locations** by clicking the map, or with **Pin my location** (phone or laptop GPS) while standing at the manhole. Drag a selected pin to correct it.
- **Draw areas**: click the corners of a work zone, mine block or restricted area and name it. Pins inside it belong to it.
- **Connect paths**: click two pins to record the sewer pipe, tunnel, drift or cable duct between them, with diameter and material. Length comes from the GPS positions.
- **Inspection points**: many named points per location (by depth: ladder, landing, level, inlet, gas pocket) or per path (by distance along it: joints, defects, sags). Reports from the helmet attach to a point, for example "MH-14 · J2".
- **Edit from the map**: locations, areas, paths and inspection points can be edited or removed from their side panel. Removing takes a second click to confirm.
- **Section views**: selecting a location shows a **shaft section** (vertical cut with depth scale, points, standby at the surface, entry worker at the floor). Selecting a path shows a **long section** (ground line, both ends drawn to depth, the pipe's fall and slope, points at their distance).

Worker markers sit at their assigned location; GPS does not work underground, so depth inside a shaft is not tracked. The sample site sits along Lake View Road, Chennai (street geometry from OpenStreetMap) and is sample data, not a survey.

### Helmet ↔ Site Control

The simulator acts as a real helmet for the helmet chosen in its header (HLM-07 by default):

- Readings go to Site Control every 2 seconds over a Supabase Realtime broadcast channel.
- Crossing a threshold, a check-in unanswered for 30 seconds, and pressing or cancelling SOS create alerts and conversation lines.
- Supervisor replies, typed or spoken, are said aloud on the helmet.
- Scanning the helmet's QR tag (with the Site Control scanner, or a phone camera, which opens `/supervisor/helmets?scan=HLM-07`) shows the helmet's status, battery and calibration and assigns it to a worker. A helmet in maintenance, overdue for calibration or on someone else's shift is refused.
- With the network toggle off, events queue on the helmet and sync when it comes back; Site Control shows "No link" after 10 seconds.

Workers without a connected helmet get simulated readings, labelled "Simulated" on their page.

### Voice (Sarvam AI)

- **Mic:** tap to talk, tap again to stop (stops by itself after 25 s). The recording is transcribed by Sarvam `saaras:v4` in the worker's language mixed with English (`codemix`), and translated to English for the supervisor. Both appear in the caption and in the worker's conversation in Site Control.
- **What the helmet does with it:** "SOS", "help", "காப்பாத்து" or "बचाओ" raises SOS, and "ஓகே", "சரி", "ठीक हूँ" or "okay" answers a waiting check-in. These are rules on the helmet: instant and independent of the network. Everything else goes to the AI agent (below).
- **Speaker:** every helmet line (greeting, warnings, check-ins, SOS, supervisor replies) is spoken with Sarvam `bulbul:v3`. Repeated phrases are cached.
- **Silence guard:** the recorder measures the input level, and a recording with no speech in it is never transcribed. Speech-to-text invents words for silence (Sarvam hears "ஆமாம்", "yes"), which must never answer a check-in or be spoken to a worker.
- **Supervisor replies by voice:** on a worker's page, tap **Reply by voice**, speak in any language, tap again to send. `/api/voice/reply` detects the spoken language, transcribes it, translates it into the worker's language if needed (Sarvam `mayura:v1`, everyday code-mixed style), and the helmet says it aloud. Both versions are kept in the conversation.
- **Offline:** the helmet listens on the device and answers from built-in safety answers (see below), and speaks with the browser's built-in voice. In the simulator the browser's own speech recogniser stands in for an on-device speech model.
- The Sarvam key stays on the server: the browser calls `/api/voice/stt`, `/api/voice/tts` and `/api/voice/reply`, which call Sarvam.

### AI agent (Sarvam 105B)

Each utterance that isn't SOS or a check-in reply goes to `/api/agent`, which calls Sarvam's `sarvam-105b-conversations` model with a strict JSON schema. The model only classifies and extracts; the helmet's code decides what to ask and what to save.

- **Defect reports:** fields (location, joint, defect, size, leak) are merged across turns. The helmet asks one fixed, well-worded follow-up at a time (at most three), reads the report back, saves it, and attaches it to the matching inspection point on the map (for example "MH-14 · J2"). Reports queue on the helmet if the network drops.
  - Short answers to the helmet's own question ("பத்து சென்டிமீட்டர்", "இல்ல", "हाँ") are read on the helmet without the AI. "I don't know" skips that question.
  - Fields the model returns are kept only if the worker's words support them (a leak word for leaking, a unit for size, "joint" for the joint, an ID like MH-14 for the location), so nothing is invented.
  - Describing a different joint or location mid-report saves the first report and starts a new one. A safety question mid-report is answered and the report stays open; anything else saves what was given.
  - A helmet that isn't assigned to a worker says the report couldn't be sent, rather than pretending. A write that keeps failing is retried, then dropped with a note in the session log, so it can't block the rest of the queue.
- **Safety questions:** answered only from the site's safety document, with the section recorded for the supervisor. If the document doesn't cover it, the helmet says so and tells the worker to ask the supervisor.
- **Messages:** forwarded to the supervisor.
- **Urgent descriptions** (a partner not responding, collapse, injury, gas symptoms) also raise a red alert in Site Control.

**With no network**, the helmet answers on its own from a short built-in set of safety answers (`web/src/lib/agent/offline.ts`), matched by keywords in Tamil, Hindi and English: partner unresponsive (SOP 6), feeling unwell (4.4), gas alarm (5), injury (8), gas limits (3), time inside (4.2) and evacuation (7). Each answer names its section. Partner and feeling-unwell questions also queue an urgent alert. Anything else is saved and sent to the supervisor when the network returns, and SOS and check-in replies still work.

The safety document in `web/src/lib/agent/sop.ts` and the offline answers are a **sample** written for the demo, not an approved procedure; replace them with the site's own SOP.

### Not built yet

- Photo evidence on reports (the camera add-on in the concept).
- Login. The database is open to anyone with the project's publishable key (fine for sample data in a demo; add authentication and role-based policies before using real worker data).

## Tech stack

**In use now**

- [Next.js 16](https://nextjs.org) (App Router) with React 19 and TypeScript
- [Three.js](https://threejs.org) via [React Three Fiber](https://r3f.docs.pmnd.rs) and drei for the 3D helmet
- Tailwind CSS 4
- [Sarvam AI](https://www.sarvam.ai): speech-to-text (`saaras:v4`, code-mixed), text-to-speech (`bulbul:v3`) and the agent's language model (`sarvam-105b-conversations`) in Tamil and Hindi
- [Supabase](https://supabase.com): Postgres for site data, Realtime for live updates and helmet readings
- [MapLibre GL JS](https://maplibre.org) with [OpenFreeMap](https://openfreemap.org) dark tiles and Esri satellite imagery (no API keys)
- Noto Sans Tamil and Noto Sans Devanagari fonts for Tamil and Hindi text

- [qrcode](https://github.com/soldair/node-qrcode) for the helmet tag, [jsQR](https://github.com/cozmo/jsQR) for scanning it, and Web NFC where the browser supports it

## Getting started

You need Node.js 20 or newer and a Supabase project.

1. In the Supabase SQL editor, run the whole of `web/supabase/schema.sql`. Running it again later wipes all VaaniGuard data and rebuilds the tables empty.
2. Copy `web/.env.example` to `web/.env.local` and fill in the Supabase project URL and **publishable** key (Project Settings → API), and your `SARVAM_API_KEY` (server-only, from dashboard.sarvam.ai).
3. Install and run:

```bash
cd web
npm install
npm run dev
```

A new database starts empty: add locations, helmets and workers in Site Control. To see the prototype with sample data, open **Demo → Load sample site**; **Demo → Clear all data** empties it again. The helmet simulator acts as the first registered helmet a worker carries. `npm install` also copies the MapLibre map worker into `public/`.

Then open <http://localhost:3000/helmet> for the helmet simulator, or <http://localhost:3000/supervisor> for Site Control.

Other commands, run from `web/`:

```bash
npm run build   # production build
npm run lint    # lint
```

## Project structure

```
idea.md                          Full product concept
web/                             Next.js app
  src/app/page.tsx               Landing page
  src/app/helmet/page.tsx        Helmet simulator route
  src/components/helmet/
    HelmetSimulator.tsx          Simulator layout, state and controls
    Helmet3D.tsx                 3D helmet model and animations
    SensorSlider.tsx             Sensor slider with threshold zones
    HelmetTag.tsx                The helmet's QR tag
  src/app/api/voice/             Speech-to-text, text-to-speech and supervisor voice reply routes (server)
  src/app/api/agent/route.ts     AI agent route: classify, extract reports, answer from the SOP
  src/app/supervisor/            Site Control pages (overview, map, alerts, reports,
                                 workers, workers/[id], helmets, locations, settings)
  src/components/ui/Select.tsx   Dropdown used across both apps (keyboard accessible, dark theme)
  src/components/control/
    Shell.tsx                    Navigation, top bar, SOS banner, demo menu
    dialogs.tsx                  Add worker, register helmet, scan helmet tag, add location, area, path, assign dialogs
    TagScanner.tsx               QR (camera), NFC and typed helmet tag reader
    map/GeoMap.tsx               MapLibre map: areas, paths, pins, inspection points
    map/sections.tsx             Shaft section and long section views
    views/                       One file per Site Control page
  src/lib/
    sensors.ts                   Sensor list, thresholds and status levels
    i18n.ts                      Tamil and Hindi phrases
    control/model.ts             Site Control data model, geo helpers and sample data
    control/db.ts                Database row converters
    control/store.tsx            Site Control state, rules, Supabase reads, writes and live updates
    helmetLink.ts                Connects the helmet simulator to Site Control
    rules.ts                     Automatic SOS rules
    voice.ts                     Mic recorder with silence guard, on-device recogniser, helmet voice player, SOS and check-in intents
    agent/sop.ts                 Sample safety document (replace with the site's SOP)
    agent/report.ts              Report merging, follow-up questions, read-back
    agent/offline.ts             Built-in safety answers for when there is no network
    server/sarvam.ts             Sarvam client used by the voice API routes
    supabase.ts                  Supabase client and the live readings channel
  supabase/schema.sql            Database schema (run once in the Supabase SQL editor)
```

To add another language, add it to `Lang` in `sensors.ts`, add the sensor names there, and add each phrase in `i18n.ts`.

## Safety note

VaaniGuard relays readings, speaks warnings and escalates. It does not replace certified gas monitors, entry permits or standby attendants.
