import * as THREE from 'three';
import {
  COURT,
  OPPONENT,
  RACKET,
  RULES,
  SHOTS,
  type Difficulty,
  type ShotType,
} from './config';
import { classifyHeightZone } from './racket';
import {
  predictInterceptPoint,
  Shuttle,
  solveReturnVelocity,
} from './shuttle';

interface OpponentMeshParts {
  root: THREE.Group;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  racketArm: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
}

function prepareLoadedOpponentModel(loadedModel: THREE.Group): OpponentMeshParts {
  const root = loadedModel.clone(true);
  root.traverse((obj) => {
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

  const leftLeg = root.getObjectByName('LeftLeg') ?? null;
  const rightLeg = root.getObjectByName('RightLeg') ?? null;
  const racketArm = root.getObjectByName('RacketArm') ?? null;
  const leftArm = root.getObjectByName('LeftArm') ?? null;

  return { root, leftLeg, rightLeg, racketArm, leftArm };
}

// Build placeholder stylized village kid ("Vanko") facing +Z toward the player.
// Kept in its own function so a Blender .glb model can replace it cleanly later.
export function createOpponentMesh(): OpponentMeshParts {
  const root = new THREE.Group();
  root.name = 'OpponentVanko';

  const skinMat = new THREE.MeshLambertMaterial({ color: OPPONENT.colors.skin });
  const hairMat = new THREE.MeshLambertMaterial({ color: OPPONENT.colors.hair });
  const shirtMat = new THREE.MeshLambertMaterial({ color: OPPONENT.colors.shirt });
  const shortsMat = new THREE.MeshLambertMaterial({ color: OPPONENT.colors.shorts });
  const shoeMat = new THREE.MeshLambertMaterial({ color: OPPONENT.colors.shoes });
  const racketMat = new THREE.MeshLambertMaterial({
    color: OPPONENT.colors.racketFrame,
  });

  // Legs (pivoted at hip y = 0.72)
  const makeLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.72, 0);

    const thighGeo = new THREE.BoxGeometry(0.14, 0.3, 0.14);
    const thigh = new THREE.Mesh(thighGeo, shortsMat);
    thigh.position.y = -0.15;
    thigh.castShadow = true;
    leg.add(thigh);

    const shinGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.34, 7);
    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.position.y = -0.47;
    shin.castShadow = true;
    leg.add(shin);

    const shoeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.2);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.68, 0.04);
    shoe.castShadow = true;
    leg.add(shoe);

    return leg;
  };

  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);
  root.add(leftLeg, rightLeg);

  // Shorts pelvis + green t-shirt torso
  const pelvisGeo = new THREE.BoxGeometry(0.36, 0.16, 0.2);
  const pelvis = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvis.position.y = 0.76;
  pelvis.castShadow = true;
  root.add(pelvis);

  const torsoGeo = new THREE.BoxGeometry(0.4, 0.48, 0.22);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  root.add(torso);

  // Head + brown hair cap
  const headGeo = new THREE.DodecahedronGeometry(0.145, 1);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 1.48;
  head.castShadow = true;
  root.add(head);

  const hairGeo = new THREE.SphereGeometry(
    0.155,
    10,
    8,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.58,
  );
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.5, -0.015);
  hair.castShadow = true;
  root.add(hair);

  // Left arm (balance arm, pivoted at shoulder y = 1.24, x = 0.25)
  const leftArm = new THREE.Group();
  leftArm.name = 'LeftArm';
  leftArm.position.set(0.25, 1.24, 0);
  const leftArmGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.44, 7);
  const leftArmMesh = new THREE.Mesh(leftArmGeo, skinMat);
  leftArmMesh.position.set(0.02, -0.18, 0.05);
  leftArmMesh.rotation.z = 0.35;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  root.add(leftArm);

  // Right arm (racket arm, pivoted at shoulder y = 1.24, x = -0.25 since facing +Z)
  const racketArm = new THREE.Group();
  racketArm.position.set(-0.25, 1.24, 0);

  const armMesh = new THREE.Mesh(leftArmGeo, skinMat);
  armMesh.position.set(-0.04, 0.14, 0.08);
  armMesh.rotation.z = 0.25;
  armMesh.rotation.x = 0.45;
  armMesh.castShadow = true;
  racketArm.add(armMesh);

  // Opponent's small badminton racket
  const shaftGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.36, 6);
  const shaft = new THREE.Mesh(shaftGeo, racketMat);
  shaft.position.set(-0.09, 0.44, 0.16);
  shaft.rotation.z = 0.12;
  racketArm.add(shaft);

  const frameGeo = new THREE.TorusGeometry(0.11, 0.01, 6, 18);
  const frame = new THREE.Mesh(frameGeo, racketMat);
  frame.scale.set(1, 1.15, 1);
  frame.position.set(-0.12, 0.72, 0.16);
  frame.castShadow = true;
  racketArm.add(frame);

  root.add(racketArm);

  return { root, leftLeg, rightLeg, racketArm, leftArm };
}

// Choose a realistic badminton return shot based on shuttle contact height.
function chooseOpponentShotType(
  contactY: number,
  contactZ: number,
  difficulty: Difficulty,
): ShotType {
  const zone = classifyHeightZone(contactY);
  const r = Math.random();

  if (zone === 'overhead') {
    const smashChance = difficulty === 'hard' ? 0.35 : difficulty === 'normal' ? 0.2 : 0.08;
    const dropChance = 0.28;
    if (r < smashChance) return 'smash';
    if (r < smashChance + dropChance) return 'drop';
    return 'clear';
  }

  if (zone === 'drive') {
    return r < 0.62 ? 'drive' : 'push';
  }

  // Underhand (< 1.0 m): play a tight net shot if close to the net, otherwise lift high
  const nearNet = Math.abs(contactZ) < 2.2;
  if (nearNet && r < 0.5) {
    return 'net_shot';
  }
  return 'lift';
}

export class OpponentAI {
  public readonly mesh: THREE.Group;

  private readonly leftLeg: THREE.Object3D | null;
  private readonly rightLeg: THREE.Object3D | null;
  private readonly racketArm: THREE.Object3D | null;
  private readonly leftArm: THREE.Object3D | null;

  private difficulty: Difficulty = OPPONENT.defaultDifficulty;
  private posX: number = OPPONENT.homeX;
  private posZ: number = OPPONENT.homeZ;
  private targetX: number = OPPONENT.homeX;
  private targetZ: number = OPPONENT.homeZ;

  private trackingIncoming = false;
  private reactionTimer = 0;
  private hasPredictedCurrentShot = false;
  private hitCooldown = 0;

  private runPhase = 0;
  private swingAnim = 0;

  constructor(loadedModel: THREE.Group | null = null) {
    const parts = loadedModel
      ? prepareLoadedOpponentModel(loadedModel)
      : createOpponentMesh();
    this.mesh = parts.root;
    this.leftLeg = parts.leftLeg;
    this.rightLeg = parts.rightLeg;
    this.racketArm = parts.racketArm;
    this.leftArm = parts.leftArm;
    this.mesh.position.set(this.posX, 0, this.posZ);
  }

  public addToScene(scene: THREE.Scene): void {
    scene.add(this.mesh);
  }

  public get currentDifficulty(): Difficulty {
    return this.difficulty;
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
  }

  public resetPosition(x: number = OPPONENT.homeX, z: number = OPPONENT.homeZ): void {
    this.posX = x;
    this.posZ = z;
    this.targetX = x;
    this.targetZ = z;
    this.trackingIncoming = false;
    this.hasPredictedCurrentShot = false;
    this.reactionTimer = 0;
    this.hitCooldown = 0;
    this.mesh.position.set(this.posX, 0, this.posZ);
  }

  // Launch an underhand serve from Vanko's service court into the player's diagonal service box.
  public serveToPlayer(
    shuttle: Shuttle,
    targetX: number,
    targetZ: number,
  ): void {
    const startPos = new THREE.Vector3(
      this.posX - 0.22,
      RULES.serveContactHeight,
      this.posZ + 0.35,
    );
    const vel = solveReturnVelocity(
      startPos,
      targetX,
      targetZ,
      RULES.serveElevationDeg,
    );
    shuttle.launch(startPos, vel);
    this.hitCooldown = OPPONENT.hitCooldownSec;
    this.swingAnim = 1.0;
    this.trackingIncoming = false;
    this.hasPredictedCurrentShot = false;
  }

  // Step AI prediction, movement, and return hitting. Returns the ShotType if Vanko hit the shuttle.
  public fixedUpdate(dt: number, shuttle: Shuttle): ShotType | null {
    const preset = OPPONENT.difficulties[this.difficulty];

    if (this.hitCooldown > 0) {
      this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    }
    if (this.swingAnim > 0) {
      this.swingAnim = Math.max(0, this.swingAnim - dt * 4.5);
    }

    const incoming = shuttle.inFlight && shuttle.velocity.z < -0.5;

    if (incoming) {
      if (!this.trackingIncoming) {
        this.trackingIncoming = true;
        this.hasPredictedCurrentShot = false;
        this.reactionTimer = preset.aiReactionMs / 1000;
      }

      if (this.reactionTimer > 0) {
        this.reactionTimer = Math.max(0, this.reactionTimer - dt);
      } else if (!this.hasPredictedCurrentShot) {
        this.hasPredictedCurrentShot = true;
        const intercept = predictInterceptPoint(
          shuttle.position,
          shuttle.velocity,
          OPPONENT.hitHeight,
        );
        if (!intercept.hitNet && intercept.position.z < -0.2) {
          this.targetX = THREE.MathUtils.clamp(
            intercept.position.x,
            -OPPONENT.maxX,
            OPPONENT.maxX,
          );
          this.targetZ = THREE.MathUtils.clamp(
            intercept.position.z,
            OPPONENT.minZ,
            OPPONENT.maxZ,
          );
        }
      }
    } else {
      this.trackingIncoming = false;
      this.hasPredictedCurrentShot = false;
      this.targetX = OPPONENT.homeX;
      this.targetZ = OPPONENT.homeZ;
    }

    // Move toward target at configured speed
    const dx = this.targetX - this.posX;
    const dz = this.targetZ - this.posZ;
    const dist = Math.hypot(dx, dz);
    const speed = incoming ? preset.aiSpeed : preset.aiSpeed * 0.7;
    let moved = false;

    if (dist > 0.04) {
      const step = Math.min(speed * dt, dist);
      this.posX += (dx / dist) * step;
      this.posZ += (dz / dist) * step;
      moved = true;
    }

    this.mesh.position.set(this.posX, 0, this.posZ);

    // Simple leg run cycle, anti-phase left arm swing, & racket swing animation
    if (moved) {
      this.runPhase += dt * speed * 3.4;
      const stride = Math.sin(this.runPhase) * 0.45;
      if (this.leftLeg) this.leftLeg.rotation.x = stride;
      if (this.rightLeg) this.rightLeg.rotation.x = -stride;
      if (this.leftArm) {
        this.leftArm.rotation.x = -stride * OPPONENT.leftArmSwingFactor;
      }
    } else {
      if (this.leftLeg) this.leftLeg.rotation.x *= 0.85;
      if (this.rightLeg) this.rightLeg.rotation.x *= 0.85;
      if (this.leftArm) this.leftArm.rotation.x *= 0.85;
    }
    if (this.racketArm) {
      this.racketArm.rotation.x = this.swingAnim * 1.15;
    }

    // Attempt return hit if shuttle is within reach on opponent's half
    if (
      incoming &&
      this.hitCooldown <= 0 &&
      shuttle.position.z < -0.25 &&
      shuttle.position.y >= OPPONENT.hitMinY &&
      shuttle.position.y <= OPPONENT.hitMaxY &&
      (shuttle.position.y <= OPPONENT.hitHeight + 0.35 || shuttle.velocity.y < 0)
    ) {
      const hitDistXZ = Math.hypot(
        shuttle.position.x - this.posX,
        shuttle.position.z - this.posZ,
      );
      if (hitDistXZ <= OPPONENT.hitReachRadius) {
        return this.performReturn(shuttle, preset.aiError, preset.aiMistakeChance);
      }
    }

    return null;
  }

  private performReturn(shuttle: Shuttle, aiError: number, mistakeChance: number): ShotType {
    const shotType = chooseOpponentShotType(
      shuttle.position.y,
      shuttle.position.z,
      this.difficulty,
    );
    const profile = SHOTS.profiles[shotType];

    const safeHalfX = COURT.halfWidth - OPPONENT.returnTargetMarginX;
    const baseTargetX = (Math.random() * 2 - 1) * safeHalfX;
    const baseTargetZ = THREE.MathUtils.lerp(
      profile.minDepth,
      profile.maxDepth,
      Math.random(),
    );

    const errX = (Math.random() * 2 - 1) * aiError;
    const errZ = (Math.random() * 2 - 1) * aiError;
    const clampedTargetZ = THREE.MathUtils.clamp(
      baseTargetZ + errZ,
      0.35,
      COURT.halfLength - 0.15,
    );

    let targetX = baseTargetX + errX;
    let targetZ = clampedTargetZ;
    // Unforced error: Vanko sometimes hits it out (wide or long)
    if (Math.random() < mistakeChance) {
      if (Math.random() < 0.5) {
        const side = Math.random() < 0.5 ? -1 : 1;
        targetX = side * (COURT.halfWidth + 0.3 + Math.random() * 0.5);
      } else {
        targetZ = COURT.halfLength + 0.3 + Math.random() * 0.6;
      }
    }

    const returnVel = solveReturnVelocity(
      shuttle.position,
      targetX,
      targetZ,
      profile.elevationDeg,
    );

    shuttle.launch(shuttle.position, returnVel);
    this.hitCooldown = OPPONENT.hitCooldownSec;
    this.swingAnim = 1.0;
    this.trackingIncoming = false;
    this.hasPredictedCurrentShot = false;

    return shotType;
  }
}
