# Railflow

Railflow is a browser-based surf trainer for rehearsing bottom and top turns. Follow an animated rider through a wave pool with turn-by-turn cues and overhead and side views.

![Surfer linking a bottom turn and a top turn alongside synchronized overhead and side views](public/demo.gif)

[View the full interface](public/screenshot.png)

## Run locally

Use Node.js 22.12 or later and npm:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Choose your stance, wave direction, and playback speed above the demonstration. Use the timeline to seek, change the camera angle, replay a turn, or enable voice cues. The settings button explains the practice setup and diagrams.

## Development

```sh
npm test
npm run build
```

The wave pool starts with a recorded simulation and can use a fresh GPU simulation when WebGPU is available. See [WAVE_POOL.md](WAVE_POOL.md) for the simulation, rider movement, and additional checks.
