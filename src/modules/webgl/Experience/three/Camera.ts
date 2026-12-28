import * as THREE from "three";

import { BlenderControls } from "three-blender-controls";
import Experience, {
  Destroyable,
  Resizable,
  Updatable,
} from "@modules/webgl/Experience/Experience";

import { WebStorage } from "@lephenix47/webstorage-utility";
import Debounce from "@/utils/classes/debounce";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";

type CameraDebounceSaveState = {
  position: THREE.Vector3Like;
  target: THREE.Vector3Like;
};

type CameraGuiState = {
  isPerspective: boolean;
};

type CameraConstructor = Partial<{
  persistence: boolean;
}>;

class Camera implements Resizable, Updatable, Destroyable {
  public static readonly CONFIG = {
    debounce: {
      CAMERA_STATE_KEY: "three-camera-state",
      saveDelay: 150,
    },
    guiKey: "camera-gui-state",
    fov: 75,
    near: 0.1,
    far: 100,
    position: {
      x: -12,
      y: 13,
      z: -14,
    },
    target: { x: 0, y: 4.3, z: 0 },
    // ? Orbit distance to the target. The max stays under `far`, or zooming out would clip the scene.
    distance: { min: 2, max: 25 },
  } as const;

  private readonly experience: Experience | null;

  public controls: BlenderControls;

  private perspectiveCamera: THREE.PerspectiveCamera;

  private cleanupPersistence: (() => void) | null = null;

  private readonly DEBUG_DEFAULTS: CameraGuiState = {
    isPerspective: true,
  } as const;
  private guiRegistry: GUIStateRegistry<CameraGuiState> | null = null;

  private get sizes() {
    return this.experience!.sizes;
  }

  private get canvas() {
    return this.experience!.canvas;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private get time() {
    return this.experience!.time;
  }

  /** The active camera. The controls swap it on Numpad 5 / Auto Perspective, so always read it from there. */
  public get instance(): THREE.PerspectiveCamera | THREE.OrthographicCamera {
    // ? OrbitControls types its camera as any `Camera`, the lib only ever puts one of these two in it.
    return this.controls.camera as
      THREE.PerspectiveCamera | THREE.OrthographicCamera;
  }

  constructor({ persistence }: CameraConstructor = {}) {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setPerspectiveCamera();
    this.setControls();

    if (persistence) {
      this.cleanupPersistence = this.setupCameraStatePersistence();
    }

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log(`Camera instantiated ${persistence ? "with persistence" : ""}`);
  }

  private setPerspectiveCamera(): void {
    const { fov, near, far, position } = Camera.CONFIG;
    const { aspectRatio } = this.sizes;

    const perspectiveCamera = new THREE.PerspectiveCamera(
      fov,
      aspectRatio,
      near,
      far,
    );
    // * We must set the position in order to use OrbitControls otherwise controls won't work (pos ≠ 0, 0, 0)
    perspectiveCamera.position.copy(position);

    this.perspectiveCamera = perspectiveCamera;
  }

  // ? The lib creates the orthographic counterpart and does the swap (Numpad 5, Auto Perspective).
  private setControls(): void {
    const { min, max } = Camera.CONFIG.distance;

    const controls = new BlenderControls(this.perspectiveCamera, this.canvas);
    controls.enableDamping = false;
    controls.minDistance = min;
    controls.maxDistance = max;

    this.controls = controls;
  }

  // ? Only the perspective camera: the lib matches the ortho camera's width to its aspect every frame.
  public resize(): void {
    this.perspectiveCamera.aspect = this.sizes.aspectRatio;
    this.perspectiveCamera.updateProjectionMatrix();
  }

  public update(): void {
    this.controls.update(this.time.deltaSeconds);
  }

  public destroy(): void {
    this.cleanupPersistence?.();
    this.controls.dispose();
  }

  public setupCameraStatePersistence(): () => void {
    const { CAMERA_STATE_KEY, saveDelay } = Camera.CONFIG.debounce;
    const savedCameraState = WebStorage.getKey<CameraDebounceSaveState>(
      CAMERA_STATE_KEY,
      true,
    );

    if (savedCameraState) {
      const { position, target } = savedCameraState;
      this.instance.position.copy(position);
      if (target) {
        this.controls.target.copy(target);
      }
      this.controls.update();
    }

    const debounce = new Debounce();

    const saveCameraState = () => {
      debounce.call(() => {
        const { x: px, y: py, z: pz } = this.instance.position;
        const { x: tx, y: ty, z: tz } = this.controls.target;

        const data: CameraDebounceSaveState = {
          position: { x: px, y: py, z: pz },
          target: { x: tx, y: ty, z: tz },
        };

        WebStorage.setKey(CAMERA_STATE_KEY, data, true);
      }, saveDelay);
    };

    this.controls.addEventListener("change", saveCameraState);

    return () => {
      debounce.cancel();
      this.controls.removeEventListener("change", saveCameraState);
    };
  }

  private addDebugFolders(): void {
    const { guiKey, position, target } = Camera.CONFIG;
    const registry = new GUIStateRegistry<CameraGuiState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );

    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const cameraFolder = gui.addFolder("Camera");

    const isPerspectiveController = cameraFolder
      .add(state, "isPerspective")
      .name("Is perspective");

    registry.bind("isPerspective", (isPerspective) => {
      this.controls.setPerspective(isPerspective);
      isPerspectiveController.updateDisplay();
    });

    // ? Numpad 5 and Auto Perspective switch without the checkbox, this keeps it (and its saved value) in sync.
    // ? Writing the state re-runs the bind above, where `setPerspective` sees no change and does nothing.
    this.controls.addEventListener("projectionchange", ({ isPerspective }) => {
      state.isPerspective = isPerspective;
    });

    cameraFolder
      .add(
        {
          resetPivot: () => {
            const { controls, instance } = this;

            controls.target.copy(target);

            instance.position.copy(position);
            // ? Orbiting turns `up` with the camera (upside-down views), left as is the reset view comes out rolled.
            instance.up.copy(controls.worldUp);
            controls.update();
          },
        },
        "resetPivot",
      )
      .name("Reset Camera");
  }
}

export default Camera;
