import * as THREE from "three";

import BlenderOrbitControls from "@modules/webgl/Experience/three/controls/BlenderOrbitControls";
import Experience, {
  Destroyable,
  Resizable,
  Updatable,
} from "@modules/webgl/Experience/Experience";

import { WebStorage } from "@lephenix47/webstorage-utility";
import Debounce from "@/utils/classes/debounce";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";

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
      x: 1,
      y: 1,
      z: 1,
    },
  } as const;

  private readonly experience: Experience | null;
  private readonly keyBindings: KeyBindings;

  public controls: BlenderOrbitControls;

  private perspectiveCamera: THREE.PerspectiveCamera;
  private orthographicCamera: THREE.OrthographicCamera;

  public instance: THREE.PerspectiveCamera | THREE.OrthographicCamera;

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

  private get isPerspective(): boolean {
    return this.instance === this.perspectiveCamera;
  }

  private static halfHeightForDistance(distance: number): number {
    const { fov } = Camera.CONFIG;

    const cameraForwardAxisCenter: number = THREE.MathUtils.degToRad(fov) / 2;

    return distance * Math.tan(cameraForwardAxisCenter);
  }

  constructor({ persistence }: CameraConstructor = {}) {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    const keyBindings = KeyBindings.instance;
    if (!keyBindings) throw new Error("KeyBindings instance not found");
    this.keyBindings = keyBindings;

    this.setPerspectiveCamera();
    this.setOrthographicCamera();

    this.instance = this.perspectiveCamera;
    this.setControls();

    this.keyBindings.on(InputAction.ToggleProjection, this.onToggleProjection);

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

  private setOrthographicCamera(): void {
    const { near, far, position } = Camera.CONFIG;
    const { aspectRatio } = this.sizes;

    const distance: number = this.perspectiveCamera.position.length();

    const halfHeight: number = Camera.halfHeightForDistance(distance);

    const halfWidth: number = halfHeight * aspectRatio;
    const orthographicCamera = new THREE.OrthographicCamera(
      -halfWidth,
      halfWidth,
      halfHeight,
      -halfHeight,
      near,
      far,
    );
    orthographicCamera.position.copy(position);

    this.orthographicCamera = orthographicCamera;
  }

  private setControls(): void {
    const controls = new BlenderOrbitControls(
      this.instance,
      this.canvas,
      this.setPerspective,
    );
    controls.enableDamping = false;

    this.controls = controls;
  }

  private readonly onToggleProjection = (): void => {
    this.setPerspective(!this.isPerspective);
  };

  /** Switches to the perspective (`true`) or orthographic (`false`) camera. */
  public readonly setPerspective = (isPerspective: boolean): void => {
    if (isPerspective === this.isPerspective) return;

    // ? With debug on, writing the GUI state keeps its checkbox in sync, and its `bind` callback
    // ? already calls `toggleProjection`, hence the early return.
    if (this.guiRegistry) {
      this.guiRegistry.state.isPerspective = isPerspective;
      return;
    }

    this.toggleProjection(isPerspective);
  };

  // ? An orthographic camera has no perspective falloff to derive a frustum from, so its
  // ? half-height is derived from the current distance-to-target and the perspective camera's
  // ? own fov instead, matching apparent scale at the moment of toggling (Blender's Numpad 5).
  private fitOrthographicFrustum(): void {
    const { aspectRatio } = this.sizes;
    const distance: number = this.controls.getDistance();
    const halfHeight: number = Camera.halfHeightForDistance(distance);
    const halfWidth: number = halfHeight * aspectRatio;

    this.orthographicCamera.left = -halfWidth;
    this.orthographicCamera.right = halfWidth;
    this.orthographicCamera.top = halfHeight;
    this.orthographicCamera.bottom = -halfHeight;
  }

  private toggleProjection = (isPerspective: boolean): void => {
    const next: THREE.OrthographicCamera | THREE.PerspectiveCamera =
      isPerspective ? this.perspectiveCamera : this.orthographicCamera;

    // * Copy the rotation
    next.position.copy(this.instance.position);
    next.quaternion.copy(this.instance.quaternion);

    if (next === this.orthographicCamera) {
      this.fitOrthographicFrustum();
    } else {
      this.perspectiveCamera.aspect = this.sizes.aspectRatio;
    }
    next.updateProjectionMatrix();

    this.instance = next;
    this.controls.object = next;
  };

  public resize(): void {
    const { aspectRatio } = this.sizes;

    if (this.instance === this.orthographicCamera) {
      const { top: halfHeight } = this.orthographicCamera;
      this.orthographicCamera.left = -halfHeight * aspectRatio;
      this.orthographicCamera.right = halfHeight * aspectRatio;
    } else {
      this.perspectiveCamera.aspect = aspectRatio;
    }

    this.instance.updateProjectionMatrix();
  }

  public update(): void {
    this.controls.update(this.time.deltaSeconds);
  }

  public destroy(): void {
    this.keyBindings.off(InputAction.ToggleProjection);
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
      this.instance.position.set(position.x, position.y, position.z);
      if (target) {
        this.controls.target.set(target.x, target.y, target.z);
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
    const { guiKey, position } = Camera.CONFIG;
    const registry = new GUIStateRegistry<CameraGuiState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );

    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const cameraFolder = gui.addFolder("Camera");

    // ? Since the
    const isPerspectiveController = cameraFolder
      .add(state, "isPerspective")
      .name("Is perspective");

    registry.bind("isPerspective", (v) => {
      this.toggleProjection(v);
      isPerspectiveController.updateDisplay();
    });

    cameraFolder
      .add(
        {
          resetPivot: () => {
            this.controls.target.set(0, 0, 0);
            this.controls.update();

            this.instance.position.copy(position);
          },
        },
        "resetPivot",
      )
      .name("Reset Camera");
  }
}

export default Camera;
