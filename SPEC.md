# POV Badminton – Technical Spec (v0.1, prototype)

First-person badminton game. Target: browser demo on GitHub Pages now, Windows desktop (Tauri) later. Same codebase for both.

## Stack
- Vite + TypeScript (strict) + three.js
- No game engine, no physics library for the shuttlecock (custom model, see below)
- Package manager: npm
- Later: Tauri v2 for Windows build (NOT in this milestone)

## Project structure
```
badminton/
  index.html
  vite.config.ts        # base: '/badminton/' for GitHub Pages
  src/
    main.ts             # bootstrap, renderer, game loop (fixed physics step)
    config.ts           # all tunable constants in one place
    court.ts            # court, lines, net, lights
    shuttle.ts          # shuttlecock physics + mesh
    racket.ts           # player racket, mouse control, swing detection
    opponent.ts         # AI opponent
    rules.ts            # scoring, serve, faults
    hud.ts              # score / messages (HTML overlay, not 3D)
    input.ts            # mouse + keyboard, pointer lock
  public/models/        # .glb from Blender later (placeholders for now)
  .github/workflows/deploy.yml
```

## Units and court (real dimensions, 1 unit = 1 meter)
- Court length 13.40, singles width 5.18 (use singles only)
- Net height 1.55 at posts, 1.524 at center (a flat 1.524 is fine for v0.1)
- Short service line 1.98 from net; singles long service line = back boundary line
- Origin at court center on the floor, net along X axis, player on +Z side, opponent on -Z
- Camera at eye height 1.70, placed behind/at the player's position, looking toward the net

## Shuttlecock physics (most important part)
A shuttle is NOT a ball. It has very high drag and always flies cork-first.
- Gravity g = 9.81 m/s²
- Quadratic drag: a = g_vec - (g / vt²) * |v| * v
- Terminal velocity vt ≈ 6.8 m/s (tunable in config.ts)
- Orientation: the cork always points along the velocity vector (slerp the mesh toward it, no spin needed in v0.1)
- Integrate with a fixed timestep (e.g. 1/240 s, accumulator pattern), render interpolated
- Collisions: floor (rally ends), net (treat as a plane with height check; hitting it ends the rally or drops the shuttle), racket (see below)
- Hit model: on racket contact, new velocity = aimDirection * hitSpeed, where hitSpeed depends on swing speed (clamp 8–60 m/s; smashes are fast but drag kills speed quickly – this is realistic)

## Player controls
- Pointer lock on click
- Mouse X/Y moves the racket in a vertical plane in front of the camera (within arm reach ~0.7 m)
- WASD moves the player on their half of the court (speed ~4 m/s, cannot cross the net)
- Swing = fast mouse movement; swing speed = racket head velocity over the last ~80 ms
- Hit happens when the shuttle passes within the racket head radius (~0.13 m) during a swing
- Aim: direction of mouse movement at hit + slight upward bias; Shift = soft shot (drop), left click held = smash (only allowed when shuttle is above head height)
- Optional assist (config flag, default ON): auto-move the player toward the predicted landing spot slowly, so beginners can rally

## Opponent AI (simple, v0.1)
- Name: Ванко
- Predict where the shuttle will cross its hitting height (simulate the same physics forward)
- Move there with limited speed (config: aiSpeed) and a reaction delay (config: aiReactionMs)
- Return the shuttle to a random target on the player's half, with configurable error
- Difficulty presets: easy / normal / hard (only change speed, delay, error)

## Rules (rally scoring, simplified)
- Game to 21, must win by 2, cap at 30
- Winner of the rally scores and serves
- Serve: underhand, from the correct service court (right when server's score is even, left when odd), must land in the diagonal service box
- Faults in v0.1: shuttle lands out, hits the net and does not cross, hits the floor on your side
- No let/double hit/body contact rules yet

## HUD
- HTML overlay: score, who serves, short message after each rally ("OUT", "NET", "POINT")
- Start screen: "Click to play", difficulty select
- Pause on Esc (pointer lock exit)

## Art direction (reference: sample-images/IMG_5857.JPG)
- Setting: sunny summer backyard in a Bulgarian village – casual "federball" game, not a sports hall
- Court: real singles dimensions, lines chalked on a patch of dirt and grass (slightly worn, uneven look)
- Net: rope net between two rough wooden posts
- Surroundings (behind and beside the court): wooden plank fence, plum and apple trees, grape arbor with hanging grapes, vegetable patch (tomatoes, pumpkins), white houses with red clay tile roofs, green hills in the distance
- Lighting: warm late-afternoon sun, soft long shadows, blue sky
- Style: stylized, slightly low-poly 3D with warm saturated colors (cozy, friendly)
- Player hand in first person: holds the racket, red-and-white knitted wristband
- Racket: turquoise and yellow frame, dark grip
- Opponent: friendly village kid/teen named "Ванко" (display "VANKO" in Latin when UI language is English)
- HUD: wooden sign scoreboard top-left "YOU  8 | 7  VANKO"; small heart-with-leaf icon bottom-left (reserved for stamina later, decorative in v0.1)
- Shuttle: white feathers with a light motion trail

## Visuals for v0.1
- Primitive geometry only, but follow the art direction palette: brown/green ground with white chalk lines, wooden posts (brown boxes), net as semi-transparent plane with a light top rope
- Surroundings as simple placeholders: fence = row of brown boxes, trees = brown cylinder + green sphere, houses = white box + red pyramid roof
- Shuttle: white cone + small sphere cork, simple trail (line or fading points)
- Racket: thin cylinder handle + torus head (turquoise) + semi-transparent string plane
- Directional light (warm, low sun angle) + hemisphere light (sky blue / grass green), shadows ON for the shuttle (helps depth perception – important in first person)
- Add a faint landing-spot marker under the shuttle (config flag, default ON) – depth perception in POV is hard without it
- Real models from Blender replace the placeholders later; keep each object in its own module/function so swapping is easy

## GitHub Pages
- `vite.config.ts`: `base: '/badminton/'`
- GitHub Actions workflow: on push to main → npm ci → npm run build → deploy `dist/` with actions/deploy-pages
- README in Bulgarian + English, MIT license

## Milestones
1. Scene: court, net, lights, camera, game loop
2. Shuttle physics alone: launch with a key press, verify realistic arc (high clear should go ~10–12 m and drop almost vertically)
3. Racket control + hitting
4. Opponent AI
5. Rules, scoring, HUD, start screen
6. GitHub Pages deploy

## Acceptance criteria for v0.1
- `npm run dev` runs without errors, `npm run build` passes with strict TypeScript
- 60 fps on an average laptop
- A rally of at least 5 shots against "easy" AI is achievable after a minute of practice
- Every tunable number lives in `config.ts`

## Out of scope for now
Tauri/Windows build, sound, real 3D models, doubles, multiplayer, VR.
Planned later (outdoor setting makes it natural): wind that pushes the shuttle, with a small wind indicator; stamina (heart icon).
