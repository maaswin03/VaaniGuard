# VaaniGuard Saathi: the whole picture

**One line:** a voice-first safety companion for sewer and mine workers, with a helmet that listens, speaks and senses, and a control screen for the person overseeing the crew.

**The problem:** Workers inside sewers and mines have both hands busy, work in darkness and noise, and often lose phone signal. Reporting, asking for help and getting warnings all depend on reading screens or remembering things until they come out.

**The worker side (no screen needed)**
- **Helmet:** a microphone, a speaker and sensors. Everything is done by speaking.
- **Reporting:** the worker says what they see, like "joint 2-ல crack, leak ஆகுது". The helmet asks only for what's missing, reads the report back, and saves it with the manhole and joint reference.
- **Ask the AI:** the worker asks doubts like "partner stops responding, what do I do?" The AI answers only from the site's approved safety document, names the section it used, and says "ask your supervisor" when the document doesn't cover it.
- **Talk to the supervisor:** the worker can send a spoken message, and the reply is spoken back through the helmet.
- **Sensors:** certified gas monitors on the helmet feed readings to the system. When a reading crosses a warning level, the helmet speaks a Tamil warning. When it crosses a danger level, or a warning combines with a missed check-in or no movement, SOS is sent automatically.
- **SOS and check-ins:** the worker can say "SOS", and the helmet also asks "ஓகேவா?" at intervals, where silence escalates.
- **Camera (add-on):** a photo can be attached to a report as evidence. It doesn't detect defects.

**The supervisor side ("Site Control")**
A dashboard with one card per worker (green, amber, red), live readings, a map of manholes with report pins, an alert list with an Acknowledge button, and the SOS package (location, last readings, last transcript lines). The supervisor replies by voice to the helmet. The role title is a configurable label, such as shift in-charge or entry attendant.

**How helmets and people are linked**
At the start of a shift, the helmet's QR or NFC tag is scanned and assigned to a worker, a crew and a supervisor. Every message carries the helmet ID, so the right supervisor sees the right data.

**When there's no network**
Warnings, the check-in timer and SOP answers run on the helmet itself, so a dead network never silences a warning. Reports queue and sync when the link returns. A short-range radio or a relay at the surface carries SOS in the real product, and the local alarm covers the gap.

**What stays with certified equipment**
Gas detection and alarms. VaaniGuard relays readings, speaks warnings and escalates. It doesn't replace entry permits, standby attendants or certified monitors.

**The prototype for this hackathon**
A **helmet simulator** in the browser stands in for the hardware: a mic button, spoken replies with captions, sensor sliders, a network toggle, a check-in timer and an SOS button. The decision rules and the supervisor dashboard are real, and the sensor readings, safety document, map and thresholds are simulated and clearly labeled. A real helmet would send the same events, so swapping the simulator for hardware wouldn't change the dashboard or the rules.

**The demo in one sentence:** a worker reports a crack by voice, asks the AI a safety question, a gas reading rises and the helmet warns in Tamil, a missed check-in triggers SOS, and the supervisor's screen turns red with everything needed to respond.