# openPT

An offline-first personal training, workout logging, and Indian vegetarian nutrition app built as an installable Progressive Web App (PWA). Everything runs locally in your browser using IndexedDB—no account or server required.

**Live App:** https://openpt-fitness.vercel.app

## Features

- **Daily Plan (`Today`)** — Organizes your meals, hydration, workout, and bedtime around your wake-up time, with a 4:00 AM daily reset so late-night logs stay on the right day.
- **Workouts** — Structured Gym, Home, and Mix routines with exercise form GIFs, muscle diagrams, tempo & RIR targets, rest timer, HIIT timer, and automatic PR tracking.
- **Diet & Grocery** — 7-day Indian vegetarian meal plans, macro & water logging, a 3/7-day categorized grocery checklist, and a clean 12-hour AM/PM share format for family or cooks.
- **Sleep & Progress** — Daily sleep & recovery check-ins, 7-day moving average weight chart, body measurements, and JSON backup/restore.
- **System Theme Sync** — Matches your phone or OS dark/light mode automatically, with a manual toggle in settings.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Charts & Icons:** Recharts, Lucide React
- **Offline & Storage:** IndexedDB (`idb`), Workbox (`vite-plugin-pwa`)
- **Testing:** Vitest

## Getting Started

```bash
npm install        # install dependencies
npm run dev        # start local dev server
npm test           # run unit tests
npm run build      # type-check and build production bundle
```

## Project Structure

```text
src/
├── pages/         # Today, Workout, Active Workout, Diet, Sleep, Analytics, Settings
├── components/    # Reusable UI cards, logo, modals, and muscle anatomy SVG
├── data/          # Exercise library, Indian veg foods, 7-day meal plans, defaults
├── utils/         # Calculations, plan generator, date helpers, IndexedDB storage
└── types/         # TypeScript interfaces
```

## Credits & License

- Exercise form GIFs in `public/media/` are from [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) and are not covered by this repository's license.
- Application source code is licensed under the [MIT License](LICENSE).
