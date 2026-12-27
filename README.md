# openPT

Offline-first workout tracker, Indian vegetarian diet planner, and sleep/weight PWA.

**Live:** https://openpt-fitness.vercel.app

## What's Inside

- **Today** — Wake-synced daily schedule for meals, hydration, training, and bedtime.
- **Workout** — Gym, Home, and Mix splits with form GIFs, muscle maps, tempo/RIR targets, rest timer, HIIT timer, and PR tracking.
- **Diet** — 7-day meal plans, macro & hydration logging, 3/7-day grocery list, and a kitchen-ready WhatsApp share format.
- **Sleep & Progress** — 24h sleep & readiness check-ins, 7-day moving average weight chart, and body measurements.
- **Local-First** — All data stays on-device in IndexedDB with JSON export/import and automatic dark/light theme sync.

## Stack

`React 18` · `TypeScript` · `Vite` · `Tailwind CSS` · `Recharts` · `IndexedDB` · `vite-plugin-pwa`

## Run Locally

```bash
npm install
npm run dev
npm test
npm run build
```

## Credits & License

- Exercise form GIFs from [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (not covered by the app license).
- App source licensed under [MIT](LICENSE).
