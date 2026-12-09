# FactoryPulse

FactoryPulse is a frontend-only React + Vite prototype. Factory data and confirmed incidents are stored in browser localStorage.

## Run locally

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm run build` to build the application.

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
