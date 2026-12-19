# Carnatic Flute Companion

A personal, incremental learning companion for the South Indian Carnatic bamboo flute (venu). The first lesson focuses on the swara system, with Sa initially set to F4 as a tuner reference. This is a starting assumption, not a verified octave of the learner's flute.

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
- Interactive swara reference with selectable tonic and octave, organized into four navigable foundations lessons.
- Complete reference table, Western note equivalents and equal-tempered frequencies.
- Flute-specific Sa/Ri example and a short practice task.

## Reference tone player

Listen buttons are embedded throughout the lessons. The browser generates a short pure sine tone or a flute-like synthesized waveform at the exact equal-tempered reference frequency. Only one note plays at a time; volume and sound type are configurable. The flute-like sound is not an authentic venu sample. The continuous shruti drone, microphone, progress tracking and backend are not implemented yet. The common eight-hole fingering illustrated must be checked against the actual flute. Western pitch references are approximate guides, not a substitute for Carnatic intonation.

## Architecture

Vue 3, TypeScript and Vite, with a custom responsive stylesheet. Swara data and pitch calculations are separate from the presentation and covered by unit tests. Build output is static and can be hosted privately or on a static host after reviewing visibility.

## Roadmap

See [ROADMAP.md](ROADMAP.md). Add and review one feature at a time.
