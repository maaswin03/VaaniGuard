# VaaniGuard Saathi

[![CI](https://github.com/maaswin03/VaaniGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/maaswin03/VaaniGuard/actions/workflows/ci.yml)

**A voice-first safety helmet for sewer and mine workers, and a live control screen for their supervisor.** Workers speak in Tamil, Hindi, Kannada or Telugu mixed with English; the helmet listens, answers from the site's safety procedure, warns out loud when gas rises, and raises SOS by itself, even with no network.

| | |
| --- | --- |
| Live demo | _add link_ |
| Demo video | _add link_ |
| Pitch deck | _add link_ |

## Try it in 60 seconds

```bash
docker compose up --build
```

Open <http://localhost:4480>. No keys or `.env` file are needed.

1. **Site Control:** <http://localhost:4480/supervisor>. If the site is empty, press **Load sample site**.
2. **Helmet simulator:** <http://localhost:4480/helmet> in a second window, side by side.
3. On the helmet, press **Aa** and type `my partner is not responding`. The helmet answers from safety procedure section 6 and Site Control gets an urgent alert.
4. Drag **H₂S** above 15 ppm. The helmet warns, sends SOS automatically, and Site Control turns red within a couple of seconds.
5. Switch **Network: online** off and try again. Warnings, check-ins, SOS and safety answers keep working on the helmet; events sync when it comes back.
6. **How the real helmet works:** <http://localhost:4480/hardware>.

`/api/health` shows what this server has connected (`database`, `voice`), never the keys themselves.

## The problem and the answer

Workers inside sewers and mines have both hands busy, work in darkness and noise, often don't read English, and lose phone signal below ground. Reporting a defect, asking what to do, or getting a warning all depend on screens, paperwork or memory.

VaaniGuard moves all of it to speech, in the worker's own language:

- **Report by voice.** "ஜாயிண்ட் 2-ல crack இருக்கு, leak ஆகுது." The helmet asks only for what's missing, reads it back, and files it on the map.
- **Ask a safety question.** Answers come only from the site's safety procedure, with the section named.
- **Get warned, get rescued.** Gas, vitals, missed check-ins and no movement are checked every second on the helmet itself. SOS goes out automatically, and the supervisor sees who, where and why.
- **Supervisor replies by voice** in any language; the helmet says it in the worker's language.

## Architecture

```mermaid
flowchart LR
  subgraph Helmet["Helmet (simulator in the browser)"]
    S[Sensors and rules<br/>every second, on device]
    M[Mic, speaker,<br/>offline answers]
    Q[Offline queue]
  end
  subgraph Server["Next.js server"]
    V["/api/voice/*<br/>speech to text, voice, translation"]
    A["/api/agent<br/>report extraction, SOP answers"]
  end
  SV[Sarvam AI]
  DB[(Supabase<br/>Postgres + Realtime)]
  SC[Site Control<br/>supervisor console]

  M -- audio --> V --> SV
  M -- text --> A --> SV
  S -- readings, alerts, SOS --> Q --> DB
  DB -- live updates --> SC
  SC -- replies, SOS for a location --> DB --> Helmet
```

The Sarvam key stays on the server. The browser talks to Supabase directly with the publishable key; readings travel on a Realtime broadcast channel and are not stored.

## What it depends on, and what happens if it fails

| Service | Used for | If it's down, too costly, or not set up |
| --- | --- | --- |
| Sarvam AI `saaras:v4` | Speech to text, code-mixed, 4 languages | The helmet listens on the device instead (in the simulator: the browser's recogniser) |
| Sarvam AI `bulbul:v3` | The helmet's voice | The device's built-in voice speaks instead |
| Sarvam AI `sarvam-105b` | Pulling report fields from speech, SOP answers | Built-in safety answers for 7 topics on the helmet; anything else is saved for the supervisor |
| Sarvam AI `mayura:v1` | Translating the supervisor's spoken reply | Quick replies and typed replies still reach the helmet |
| Supabase | Site data, live updates | The helmet keeps working on its own and queues reports, alerts and SOS until it's back |
| Network | Everything above | Warnings, check-ins, automatic SOS and the alarm never depend on it |

Safety decisions (warnings, SOS, check-ins, SOS and "okay" words) are plain rules on the helmet and never wait for AI or a network. This runs for real: start Docker without a Sarvam key, and the helmet uses its on-device path automatically.

**Cost per worker, at Sarvam's list prices:** about ₹0.49 per minute of speech transcribed, ₹3 per 1,000 characters spoken, and about 2–3 paise per agent turn. The same in every language.

## What's in this proof of concept

The hackathon prototype has four parts:

| Part | Route | Status |
| --- | --- | --- |
| **Home page**: landing page with an animated voice orb acting out a voice report, a gas warning and an automatic SOS (in Tamil, Hindi, Kannada and Telugu in turn), Speak · Warn · Rescue, the languages, and links to both sides | `/` | Done |
| **Hardware**: how the planned helmet works: its parts (an interactive diagram), the four communication layers from the helmet to Site Control, what still works when the network drops, and three step-by-step flows | `/hardware` | Done (design page) |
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
- **Language picker**: Tamil, Hindi, Kannada or Telugu (the helmet's fixed lines were written for the prototype and should be reviewed by native speakers before real use). Spoken lines and warnings switch language, with an English line underneath
- **Voice bar** with the current spoken line, a speaker test button, a mic button, and **Aa** to type instead of speaking (the same path as speech, for demos without a microphone)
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
| **Reports** | Defect reports with the finding (defect, joint, size, leaking), the inspection point, the helmet that sent it, and what the worker said, in English with their own language underneath. Search, log a new report, correct one, mark reviewed or reopen, delete |
| **Workers** | Roster with search and filters. Add or edit a worker (the helmet switches language at once), give them a helmet, assign them to a location as entry worker or standby attendant, move them, end their shift, or remove them |
| **Worker page** | Live readings with trend lines, assignment, helmet, profile, conversation in English with the worker's own language underneath, and reply by voice or quick replies. During an SOS: an incident panel with trigger, standby attendant, timeline, and Acknowledge, Dispatch rescue team and Close incident |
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
- With the network toggle off, events queue on the helmet and sync when it comes back; Site Control shows "Helmet not sending" after 10 seconds.

Workers without a connected helmet get simulated readings, labelled "Simulated" on their page.

### Voice (Sarvam AI)

- **Mic:** tap to talk, tap again to stop (stops by itself after 25 s). The recording is transcribed by Sarvam `saaras:v4` in the worker's language mixed with English (`codemix`), and translated to English for the supervisor. Both appear in the caption and in the worker's conversation in Site Control.
- **What the helmet does with it:** "SOS", "help", "காப்பாத்து", "बचाओ", "ಕಾಪಾಡಿ" or "కాపాడండి" raises SOS, and "ஓகே", "ठीक हूँ", "ಸರಿ", "సరే" or "okay" answers a waiting check-in. These are rules on the helmet: instant and independent of the network. Everything else goes to the AI agent (below).
- **Speaker:** every helmet line (greeting, warnings, check-ins, SOS, supervisor replies) is spoken with Sarvam `bulbul:v3`. Repeated phrases are cached.
- **Silence guard:** the recorder measures the input level, and a recording with no speech in it is never transcribed. Speech-to-text invents words for silence (Sarvam hears "ஆமாம்", "yes"), which must never answer a check-in or be spoken to a worker.
- **Supervisor replies by voice:** on a worker's page, tap **Reply by voice**, speak in any language, tap again to send. `/api/voice/reply` detects the spoken language, transcribes it, translates it into the worker's language if needed (Sarvam `mayura:v1`, everyday code-mixed style), and the helmet says it aloud. Both versions are kept in the conversation.
- **Offline, or no Sarvam key on the server:** the helmet listens on the device and answers from built-in safety answers (see below), and speaks with the browser's built-in voice. In the simulator the browser's own speech recogniser stands in for an on-device speech model. `/api/health` tells the helmet whether Sarvam is set up.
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

**With no network**, the helmet answers on its own from a short built-in set of safety answers (`web/src/lib/agent/offline.ts`), matched by keywords in Tamil, Hindi, Kannada, Telugu and English: partner unresponsive (SOP 6), feeling unwell (4.4), gas alarm (5), injury (8), gas limits (3), time inside (4.2) and evacuation (7). Each answer names its section. Partner and feeling-unwell questions also queue an urgent alert. Anything else is saved and sent to the supervisor when the network returns, and SOS and check-in replies still work.

The safety document in `web/src/lib/agent/sop.ts` and the offline answers are a **sample** written for the demo, not an approved procedure; replace them with the site's own SOP.

### Not built yet

- Photo evidence on reports (the camera add-on in the concept).
- Login. The database is open to anyone with the project's publishable key (fine for sample data in a demo; add authentication and role-based policies before using real worker data).

## Tech stack

**In use now**

- [Next.js 16](https://nextjs.org) (App Router) with React 19 and TypeScript
- [Three.js](https://threejs.org) via [React Three Fiber](https://r3f.docs.pmnd.rs) and drei for the 3D helmet
- Tailwind CSS 4
- [Sarvam AI](https://www.sarvam.ai): speech-to-text (`saaras:v4`, code-mixed), text-to-speech (`bulbul:v3`) and the agent's language model (`sarvam-105b-conversations`) in Tamil, Hindi, Kannada and Telugu
- [Supabase](https://supabase.com): Postgres for site data, Realtime for live updates and helmet readings
- [MapLibre GL JS](https://maplibre.org) with [OpenFreeMap](https://openfreemap.org) dark tiles and Esri satellite imagery (no API keys)
- Noto Sans Tamil, Devanagari, Kannada, Telugu and Malayalam fonts

- [qrcode](https://github.com/soldair/node-qrcode) for the helmet tag, [jsQR](https://github.com/cozmo/jsQR) for scanning it, and Web NFC where the browser supports it

## Run with Docker (one command)

```bash
docker compose up --build
```

Then open <http://localhost:4480>. The helmet simulator is at `/helmet`, Site Control at `/supervisor`, and the hardware design at `/hardware`.

**No keys needed.** The app connects to the demo Supabase project. Its URL and publishable key are set in `docker-compose.yml`; both are public by design and reach every browser that opens the site.
- **Without a Sarvam key:** the helmet uses its on-device path (device speech recognition and voice, built-in safety answers), and the supervisor's voice reply shows "Voice is not set up". Everything else works: Site Control, live sync, SOS, alerts, the map, check-ins, and gas and vitals rules.
- **To turn voice on:** copy `.env.example` to `.env` at the repo root, set `SARVAM_API_KEY`, and run the command again. The key is given to the running container only, never built into the image.
- **First visit:** if Site Control is empty, open **Demo → Load sample site**.
- **Port:** to use a different one, set `VAANIGUARD_PORT` in `.env`.

How the container is hardened:

| Measure | What it does |
| --- | --- |
| Multi-stage build | Packages are installed and the app is built in throwaway stages; the final image holds only the compiled server (Next.js `standalone` output) |
| Distroless runtime | `gcr.io/distroless/nodejs24`: no shell, no package manager, nothing to exec into |
| Pinned base images | Both images are pinned by digest, so every build uses the same bytes |
| Lockfile install, scripts off | `npm ci` with third-party install scripts disabled |
| Non-root user | Runs as uid 65532; app files are owned by root and read-only to it |
| Read-only file system | `read_only: true`, with small in-memory folders for the page cache and `/tmp` only |
| No privileges | All Linux capabilities dropped, `no-new-privileges`, CPU, memory and process limits |
| No secrets in the image | `.env` files are excluded from the build; the Sarvam key arrives at runtime only |
| Health check | `/api/health`; Docker restarts the container if it stops answering |
| Security headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (mic, camera and location for this site only), a frame and object `Content-Security-Policy`, no `X-Powered-By` |

The microphone works on `localhost`. If you open the app from another machine, browsers allow the mic only over HTTPS.

## Deploy to Azure

`infra/` holds Terraform for Azure Container Apps: a private registry, the app on HTTPS, and the Sarvam key kept as an encrypted app secret.

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # set subscription_id
export TF_VAR_sarvam_api_key="..."             # optional, turns on voice
terraform init

# 1. Registry first, so there is somewhere to push the image
terraform apply -target=azurerm_container_registry.this
ACR=$(terraform output -raw registry_name)
az acr login --name "$ACR"

# 2. Build and push (Supabase values as in docker-compose.yml)
docker buildx build --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=... \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
  -t "$ACR.azurecr.io/vaaniguard-web:v1" --push ../web

# 3. Everything else
terraform apply
terraform output app_url
```

For a new version, push a new tag and run `terraform apply -var image_tag=v2`. `terraform destroy` removes it all.

## Getting started (development)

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

## Tests and CI

```bash
cd web
npm test          # 45 unit tests
npm run lint
npm run typecheck
```

The tests cover the safety-critical logic that runs on the helmet: the automatic SOS rules, sensor thresholds (including a site's own limits), SOS and "okay" words in all four languages, the built-in offline answers, and how voice reports are completed and checked against what the worker actually said. GitHub Actions runs lint, type-check, tests and a production build on every push, then starts the Docker image with no keys and checks that every main page answers.

## Project structure

```
docker-compose.yml               One-command start (port 4480)
.github/workflows/ci.yml         Lint, type-check, tests, build, Docker smoke test
infra/                           Terraform for Azure Container Apps
idea.md                          Full product concept
web/                             Next.js app
  Dockerfile                     Multi-stage, distroless, non-root image
  src/app/page.tsx               Landing page
  src/app/hardware/page.tsx      How the real helmet works: parts, layers, no-network behaviour
  src/app/helmet/page.tsx        Helmet simulator route
  src/app/supervisor/            Site Control pages (overview, map, SOS, alerts, reports,
                                 workers, workers/[id], helmets, locations, settings, demo)
  src/app/api/voice/             Speech to text, text to speech and supervisor voice reply (server)
  src/app/api/agent/route.ts     AI agent: classify, extract reports, answer from the SOP
  src/app/api/health/route.ts    What the server has connected
  src/components/helmet/
    HelmetSimulator.tsx          Simulator layout, state and controls
    Helmet3D.tsx                 3D helmet model and animations
    HelmetIntro.tsx              First-visit introduction
  src/components/hardware/       Interactive helmet parts diagram
  src/components/home/           Landing page pieces (voice orb, language cycle)
  src/components/control/
    Shell.tsx                    Navigation, top bar, SOS banner
    dialogs.tsx                  Add and edit dialogs, close incident
    TagScanner.tsx               QR (camera), NFC and typed helmet tag reader
    map/                         MapLibre map, shaft and long section views
    views/                       One file per Site Control page
  src/lib/
    rules.ts                     Automatic SOS rules
    sensors.ts                   Sensors, thresholds and levels
    voice.ts                     Recorder with silence guard, on-device recogniser, helmet voice, SOS and okay words
    i18n.ts                      Helmet phrases in Tamil, Hindi, Kannada and Telugu
    checkin.ts                   Check-in intervals
    agent/sop.ts                 Sample safety procedure (replace with the site's own)
    agent/report.ts              Report merging, follow-up questions, grounding, read-back
    agent/offline.ts             Built-in safety answers for no network
    control/                     Site Control data model, database rows, state and live updates
    helmetLink.ts                Connects the helmet to Site Control, with the offline queue
    server/sarvam.ts             Sarvam client (server only)
    __tests__/                   Unit tests
  supabase/schema.sql            Database schema
```

To add another language, add it to `Lang` in `sensors.ts`, add the sensor names there, and add each phrase in `i18n.ts`.

## Safety note

VaaniGuard relays readings, speaks warnings and escalates. It does not replace certified gas monitors, entry permits or standby attendants.

## License

[MIT](LICENSE)
