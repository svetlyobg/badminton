// All tunable game, physics, court, camera, lighting, and visual constants live here.
// Units: 1 Three.js unit = 1 meter. Origin (0, 0, 0) is court center on the floor.
// Net runs along the X axis at Z = 0. Player is on +Z, opponent is on -Z.

export const SIM = {
  fixedDt: 1 / 240,
  maxFrameDt: 0.05,
} as const;

export const SHUTTLE = {
  // Physics
  gravity: 9.81,
  terminalVelocity: 6.8, // m/s (quadratic drag: a = g_vec - (g / vt^2) * |v| * v)
  corkRadius: 0.015, // 1.5 cm cork radius (floor contact threshold)
  orientSlerpSpeed: 18, // rad/s smoothing for aligning cork with velocity
  minOrientSpeed: 0.25, // m/s below which orientation stops rotating

  // Net collision behavior
  netHitZRestitution: -0.12, // slight bounce back on net hit
  netHitXRetention: 0.25,
  netHitYRetention: 0.2,
  netHitMinY: 0.764, // bottom edge of the net mesh (netHeight - netMeshHeight)

  // Mesh dimensions (1.8x visual scale for POV readability; physics unchanged)
  visualScale: 1.8,
  skirtTopRadius: 0.014,
  skirtBottomRadius: 0.032,
  skirtLength: 0.068,
  bandHeight: 0.01,
  corkColor: 0xf4efe6,
  bandColor: 0x2b2d30,
  featherColor: 0xffffff,
  inZoneHighlightColor: 0x39e75f,
  inZoneEmissiveColor: 0x1aa338,

  // Motion trail (longer and brighter)
  trailPoints: 52,
  trailColor: 0xfffef0,
  trailOpacity: 0.88,

  // Landing-spot marker on the floor (bright yellow ring that shrinks as shuttle drops)
  showLandingMarker: true,
  landingMarkerInnerRadius: 0.16,
  landingMarkerOuterRadius: 0.26,
  landingMarkerColor: 0xffe135,
  landingMarkerOpacity: 0.88,
  landingMarkerY: 0.014,
  landingMarkerMinScale: 0.55,
  landingMarkerMaxScale: 2.0,
  landingMarkerScaleMaxY: 5.5,
  predictMaxSteps: 900, // 3.75 s at 1/240 s

  // Vertical drop line from shuttle straight down to the floor
  dropLineRadius: 0.018,
  dropLineColor: 0xffe135,
  dropLineOpacity: 0.42,

  // Test launch presets for Milestone 2 (launched from player side toward opponent)
  testLaunches: {
    clear: {
      label: 'High Clear',
      pos: { x: 0, y: 1.65, z: 5.2 },
      speed: 47,
      elevationDeg: 38,
      azimuthDeg: 0,
    },
    drop: {
      label: 'Drop Shot',
      pos: { x: 0, y: 2.1, z: 4.5 },
      speed: 14,
      elevationDeg: 18,
      azimuthDeg: 4,
    },
    smash: {
      label: 'Smash',
      pos: { x: 0, y: 2.55, z: 3.4 },
      speed: 58,
      elevationDeg: -8,
      azimuthDeg: -3,
    },
    netHit: {
      label: 'Net Hit Test',
      pos: { x: 0, y: 1.15, z: 3.5 },
      speed: 18,
      elevationDeg: 6,
      azimuthDeg: 0,
    },
  },
} as const;

export const RENDERER = {
  maxPixelRatio: 2,
  toneMappingExposure: 1.22,
} as const;

export const MOBILE = {
  maxPixelRatio: 1.5,
  shadowMapSize: 1024,
  reducedDecor: true,
  virtualJoystickEnabled: false, // optional virtual joystick bottom-left (default OFF)
  joystickMaxRadiusPx: 44,
  joystickDeadzone: 0.14,
} as const;

export const COURT = {
  // Real singles badminton court dimensions (meters)
  length: 13.4,
  halfLength: 6.7,
  width: 5.18,
  halfWidth: 2.59,
  shortServiceLineDist: 1.98,

  // Chalk lines
  lineWidth: 0.04,
  lineHeightOffset: 0.006,

  // Net (flat 1.524 m top edge for v0.1, posts at 1.55 m)
  netHeight: 1.524,
  netMeshHeight: 0.76,
  netPostHeight: 1.55,
  netPostWidth: 0.08,
  netPostOffset: 0.25,
  netTopRopeRadius: 0.012,
  netBottomRopeRadius: 0.008,
  netGridCols: 105,
  netGridRows: 14,
  netTextureWidth: 1024,
  netTextureHeight: 160,
  netLineWidth: 1.1,
  netTopTapeHeight: 10,

  // Ground & dirt patch
  groundSize: 120,
  dirtMarginX: 0.55,
  dirtMarginZ: 0.75,
  dirtHeightOffset: 0.002,
} as const;

export const CAMERA = {
  fov: 75,
  near: 0.05,
  far: 180,
  eyeHeight: 1.7,
  startX: 0,
  startZ: 4.5,
  lookPitchRad: -0.055, // resting downward tilt toward the net & opponent court

  // Smooth head tracking toward the shuttle in flight
  trackLerpSpeed: 6.5,
  returnLerpSpeed: 4.0,
  maxTrackPitchUpRad: (35 * Math.PI) / 180,
  maxTrackPitchDownRad: (-22 * Math.PI) / 180,
  maxTrackYawRad: (20 * Math.PI) / 180,
} as const;

export const PLAYER = {
  moveSpeed: 4.0, // m/s (WASD movement)
  minZ: 0.65, // cannot cross the net (+Z side only)
  maxZ: 7.4, // slight room behind back boundary line (6.70 m)
  maxX: 3.4, // slight room outside singles sideline (2.59 m)

  // Beginner assist: gently moves player toward predicted landing spot on player's half
  autoAssistEnabled: true,
  autoAssistSpeed: 3.6, // m/s
  autoAssistStopRadius: 0.25, // m (stop assisting once close enough)
  autoAssistTargetZOffset: 0.68, // stand behind landing spot by racket plane distance
} as const;

export const RACKET = {
  defaultControlMode: 'easy' as 'easy' | 'manual',

  // Racket vertical plane & rest pose (bottom-right like reference image)
  planeDistance: 0.68, // m in front of camera
  restOffsetX: 0.34, // bottom-right rest X relative to player center
  restOffsetY: -0.24, // bottom-right rest Y relative to eyeHeight
  centerOffsetX: 0.0,
  centerOffsetY: 0.0, // relative to eyeHeight
  armReach: 0.85, // m max horizontal/radial reach
  minHeadY: 0.42, // m lowest reachable racket head (underhand shots)
  maxHeadY: 2.55, // m highest reachable racket head (overhead shots)
  stanceLerpSpeed: 10, // rad/s smooth transition between overhead/drive/underhand poses
  mouseSensitivity: 0.0022, // meters per pixel in Manual mode

  // Easy mode: auto-positioning, green timing window, click-to-hit, screen-aim
  easyAimSensitivity: 0.0026, // normalized [-1..1] reticle units per pixel
  easyTrackLerpSpeed: 14, // how fast racket tracks shuttle in reach
  easyReturnLerpSpeed: 7, // how fast racket returns to bottom-right rest pose
  easyReachDistance: 2.15, // m from player center where racket starts tracking shuttle
  easyHitRadius: 0.38, // m generous hit radius around racket head in Easy mode
  easyHitDepthHalfWindow: 0.44, // m Z tolerance in Easy mode
  easyClickBufferSec: 0.14, // brief input buffer so slightly early clicks still connect
  easyNormalHitSpeed: 38, // m/s base speed for normal Easy hit
  easyHighClearSpeed: 46, // m/s when aiming high
  easyDropSpeed: 16, // m/s for Shift + left click drop
  easySmashSpeed: 54, // m/s for right click smash (above head)
  easyAimLateralMax: 0.48, // max X aim component from horizontal reticle
  easyAimMinY: 0.26, // low/flat shot elevation when aiming down
  easyAimMaxY: 0.92, // high clear elevation when aiming up

  // Manual mode swing detection & hitting
  swingWindowMs: 80, // velocity averaged over last ~80 ms
  minSwingSpeed: 1.0, // m/s racket head speed needed to count as a swing
  headRadius: 0.13, // m racket head radius (from spec)
  hitForgivenessRadius: 0.07, // extra radius for POV playability
  hitDepthHalfWindow: 0.22, // m Z tolerance around racket plane
  hitCooldownSec: 0.28, // prevent double-hits on the same swing

  // Hit speed mapping (clamped 8-60 m/s)
  minHitSpeed: 8,
  maxHitSpeed: 60,
  swingToHitMultiplier: 4.8,
  baseHitSpeed: 12,

  // Shot modifiers
  upwardBiasY: 0.52, // slight upward aim bias on normal shots
  aimLateralInfluence: 0.45, // how strongly mouse X movement steers cross-court
  aimVerticalInfluence: 0.35, // how strongly mouse Y movement adjusts height
  dropSpeedScale: 0.45,
  dropMaxSpeed: 18,
  dropUpwardBiasY: 0.45,
  smashMinShuttleY: 1.7, // only allowed when shuttle is above head height
  smashSpeedMultiplier: 1.35,
  smashMinSpeed: 38,
  smashPitchY: -0.14, // steep downward smash trajectory

  // Visuals (turquoise & yellow frame, dark grip, red-and-white knitted wristband)
  handleLength: 0.22,
  handleRadius: 0.014,
  shaftLength: 0.24,
  shaftRadius: 0.005,
  headMajorRadius: 0.125,
  headTubeRadius: 0.01,
  headScaleY: 1.16, // slightly oval badminton head
  stringGridLines: 14,
  stringOpacity: 0.34,
  frameTurquoiseColor: 0x2ec4b6,
  frameYellowColor: 0xf4d35e,
  gripColor: 0x2a2e33,
  skinColor: 0xe6b48a,
  wristbandRedColor: 0xc83e37,
  wristbandWhiteColor: 0xf4f0e6,

  // Practice feeder for Milestone 3 (launched from opponent side toward player)
  practiceFeed: {
    startPos: { x: 0, y: 1.9, z: -4.8 },
    speed: 42,
    elevationDeg: 40,
    maxSpreadX: 1.3,
  },
  selfToss: {
    offsetX: 0.15,
    offsetY: 0.1,
    offsetZ: -0.75,
    velY: 4.2,
    velZ: 0.0,
  },
} as const;

export type ShotType =
  | 'clear'
  | 'drop'
  | 'smash'
  | 'drive'
  | 'push'
  | 'lift'
  | 'net_shot';

export const SHOTS = {
  // Contact height thresholds (meters)
  overheadMinY: 2.0, // >= 2.0 m: overhead (clear / drop / smash)
  driveMinY: 1.0, // 1.0 - 2.0 m: side/drive (drive / push); < 1.0 m: underhand (lift / net_shot)

  // Shared solver limits
  solveMinSpeed: 6,
  solveMaxSpeed: 58,
  solveIterations: 9,
  solveMaxElevDeg: 68,
  solveElevStepDeg: 5,
  targetSidelineMargin: 0.35, // keep aimed shots inside court sidelines
  playerAimError: 0.3, // m small random scatter on player's aimed target

  // Ground aim-target marker on Vanko's half
  aimMarkerInnerRadius: 0.12,
  aimMarkerOuterRadius: 0.2,
  aimMarkerColor: 0x38e8d8,
  aimMarkerOpacity: 0.72,
  aimMarkerY: 0.016,

  // HUD shot badge display duration (ms)
  hudBadgeDurationMs: 1100,

  // Target depth (meters past the net) and preferred launch elevation for each shot type
  profiles: {
    clear: { label: 'CLEAR', minDepth: 4.4, maxDepth: 6.2, elevationDeg: 40 },
    drop: { label: 'DROP', minDepth: 1.0, maxDepth: 2.2, elevationDeg: 18 },
    smash: { label: 'SMASH', minDepth: 2.6, maxDepth: 5.2, elevationDeg: -6 },
    drive: { label: 'DRIVE', minDepth: 3.0, maxDepth: 5.4, elevationDeg: 14 },
    push: { label: 'PUSH', minDepth: 2.2, maxDepth: 3.6, elevationDeg: 22 },
    lift: { label: 'LIFT', minDepth: 4.8, maxDepth: 6.2, elevationDeg: 50 },
    net_shot: { label: 'NET SHOT', minDepth: 0.3, maxDepth: 1.0, elevationDeg: 46 },
  },
} as const;

export type Difficulty = 'easy' | 'normal' | 'hard';

export const RULES = {
  pointsToWin: 21,
  minWinBy: 2,
  maxScoreCap: 30,
  betweenRallyDelaySec: 1.6,
  aiServeDelaySec: 2.2,

  // Service court positions (meters)
  playerServeX: 1.2, // +X when score even (right box), -X when odd (left box)
  playerServeZ: 2.85, // behind short service line (1.98 m)
  playerReceiveX: 1.2,
  playerReceiveZ: 4.2,

  opponentServeX: 1.2, // -X when score even (Vanko's right), +X when odd (Vanko's left)
  opponentServeZ: -2.85,
  opponentReceiveX: 1.2,
  opponentReceiveZ: -4.1,

  // Underhand serve physics parameters
  serveContactHeight: 1.05, // underhand waist height
  serveElevationDeg: 40,
  serveTargetMarginX: 0.45,
  serveMinDepth: 2.35, // past short service line (1.98 m)
  serveMaxDepth: 4.8,
  lineTolerance: 0.04, // line counts as IN
} as const;

export const OPPONENT = {
  nameBg: 'Ванко',
  nameEn: 'VANKO',
  defaultDifficulty: 'easy' as Difficulty,

  // Court bounds on opponent's (-Z) half
  homeX: 0,
  homeZ: -3.8,
  minZ: -6.5,
  maxZ: -0.8,
  maxX: 2.75,

  // Hitting geometry
  hitHeight: 1.85, // target hitting height (m)
  hitReachRadius: 0.85, // horizontal reach to return shuttle
  hitMinY: 0.42,
  hitMaxY: 2.65,
  hitCooldownSec: 0.45,
  leftArmSwingFactor: 0.6, // anti-phase arm swing amplitude relative to leg stride

  // Return targeting on player's (+Z) half
  returnTargetMarginX: 0.55, // keep random targets inside sidelines by margin
  returnTargetMinZ: 2.2, // behind short service line
  returnTargetMaxZ: 5.5, // comfortably inside back line
  returnElevationMinDeg: 32,
  returnElevationMaxDeg: 42,
  returnSolveMinSpeed: 10,
  returnSolveMaxSpeed: 54,
  returnSolveIterations: 8,

  // Difficulty presets (speed, reaction delay, targeting error, unforced-error chance)
  difficulties: {
    easy: {
      aiSpeed: 2.3, // m/s
      aiReactionMs: 450,
      aiError: 0.95, // m random scatter on return target
      aiMistakeChance: 0.18, // chance a return goes out (wide or long)
    },
    normal: {
      aiSpeed: 3.7,
      aiReactionMs: 240,
      aiError: 0.55,
      aiMistakeChance: 0.09,
    },
    hard: {
      aiSpeed: 4.8,
      aiReactionMs: 140,
      aiError: 0.3,
      aiMistakeChance: 0.04,
    },
  },

  // Visuals (village kid/teen in green t-shirt, grey shorts, sneakers)
  colors: {
    skin: 0xe6b48a,
    hair: 0x4b3321,
    shirt: 0x5c8f47,
    shorts: 0x54626f,
    shoes: 0xeae6dc,
    racketFrame: 0x37b7a9,
  },
} as const;

export const LIGHTING = {
  skyColor: 0x89c2f0,
  fogColor: 0xb8d9f2,
  fogNear: 30,
  fogFar: 120,

  ambientColor: 0xfff0d4,
  ambientIntensity: 0.35,

  hemiSkyColor: 0xc8e4ff,
  hemiGroundColor: 0x82a84a,
  hemiIntensity: 1.25,

  // Warm golden-orange late-afternoon sun casting soft long shadows
  sunColor: 0xffcc7a,
  sunIntensity: 2.2,
  sunPosition: { x: -16, y: 14, z: 10 },
  shadowMapSize: 2048,
  shadowRadius: 4,
  shadowCameraExtent: 18,
  shadowCameraNear: 2,
  shadowCameraFar: 55,
  shadowBias: -0.0004,
} as const;

export const COLORS = {
  grass: 0x7ba642,
  grassPatch: 0x699436,
  dirt: 0xab8e62,
  dirtWorn: 0x997c52,
  chalkLine: 0xf5f2e9,

  woodPost: 0x785636,
  woodFence: 0x876240,
  woodFenceAlt: 0x7b5838,
  woodArbor: 0x69492d,

  netMesh: 0xf7f4eb,
  netRope: 0xe9e3d3,

  treeTrunk: 0x63442a,
  foliageDark: 0x538c28,
  foliageMid: 0x68ab32,
  foliageLight: 0x84c442,
  plumFruit: 0x58407a,
  appleFruit: 0xc94a36,
  grapeFruit: 0x5f3c7e,
  tomatoFruit: 0xd1382c,
  pumpkinFruit: 0xd97a26,

  houseWall: 0xf0e8d8,
  houseRoof: 0xc45a36,
  houseWindow: 0x594230,
  hillNear: 0x6c8c49,
  hillFar: 0x7c9b68,
} as const;

export const SURROUNDINGS = {
  // Wooden plank fence perimeter around the backyard
  fenceHalfX: 8.5,
  fenceBackZ: -10.0,
  fenceFrontZ: 10.5,
  fenceHeight: 1.75,
  fencePanelWidth: 2.0, // fence_panel.glb tile width (meters)
  fencePlankWidth: 0.22,
  fencePlankGap: 0.04,
  fencePlankThickness: 0.04,
  fenceRailHeightLow: 0.45,
  fenceRailHeightHigh: 1.3,
  fenceRailThickness: 0.06,

  // Trees (plum & apple trees around the yard)
  treeRefTrunkHeight: 2.3,
  treeRefCrownRadius: 2.1,
  trees: [
    { x: -6.2, z: -3.2, trunkHeight: 2.3, trunkRadius: 0.22, crownRadius: 2.1, fruit: 'plum' as const },
    { x: 6.4, z: 2.2, trunkHeight: 2.4, trunkRadius: 0.24, crownRadius: 2.2, fruit: 'apple' as const },
    { x: -1.4, z: -9.0, trunkHeight: 2.1, trunkRadius: 0.19, crownRadius: 1.9, fruit: 'apple' as const },
    { x: 7.4, z: -7.4, trunkHeight: 2.3, trunkRadius: 0.21, crownRadius: 2.0, fruit: 'plum' as const },
    { x: -7.5, z: 4.5, trunkHeight: 2.2, trunkRadius: 0.2, crownRadius: 2.0, fruit: 'apple' as const },
  ],
  treeFruitsPerTree: 7,
  treeFruitRadius: 0.11,

  // Grape arbor along the right-back side (inspired by reference image)
  arbor: {
    x: 5.5,
    z: -4.2,
    width: 3.2,
    depth: 5.2,
    height: 2.55,
    postThickness: 0.12,
    beamThickness: 0.1,
    slatCount: 6,
    grapeClusterCount: 8,
    grapeRadius: 0.14,
  },

  // Vegetable patch next to the arbor (not underneath it)
  gardenPatch: {
    x: 5.4,
    z: 0.2,
    width: 2.4,
    depth: 4.2,
    height: 0.06,
    pumpkins: [
      { dx: -0.5, dz: 1.2, radius: 0.24 },
      { dx: 0.2, dz: 0.7, radius: 0.2 },
      { dx: -0.3, dz: -0.2, radius: 0.18 },
    ],
    tomatoes: [
      { dx: 0.5, dz: -0.6 },
      { dx: 0.4, dz: -1.4 },
      { dx: -0.4, dz: -1.5 },
    ],
    tomatoBushRadius: 0.35,
    tomatoFruitRadius: 0.06,
  },

  // Small yard props outside the court (bucket near left tree, shovel leaning on right fence)
  props: {
    bucket: { x: -5.3, z: -2.4, rotY: 0.45 },
    shovel: { x: 8.2, z: -0.4, rotY: -Math.PI * 0.5, rotX: -0.18 },
  },

  // Village houses with white walls and red clay roofs behind the fence
  houseRefWidth: 6.2,
  houseRefHeight: 3.2,
  houseRefDepth: 4.8,
  houses: [
    { x: -5.5, z: -14.2, width: 6.2, height: 3.2, depth: 4.8, roofHeight: 1.8, rotY: 0.06 },
    { x: 9.8, z: -12.5, width: 5.6, height: 3.0, depth: 4.5, roofHeight: 1.7, rotY: -0.15 },
    { x: 1.8, z: -20.5, width: 4.8, height: 2.6, depth: 4.0, roofHeight: 1.5, rotY: 0.12 },
  ],

  // Distant green rolling hills
  hills: [
    { x: -24, z: -48, radiusX: 28, radiusY: 9, radiusZ: 18, near: true },
    { x: 12, z: -52, radiusX: 32, radiusY: 11, radiusZ: 20, near: true },
    { x: -4, z: -70, radiusX: 46, radiusY: 15, radiusZ: 24, near: false },
    { x: 42, z: -58, radiusX: 30, radiusY: 10, radiusZ: 22, near: false },
    { x: -45, z: -60, radiusX: 32, radiusY: 11, radiusZ: 20, near: false },
  ],
} as const;

// Procedural Web Audio sound effects & backyard ambience (src/audio.ts)
export const AUDIO = {
  masterVolume: 0.8,
  sfxVolume: 1.0,
  ambienceVolume: 0.55,
  // Distance attenuation (inverse model)
  refDistance: 2.5,
  rolloffFactor: 0.9,

  // Racket hits
  hitVolume: 0.9,
  smashVolume: 1.25,
  softShotVolume: 0.55, // drop / net shot
  landVolume: 0.45,
  netVolume: 0.5,
  pointChimeVolume: 0.22,

  // Birds in the trees
  birdMinIntervalSec: 2.5,
  birdMaxIntervalSec: 8.0,
  birdVolume: 0.18,
  birdHeight: 3.2,

  // Neighbour's dog behind the back-left fence
  dogFirstBarkMinSec: 10,
  dogFirstBarkMaxSec: 20,
  dogMinIntervalSec: 25,
  dogMaxIntervalSec: 55,
  dogVolume: 0.5,
  dogPos: { x: -11.5, y: 0.5, z: -7.5 },
} as const;
