import * as THREE from 'three';
import {
  CAMERA,
  COURT,
  RACKET,
  RULES,
  SHOTS,
  SHUTTLE,
  type ShotType,
} from './config';
import { Shuttle, solveReturnVelocity } from './shuttle';

export type ControlMode = 'easy' | 'manual';
export type StanceZone = 'rest' | 'overhead' | 'drive' | 'underhand';
export type MissReason = 'tooEarly' | 'tooLate' | 'outOfReach';

export interface HitResult {
  shotType: ShotType;
  label: string;
  hitSpeed: number;
  swingSpeed: number;
}

export interface EasyClickInput {
  leftClicked: boolean;
  rightClicked: boolean;
  isShiftDown: boolean;
}

interface SwingSample {
  timeMs: number;
  x: number;
  y: number;
}

export function classifyHeightZone(y: number): 'overhead' | 'drive' | 'underhand' {
  if (y >= SHOTS.overheadMinY) return 'overhead';
  if (y >= SHOTS.driveMinY) return 'drive';
  return 'underhand';
}

function selectPlayerShotType(
  contactY: number,
  isShiftDown: boolean,
  isSmashRequested: boolean,
): ShotType | null {
  const zone = classifyHeightZone(contactY);
  if (zone === 'overhead') {
    if (isSmashRequested) return 'smash';
    return isShiftDown ? 'drop' : 'clear';
  }
  if (zone === 'drive') {
    if (isSmashRequested) return null; // smash forbidden below overhead
    return isShiftDown ? 'push' : 'drive';
  }
  // underhand
  if (isSmashRequested) return null; // smash forbidden below overhead
  return isShiftDown ? 'net_shot' : 'lift';
}

// Create a crisp, very transparent string grid texture for the racket head.
function createStringTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;

    const lines = RACKET.stringGridLines;
    for (let i = 1; i < lines; i++) {
      const p = (i / lines) * size;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Build the placeholder first-person racket + hand with red-and-white wristband.
// Group origin (0, 0, 0) is the center of the racket head so visuals match hit physics.
export function createRacketMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PlayerRacket';

  const turquoiseMat = new THREE.MeshLambertMaterial({
    color: RACKET.frameTurquoiseColor,
  });
  const yellowMat = new THREE.MeshLambertMaterial({
    color: RACKET.frameYellowColor,
  });
  const gripMat = new THREE.MeshLambertMaterial({ color: RACKET.gripColor });
  const skinMat = new THREE.MeshLambertMaterial({ color: RACKET.skinColor });
  const redBandMat = new THREE.MeshLambertMaterial({
    color: RACKET.wristbandRedColor,
  });
  const whiteBandMat = new THREE.MeshLambertMaterial({
    color: RACKET.wristbandWhiteColor,
  });

  // Oval turquoise head frame
  const headGroup = new THREE.Group();
  headGroup.scale.set(1, RACKET.headScaleY, 1);

  const frameGeo = new THREE.TorusGeometry(
    RACKET.headMajorRadius,
    RACKET.headTubeRadius,
    10,
    28,
  );
  const frameMesh = new THREE.Mesh(frameGeo, turquoiseMat);
  headGroup.add(frameMesh);

  // Yellow accent arcs along the left and right sides of the frame
  const accentGeo = new THREE.TorusGeometry(
    RACKET.headMajorRadius,
    RACKET.headTubeRadius * 1.06,
    8,
    12,
    Math.PI * 0.42,
  );
  const rightAccent = new THREE.Mesh(accentGeo, yellowMat);
  rightAccent.rotation.z = -Math.PI * 0.21;
  headGroup.add(rightAccent);

  const leftAccent = new THREE.Mesh(accentGeo, yellowMat);
  leftAccent.rotation.z = Math.PI - Math.PI * 0.21;
  headGroup.add(leftAccent);

  // Semi-transparent string bed (light & easy to see through)
  const stringGeo = new THREE.CircleGeometry(
    RACKET.headMajorRadius - RACKET.headTubeRadius * 0.4,
    24,
  );
  const stringMat = new THREE.MeshBasicMaterial({
    map: createStringTexture(),
    transparent: true,
    opacity: RACKET.stringOpacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const stringMesh = new THREE.Mesh(stringGeo, stringMat);
  headGroup.add(stringMesh);

  group.add(headGroup);

  // Shaft going downward (-Y)
  const headBottomY = -RACKET.headMajorRadius * RACKET.headScaleY;
  const shaftGeo = new THREE.CylinderGeometry(
    RACKET.shaftRadius,
    RACKET.shaftRadius,
    RACKET.shaftLength,
    8,
  );
  const shaft = new THREE.Mesh(shaftGeo, turquoiseMat);
  shaft.position.y = headBottomY - RACKET.shaftLength * 0.5;
  group.add(shaft);

  // Yellow cone collar above the dark grip
  const collarHeight = 0.045;
  const collarY = headBottomY - RACKET.shaftLength;
  const collarGeo = new THREE.CylinderGeometry(
    RACKET.shaftRadius * 1.3,
    RACKET.handleRadius,
    collarHeight,
    8,
  );
  const collar = new THREE.Mesh(collarGeo, yellowMat);
  collar.position.y = collarY - collarHeight * 0.5;
  group.add(collar);

  // Dark grip handle
  const handleTopY = collarY - collarHeight;
  const handleGeo = new THREE.CylinderGeometry(
    RACKET.handleRadius,
    RACKET.handleRadius * 1.06,
    RACKET.handleLength,
    10,
  );
  const handle = new THREE.Mesh(handleGeo, gripMat);
  handle.position.y = handleTopY - RACKET.handleLength * 0.5;
  group.add(handle);

  // Stylized low-poly hand gripping the handle
  const handY = handleTopY - RACKET.handleLength * 0.45;
  const palmGeo = new THREE.DodecahedronGeometry(0.052, 0);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.scale.set(1.0, 1.15, 0.88);
  palm.position.set(0.022, handY, 0.022);
  group.add(palm);

  const thumbGeo = new THREE.BoxGeometry(0.024, 0.055, 0.024);
  const thumb = new THREE.Mesh(thumbGeo, skinMat);
  thumb.position.set(-0.015, handY + 0.03, 0.012);
  thumb.rotation.z = -0.35;
  group.add(thumb);

  // Knitted red-and-white wristband (red / white / red stripes)
  const wristY = handY - 0.072;
  const wristX = 0.036;
  const wristZ = 0.045;
  const bandGeo = new THREE.CylinderGeometry(0.038, 0.04, 0.024, 10);

  const bandTop = new THREE.Mesh(bandGeo, redBandMat);
  bandTop.position.set(wristX, wristY + 0.024, wristZ);
  bandTop.rotation.x = 0.38;
  bandTop.rotation.z = 0.22;
  group.add(bandTop);

  const bandMid = new THREE.Mesh(bandGeo, whiteBandMat);
  bandMid.position.set(wristX + 0.006, wristY, wristZ + 0.009);
  bandMid.rotation.x = 0.38;
  bandMid.rotation.z = 0.22;
  group.add(bandMid);

  const bandBot = new THREE.Mesh(bandGeo, redBandMat);
  bandBot.position.set(wristX + 0.012, wristY - 0.024, wristZ + 0.018);
  bandBot.rotation.x = 0.38;
  bandBot.rotation.z = 0.22;
  group.add(bandBot);

  // Forearm extending down-right toward the player
  const forearmGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.22, 8);
  const forearm = new THREE.Mesh(forearmGeo, skinMat);
  forearm.position.set(wristX + 0.042, wristY - 0.115, wristZ + 0.068);
  forearm.rotation.x = 0.45;
  forearm.rotation.z = 0.28;
  group.add(forearm);

  return group;
}

// Compute closest point on segment AB to point P.
function closestPointOnSegment(
  a: THREE.Vector3,
  b: THREE.Vector3,
  p: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq < 1e-8) {
    return out.copy(a);
  }
  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const apz = p.z - a.z;
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / lenSq));
  return out.set(a.x + abx * t, a.y + aby * t, a.z + abz * t);
}

function prepareLoadedRacketModel(loadedModel: THREE.Group): THREE.Group {
  const group = loadedModel.clone(true);
  group.name = 'PlayerRacketGLB';

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;

    const processMat = (original: THREE.Material): THREE.Material => {
      const cloned = original.clone();
      if (cloned.name === 'Strings' || cloned.name.startsWith('Strings.')) {
        cloned.transparent = true;
        cloned.depthWrite = false;
        cloned.opacity = RACKET.stringOpacity;
        cloned.side = THREE.DoubleSide;
        cloned.needsUpdate = true;
      }
      return cloned;
    };

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(processMat);
    } else if (obj.material) {
      obj.material = processMat(obj.material);
    }
  });

  return group;
}

export class PlayerRacket {
  public readonly mesh: THREE.Group;
  public readonly aimTargetMarker: THREE.Mesh;
  public readonly headWorldPos = new THREE.Vector3();

  private mode: ControlMode = RACKET.defaultControlMode;

  // Racket head offset in player's vertical plane (starts bottom-right)
  private headOffsetX: number = RACKET.restOffsetX;
  private headOffsetY: number = RACKET.restOffsetY;

  // Smoothed visual stance Euler angles
  private posePitch = -0.15;
  private poseYaw = -0.1;
  private poseRoll = -0.2;
  private activeStance: StanceZone = 'rest';
  private swingStance: StanceZone = 'overhead';

  // Easy-mode screen-relative aim reticle in [-1..1]
  private aimX = 0;
  private aimY = 0.2;
  private inEasyHitZone = false;
  private bufferedClickTimer = 0;
  private bufferedClickType: 'left' | 'right' | null = null;
  private bufferedShift = false;
  private pendingMissReason: MissReason | null = null;

  // Manual-mode swing velocity history
  private readonly samples: SwingSample[] = [];
  private swingVelX = 0;
  private swingVelY = 0;
  private swingSpeed = 0;

  private hitCooldown = 0;
  private followThroughKick = 0;

  private readonly closestScratch = new THREE.Vector3();

  constructor(loadedModel: THREE.Group | null = null) {
    this.mesh = loadedModel
      ? prepareLoadedRacketModel(loadedModel)
      : createRacketMesh();

    // Small ground target ring on Vanko's half showing where the aim reticle points
    const markerGeo = new THREE.RingGeometry(
      SHOTS.aimMarkerInnerRadius,
      SHOTS.aimMarkerOuterRadius,
      24,
    );
    const markerMat = new THREE.MeshBasicMaterial({
      color: SHOTS.aimMarkerColor,
      transparent: true,
      opacity: SHOTS.aimMarkerOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimTargetMarker = new THREE.Mesh(markerGeo, markerMat);
    this.aimTargetMarker.rotation.x = -Math.PI / 2;
    this.aimTargetMarker.position.y = SHOTS.aimMarkerY;
  }

  public addToScene(scene: THREE.Scene): void {
    scene.add(this.mesh);
    scene.add(this.aimTargetMarker);
  }

  public consumeMissReason(): MissReason | null {
    const reason = this.pendingMissReason;
    this.pendingMissReason = null;
    return reason;
  }

  public get controlMode(): ControlMode {
    return this.mode;
  }

  public get currentSwingSpeed(): number {
    return this.swingSpeed;
  }

  public get easyAim(): { x: number; y: number } {
    return { x: this.aimX, y: this.aimY };
  }

  public setEasyAim(normX: number, normY: number): void {
    this.aimX = THREE.MathUtils.clamp(normX, -1, 1);
    this.aimY = THREE.MathUtils.clamp(normY, -1, 1);
  }

  public get isShuttleInHitZone(): boolean {
    return this.inEasyHitZone;
  }

  public toggleControlMode(): ControlMode {
    this.mode = this.mode === 'easy' ? 'manual' : 'easy';
    this.bufferedClickTimer = 0;
    this.bufferedClickType = null;
    this.inEasyHitZone = false;
    return this.mode;
  }

  public applyMouseDelta(dx: number, dy: number, nowMs: number): void {
    if (this.mode === 'easy') {
      this.aimX = THREE.MathUtils.clamp(
        this.aimX + dx * RACKET.easyAimSensitivity,
        -1,
        1,
      );
      this.aimY = THREE.MathUtils.clamp(
        this.aimY - dy * RACKET.easyAimSensitivity,
        -1,
        1,
      );
      return;
    }

    // Manual mode: mouse moves the racket directly in the vertical plane
    this.headOffsetX = THREE.MathUtils.clamp(
      this.headOffsetX + dx * RACKET.mouseSensitivity,
      -RACKET.armReach,
      RACKET.armReach,
    );
    const minOffsetY = RACKET.minHeadY - CAMERA.eyeHeight;
    const maxOffsetY = RACKET.maxHeadY - CAMERA.eyeHeight;
    this.headOffsetY = THREE.MathUtils.clamp(
      this.headOffsetY - dy * RACKET.mouseSensitivity,
      minOffsetY,
      maxOffsetY,
    );

    this.samples.push({ timeMs: nowMs, x: this.headOffsetX, y: this.headOffsetY });
    this.recomputeSwingVelocity(nowMs);
  }

  public queueEasyClick(click: EasyClickInput): void {
    if (this.mode !== 'easy') return;
    if (click.rightClicked) {
      this.bufferedClickType = 'right';
      this.bufferedClickTimer = RACKET.easyClickBufferSec;
      this.bufferedShift = click.isShiftDown;
      this.swingStance = this.activeStance === 'rest' ? 'overhead' : this.activeStance;
      this.followThroughKick = Math.max(this.followThroughKick, 0.7);
    } else if (click.leftClicked) {
      this.bufferedClickType = 'left';
      this.bufferedClickTimer = RACKET.easyClickBufferSec;
      this.bufferedShift = click.isShiftDown;
      this.swingStance = this.activeStance === 'rest' ? 'overhead' : this.activeStance;
      this.followThroughKick = Math.max(this.followThroughKick, 0.7);
    }
  }

  public updatePose(
    playerX: number,
    playerZ: number,
    shuttle: Shuttle,
    isShiftDown: boolean,
    nowMs: number,
    dt: number,
  ): void {
    if (this.hitCooldown > 0) {
      this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    }
    if (this.followThroughKick > 0) {
      this.followThroughKick = Math.max(0, this.followThroughKick - dt * 4.8);
    }
    if (this.bufferedClickTimer > 0) {
      this.bufferedClickTimer = Math.max(0, this.bufferedClickTimer - dt);
      if (this.bufferedClickTimer === 0 && this.bufferedClickType !== null) {
        if (shuttle.inFlight && this.hitCooldown <= 0) {
          this.pendingMissReason = this.classifyMiss(shuttle);
        }
        this.bufferedClickType = null;
      }
    }

    const planeZ = playerZ - RACKET.planeDistance;
    const shuttleApproaching =
      shuttle.inFlight && this.hitCooldown <= 0 && shuttle.position.z > 0.15;

    let stanceTarget: StanceZone = 'rest';

    if (this.mode === 'easy') {
      let targetX: number = RACKET.restOffsetX;
      let targetY: number = RACKET.restOffsetY;
      let lerpSpeed: number = RACKET.easyReturnLerpSpeed;

      if (shuttleApproaching) {
        const dx = shuttle.position.x - playerX;
        const dy = shuttle.position.y - CAMERA.eyeHeight;
        const dz = shuttle.position.z - planeZ;
        const distToPlaneCenter = Math.hypot(dx, dy, dz);

        if (distToPlaneCenter <= RACKET.easyReachDistance) {
          targetX = THREE.MathUtils.clamp(dx, -RACKET.armReach, RACKET.armReach);
          const minOffsetY = RACKET.minHeadY - CAMERA.eyeHeight;
          const maxOffsetY = RACKET.maxHeadY - CAMERA.eyeHeight;
          targetY = THREE.MathUtils.clamp(dy, minOffsetY, maxOffsetY);
          lerpSpeed = RACKET.easyTrackLerpSpeed;
          stanceTarget = classifyHeightZone(shuttle.position.y);
        }
      }

      const posAlpha = 1 - Math.exp(-lerpSpeed * dt);
      this.headOffsetX = THREE.MathUtils.lerp(this.headOffsetX, targetX, posAlpha);
      this.headOffsetY = THREE.MathUtils.lerp(this.headOffsetY, targetY, posAlpha);
    } else {
      this.recomputeSwingVelocity(nowMs);
      if (shuttleApproaching) {
        stanceTarget = classifyHeightZone(CAMERA.eyeHeight + this.headOffsetY);
      }
    }

    this.activeStance = stanceTarget;
    this.headWorldPos.set(
      playerX + this.headOffsetX,
      CAMERA.eyeHeight + this.headOffsetY,
      planeZ,
    );
    this.mesh.position.copy(this.headWorldPos);

    // Smoothly transition racket pose based on shot height zone:
    // - overhead: head upright, swings downward-forward
    // - drive: horizontal to the side, whips horizontally forward
    // - underhand: head pointing down, scoops upward from below
    const sideSign = this.headOffsetX >= 0 ? 1 : -1;
    let targetPitch = -0.15;
    let targetYaw = -this.headOffsetX * 0.25;
    let targetRoll = -this.headOffsetX * 0.55;

    if (stanceTarget === 'overhead') {
      targetPitch = 0.24;
      targetYaw = -sideSign * 0.14;
      targetRoll = -sideSign * 0.16;
    } else if (stanceTarget === 'drive') {
      targetPitch = 0.04;
      targetYaw = -sideSign * 0.26;
      targetRoll = -sideSign * 1.32;
    } else if (stanceTarget === 'underhand') {
      targetPitch = 0.28;
      targetYaw = -sideSign * 0.15;
      targetRoll = -sideSign * 2.75;
    }

    const stanceAlpha = 1 - Math.exp(-RACKET.stanceLerpSpeed * dt);
    this.posePitch = THREE.MathUtils.lerp(this.posePitch, targetPitch, stanceAlpha);
    this.poseYaw = THREE.MathUtils.lerp(this.poseYaw, targetYaw, stanceAlpha);
    this.poseRoll = THREE.MathUtils.lerp(this.poseRoll, targetRoll, stanceAlpha);

    // Apply swing follow-through offset matched to the shot stance
    let swingPitchOffset = 0;
    let swingYawOffset = 0;
    if (this.followThroughKick > 0) {
      if (this.swingStance === 'underhand') {
        // Scoop upward from below
        swingPitchOffset = this.followThroughKick * 1.1;
      } else if (this.swingStance === 'drive') {
        // Whip horizontally forward
        swingYawOffset = sideSign * this.followThroughKick * 0.9;
        swingPitchOffset = -this.followThroughKick * 0.22;
      } else {
        // Overhead swing downward-forward
        swingPitchOffset = -this.followThroughKick * 1.1;
      }
    }

    this.mesh.rotation.set(
      this.posePitch + swingPitchOffset,
      this.poseYaw + swingYawOffset,
      this.poseRoll,
    );

    // Update ground aim-target marker on Vanko's half in Easy mode
    if (this.mode === 'easy') {
      const previewY = shuttleApproaching
        ? shuttle.position.y
        : SHOTS.overheadMinY + 0.1;
      const previewShot =
        selectPlayerShotType(previewY, isShiftDown, false) ?? 'clear';
      const target = this.computeAimTarget(previewShot, this.aimX, this.aimY);
      this.aimTargetMarker.position.set(target.x, SHOTS.aimMarkerY, target.z);
      this.aimTargetMarker.visible = true;
    } else {
      this.aimTargetMarker.visible = false;
    }
  }

  public updateServeAimMarker(targetBox: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }): { x: number; z: number } {
    const tx = THREE.MathUtils.lerp(
      targetBox.minX,
      targetBox.maxX,
      (this.aimX + 1) * 0.5,
    );
    const tz = THREE.MathUtils.lerp(
      targetBox.maxZ,
      targetBox.minZ,
      (this.aimY + 1) * 0.5,
    );
    this.aimTargetMarker.position.set(tx, SHOTS.aimMarkerY, tz);
    this.aimTargetMarker.visible = true;
    return { x: tx, z: tz };
  }

  public performUnderhandServe(
    shuttle: Shuttle,
    playerX: number,
    playerZ: number,
    targetBox: { minX: number; maxX: number; minZ: number; maxZ: number },
  ): void {
    const aim = this.updateServeAimMarker(targetBox);
    const errX = (Math.random() * 2 - 1) * SHOTS.playerAimError * 0.5;
    const errZ = (Math.random() * 2 - 1) * SHOTS.playerAimError * 0.5;
    const startPos = new THREE.Vector3(
      playerX + 0.14,
      RULES.serveContactHeight,
      playerZ - RACKET.planeDistance,
    );
    const vel = solveReturnVelocity(
      startPos,
      aim.x + errX,
      aim.z + errZ,
      RULES.serveElevationDeg,
    );
    shuttle.launch(startPos, vel);
    this.hitCooldown = RACKET.hitCooldownSec;
    this.swingStance = 'underhand';
    this.followThroughKick = 1.0;
    this.bufferedClickType = null;
    this.bufferedClickTimer = 0;
  }

  private classifyMiss(shuttle: Shuttle): MissReason {
    // Shuttle already passed behind the hitting plane or dropped below minimum reach
    if (
      shuttle.position.z > this.headWorldPos.z + RACKET.easyHitDepthHalfWindow ||
      shuttle.position.y < RACKET.minHeadY
    ) {
      return 'tooLate';
    }

    // Shuttle is still incoming and hasn't reached the hitting plane yet
    if (
      shuttle.velocity.z > 0 &&
      shuttle.position.z < this.headWorldPos.z - RACKET.easyHitDepthHalfWindow
    ) {
      return 'tooEarly';
    }

    return 'outOfReach';
  }

  private computeAimTarget(
    shotType: ShotType,
    aimNormX: number,
    aimNormY: number,
  ): { x: number; z: number } {
    const profile = SHOTS.profiles[shotType];
    const maxTargetX = COURT.halfWidth - SHOTS.targetSidelineMargin;
    const x = THREE.MathUtils.clamp(aimNormX, -1, 1) * maxTargetX;
    const depthT = (THREE.MathUtils.clamp(aimNormY, -1, 1) + 1) * 0.5;
    const depth = THREE.MathUtils.lerp(profile.minDepth, profile.maxDepth, depthT);
    return { x, z: -depth };
  }

  public tryHitShuttle(
    shuttle: Shuttle,
    isShiftDown: boolean,
    isSmashHeld: boolean,
  ): HitResult | null {
    if (this.mode === 'easy') {
      return this.tryEasyHit(shuttle);
    }

    shuttle.setHighlight(false);
    this.inEasyHitZone = false;
    return this.tryManualHit(shuttle, isShiftDown, isSmashHeld);
  }

  private tryEasyHit(shuttle: Shuttle): HitResult | null {
    if (!shuttle.inFlight || this.hitCooldown > 0) {
      this.inEasyHitZone = false;
      shuttle.setHighlight(false);
      return null;
    }

    const closest = closestPointOnSegment(
      shuttle.prevPosition,
      shuttle.position,
      this.headWorldPos,
      this.closestScratch,
    );

    const dz = Math.abs(closest.z - this.headWorldPos.z);
    const dxy = Math.hypot(
      closest.x - this.headWorldPos.x,
      closest.y - this.headWorldPos.y,
    );
    const inZone =
      dz <= RACKET.easyHitDepthHalfWindow &&
      dxy <= RACKET.easyHitRadius + SHUTTLE.corkRadius;

    this.inEasyHitZone = inZone;
    shuttle.setHighlight(inZone);

    if (!inZone || !this.bufferedClickType) {
      return null;
    }

    const isSmashReq = this.bufferedClickType === 'right';
    const shotType = selectPlayerShotType(
      closest.y,
      this.bufferedShift,
      isSmashReq,
    );

    // Consume buffered click
    this.bufferedClickType = null;
    this.bufferedClickTimer = 0;

    if (!shotType) {
      return null;
    }

    return this.executeSolvedShot(
      shuttle,
      closest,
      shotType,
      this.aimX,
      this.aimY,
    );
  }

  private tryManualHit(
    shuttle: Shuttle,
    isShiftDown: boolean,
    isSmashHeld: boolean,
  ): HitResult | null {
    if (!shuttle.inFlight || this.hitCooldown > 0) {
      return null;
    }

    if (this.swingSpeed < RACKET.minSwingSpeed) {
      return null;
    }

    const closest = closestPointOnSegment(
      shuttle.prevPosition,
      shuttle.position,
      this.headWorldPos,
      this.closestScratch,
    );

    const dz = Math.abs(closest.z - this.headWorldPos.z);
    if (dz > RACKET.hitDepthHalfWindow) {
      return null;
    }

    const dxy = Math.hypot(
      closest.x - this.headWorldPos.x,
      closest.y - this.headWorldPos.y,
    );
    const hitRadius =
      RACKET.headRadius + RACKET.hitForgivenessRadius + SHUTTLE.corkRadius;
    if (dxy > hitRadius) {
      return null;
    }

    const shotType = selectPlayerShotType(closest.y, isShiftDown, isSmashHeld);
    if (!shotType) {
      return null;
    }

    const invSwing = this.swingSpeed > 1e-4 ? 1 / this.swingSpeed : 0;
    const normX = THREE.MathUtils.clamp(this.swingVelX * invSwing, -1, 1);
    const normY = THREE.MathUtils.clamp(this.swingVelY * invSwing, -1, 1);

    return this.executeSolvedShot(shuttle, closest, shotType, normX, normY);
  }

  private executeSolvedShot(
    shuttle: Shuttle,
    contactPos: THREE.Vector3,
    shotType: ShotType,
    aimNormX: number,
    aimNormY: number,
  ): HitResult {
    const profile = SHOTS.profiles[shotType];
    const baseTarget = this.computeAimTarget(shotType, aimNormX, aimNormY);
    const errX = (Math.random() * 2 - 1) * SHOTS.playerAimError;
    const errZ = (Math.random() * 2 - 1) * SHOTS.playerAimError;
    const targetX = baseTarget.x + errX;
    const targetZ = Math.min(-0.25, baseTarget.z + errZ);

    const vel = solveReturnVelocity(
      contactPos,
      targetX,
      targetZ,
      profile.elevationDeg,
    );

    shuttle.launch(contactPos, vel);
    shuttle.setHighlight(false);

    this.inEasyHitZone = false;
    this.hitCooldown = RACKET.hitCooldownSec;
    this.swingStance = classifyHeightZone(contactPos.y);
    this.followThroughKick = 1.0;

    const hitSpeed = vel.length();
    return {
      shotType,
      label: profile.label,
      hitSpeed,
      swingSpeed: this.swingSpeed,
    };
  }

  private recomputeSwingVelocity(nowMs: number): void {
    const cutoff = nowMs - RACKET.swingWindowMs;
    while (this.samples.length > 0 && this.samples[0].timeMs < cutoff) {
      this.samples.shift();
    }

    if (this.samples.length < 2) {
      this.swingVelX = 0;
      this.swingVelY = 0;
      this.swingSpeed = 0;
      return;
    }

    const oldest = this.samples[0];
    const newest = this.samples[this.samples.length - 1];
    const dtSec = (newest.timeMs - oldest.timeMs) / 1000;
    if (dtSec < 0.002) {
      this.swingVelX = 0;
      this.swingVelY = 0;
      this.swingSpeed = 0;
      return;
    }

    this.swingVelX = (newest.x - oldest.x) / dtSec;
    this.swingVelY = (newest.y - oldest.y) / dtSec;
    this.swingSpeed = Math.hypot(this.swingVelX, this.swingVelY);
  }
}
