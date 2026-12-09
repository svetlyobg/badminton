# Project status – POV Badminton

_Last updated: 2026-12-08_

## Basics
- Folder: `C:\Users\Svet\Documents\claude\games\badminton`
- Repo: https://github.com/svetlyobg/badminton (public, MIT)
- Live demo: https://svetlyobg.github.io/badminton/
- Stack: Vite + TypeScript (strict) + three.js
- Deploy: GitHub Actions → Pages (`checkout@v7`, `setup-node@v7` with Node 24, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`)
- Spec: `SPEC.md` (art direction from `sample-images/IMG_5857.JPG` – Bulgarian village backyard, low-poly)
- Coding agent: Antigravity (Claude Sonnet 5.5); planning/review/Blender: Claude

## Done
- Milestones 1–6: scene, shuttle physics (quadratic drag, vt ≈ 6.8 m/s, fixed step 1/240 s), racket + hitting,
  opponent AI "Ванко", rally scoring to 21, HUD, start/pause screens, EN/BG localisation (`src/i18n.ts`), GitHub Pages
- Easy mode (default): racket auto-positions, click to hit, reticle aims at a target point; Manual mode on `M`
- Shot type depends on contact height (`SHOTS` in `config.ts`):
  overhead ≥ 2.0 m → clear / drop (Shift) / smash (RMB); 1.0–2.0 m → drive / push; < 1.0 m → lift / net shot.
  Targets solved with `solveReturnVelocity` (shared in `shuttle.ts`), `playerAimError` 0.3 m
- Miss feedback: TOO EARLY / TOO LATE / OUT OF REACH; aim marker on Vanko's side
- Vanko makes unforced errors (`aiMistakeChance`)

## Manual tuning in `src/config.ts` (do not revert)
- Difficulty: easy 2.3 m/s / 450 ms / 0.95 m / 18 % mistakes; normal 3.7 / 240 / 0.55 / 9 %; hard 4.8 / 140 / 0.3 / 4 %
- `RULES.aiServeDelaySec` 2.2
- `PLAYER.autoAssistSpeed` 3.6, `RACKET.easyHitRadius` 0.38
- Texts: "Точка за теб" / "Точка за Ванко" / "Your point"

## 3D models (Blender)
- Source: `blender/badminton_assets.blend` (one collection per model, helper script in the "helpers" text block)
- Exports in `public/models/` – axes, origins and sizes documented in `public/models/README.md`:
  `shuttle`, `racket` (with hand, wristband, forearm), `vanko` (pivots LeftLeg / RightLeg / RacketArm / LeftArm),
  `tree_plum`, `tree_apple`, `house`, `fence_panel`, `grape_arbor`, `garden_patch`, `bucket`, `shovel`
- Previews: `blender/preview_*.png`
- Not yet wired into the game

## In progress
- Milestone 7: phone / tablet touch controls (Antigravity)

## Next
1. Load the models from `public/models/` instead of placeholders (prompt prepared; move the garden patch next to the arbor, not under it – e.g. x 5.4, z 0.2)
2. Sound (hits, birds, a dog behind the fence)
3. Wind (pushes the shuttle, small indicator) and stamina (heart icon)
4. Windows build with Tauri
5. PWA ("Add to Home Screen") for iPhone

## Notes
- `vite.config.ts` base must match the repo name (`/badminton/`)
- The PowerShell warning "InitializeDefaultDrives ... FileSystem provider failed" is harmless (an unavailable drive letter)
