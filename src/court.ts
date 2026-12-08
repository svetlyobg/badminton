import * as THREE from 'three';
import { COLORS, COURT, LIGHTING, MOBILE, SURROUNDINGS } from './config';
import type { LoadedModels } from './models';

function cloneModelWithShadows(
  source: THREE.Group,
  receiveShadow: boolean,
): THREE.Group {
  const clone = source.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = receiveShadow;
    }
  });
  return clone;
}

// Deterministic pseudo-random helper for repeatable organic placement of yard details.
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

// Create a procedural canvas texture for the worn dirt-and-grass court surface.
function createCourtDirtTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const rand = seededRandom(42);
    ctx.fillStyle = '#9b8158';
    ctx.fillRect(0, 0, size, size);

    // Add mottled dirt and sparse grass patches for a backyard feel.
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 28;
      const isGrass = rand() < 0.28;
      ctx.fillStyle = isGrass
        ? `rgba(98, 134, 52, ${0.18 + rand() * 0.28})`
        : `rgba(130, 102, 64, ${0.15 + rand() * 0.22})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Create a semi-transparent rope grid texture for the badminton net.
function createNetTexture(): THREE.CanvasTexture {
  const width = COURT.netTextureWidth;
  const height = COURT.netTextureHeight;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(245, 240, 228, 0.82)';
    ctx.lineWidth = COURT.netLineWidth;

    const cols = COURT.netGridCols;
    const rows = COURT.netGridRows;

    for (let i = 0; i <= cols; i++) {
      const x = (i / cols) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let j = 0; j <= rows; j++) {
      const y = (j / rows) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Thick white top tape band
    ctx.fillStyle = 'rgba(248, 245, 236, 0.95)';
    ctx.fillRect(0, 0, width, COURT.netTopTapeHeight);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createLights(scene: THREE.Scene, isMobile = false): void {
  scene.background = new THREE.Color(LIGHTING.skyColor);
  scene.fog = new THREE.Fog(LIGHTING.fogColor, LIGHTING.fogNear, LIGHTING.fogFar);

  const ambientLight = new THREE.AmbientLight(
    LIGHTING.ambientColor,
    LIGHTING.ambientIntensity,
  );
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(
    LIGHTING.hemiSkyColor,
    LIGHTING.hemiGroundColor,
    LIGHTING.hemiIntensity,
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(LIGHTING.sunColor, LIGHTING.sunIntensity);
  sunLight.position.set(
    LIGHTING.sunPosition.x,
    LIGHTING.sunPosition.y,
    LIGHTING.sunPosition.z,
  );
  sunLight.castShadow = true;
  const shadowSize = isMobile ? MOBILE.shadowMapSize : LIGHTING.shadowMapSize;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.radius = LIGHTING.shadowRadius;
  sunLight.shadow.camera.left = -LIGHTING.shadowCameraExtent;
  sunLight.shadow.camera.right = LIGHTING.shadowCameraExtent;
  sunLight.shadow.camera.top = LIGHTING.shadowCameraExtent;
  sunLight.shadow.camera.bottom = -LIGHTING.shadowCameraExtent;
  sunLight.shadow.camera.near = LIGHTING.shadowCameraNear;
  sunLight.shadow.camera.far = LIGHTING.shadowCameraFar;
  sunLight.shadow.bias = LIGHTING.shadowBias;

  scene.add(sunLight);
}

export function createGroundAndCourt(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'GroundAndCourt';

  // Outer grassy backyard ground
  const grassGeo = new THREE.PlaneGeometry(COURT.groundSize, COURT.groundSize);
  const grassMat = new THREE.MeshLambertMaterial({ color: COLORS.grass });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.rotation.x = -Math.PI / 2;
  grassMesh.receiveShadow = true;
  group.add(grassMesh);

  // Worn dirt patch under the court
  const dirtWidth = COURT.width + COURT.dirtMarginX * 2;
  const dirtLength = COURT.length + COURT.dirtMarginZ * 2;
  const dirtGeo = new THREE.PlaneGeometry(dirtWidth, dirtLength);
  const dirtMat = new THREE.MeshLambertMaterial({
    map: createCourtDirtTexture(),
  });
  const dirtMesh = new THREE.Mesh(dirtGeo, dirtMat);
  dirtMesh.rotation.x = -Math.PI / 2;
  dirtMesh.position.y = COURT.dirtHeightOffset;
  dirtMesh.receiveShadow = true;
  group.add(dirtMesh);

  // Chalk court lines (singles court only)
  const lineMat = new THREE.MeshLambertMaterial({ color: COLORS.chalkLine });
  const addLine = (width: number, length: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(width, length);
    const mesh = new THREE.Mesh(geo, lineMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, COURT.lineHeightOffset, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Left & right sidelines
  addLine(COURT.lineWidth, COURT.length, -COURT.halfWidth, 0);
  addLine(COURT.lineWidth, COURT.length, COURT.halfWidth, 0);

  // Back boundary lines (also singles long service lines)
  addLine(COURT.width + COURT.lineWidth, COURT.lineWidth, 0, -COURT.halfLength);
  addLine(COURT.width + COURT.lineWidth, COURT.lineWidth, 0, COURT.halfLength);

  // Short service lines (1.98 m from net on both sides)
  addLine(COURT.width, COURT.lineWidth, 0, -COURT.shortServiceLineDist);
  addLine(COURT.width, COURT.lineWidth, 0, COURT.shortServiceLineDist);

  // Center service lines (between short service line and back boundary line)
  const centerLineLen = COURT.halfLength - COURT.shortServiceLineDist;
  const centerLineZ = COURT.shortServiceLineDist + centerLineLen / 2;
  addLine(COURT.lineWidth, centerLineLen, 0, -centerLineZ);
  addLine(COURT.lineWidth, centerLineLen, 0, centerLineZ);

  return group;
}

export function createNet(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Net';

  const postX = COURT.halfWidth + COURT.netPostOffset;
  const netSpan = postX * 2;

  // Two rough wooden posts
  const postMat = new THREE.MeshLambertMaterial({ color: COLORS.woodPost });
  const postGeo = new THREE.BoxGeometry(
    COURT.netPostWidth,
    COURT.netPostHeight,
    COURT.netPostWidth,
  );

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(side * postX, COURT.netPostHeight / 2, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }

  // Semi-transparent rope net mesh
  const netCenterY = COURT.netHeight - COURT.netMeshHeight / 2;
  const netGeo = new THREE.PlaneGeometry(netSpan, COURT.netMeshHeight);
  const netMat = new THREE.MeshLambertMaterial({
    map: createNetTexture(),
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, netCenterY, 0);
  group.add(netMesh);

  // Top & bottom ropes
  const ropeMat = new THREE.MeshLambertMaterial({ color: COLORS.netRope });
  const topRopeGeo = new THREE.CylinderGeometry(
    COURT.netTopRopeRadius,
    COURT.netTopRopeRadius,
    netSpan,
    8,
  );
  const topRope = new THREE.Mesh(topRopeGeo, ropeMat);
  topRope.rotation.z = Math.PI / 2;
  topRope.position.set(0, COURT.netHeight, 0);
  topRope.castShadow = true;
  group.add(topRope);

  const bottomRopeGeo = new THREE.CylinderGeometry(
    COURT.netBottomRopeRadius,
    COURT.netBottomRopeRadius,
    netSpan,
    8,
  );
  const bottomRope = new THREE.Mesh(bottomRopeGeo, ropeMat);
  bottomRope.rotation.z = Math.PI / 2;
  bottomRope.position.set(0, COURT.netHeight - COURT.netMeshHeight, 0);
  group.add(bottomRope);

  return group;
}

export function createFence(
  reducedDecor = false,
  fencePanelModel: THREE.Group | null = null,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'WoodenFence';

  const hx = SURROUNDINGS.fenceHalfX;
  const bz = SURROUNDINGS.fenceBackZ;
  const fz = SURROUNDINGS.fenceFrontZ;

  // Use fence_panel.glb tiled every ~2 m when available (and not in reduced-decor mobile mode)
  if (fencePanelModel && !reducedDecor) {
    const addModelRun = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      rotY: number,
    ): void => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const totalLen = Math.hypot(dx, dz);
      const count = Math.max(1, Math.round(totalLen / SURROUNDINGS.fencePanelWidth));
      const tileSpan = totalLen / count;
      const scaleX = tileSpan / SURROUNDINGS.fencePanelWidth;

      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const panel = cloneModelWithShadows(fencePanelModel, true);
        panel.position.set(x1 + dx * t, 0, z1 + dz * t);
        panel.rotation.y = rotY;
        panel.scale.set(scaleX, 1, 1);
        group.add(panel);
      }
    };

    // Back & front runs along X (rotY = 0); side runs along Z (rotY = 90 deg)
    addModelRun(-hx, bz, hx, bz, 0);
    addModelRun(-hx, fz, hx, fz, 0);
    addModelRun(-hx, bz, -hx, fz, Math.PI / 2);
    addModelRun(hx, bz, hx, fz, Math.PI / 2);
    return group;
  }

  const rand = seededRandom(101);
  const plankMatA = new THREE.MeshLambertMaterial({ color: COLORS.woodFence });
  const plankMatB = new THREE.MeshLambertMaterial({ color: COLORS.woodFenceAlt });
  const railMat = new THREE.MeshLambertMaterial({ color: COLORS.woodPost });

  const step = SURROUNDINGS.fencePlankWidth + SURROUNDINGS.fencePlankGap;

  const addFenceRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
  ): void => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const totalLen = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const runGroup = new THREE.Group();
    runGroup.position.set(x1, 0, z1);
    runGroup.rotation.y = angle;

    if (reducedDecor) {
      // Single low-draw-call wooden panel on mobile
      const panelGeo = new THREE.BoxGeometry(
        SURROUNDINGS.fencePlankThickness,
        SURROUNDINGS.fenceHeight,
        totalLen,
      );
      const panel = new THREE.Mesh(panelGeo, plankMatA);
      panel.position.set(0, SURROUNDINGS.fenceHeight / 2, totalLen / 2);
      panel.receiveShadow = true;
      runGroup.add(panel);
      group.add(runGroup);
      return;
    }

    const count = Math.floor(totalLen / step);
    for (let i = 0; i <= count; i++) {
      const hJitter = (rand() - 0.5) * 0.14;
      const h = SURROUNDINGS.fenceHeight + hJitter;
      const plankGeo = new THREE.BoxGeometry(
        SURROUNDINGS.fencePlankThickness,
        h,
        SURROUNDINGS.fencePlankWidth,
      );
      const plank = new THREE.Mesh(plankGeo, i % 2 === 0 ? plankMatA : plankMatB);
      plank.position.set(0, h / 2, i * step);
      plank.castShadow = true;
      plank.receiveShadow = true;
      runGroup.add(plank);
    }

    // Two horizontal support rails
    for (const railY of [
      SURROUNDINGS.fenceRailHeightLow,
      SURROUNDINGS.fenceRailHeightHigh,
    ]) {
      const railGeo = new THREE.BoxGeometry(
        SURROUNDINGS.fenceRailThickness,
        SURROUNDINGS.fenceRailThickness,
        totalLen,
      );
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(SURROUNDINGS.fencePlankThickness, railY, totalLen / 2);
      runGroup.add(rail);
    }

    group.add(runGroup);
  };

  // Back, left, right, and behind-player fence walls (procedural fallback)
  addFenceRun(-hx, bz, hx, bz);
  addFenceRun(-hx, bz, -hx, fz);
  addFenceRun(hx, bz, hx, fz);
  addFenceRun(-hx, fz, hx, fz);

  return group;
}

export function createTrees(
  reducedDecor = false,
  treePlumModel: THREE.Group | null = null,
  treeAppleModel: THREE.Group | null = null,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Trees';

  const rand = seededRandom(202);
  const trunkMat = new THREE.MeshLambertMaterial({ color: COLORS.treeTrunk });
  const foliageMats = [
    new THREE.MeshLambertMaterial({ color: COLORS.foliageDark }),
    new THREE.MeshLambertMaterial({ color: COLORS.foliageMid }),
    new THREE.MeshLambertMaterial({ color: COLORS.foliageLight }),
  ];
  const plumMat = new THREE.MeshLambertMaterial({ color: COLORS.plumFruit });
  const appleMat = new THREE.MeshLambertMaterial({ color: COLORS.appleFruit });

  for (const treeSpec of SURROUNDINGS.trees) {
    const glbSource =
      treeSpec.fruit === 'plum' ? treePlumModel : treeAppleModel;
    if (glbSource) {
      const treeClone = cloneModelWithShadows(glbSource, false);
      const scaleY = treeSpec.trunkHeight / SURROUNDINGS.treeRefTrunkHeight;
      const scaleXZ = treeSpec.crownRadius / SURROUNDINGS.treeRefCrownRadius;
      treeClone.position.set(treeSpec.x, 0, treeSpec.z);
      treeClone.scale.set(scaleXZ, scaleY, scaleXZ);
      treeClone.rotation.y = rand() * Math.PI * 2;
      group.add(treeClone);
      continue;
    }

    const tree = new THREE.Group();
    tree.position.set(treeSpec.x, 0, treeSpec.z);

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(
      treeSpec.trunkRadius * 0.72,
      treeSpec.trunkRadius,
      treeSpec.trunkHeight,
      7,
    );
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = treeSpec.trunkHeight / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // Stylized low-poly crown (main sphere + two offset puffs)
    const crownY = treeSpec.trunkHeight + treeSpec.crownRadius * 0.55;
    const crownGeo = new THREE.DodecahedronGeometry(treeSpec.crownRadius, 1);
    const mainCrown = new THREE.Mesh(crownGeo, foliageMats[1]);
    mainCrown.position.y = crownY;
    mainCrown.castShadow = true;
    tree.add(mainCrown);

    if (!reducedDecor) {
      for (let k = 0; k < 2; k++) {
        const puffGeo = new THREE.DodecahedronGeometry(treeSpec.crownRadius * 0.72, 1);
        const puff = new THREE.Mesh(puffGeo, foliageMats[k === 0 ? 0 : 2]);
        puff.position.set(
          (k === 0 ? -0.65 : 0.65) * treeSpec.crownRadius,
          crownY - 0.25 + k * 0.35,
          (rand() - 0.5) * treeSpec.crownRadius * 0.6,
        );
        puff.castShadow = true;
        tree.add(puff);
      }

      // Fruits (plums or apples) tucked on the outer crown
      const fruitMat = treeSpec.fruit === 'plum' ? plumMat : appleMat;
      const fruitGeo = new THREE.SphereGeometry(SURROUNDINGS.treeFruitRadius, 6, 6);
      for (let f = 0; f < SURROUNDINGS.treeFruitsPerTree; f++) {
        const theta = (f / SURROUNDINGS.treeFruitsPerTree) * Math.PI * 2 + rand() * 0.5;
        const phi = 0.55 + rand() * 0.65;
        const r = treeSpec.crownRadius * 0.92;
        const fruit = new THREE.Mesh(fruitGeo, fruitMat);
        fruit.position.set(
          Math.sin(phi) * Math.cos(theta) * r,
          crownY + Math.cos(phi) * r,
          Math.sin(phi) * Math.sin(theta) * r,
        );
        tree.add(fruit);
      }
    }

    group.add(tree);
  }

  return group;
}

export function createGrapeArbor(
  arborModel: THREE.Group | null = null,
): THREE.Group {
  const cfg = SURROUNDINGS.arbor;
  if (arborModel) {
    const clone = cloneModelWithShadows(arborModel, false);
    clone.name = 'GrapeArborGLB';
    clone.position.set(cfg.x, 0, cfg.z);
    return clone;
  }

  const group = new THREE.Group();
  group.name = 'GrapeArbor';
  const woodMat = new THREE.MeshLambertMaterial({ color: COLORS.woodArbor });
  const leafMat = new THREE.MeshLambertMaterial({ color: COLORS.foliageMid });
  const grapeMat = new THREE.MeshLambertMaterial({ color: COLORS.grapeFruit });

  group.position.set(cfg.x, 0, cfg.z);

  const halfW = cfg.width / 2;
  const halfD = cfg.depth / 2;

  // Four corner posts
  const postGeo = new THREE.BoxGeometry(
    cfg.postThickness,
    cfg.height,
    cfg.postThickness,
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(sx * halfW, cfg.height / 2, sz * halfD);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);
    }
  }

  // Side beams along Z
  const sideBeamGeo = new THREE.BoxGeometry(
    cfg.beamThickness,
    cfg.beamThickness,
    cfg.depth + 0.3,
  );
  for (const sx of [-1, 1]) {
    const beam = new THREE.Mesh(sideBeamGeo, woodMat);
    beam.position.set(sx * halfW, cfg.height, 0);
    beam.castShadow = true;
    group.add(beam);
  }

  // Overhead cross slats
  const slatGeo = new THREE.BoxGeometry(
    cfg.width + 0.3,
    cfg.beamThickness * 0.7,
    cfg.beamThickness * 0.7,
  );
  for (let i = 0; i < cfg.slatCount; i++) {
    const t = i / (cfg.slatCount - 1) - 0.5;
    const slat = new THREE.Mesh(slatGeo, woodMat);
    slat.position.set(0, cfg.height + cfg.beamThickness * 0.7, t * cfg.depth);
    slat.castShadow = true;
    group.add(slat);
  }

  // Vine foliage canopy on top
  const canopyGeo = new THREE.BoxGeometry(cfg.width + 0.2, 0.22, cfg.depth + 0.2);
  const canopy = new THREE.Mesh(canopyGeo, leafMat);
  canopy.position.set(0, cfg.height + 0.2, 0);
  canopy.castShadow = true;
  group.add(canopy);

  // Hanging grape clusters
  const grapeGeo = new THREE.ConeGeometry(cfg.grapeRadius, cfg.grapeRadius * 2.2, 6);
  const rand = seededRandom(303);
  for (let i = 0; i < cfg.grapeClusterCount; i++) {
    const cluster = new THREE.Mesh(grapeGeo, grapeMat);
    cluster.rotation.x = Math.PI;
    cluster.position.set(
      (rand() - 0.5) * (cfg.width - 0.6),
      cfg.height - cfg.grapeRadius * 1.1,
      (rand() - 0.5) * (cfg.depth - 0.6),
    );
    group.add(cluster);
  }

  return group;
}

export function createVegetablePatch(
  gardenPatchModel: THREE.Group | null = null,
): THREE.Group {
  const cfg = SURROUNDINGS.gardenPatch;
  if (gardenPatchModel) {
    const clone = cloneModelWithShadows(gardenPatchModel, true);
    clone.name = 'GardenPatchGLB';
    clone.position.set(cfg.x, 0, cfg.z);
    return clone;
  }

  const group = new THREE.Group();
  group.name = 'VegetablePatch';
  group.position.set(cfg.x, 0, cfg.z);

  // Dark soil bed
  const soilGeo = new THREE.BoxGeometry(cfg.width, cfg.height, cfg.depth);
  const soilMat = new THREE.MeshLambertMaterial({ color: COLORS.dirtWorn });
  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.position.y = cfg.height / 2;
  soil.receiveShadow = true;
  group.add(soil);

  // Pumpkins
  const pumpkinMat = new THREE.MeshLambertMaterial({ color: COLORS.pumpkinFruit });
  for (const p of cfg.pumpkins) {
    const geo = new THREE.SphereGeometry(p.radius, 8, 6);
    const mesh = new THREE.Mesh(geo, pumpkinMat);
    mesh.scale.set(1.15, 0.78, 1.15);
    mesh.position.set(p.dx, cfg.height + p.radius * 0.7, p.dz);
    mesh.castShadow = true;
    group.add(mesh);
  }

  // Tomato bushes with small red tomatoes
  const bushMat = new THREE.MeshLambertMaterial({ color: COLORS.foliageDark });
  const tomatoMat = new THREE.MeshLambertMaterial({ color: COLORS.tomatoFruit });
  const bushGeo = new THREE.DodecahedronGeometry(cfg.tomatoBushRadius, 0);
  const tomatoGeo = new THREE.SphereGeometry(cfg.tomatoFruitRadius, 6, 6);

  for (const t of cfg.tomatoes) {
    const bush = new THREE.Mesh(bushGeo, bushMat);
    bush.position.set(t.dx, cfg.height + cfg.tomatoBushRadius * 0.9, t.dz);
    bush.castShadow = true;
    group.add(bush);

    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2;
      const tomato = new THREE.Mesh(tomatoGeo, tomatoMat);
      tomato.position.set(
        t.dx + Math.cos(angle) * cfg.tomatoBushRadius * 0.8,
        cfg.height + cfg.tomatoBushRadius * (0.7 + k * 0.15),
        t.dz + Math.sin(angle) * cfg.tomatoBushRadius * 0.8,
      );
      group.add(tomato);
    }
  }

  return group;
}

export function createHouses(
  houseModel: THREE.Group | null = null,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'VillageHouses';

  const wallMat = new THREE.MeshLambertMaterial({ color: COLORS.houseWall });
  const roofMat = new THREE.MeshLambertMaterial({ color: COLORS.houseRoof });
  const windowMat = new THREE.MeshLambertMaterial({ color: COLORS.houseWindow });

  for (const h of SURROUNDINGS.houses) {
    if (houseModel) {
      const clone = cloneModelWithShadows(houseModel, true);
      clone.position.set(h.x, 0, h.z);
      clone.rotation.y = h.rotY;
      clone.scale.set(
        h.width / SURROUNDINGS.houseRefWidth,
        h.height / SURROUNDINGS.houseRefHeight,
        h.depth / SURROUNDINGS.houseRefDepth,
      );
      group.add(clone);
      continue;
    }

    const house = new THREE.Group();
    house.position.set(h.x, 0, h.z);
    house.rotation.y = h.rotY;

    // White plastered walls
    const wallGeo = new THREE.BoxGeometry(h.width, h.height, h.depth);
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = h.height / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    house.add(wall);

    // Red clay tile pyramid roof
    const roofRadius = Math.hypot(h.width, h.depth) * 0.56;
    const roofGeo = new THREE.ConeGeometry(roofRadius, h.roofHeight, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h.height + h.roofHeight / 2;
    roof.castShadow = true;
    house.add(roof);

    // Simple dark wooden windows facing the court (+Z)
    const winGeo = new THREE.BoxGeometry(0.75, 0.9, 0.08);
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(winGeo, windowMat);
      win.position.set(sx * h.width * 0.25, h.height * 0.56, h.depth / 2 + 0.02);
      house.add(win);
    }

    group.add(house);
  }

  return group;
}

export function createHills(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DistantHills';

  const nearMat = new THREE.MeshLambertMaterial({ color: COLORS.hillNear });
  const farMat = new THREE.MeshLambertMaterial({ color: COLORS.hillFar });
  const sphereGeo = new THREE.SphereGeometry(1, 14, 10);

  for (const hill of SURROUNDINGS.hills) {
    const mesh = new THREE.Mesh(sphereGeo, hill.near ? nearMat : farMat);
    mesh.scale.set(hill.radiusX, hill.radiusY, hill.radiusZ);
    mesh.position.set(hill.x, -hill.radiusY * 0.25, hill.z);
    group.add(mesh);
  }

  return group;
}

export function createYardProps(
  bucketModel: THREE.Group | null = null,
  shovelModel: THREE.Group | null = null,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'YardProps';

  if (bucketModel) {
    const b = SURROUNDINGS.props.bucket;
    const bucket = cloneModelWithShadows(bucketModel, false);
    bucket.position.set(b.x, 0, b.z);
    bucket.rotation.y = b.rotY;
    group.add(bucket);
  }

  if (shovelModel) {
    const s = SURROUNDINGS.props.shovel;
    const shovel = cloneModelWithShadows(shovelModel, false);
    shovel.position.set(s.x, 0, s.z);
    shovel.rotation.set(s.rotX, s.rotY, 0);
    group.add(shovel);
  }

  return group;
}

export function buildCourtScene(
  scene: THREE.Scene,
  isMobile = false,
  models?: LoadedModels,
): void {
  const reducedDecor = isMobile && MOBILE.reducedDecor;
  createLights(scene, isMobile);
  scene.add(createGroundAndCourt());
  scene.add(createNet());
  scene.add(createFence(reducedDecor, models?.fencePanel ?? null));
  scene.add(
    createTrees(
      reducedDecor,
      models?.treePlum ?? null,
      models?.treeApple ?? null,
    ),
  );
  if (!reducedDecor) {
    scene.add(createGrapeArbor(models?.grapeArbor ?? null));
    scene.add(createVegetablePatch(models?.gardenPatch ?? null));
    scene.add(
      createYardProps(models?.bucket ?? null, models?.shovel ?? null),
    );
  }
  scene.add(createHouses(models?.house ?? null));
  scene.add(createHills());
}
