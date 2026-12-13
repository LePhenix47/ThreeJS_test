import * as THREE from "three";

import BlenderOrbitControls from "@modules/webgl/Experience/three/BlenderOrbitControls";
import Experience, {
  Destroyable,
  Resizable,
  Updatable,
} from "@modules/webgl/Experience/Experience";

import { WebStorage } from "@lephenix47/webstorage-utility";
import Debounce from "@/utils/classes/debounce";

type CameraState = {
  position: THREE.Vector3Like;
  target: THREE.Vector3Like;
};

type CameraConstructor = Partial<{
  persistence: boolean;
}>;

class Camera implements Resizable, Updatable, Destroyable {
  public static readonly CONFIG = {
    CAMERA_STATE_KEY: "three-camera-state",
    fov: 75,
    near: 0.1,
    far: 100,
    position: {
      x: 1,
      y: 1,
      z: 1,
    },
  } as const;

  public instance: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  public controls: BlenderOrbitControls;
  private perspectiveCamera: THREE.PerspectiveCamera;
  private orthographicCamera: THREE.OrthographicCamera;
  private readonly experience: Experience | null;
  private cleanupPersistence: (() => void) | null = null;

  private readonly onToggleProjectionKey = (event: KeyboardEvent): void => {
    if (event.code !== "Numpad5") return;

    event.preventDefault();
    this.toggleProjection();
  };

  private get sizes() {
    return this.experience!.sizes;
  }

  private get canvas() {
    return this.experience!.canvas;
  }

  private get time() {
    return this.experience!.time;
  }

  constructor({ persistence }: CameraConstructor = {}) {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setPerspectiveCamera();
    this.setOrthographicCamera();
    this.instance = this.perspectiveCamera;
    this.setControls();
    this.setProjectionToggleBinding();

    if (persistence) {
      this.cleanupPersistence = this.setupCameraStatePersistence();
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
    const controls = new BlenderOrbitControls(this.instance, this.canvas);
    controls.enableDamping = false;

    this.controls = controls;
  }

  private setProjectionToggleBinding(): void {
    window.addEventListener("keydown", this.onToggleProjectionKey);
  }

  private static halfHeightForDistance(distance: number): number {
    const { fov } = Camera.CONFIG;

    return distance * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  }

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

  private toggleProjection(): void {
    const { instance, perspectiveCamera, orthographicCamera } = this;
    const next =
      instance === perspectiveCamera ? orthographicCamera : perspectiveCamera;

    next.position.copy(instance.position);
    next.quaternion.copy(instance.quaternion);

    if (next === orthographicCamera) {
      this.fitOrthographicFrustum();
    } else {
      perspectiveCamera.aspect = this.sizes.aspectRatio;
    }
    next.updateProjectionMatrix();

    this.instance = next;
    this.controls.object = next;
  }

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
    window.removeEventListener("keydown", this.onToggleProjectionKey);
    this.cleanupPersistence?.();
    this.controls.dispose();
  }

  public setupCameraStatePersistence(): () => void {
    const { CAMERA_STATE_KEY } = Camera.CONFIG;
    const savedCameraState = WebStorage.getKey<CameraState>(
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

        WebStorage.setKey(
          CAMERA_STATE_KEY,
          {
            position: { x: px, y: py, z: pz },
            target: { x: tx, y: ty, z: tz },
          },
          true,
        );
      }, 150);
    };

    this.controls.addEventListener("change", saveCameraState);

    return () => {
      debounce.cancel();
      this.controls.removeEventListener("change", saveCameraState);
    };
  }
}

export default Camera;
