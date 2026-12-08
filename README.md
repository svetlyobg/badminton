[Български](README.bg.md) | **English**

# POV Badminton

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2ea44f?style=for-the-badge)](https://svetlyobg.github.io/badminton/)
[![three.js](https://img.shields.io/badge/three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-f4d35e?style=for-the-badge)](LICENSE)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=social&logo=linkedin)](https://www.linkedin.com/in/svetlozar-kosev-m-sc-it-278058144/)
![GitHub repo size](https://img.shields.io/github/repo-size/svetlyobg/badminton)

First-person badminton ("federball") prototype set in a sunny Bulgarian village backyard. Built with custom quadratic-drag shuttlecock physics, real singles court dimensions, height-based badminton shots, an AI opponent (**Vanko**), and English / Bulgarian UI.

**Play online:** [https://svetlyobg.github.io/badminton/](https://svetlyobg.github.io/badminton/)

<!-- ![POV Badminton Gameplay Screenshot](docs/screenshot.png) -->
![POV Badminton Gameplay Screenshot](docs/screenshot-3d.png)

## Features
- **Realistic shuttlecock physics:** custom quadratic aerodynamic drag ($v_t \approx 6.8\text{ m/s}$), fixed `1/240 s` RK2 integration, cork-first orientation, net & floor collisions.
- **Height-based shot system:**
  - **Overhead (`≥ 2.0 m`):** Clear, Drop (`Shift`), Smash (right click)
  - **Mid / Drive (`1.0–2.0 m`):** Drive, Push (`Shift`)
  - **Underhand (`< 1.0 m`):** Lift, Net Shot (`Shift`)
- **AI Opponent (Vanko):** predicts intercept height using the same physics simulation, with Easy / Normal / Hard presets.
- **Rally scoring:** game to 21 (win by 2, cap at 30), underhand diagonal serves from the right/left service box, out/net/point fault detection.
- **Bilingual UI:** switch between **English** and **Bulgarian** from the start or pause menu.

## Controls

| Action | Easy Mode (default) | Manual Mode (`M` to toggle) |
| --- | --- | --- |
| Move on your half | `W A S D` / Arrow keys | `W A S D` / Arrow keys |
| Aim / Move racket | Mouse (aims target marker) | Mouse (moves & swings racket) |
| Hit / Serve | Left Click (`Space` to serve) | Fast mouse swing (`Space` to serve) |
| Drop / Push / Net Shot | `Shift` + Left Click | `Shift` + Swing |
| Smash (overhead only) | Right Click | Hold Left Click + Swing |
| Switch Easy / Manual | `M` | `M` |
| Pause / Unlock mouse | `Esc` | `Esc` |

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Project Structure

Sizes are for the files tracked in git (`node_modules/` and `dist/` are excluded).

```text
badminton/                      ~2.6 MB
├── .github/workflows/          1.0 KB   GitHub Pages deploy
├── docs/                       301.7 KB screenshot.png
├── sample-images/              2.15 MB  3 reference photos (JPG)
├── src/                        137.5 KB TypeScript source (10 files)
│   ├── main.ts, shuttle.ts, racket.ts, opponent.ts
│   ├── court.ts, rules.ts, input.ts, hud.ts
│   └── config.ts, i18n.ts
├── index.html, vite.config.ts, tsconfig.json, package.json
├── package-lock.json           37.2 KB
├── SPEC.md, PROMPT.md          7.8 KB
├── README.md, README.bg.md     6.9 KB
└── LICENSE
```

## License

[MIT License](LICENSE) — Copyright (c) 2026 Svetlozar Kosev
