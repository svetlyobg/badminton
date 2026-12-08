import * as THREE from 'three';
import { COURT, SHOTS, SHUTTLE, SIM } from './config';

const LOCAL_FORWARD = new THREE.Vector3(0, 0, 1);
const DRAG_K =
  SHUTTLE.gravity / (SHUTTLE.terminalVelocity * SHUTTLE.terminalVelocity);

export type ShuttleStepEvent = 'none' | 'net' | 'floor';

export interface LandingPrediction {
  position: THREE.Vector3;
  time: number;
  hitNet: boolean;
}

export interface ShuttleTelemetry {
  distance: number;
  apexY: number;
  impactSpeed: number;
  impactAngleDeg: number;
  hitNet: boolean;
  inFlight: boolean;
}

// Compute shuttlecock acceleration: gravity + quadratic aerodynamic drag.
// a = (0, -g, 0) - (g / vt^2) * |v| * v
function computeAcceleration(vel: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const speed = vel.length();
  const dragFactor = -DRAG_K * speed;
  out.set(
    dragFactor * vel.x,
    -SHUTTLE.gravity + dragFactor * vel.y,
    dragFactor * vel.z,
  );
  return out;
}

// Reusable scratch vectors to avoid GC allocations inside the 240 Hz loop.
const _a1 = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _aMid = new THREE.Vector3();

// Integrate position and velocity by dt using RK2 (midpoint) for accuracy at high smash speeds.
export function integrateShuttleStep(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  dt: number,
): void {
  computeAcceleration(vel, _a1);
  _vMid.copy(vel).addScaledVector(_a1, dt * 0.5);
  computeAcceleration(_vMid, _aMid);

  pos.addScaledVector(_vMid, dt);
  vel.addScaledVector(_aMid, dt);
}

// Check if a segment from prevPos to pos crosses the net plane (z = 0) within net bounds.
function checkNetCrossing(
  prevPos: THREE.Vector3,
  pos: THREE.Vector3,
): { hit: boolean; crossX: number; crossY: number } {
  const crossedPlane =
    (prevPos.z > 0 && pos.z <= 0) || (prevPos.z < 0 && pos.z >= 0);
  if (!crossedPlane) {
    return { hit: false, crossX: 0, crossY: 0 };
  }

  const dz = pos.z - prevPos.z;
  const t = dz !== 0 ? -prevPos.z / dz : 0;
  const crossX = prevPos.x + (pos.x - prevPos.x) * t;
  const crossY = prevPos.y + (pos.y - prevPos.y) * t;

  const netHalfSpan = COURT.halfWidth + COURT.netPostOffset;
  const withinWidth = Math.abs(crossX) <= netHalfSpan;
  const withinHeight =
    crossY <= COURT.netHeight + SHUTTLE.corkRadius &&
    crossY >= SHUTTLE.netHitMinY - SHUTTLE.corkRadius;

  return { hit: withinWidth && withinHeight, crossX, crossY };
}

// Simulate the same shuttle physics forward to predict where it will land.
export function predictLandingPoint(
  startPos: THREE.Vector3,
  startVel: THREE.Vector3,
): LandingPrediction {
  const pos = startPos.clone();
  const prevPos = startPos.clone();
  const vel = startVel.clone();
  let hitNet = false;
  let elapsed = 0;

  for (let i = 0; i < SHUTTLE.predictMaxSteps; i++) {
    prevPos.copy(pos);
    integrateShuttleStep(pos, vel, SIM.fixedDt);
    elapsed += SIM.fixedDt;

    const net = checkNetCrossing(prevPos, pos);
    if (net.hit) {
      hitNet = true;
      pos.set(
        net.crossX,
        net.crossY,
        prevPos.z >= 0 ? SHUTTLE.corkRadius : -SHUTTLE.corkRadius,
      );
      vel.set(
        vel.x * SHUTTLE.netHitXRetention,
        vel.y * SHUTTLE.netHitYRetention,
        vel.z * SHUTTLE.netHitZRestitution,
      );
    }

    if (pos.y <= SHUTTLE.corkRadius) {
      pos.y = SHUTTLE.corkRadius;
      return { position: pos, time: elapsed, hitNet };
    }
  }

  return { position: pos, time: elapsed, hitNet };
}

// Simulate shuttle physics forward to find where it crosses targetY while descending on the -Z side.
// Falls back to the landing spot if the shuttle is already below targetY when crossing to -Z.
export function predictInterceptPoint(
  startPos: THREE.Vector3,
  startVel: THREE.Vector3,
  targetY: number,
): LandingPrediction {
  const pos = startPos.clone();
  const prevPos = startPos.clone();
  const vel = startVel.clone();
  let hitNet = false;
  let elapsed = 0;

  for (let i = 0; i < SHUTTLE.predictMaxSteps; i++) {
    prevPos.copy(pos);
    integrateShuttleStep(pos, vel, SIM.fixedDt);
    elapsed += SIM.fixedDt;

    const net = checkNetCrossing(prevPos, pos);
    if (net.hit) {
      hitNet = true;
      pos.set(
        net.crossX,
        net.crossY,
        prevPos.z >= 0 ? SHUTTLE.corkRadius : -SHUTTLE.corkRadius,
      );
      vel.set(
        vel.x * SHUTTLE.netHitXRetention,
        vel.y * SHUTTLE.netHitYRetention,
        vel.z * SHUTTLE.netHitZRestitution,
      );
    }

    // Intercept on opponent's half (-Z) when descending through targetY
    if (pos.z < -0.2 && vel.y <= 0 && prevPos.y >= targetY && pos.y <= targetY) {
      return { position: pos, time: elapsed, hitNet };
    }

    if (pos.y <= SHUTTLE.corkRadius) {
      pos.y = SHUTTLE.corkRadius;
      return { position: pos, time: elapsed, hitNet };
    }
  }

  return { position: pos, time: elapsed, hitNet };
}

// Binary-search launch speed so the shuttle clears the net and lands near (targetX, targetZ).
// Automatically bumps elevation if preferredElevationDeg cannot clear the net from startPos.
export function solveReturnVelocity(
  startPos: THREE.Vector3,
  targetX: number,
  targetZ: number,
  preferredElevationDeg: number,
): THREE.Vector3 {
  const dx = targetX - startPos.x;
  const dz = targetZ - startPos.z;
  const desiredDist = Math.max(0.5, Math.hypot(dx, dz));
  const azim = Math.atan2(dx, dz);
  const testVel = new THREE.Vector3();

  let elevDeg = preferredElevationDeg;
  while (elevDeg <= SHOTS.solveMaxElevDeg) {
    const elev = THREE.MathUtils.degToRad(elevDeg);
    const maxHoriz = Math.cos(elev) * SHOTS.solveMaxSpeed;
    testVel.set(
      Math.sin(azim) * maxHoriz,
      Math.sin(elev) * SHOTS.solveMaxSpeed,
      Math.cos(azim) * maxHoriz,
    );
    const maxPred = predictLandingPoint(startPos, testVel);
    if (!maxPred.hitNet) {
      let lo: number = SHOTS.solveMinSpeed;
      let hi: number = SHOTS.solveMaxSpeed;

      for (let i = 0; i < SHOTS.solveIterations; i++) {
        const mid = (lo + hi) * 0.5;
        const horiz = Math.cos(elev) * mid;
        testVel.set(
          Math.sin(azim) * horiz,
          Math.sin(elev) * mid,
          Math.cos(azim) * horiz,
        );
        const pred = predictLandingPoint(startPos, testVel);
        const actualDist = Math.hypot(
          pred.position.x - startPos.x,
          pred.position.z - startPos.z,
        );

        if (pred.hitNet || actualDist < desiredDist) {
          lo = mid;
        } else {
          hi = mid;
        }
      }

      const finalHoriz = Math.cos(elev) * hi;
      return new THREE.Vector3(
        Math.sin(azim) * finalHoriz,
        Math.sin(elev) * hi,
        Math.cos(azim) * finalHoriz,
      );
    }

    elevDeg += SHOTS.solveElevStepDeg;
  }

  // Fallback high lob if extremely close and low to the net
  const fallbackElev = THREE.MathUtils.degToRad(SHOTS.solveMaxElevDeg);
  const fallbackSpeed = (SHOTS.solveMinSpeed + SHOTS.solveMaxSpeed) * 0.4;
  const horiz = Math.cos(fallbackElev) * fallbackSpeed;
  return new THREE.Vector3(
    Math.sin(azim) * horiz,
    Math.sin(fallbackElev) * fallbackSpeed,
    Math.cos(azim) * horiz,
  );
}

export interface ShuttleMeshParts {
  group: THREE.Group;
  corkMat: THREE.MeshLambertMaterial;
  featherMat: THREE.MeshLambertMaterial;
}

// Create the placeholder shuttlecock mesh (cork sphere + dark band + white feather cone).
// Local +Z points toward the cork tip so orientation tracks velocity cleanly.
export function createShuttleMesh(): ShuttleMeshParts {
  const group = new THREE.Group();
  group.name = 'Shuttlecock';

  // Cork tip
  const corkGeo = new THREE.SphereGeometry(SHUTTLE.corkRadius, 12, 10);
  const corkMat = new THREE.MeshLambertMaterial({ color: SHUTTLE.corkColor });
  const cork = new THREE.Mesh(corkGeo, corkMat);
  cork.castShadow = true;
  group.add(cork);

  // Dark band behind the cork
  const bandGeo = new THREE.CylinderGeometry(
    SHUTTLE.corkRadius * 0.98,
    SHUTTLE.skirtTopRadius * 1.05,
    SHUTTLE.bandHeight,
    12,
  );
  const bandMat = new THREE.MeshLambertMaterial({ color: SHUTTLE.bandColor });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.rotation.x = Math.PI / 2;
  band.position.z = -SHUTTLE.corkRadius * 0.75;
  band.castShadow = true;
  group.add(band);

  // White feather skirt (open-ended cone opening toward -Z)
  const skirtGeo = new THREE.CylinderGeometry(
    SHUTTLE.skirtTopRadius,
    SHUTTLE.skirtBottomRadius,
    SHUTTLE.skirtLength,
    12,
    1,
    true,
  );
  const featherMat = new THREE.MeshLambertMaterial({
    color: SHUTTLE.featherColor,
    side: THREE.DoubleSide,
  });
  const skirt = new THREE.Mesh(skirtGeo, featherMat);
  skirt.rotation.x = Math.PI / 2;
  skirt.position.z = -(SHUTTLE.corkRadius + SHUTTLE.skirtLength * 0.5);
  skirt.castShadow = true;
  group.add(skirt);

  group.scale.setScalar(SHUTTLE.visualScale);
  return { group, corkMat, featherMat };
}

type HighlightableMaterial =
  | THREE.MeshStandardMaterial
  | THREE.MeshLambertMaterial
  | THREE.MeshPhongMaterial;

interface HighlightEntry {
  mat: HighlightableMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
}

function isHighlightableMaterial(
  mat: THREE.Material,
): mat is HighlightableMaterial {
  return 'color' in mat && 'emissive' in mat;
}

function prepareLoadedShuttleModel(loadedModel: THREE.Group): {
  group: THREE.Group;
  highlightEntries: HighlightEntry[];
} {
  const group = loadedModel.clone(true);
  group.name = 'ShuttlecockGLB';
  group.scale.setScalar(SHUTTLE.visualScale);

  const highlightEntries: HighlightEntry[] = [];

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;

    const processMat = (original: THREE.Material): THREE.Material => {
      const cloned = original.clone();
      const isTarget =
        cloned.name === 'Cork' ||
        cloned.name === 'Feather' ||
        cloned.name.startsWith('Cork.') ||
        cloned.name.startsWith('Feather.');
      if (isTarget && isHighlightableMaterial(cloned)) {
        highlightEntries.push({
          mat: cloned,
          baseColor: cloned.color.clone(),
          baseEmissive: cloned.emissive.clone(),
        });
      }
      return cloned;
    };

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(processMat);
    } else if (obj.material) {
      obj.material = processMat(obj.material);
    }
  });

  return { group, highlightEntries };
}

export class Shuttle {
  public readonly mesh: THREE.Group;
  public readonly trail: THREE.Line;
  public readonly landingMarker: THREE.Mesh;
  public readonly dropLine: THREE.Mesh;

  public readonly position = new THREE.Vector3();
  public readonly prevPosition = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();

  public inFlight = false;
  public hitNet = false;
  public readonly predictedLanding = new THREE.Vector3();
  public hasPredictedLanding = false;

  private readonly highlightEntries: HighlightEntry[];
  private highlighted = false;

  private readonly launchPos = new THREE.Vector3();
  private apexY = 0;
  private impactSpeed = 0;
  private impactAngleDeg = 0;

  private readonly renderPos = new THREE.Vector3();
  private readonly dirScratch = new THREE.Vector3();
  private readonly targetQuat = new THREE.Quaternion();

  private readonly trailPositions: Float32Array;
  private readonly trailGeometry: THREE.BufferGeometry;
  private trailCount = 0;

  constructor(loadedModel: THREE.Group | null = null) {
    if (loadedModel) {
      const prepared = prepareLoadedShuttleModel(loadedModel);
      this.mesh = prepared.group;
      this.highlightEntries = prepared.highlightEntries;
    } else {
      const parts = createShuttleMesh();
      this.mesh = parts.group;
      this.highlightEntries = [
        {
          mat: parts.corkMat,
          baseColor: parts.corkMat.color.clone(),
          baseEmissive: parts.corkMat.emissive.clone(),
        },
        {
          mat: parts.featherMat,
          baseColor: parts.featherMat.color.clone(),
          baseEmissive: parts.featherMat.emissive.clone(),
        },
      ];
    }
    this.mesh.visible = false;

    // Motion trail line
    this.trailPositions = new Float32Array(SHUTTLE.trailPoints * 3);
    this.trailGeometry = new THREE.BufferGeometry();
    this.trailGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.trailPositions, 3),
    );
    this.trailGeometry.setDrawRange(0, 0);

    const trailMat = new THREE.LineBasicMaterial({
      color: SHUTTLE.trailColor,
      transparent: true,
      opacity: SHUTTLE.trailOpacity,
    });
    this.trail = new THREE.Line(this.trailGeometry, trailMat);
    this.trail.frustumCulled = false;

    // Bright yellow floor landing-spot ring (shrinks as shuttle drops)
    const markerGeo = new THREE.RingGeometry(
      SHUTTLE.landingMarkerInnerRadius,
      SHUTTLE.landingMarkerOuterRadius,
      32,
    );
    const markerMat = new THREE.MeshBasicMaterial({
      color: SHUTTLE.landingMarkerColor,
      transparent: true,
      opacity: SHUTTLE.landingMarkerOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.landingMarker = new THREE.Mesh(markerGeo, markerMat);
    this.landingMarker.rotation.x = -Math.PI / 2;
    this.landingMarker.position.y = SHUTTLE.landingMarkerY;
    this.landingMarker.visible = false;

    // Thick semi-transparent yellow vertical drop line from shuttle straight to the floor
    const dropLineGeo = new THREE.CylinderGeometry(
      SHUTTLE.dropLineRadius,
      SHUTTLE.dropLineRadius,
      1,
      8,
    );
    const dropLineMat = new THREE.MeshBasicMaterial({
      color: SHUTTLE.dropLineColor,
      transparent: true,
      opacity: SHUTTLE.dropLineOpacity,
      depthWrite: false,
    });
    this.dropLine = new THREE.Mesh(dropLineGeo, dropLineMat);
    this.dropLine.visible = false;
  }

  public addToScene(scene: THREE.Scene): void {
    scene.add(this.mesh);
    scene.add(this.trail);
    scene.add(this.landingMarker);
    scene.add(this.dropLine);
  }

  public reset(): void {
    this.inFlight = false;
    this.hitNet = false;
    this.hasPredictedLanding = false;
    this.velocity.set(0, 0, 0);
    this.mesh.visible = false;
    this.landingMarker.visible = false;
    this.dropLine.visible = false;
    this.trailCount = 0;
    this.trailGeometry.setDrawRange(0, 0);
    this.setHighlight(false);
  }

  // Highlight shuttle bright green when it is inside the Easy-mode strike zone.
  public setHighlight(inZone: boolean): void {
    if (this.highlighted === inZone) return;
    this.highlighted = inZone;
    for (const entry of this.highlightEntries) {
      if (inZone) {
        entry.mat.color.setHex(SHUTTLE.inZoneHighlightColor);
        entry.mat.emissive.setHex(SHUTTLE.inZoneEmissiveColor);
      } else {
        entry.mat.color.copy(entry.baseColor);
        entry.mat.emissive.copy(entry.baseEmissive);
      }
    }
  }

  public launch(pos: THREE.Vector3, vel: THREE.Vector3): void {
    this.position.copy(pos);
    this.prevPosition.copy(pos);
    this.velocity.copy(vel);
    this.launchPos.copy(pos);

    this.inFlight = true;
    this.hitNet = false;
    this.apexY = pos.y;
    this.impactSpeed = 0;
    this.impactAngleDeg = 0;

    // Snap mesh position & cork-first orientation immediately on launch
    this.mesh.position.copy(pos);
    this.mesh.visible = true;
    if (vel.lengthSq() > 0) {
      this.dirScratch.copy(vel).normalize();
      this.mesh.quaternion.setFromUnitVectors(LOCAL_FORWARD, this.dirScratch);
    }

    // Reset motion trail
    this.trailCount = 0;
    this.pushTrailPoint(pos);

    // Update predicted landing marker
    this.updateLandingMarker();
  }

  public fixedUpdate(dt: number): ShuttleStepEvent {
    if (!this.inFlight) {
      return 'none';
    }

    this.prevPosition.copy(this.position);
    integrateShuttleStep(this.position, this.velocity, dt);

    if (this.position.y > this.apexY) {
      this.apexY = this.position.y;
    }

    // Check net collision
    const net = checkNetCrossing(this.prevPosition, this.position);
    if (net.hit) {
      this.hitNet = true;
      this.position.set(
        net.crossX,
        net.crossY,
        this.prevPosition.z >= 0 ? SHUTTLE.corkRadius : -SHUTTLE.corkRadius,
      );
      this.velocity.set(
        this.velocity.x * SHUTTLE.netHitXRetention,
        this.velocity.y * SHUTTLE.netHitYRetention,
        this.velocity.z * SHUTTLE.netHitZRestitution,
      );
      this.updateLandingMarker();
      return 'net';
    }

    // Check floor collision
    if (this.position.y <= SHUTTLE.corkRadius) {
      this.position.y = SHUTTLE.corkRadius;
      this.impactSpeed = this.velocity.length();
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      this.impactAngleDeg =
        (Math.atan2(Math.abs(this.velocity.y), horizSpeed) * 180) / Math.PI;
      this.velocity.set(0, 0, 0);
      this.inFlight = false;
      this.hasPredictedLanding = false;
      this.landingMarker.visible = false;
      this.dropLine.visible = false;
      this.setHighlight(false);
      return 'floor';
    }

    return 'none';
  }

  public renderUpdate(alpha: number, frameDt: number): void {
    if (!this.mesh.visible) {
      return;
    }

    if (this.inFlight) {
      this.renderPos.lerpVectors(this.prevPosition, this.position, alpha);
      this.mesh.position.copy(this.renderPos);

      // Slerp cork orientation toward velocity vector
      if (this.velocity.length() > SHUTTLE.minOrientSpeed) {
        this.dirScratch.copy(this.velocity).normalize();
        this.targetQuat.setFromUnitVectors(LOCAL_FORWARD, this.dirScratch);
        const t = 1 - Math.exp(-SHUTTLE.orientSlerpSpeed * frameDt);
        this.mesh.quaternion.slerp(this.targetQuat, t);
      }

      this.pushTrailPoint(this.renderPos);

      // Update vertical drop line from shuttle straight down to the floor
      const height = Math.max(0.01, this.renderPos.y);
      this.dropLine.visible = true;
      this.dropLine.position.set(this.renderPos.x, height * 0.5, this.renderPos.z);
      this.dropLine.scale.set(1, height, 1);

      // Shrink the bright yellow landing ring as the shuttle approaches the ground
      if (this.landingMarker.visible) {
        const heightFrac = THREE.MathUtils.clamp(
          this.renderPos.y / SHUTTLE.landingMarkerScaleMaxY,
          0,
          1,
        );
        const ringScale = THREE.MathUtils.lerp(
          SHUTTLE.landingMarkerMinScale,
          SHUTTLE.landingMarkerMaxScale,
          heightFrac,
        );
        this.landingMarker.scale.setScalar(ringScale);
      }
    } else {
      this.mesh.position.copy(this.position);
      this.dropLine.visible = false;
    }
  }

  public getTelemetry(): ShuttleTelemetry {
    const distance = Math.hypot(
      this.position.x - this.launchPos.x,
      this.position.z - this.launchPos.z,
    );
    return {
      distance,
      apexY: this.apexY,
      impactSpeed: this.impactSpeed,
      impactAngleDeg: this.impactAngleDeg,
      hitNet: this.hitNet,
      inFlight: this.inFlight,
    };
  }

  private updateLandingMarker(): void {
    if (!this.inFlight) {
      this.hasPredictedLanding = false;
      this.landingMarker.visible = false;
      return;
    }

    const prediction = predictLandingPoint(this.position, this.velocity);
    this.predictedLanding.copy(prediction.position);
    this.hasPredictedLanding = true;

    if (!SHUTTLE.showLandingMarker) {
      this.landingMarker.visible = false;
      return;
    }

    this.landingMarker.position.set(
      prediction.position.x,
      SHUTTLE.landingMarkerY,
      prediction.position.z,
    );
    this.landingMarker.visible = true;
  }

  private pushTrailPoint(point: THREE.Vector3): void {
    const maxPts = SHUTTLE.trailPoints;
    if (this.trailCount < maxPts) {
      const idx = this.trailCount * 3;
      this.trailPositions[idx] = point.x;
      this.trailPositions[idx + 1] = point.y;
      this.trailPositions[idx + 2] = point.z;
      this.trailCount++;
    } else {
      // Shift buffer left by 1 point (3 floats)
      this.trailPositions.copyWithin(0, 3);
      const idx = (maxPts - 1) * 3;
      this.trailPositions[idx] = point.x;
      this.trailPositions[idx + 1] = point.y;
      this.trailPositions[idx + 2] = point.z;
    }

    this.trailGeometry.setDrawRange(0, this.trailCount);
    const posAttr = this.trailGeometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }
}
