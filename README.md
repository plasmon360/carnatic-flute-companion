# Carnatic Flute Companion

A personal, incremental learning companion for the South Indian Carnatic bamboo flute (venu). The first lesson focuses on the swara system, with Sa set to F5 (698.46 Hz) as the learner's working reference, based on measurements and tuner readings. The foundational examples use the same octave; Sa remains adjustable in the reference and tuner.

## Run locally

Node.js 22.13+ (24 recommended), npm:

```sh
npm ci
npm run dev
```

Open the local URL shown by Vite.

```sh
npm test
npm run build
npm run preview
```

## Feature 1 — Swara fundamentals

- Seven swara families, sixteen named variants and twelve distinct pitch positions.
- Interactive chromatic pitch explorer with selectable tonic and octave.
- Complete reference table, Western note equivalents and equal-tempered frequencies.
- Flute-specific Sa/Ri example and a short practice task.

No microphone, playback, progress tracking or backend yet. The common eight-hole fingering illustrated must be checked against the actual flute. Western pitch references are approximate guides, not a substitute for Carnatic intonation.

## Architecture

Vue 3, TypeScript and Vite, with a custom responsive stylesheet. Swara data and pitch calculations are separate from the presentation and covered by unit tests. Build output is static and can be hosted privately or on a static host after reviewing visibility.

## Roadmap

See [ROADMAP.md](ROADMAP.md). Add and review one feature at a time.
