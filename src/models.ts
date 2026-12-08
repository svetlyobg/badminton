import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface LoadedModels {
  shuttle: THREE.Group | null;
  racket: THREE.Group | null;
  vanko: THREE.Group | null;
  treePlum: THREE.Group | null;
  treeApple: THREE.Group | null;
  house: THREE.Group | null;
  fencePanel: THREE.Group | null;
  grapeArbor: THREE.Group | null;
  gardenPatch: THREE.Group | null;
  bucket: THREE.Group | null;
  shovel: THREE.Group | null;
}

function loadOptionalGltf(
  loader: GLTFLoader,
  relativePath: string,
): Promise<THREE.Group | null> {
  const url = `${import.meta.env.BASE_URL}${relativePath}`;
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
          }
        });
        resolve(root);
      },
      undefined,
      () => {
        // Gracefully fall back to procedural placeholders if a .glb fails to load
        resolve(null);
      },
    );
  });
}

export async function loadGameModels(): Promise<LoadedModels> {
  const loader = new GLTFLoader();
  const [
    shuttle,
    racket,
    vanko,
    treePlum,
    treeApple,
    house,
    fencePanel,
    grapeArbor,
    gardenPatch,
    bucket,
    shovel,
  ] = await Promise.all([
    loadOptionalGltf(loader, 'models/shuttle.glb'),
    loadOptionalGltf(loader, 'models/racket.glb'),
    loadOptionalGltf(loader, 'models/vanko.glb'),
    loadOptionalGltf(loader, 'models/tree_plum.glb'),
    loadOptionalGltf(loader, 'models/tree_apple.glb'),
    loadOptionalGltf(loader, 'models/house.glb'),
    loadOptionalGltf(loader, 'models/fence_panel.glb'),
    loadOptionalGltf(loader, 'models/grape_arbor.glb'),
    loadOptionalGltf(loader, 'models/garden_patch.glb'),
    loadOptionalGltf(loader, 'models/bucket.glb'),
    loadOptionalGltf(loader, 'models/shovel.glb'),
  ]);

  return {
    shuttle,
    racket,
    vanko,
    treePlum,
    treeApple,
    house,
    fencePanel,
    grapeArbor,
    gardenPatch,
    bucket,
    shovel,
  };
}
