# FactoryPulse

FactoryPulse is a frontend-only React + Vite prototype. Factory data and confirmed incidents are stored in browser localStorage.

## Run locally

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm run build` to build the application.

## Simulation Lab · NavUtkarsh × Leo 2026, Problem Statement 04

Open **Simulation Lab** in the sidebar. Its controls share one in-memory scenario across pages. **Reset scenario** restores the baseline controls. Confirmed demo tickets, assignments, incidents, and other operational records use the existing browser storage.

### Judge walkthrough

1. Choose **Start bearing review drill**. On Machines, the M-02 bearing sample crosses the review threshold. Switch briefly to **Rhythmic production cycle** to see four estimated units beside T-101’s recorded output, then switch back.
2. Select **Review maintenance ticket**. The prefilled issue cites the measured band amplitude. Choose **Report issue** to save the demo ticket, then **Continue to floor impact**. An unstarted acoustic ticket can be withdrawn.
3. The Factory Map marks the CNC zone and shows T-101 and its affected resources. Check **Isolate machine**, inspect the remaining clearance steps, then open **Impact Map** to trace the same exposure.
4. Choose **Forecast this reroute** for M-04 and Sanjay Rao. On seeded data the 150-minute outage leaves 300 units at the deadline. The reroute lifts that to **465 units**, against a **500-unit** baseline, and projects completion in **169 minutes** from the simulated snapshot.
5. Open **Shift handover** for the ticket, exposure, clearance status, deadline comparison, and advisory reroute. Return to the lab to try the other demos. In the optimizer, simulate Arjun Patel’s absence to uncover an unfilled press task. In Safety, load the Hindi example to see how a missing machine link requires review.

### Models and page entry points

| Page | Demo and assumptions |
| --- | --- |
| **Machines** | **Acoustic machine stethoscope.** Three generated signals, sampled at 1,024 Hz for one second. A one-sided direct DFT with a rectangular window measures 1 Hz bins. Any 180–260 Hz bin at or above 0.18 normalized amplitude flags review. The cycle example counts one unit per peak episode above 0.65 with a 120 ms minimum gap. Estimates are read-only. |
| **Workers & Shifts** | **Fatigue & skill-graph optimizer.** Demo fatigue is `min(100, 6 × assigned hours + 8 × consecutive shifts)`. Min-cost flow maximizes covered machine slots, then total score. Skill gives 50 points for a direct operation match or 40 for the compatible machine skill, shift gives 20, continuity gives 12, and rounded half-fatigue is deducted. Machine assignments are fixed where present. Unassigned tasks are offered the first eligible unused idle machine by ID, in deadline order. Open work reserves its assigned resources. Confirm a rotation before changing records. |
| **Factory Map / Impact Map** | **Spatial floor twin.** Local isolation, spills, and smoke use radii of 0, 1, or 2 orthogonal steps on a fixed 3 × 2 grid. The checklist records five human confirmations for a training drill. Reroutes require a mapped compatible idle machine and a present, qualified, unreserved worker outside the affected area. |
| **Safety** | **Vernacular hazard & PPE co-pilot.** Literal keywords, known zone phrases, and registered machine IDs suggest fields from typed text or preset English, Hindi, and Marathi transcripts. Ambiguous or missing fields need review. A predefined PPE finding can also populate the draft. The original transcript is saved only after explicit submission. |
| **Production** | **What-if bottleneck debugger.** Baseline, bearing review, and absence/rush-target presets use one-minute steps, a fixed rate from original target ÷ planned duration, and one shift. Active-order elapsed time is inferred from recorded output at that rate. Downtime and maintenance delay add to the outage. A feasible reroute starts after 25 minutes at the same rate. Reservations are exclusive. The model has no breaks, stochastic failures, or future-shift scheduling. |

All signals, locations, workloads, and recommendations are demonstration data. The app uses preset transcripts and fixed PPE results. Scenario controls have no equipment, microphone, camera, or notification integrations. A real deployment would need calibrated sensors and measured cycle baselines, verified staffing and asset records, a validated floor and hazard model, a reviewed multilingual safety workflow, and authorized maintenance and clearance systems with audit controls.

### Verification

Run `npm test` for the deterministic model tests and `npm run build` for the production bundle. With Vite serving a local instance and Playwright CLI Chromium installed, use a **fresh isolated browser session** to run the browser walkthrough. The walkthrough creates a demo ticket in that browser profile.

```sh
npx --yes --package @playwright/cli playwright-cli -s=factorypulse-judge open http://localhost:5173/ --browser=chromium
npx --yes --package @playwright/cli playwright-cli -s=factorypulse-judge run-code --filename scripts/judge-walkthrough.cjs
```

## Simulated workplace safety scan

Open Safety, choose **Illustrated factory floor**, and click **Run Simulated Scan**. The original illustration in `public/safety-sample.svg` was created for this project and requires no external attribution. It depicts ten people, five without helmets. The predefined demonstration results show ten people and five potential missing helmets. Boxes use the SVG's 800 × 450 viewBox and scale with the image.

Select **Create Safety Incident** beside a finding, edit the fields, and confirm to add an incident to Safety and the dashboard. The description is marked as originating from a simulated scan. Clear the scan to start again; Reset Demo Data restores the original factory records after confirmation.

Upload a device image or select the bundled illustration. Every uploaded image receives the same fixed, predefined example output; custom images are not analyzed. Boxes appear only on the bundled illustration. No AI model, inference API, API key, or backend is required. Counts do not represent verified attendance or a real safety assessment.

## Factory demo

Report a fault on M-02, inspect the impact map, approve a recovery in Production, schedule maintenance, and generate a handover in Reports. Factory figures and recommendations are simulated. Alerts use a constant-rate output estimate, a 30-minute downtime threshold, staffing requirements, and service due within seven days or at 90% of the operating-hour interval.

## Operations tracking

Machines includes a seven-day utilization chart with fixed illustrative values for the seeded fleet. Workers & Shifts includes a task assignment module for planned tasks: it checks shift, attendance, skill, machine capability, and existing planned or active assignments. Production includes a task selector and progress tracker, where an open task's output target can be changed to a whole number above the quantity already completed. These assignments and targets use the shared locally stored factory data.

## Simulated machine sensors

Each machine has temperature, vibration, motor current, and pressure sliders. Readings are simulated and stored with that machine in browser storage. At or above the demo thresholds (85 °C, 7.1 mm/s, 28 A, and 9 bar), the machine is flagged for maintenance review in Machines, Maintenance, and dashboard alerts. These are illustrative rules, not calibrated equipment limits. They do not automatically stop a machine or create a ticket; Maintenance offers a prefilled ticket for supervisor review. Reset Demo Data restores the initial readings.

## Factory floor heatmap

Open Factory Map to view present workers by simulated factory zone. Select a zone to inspect its people and use the location selector in the directory to move workers. The heatmap counts only workers marked present with a zone; locations are demo data saved in localStorage and do not come from live tracking.
