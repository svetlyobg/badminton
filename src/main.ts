import * as THREE from 'three';
import {
  CAMERA,
  MOBILE,
  OPPONENT,
  PLAYER,
  RENDERER,
  SHOTS,
  SIM,
  type Difficulty,
} from './config';
import { GameAudio } from './audio';
import { buildCourtScene } from './court';
import { GameHUD } from './hud';
import { getShotLabel, t } from './i18n';
import { InputManager, isTouchDevice } from './input';
import { loadGameModels } from './models';
import { OpponentAI } from './opponent';
import { PlayerRacket, type MissReason } from './racket';
import { MatchRules } from './rules';
import { Shuttle } from './shuttle';

function translateMiss(reason: MissReason): string {
  switch (reason) {
    case 'tooEarly':
      return t('missTooEarly');
    case 'tooLate':
      return t('missTooLate');
    case 'outOfReach':
      return t('missOutOfReach');
  }
}

function createLoadingOverlay(container: HTMLElement): HTMLElement {
  const el = document.createElement('div');
  el.style.position = 'absolute';
  el.style.inset = '0';
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.background = 'rgba(28, 20, 14, 0.72)';
  el.style.color = '#fff6dc';
  el.style.fontFamily =
    "'Segoe UI', 'Roboto', 'Noto Sans', system-ui, -apple-system, sans-serif";
  el.style.fontSize = '24px';
  el.style.fontWeight = '800';
  el.style.letterSpacing = '1px';
  el.style.zIndex = '90';
  el.textContent = t('loading');
  container.appendChild(el);
  return el;
}

async function init(): Promise<void> {
  const container = document.getElementById('app');
  if (!container) {
    throw new Error('Missing #app container element');
  }

  const isTouch = isTouchDevice();

  // Renderer (lower pixel ratio & shadow map on mobile for 60 fps)
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const maxDpr = isTouch ? MOBILE.maxPixelRatio : RENDERER.maxPixelRatio;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = RENDERER.toneMappingExposure;
  container.appendChild(renderer.domElement);

  // Preload all 3D .glb models before building the scene and start screen
  const loadingOverlay = createLoadingOverlay(container);
  const models = await loadGameModels();
  loadingOverlay.remove();

  // Scene
  const scene = new THREE.Scene();
  buildCourtScene(scene, isTouch, models);

  // Core game entities
  const shuttle = new Shuttle(models.shuttle);
  shuttle.addToScene(scene);

  const racket = new PlayerRacket(models.racket);
  racket.addToScene(scene);

  const opponent = new OpponentAI(models.vanko);
  opponent.addToScene(scene);

  const rules = new MatchRules();
  const audio = new GameAudio();

  // First-person camera with smooth head tracking
  const camera = new THREE.PerspectiveCamera(
    CAMERA.fov,
    window.innerWidth / window.innerHeight,
    CAMERA.near,
    CAMERA.far,
  );
  camera.rotation.order = 'YXZ';

  let playerX: number = CAMERA.startX;
  let playerZ: number = CAMERA.startZ;
  let camYaw = 0;
  let camPitch: number = CAMERA.lookPitchRad;
  camera.position.set(playerX, CAMERA.eyeHeight, playerZ);
  camera.rotation.set(camPitch, camYaw, 0);

  // Input & pointer lock
  const input = new InputManager(renderer.domElement);

  const positionForServe = (): void => {
    const setup = rules.getServiceSetup();
    playerX = setup.playerPos.x;
    playerZ = setup.playerPos.z;
    camera.position.set(playerX, CAMERA.eyeHeight, playerZ);
    opponent.resetPosition(setup.opponentPos.x, setup.opponentPos.z);
    shuttle.reset();
  };

  const startFreshMatch = (): void => {
    rules.startNewMatch();
    positionForServe();
    hud.setScore(rules.playerScore, rules.opponentScore, rules.server);
    hud.setPhase(rules.phase);
    if (!isTouch) {
      input.requestPointerLock();
    }
  };

  const hud = new GameHUD(
    container,
    {
      onStartMatch: () => {
        startFreshMatch();
      },
      onResume: () => {
        rules.resume();
        hud.setPhase(rules.phase);
        if (!isTouch) {
          input.requestPointerLock();
        }
      },
      onRestartMatch: () => {
        startFreshMatch();
      },
      onSelectDifficulty: (diff: Difficulty) => {
        opponent.setDifficulty(diff);
      },
      onPause: () => {
        if (rules.isPlaying) {
          rules.pause();
          hud.setPhase('paused');
        }
      },
      onTouchDrop: () => {
        if (rules.phase === 'rally') {
          racket.queueEasyClick({
            leftClicked: true,
            rightClicked: false,
            isShiftDown: true,
          });
        }
      },
      onTouchSmash: () => {
        if (rules.phase === 'rally') {
          racket.queueEasyClick({
            leftClicked: false,
            rightClicked: true,
            isShiftDown: false,
          });
        }
      },
      onJoystickMove: (x: number, z: number) => {
        input.setVirtualMoveAxes(x, z);
      },
      onToggleSound: () => {
        audio.unlock();
        hud.setSoundOn(!audio.toggleMuted());
      },
    },
    isTouch,
  );

  hud.setDifficulty(OPPONENT.defaultDifficulty);
  hud.setControlMode(racket.controlMode);
  hud.setSoundOn(!audio.isMuted);
  hud.setScore(rules.playerScore, rules.opponentScore, rules.server);
  hud.setPhase('start');

  // Portrait orientation guard on touch devices
  let isPortraitBlocked = false;
  const checkOrientation = (): void => {
    if (!isTouch) return;
    isPortraitBlocked = window.innerHeight > window.innerWidth;
    hud.setPortraitBlocked(isPortraitBlocked);
  };
  checkOrientation();

  // Pause automatically when Esc / pointer lock exits during an active match (desktop only)
  if (!isTouch) {
    input.onLockChange((locked) => {
      if (!locked && rules.isPlaying) {
        rules.pause();
        hud.setPhase('paused');
      }
    });
  }

  // Touch aim on drag, hit/serve on release (touch devices only)
  if (isTouch) {
    let activeAimPointerId: number | null = null;

    const updateAimFromTouch = (clientX: number, clientY: number): void => {
      const normX = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const normY = 1 - (clientY / Math.max(1, window.innerHeight)) * 2;
      racket.setEasyAim(normX, normY);
    };

    renderer.domElement.addEventListener('pointerdown', (e) => {
      if (!rules.isPlaying || isPortraitBlocked) return;
      if (activeAimPointerId !== null) return;
      activeAimPointerId = e.pointerId;
      updateAimFromTouch(e.clientX, e.clientY);
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeAimPointerId) return;
      updateAimFromTouch(e.clientX, e.clientY);
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      if (e.pointerId !== activeAimPointerId) return;
      activeAimPointerId = null;
      if (!rules.isPlaying || isPortraitBlocked) return;
      updateAimFromTouch(e.clientX, e.clientY);

      if (rules.phase === 'serve_player') {
        executePlayerServe();
      } else if (rules.phase === 'rally') {
        racket.queueEasyClick({
          leftClicked: true,
          rightClicked: false,
          isShiftDown: false,
        });
      }
    });

    renderer.domElement.addEventListener('pointercancel', (e) => {
      if (e.pointerId === activeAimPointerId) {
        activeAimPointerId = null;
      }
    });
  }

  // Keyboard shortcuts (M to toggle Easy/Manual on desktop, Space to serve when player's serve)
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyM' && !isTouch) {
      const nextMode = racket.toggleControlMode();
      hud.setControlMode(nextMode);
    } else if (e.code === 'KeyN') {
      hud.setSoundOn(!audio.toggleMuted());
    } else if (
      e.code === 'Space' &&
      rules.phase === 'serve_player' &&
      (input.isPointerLocked || isTouch)
    ) {
      e.preventDefault();
      executePlayerServe();
    }
  });

  const executePlayerServe = (): void => {
    const setup = rules.getServiceSetup();
    racket.performUnderhandServe(shuttle, playerX, playerZ, setup.targetBox);
    audio.playHit(shuttle.position, 'serve');
    rules.registerServe('player');
    hud.setPhase(rules.phase);
    hud.showShotBadge(getShotLabel('serve'));
  };

  const executeOpponentServe = (): void => {
    const setup = rules.getServiceSetup();
    const targetX = THREE.MathUtils.lerp(
      setup.targetBox.minX,
      setup.targetBox.maxX,
      Math.random(),
    );
    const targetZ = THREE.MathUtils.lerp(
      setup.targetBox.minZ,
      setup.targetBox.maxZ,
      Math.random(),
    );
    opponent.serveToPlayer(shuttle, targetX, targetZ);
    audio.playHit(shuttle.position, 'serve');
    rules.registerServe('opponent');
    hud.setPhase(rules.phase);
  };

  // Keep viewport, aspect ratio, and orientation guard synced on resize
  const handleResize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    checkOrientation();
  };
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', handleResize);

  const updateCameraTracking = (frameDt: number): void => {
    let targetYaw = 0;
    let targetPitch: number = CAMERA.lookPitchRad;
    let lerpSpeed: number = CAMERA.returnLerpSpeed;

    if (shuttle.inFlight) {
      const dx = shuttle.position.x - playerX;
      const dy = shuttle.position.y - CAMERA.eyeHeight;
      const dz = shuttle.position.z - playerZ;
      const horizDist = Math.max(0.5, Math.hypot(dx, dz));

      targetYaw = THREE.MathUtils.clamp(
        Math.atan2(-dx, -dz),
        -CAMERA.maxTrackYawRad,
        CAMERA.maxTrackYawRad,
      );
      targetPitch = THREE.MathUtils.clamp(
        Math.atan2(dy, horizDist),
        CAMERA.maxTrackPitchDownRad,
        CAMERA.maxTrackPitchUpRad,
      );
      lerpSpeed = CAMERA.trackLerpSpeed;
    }

    const alpha = 1 - Math.exp(-lerpSpeed * frameDt);
    camYaw = THREE.MathUtils.lerp(camYaw, targetYaw, alpha);
    camPitch = THREE.MathUtils.lerp(camPitch, targetPitch, alpha);
    camera.rotation.set(camPitch, camYaw, 0);
  };

  const updatePlayerPosition = (dt: number): void => {
    // Keep player positioned in their service box while waiting to serve
    if (rules.phase === 'serve_player') {
      return;
    }

    const move = input.getMoveAxes();
    const manualInput = move.x !== 0 || move.z !== 0;

    if (manualInput) {
      playerX += move.x * PLAYER.moveSpeed * dt;
      playerZ += move.z * PLAYER.moveSpeed * dt;
    } else if (
      PLAYER.autoAssistEnabled &&
      rules.phase === 'rally' &&
      shuttle.inFlight &&
      shuttle.hasPredictedLanding &&
      shuttle.velocity.z > 0 &&
      shuttle.predictedLanding.z > 0.2
    ) {
      const targetX = THREE.MathUtils.clamp(
        shuttle.predictedLanding.x,
        -PLAYER.maxX,
        PLAYER.maxX,
      );
      const targetZ = THREE.MathUtils.clamp(
        shuttle.predictedLanding.z + PLAYER.autoAssistTargetZOffset,
        PLAYER.minZ,
        PLAYER.maxZ,
      );
      const dx = targetX - playerX;
      const dz = targetZ - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > PLAYER.autoAssistStopRadius) {
        const step = Math.min(PLAYER.autoAssistSpeed * dt, dist);
        playerX += (dx / dist) * step;
        playerZ += (dz / dist) * step;
      }
    }

    playerX = THREE.MathUtils.clamp(playerX, -PLAYER.maxX, PLAYER.maxX);
    playerZ = THREE.MathUtils.clamp(playerZ, PLAYER.minZ, PLAYER.maxZ);
    camera.position.set(playerX, CAMERA.eyeHeight, playerZ);
  };

  // Fixed-timestep simulation loop (accumulator pattern)
  let accumulator = 0;
  let lastTime = performance.now();

  const fixedUpdate = (dt: number, nowMs: number): void => {
    if (!rules.isPlaying || isPortraitBlocked) {
      return;
    }

    // Advance between-rally and AI-serve timers
    const timerEvent = rules.stepTimers(dt);
    if (timerEvent === 'ready_serve_player') {
      positionForServe();
      hud.setPhase(rules.phase);
    } else if (rules.phase === 'serve_opponent' && !shuttle.inFlight) {
      // Ensure players are positioned in service courts when entering serve_opponent
      if (timerEvent === 'trigger_ai_serve') {
        executeOpponentServe();
      }
    }

    updatePlayerPosition(dt);
    racket.updatePose(
      playerX,
      playerZ,
      shuttle,
      input.isShiftDown(),
      nowMs,
      dt,
    );

    if (rules.phase === 'serve_player') {
      const setup = rules.getServiceSetup();
      racket.updateServeAimMarker(setup.targetBox);
      return;
    }

    if (rules.phase !== 'rally') {
      return;
    }

    const missReason = racket.consumeMissReason();
    if (missReason) {
      hud.showShotBadge(translateMiss(missReason), true);
    }

    const hit = racket.tryHitShuttle(
      shuttle,
      input.isShiftDown(),
      input.isSmashHeld(),
    );
    if (hit) {
      rules.registerHit('player');
      audio.playHit(shuttle.position, hit.shotType);
      hud.showShotBadge(getShotLabel(hit.shotType));
    }

    const aiShot = opponent.fixedUpdate(dt, shuttle);
    if (aiShot) {
      rules.registerHit('opponent');
      audio.playHit(shuttle.position, aiShot);
    }

    const event = shuttle.fixedUpdate(dt);
    if (event === 'net') {
      audio.playNet(shuttle.position);
    } else if (event === 'floor') {
      audio.playLand(shuttle.position);
      const outcome = rules.resolveFloorLanding(
        shuttle.position.x,
        shuttle.position.z,
        shuttle.hitNet,
      );
      hud.setScore(rules.playerScore, rules.opponentScore, rules.server);
      hud.showRallyResult(outcome.reason, outcome.winner);
      audio.playPoint(outcome.winner === 'player');

      if (outcome.matchWinner) {
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        hud.setPhase('game_over', outcome.matchWinner);
      } else {
        hud.setPhase(rules.phase);
      }
    }
  };

  // Track phase transition into serve_opponent so both sides move to service boxes immediately
  let lastObservedPhase = rules.phase;

  const renderFrame = (alpha: number, frameDt: number): void => {
    if (rules.phase !== lastObservedPhase) {
      if (rules.phase === 'serve_opponent') {
        positionForServe();
        hud.setPhase('serve_opponent');
      }
      lastObservedPhase = rules.phase;
    }

    if (rules.isPlaying && !isPortraitBlocked) {
      shuttle.renderUpdate(alpha, frameDt);
      updateCameraTracking(frameDt);
    }

    if (isTouch) {
      const canSmash =
        rules.phase === 'rally' &&
        shuttle.inFlight &&
        shuttle.position.y >= SHOTS.overheadMinY;
      hud.setSmashAvailable(canSmash);
    }

    const showReticle =
      !isTouch &&
      rules.isPlaying &&
      racket.controlMode === 'easy' &&
      input.isPointerLocked;
    const aim = racket.easyAim;
    hud.updateReticle(showReticle, aim.x, aim.y, racket.isShuttleInHitZone);

    audio.update(camera);
    renderer.render(scene, camera);
  };

  const loop = (now: number): void => {
    requestAnimationFrame(loop);

    const frameDt = Math.min((now - lastTime) / 1000, SIM.maxFrameDt);
    lastTime = now;

    if (rules.isPlaying && !isPortraitBlocked && !isTouch) {
      const delta = input.consumeMouseDelta();
      if (delta.dx !== 0 || delta.dy !== 0) {
        racket.applyMouseDelta(delta.dx, delta.dy, now);
      }

      const leftClicked = input.consumeLeftClick();
      const rightClicked = input.consumeRightClick();

      if (rules.phase === 'serve_player') {
        if (leftClicked) {
          executePlayerServe();
        }
      } else if (rules.phase === 'rally' && (leftClicked || rightClicked)) {
        racket.queueEasyClick({
          leftClicked,
          rightClicked,
          isShiftDown: input.isShiftDown(),
        });
      }
    } else {
      // Drain stale deltas/clicks while paused, in menus, or on touch
      input.consumeMouseDelta();
      input.consumeLeftClick();
      input.consumeRightClick();
    }

    accumulator += frameDt;
    while (accumulator >= SIM.fixedDt) {
      fixedUpdate(SIM.fixedDt, now);
      accumulator -= SIM.fixedDt;
    }

    const alpha = accumulator / SIM.fixedDt;
    renderFrame(alpha, frameDt);
  };

  requestAnimationFrame(loop);
}

void init();
