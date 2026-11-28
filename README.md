# VaaniGuard Saathi

A voice-first safety companion for sewer and mine workers. A helmet that listens, speaks and senses, plus a control screen for the person overseeing the crew.

Workers in sewers and mines have both hands busy, work in darkness and noise, and often lose phone signal. VaaniGuard lets them report problems, ask safety questions and get warnings by speaking, in their own language mixed with English. The helmet speaks warnings out loud and raises SOS when something goes wrong.

The full concept is in [idea.md](idea.md).

## What's in this proof of concept

The hackathon prototype has two parts:

| Part | Route | Status |
| --- | --- | --- |
| **Helmet simulator**: stands in for the helmet hardware in the browser | `/helmet` | UI built |
| **Site Control**: the supervisor's dashboard | `/supervisor` | Next |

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
- **SOS button**, a **network on/off switch** to show offline behaviour, and a **session log**

All sensor readings and thresholds are simulated and labelled as such. The thresholds are demo values, not certified limits.

### Not connected yet

The simulator is UI only at this stage:

- The mic does not record or send audio yet.
- Spoken lines are fixed text, not real voice replies.
- Automatic SOS rules and the link to the supervisor dashboard are not built.

## Tech stack

**In use now**

- [Next.js 16](https://nextjs.org) (App Router) with React 19 and TypeScript
- [Three.js](https://threejs.org) via [React Three Fiber](https://r3f.docs.pmnd.rs) and drei for the 3D helmet
- Tailwind CSS 4
- Noto Sans Tamil and Noto Sans Devanagari fonts for Tamil and Hindi text

**Planned**

- [Sarvam AI](https://www.sarvam.ai) for speech-to-text and text-to-speech in Indian languages, including speech that mixes in English
- Claude as the agent: filling in reports, answering questions from the site's safety document, and replying in the worker's language
- Firebase Firestore to sync helmet events to the supervisor dashboard in real time

## Getting started

You need Node.js 20 or newer.

```bash
cd web
npm install
npm run dev
```

Then open <http://localhost:3000/helmet>.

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
  src/lib/
    sensors.ts                   Sensor list, thresholds and status levels
    i18n.ts                      Tamil and Hindi phrases
```

To add another language, add it to `Lang` in `sensors.ts`, add the sensor names there, and add each phrase in `i18n.ts`.

## Safety note

VaaniGuard relays readings, speaks warnings and escalates. It does not replace certified gas monitors, entry permits or standby attendants.
