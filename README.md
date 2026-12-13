# Lift Tracker

A phone-first web app for logging lifting workouts and estimating muscle-group fatigue. Macro/calorie tracking is planned next.

- **Train:** follows the split Lower → Upper → Legs → Pull → Push. Sets are pre-filled from last session, with +5 lb when every set hit its target reps. Rest timer included.
- **Recovery:** estimated fatigue per muscle group, from completed sets. Each exercise is weighted by muscle and fatigue decays with a per-muscle half-life (see `src/logic/fatigue.ts`).
- **History** and **Exercises:** past workouts, estimated 1RM trend per exercise, custom exercises.
- **Settings:** edit the split's days, sets, reps and exercises. Download or restore a JSON backup.

Data is stored on the device (IndexedDB). The app works offline and can be installed to the home screen.

## Develop

```bash
npm install
npm run dev     # local dev server
npm test        # logic tests
npm run build   # production build in dist/
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
