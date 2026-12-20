import * as THREE from "three";

type ProjectionCamera = THREE.PerspectiveCamera | THREE.OrthographicCamera;

/** Cameras the app brings itself. The missing one is created with the main camera's near/far. */
export type ProjectionCameras = Partial<{
  perspectiveCamera: THREE.PerspectiveCamera;
  orthographicCamera: THREE.OrthographicCamera;
}>;

/**
 * Blender's Numpad 5 without any work on the app's side: keeps a perspective and an orthographic
 * camera, and swaps between them so the view looks the same size at the moment of switching.
 * Created by `BlenderControls` when `manageProjection` is on.
 */
class ProjectionSwitcher {
  public static readonly CONFIG = {
    // ? Only used when the app starts with an orthographic camera and no fov exists yet. three's default.
    fallbackFov: 50,
  } as const;

  public readonly perspective: THREE.PerspectiveCamera;
  public readonly orthographic: THREE.OrthographicCamera;

  /**
   * `camera` is the one the app starts with. Its counterpart is the one passed in if any, else it
   * gets created here with the same near/far.
   */
  constructor(
    camera: ProjectionCamera,
    { perspectiveCamera, orthographicCamera }: ProjectionCameras = {},
  ) {
    const { near, far } = camera;

    if (camera instanceof THREE.PerspectiveCamera) {
      this.perspective = camera;
      this.orthographic =
        orthographicCamera ?? new THREE.OrthographicCamera(-1, 1, 1, -1, near, far);
      return;
    }

    const { left, right, top, bottom } = camera;
    const aspect: number = (right - left) / (top - bottom);
    const { fallbackFov } = ProjectionSwitcher.CONFIG;

    this.orthographic = camera;
    this.perspective =
      perspectiveCamera ?? new THREE.PerspectiveCamera(fallbackFov, aspect, near, far);
  }

  /**
   * Returns the camera for `isPerspective`, placed where `current` is. An ortho camera gets the
   * frustum the perspective one shows at `distance`, so nothing jumps in size.
   */
  public switchTo(
    isPerspective: boolean,
    current: THREE.Camera,
    distance: number,
  ): ProjectionCamera {
    const next: ProjectionCamera = isPerspective ? this.perspective : this.orthographic;

    next.position.copy(current.position);
    next.quaternion.copy(current.quaternion);

    if (next instanceof THREE.OrthographicCamera) this.fitOrthographic(distance);
    next.updateProjectionMatrix();

    return next;
  }

  /**
   * Keeps the ortho camera's width in step with the perspective camera's aspect, which the app's
   * usual resize code (`camera.aspect = ...`) already updates. Call it every frame.
   */
  public syncAspect(): void {
    const { orthographic } = this;
    const { aspect } = this.perspective;
    const { top: halfHeight } = orthographic;

    const halfWidth: number = halfHeight * aspect;
    if (orthographic.right === halfWidth) return;

    orthographic.left = -halfWidth;
    orthographic.right = halfWidth;
    orthographic.updateProjectionMatrix();
  }

  /** Half the height the perspective camera sees at `distance`: `distance × tan(fov / 2)`. */
  private fitOrthographic(distance: number): void {
    const { orthographic } = this;
    const { fov, aspect } = this.perspective;

    const halfHeight: number = distance * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const halfWidth: number = halfHeight * aspect;

    orthographic.left = -halfWidth;
    orthographic.right = halfWidth;
    orthographic.top = halfHeight;
    orthographic.bottom = -halfHeight;
    // ? A zoom left from an earlier ortho session would shrink the fitted frustum.
    orthographic.zoom = 1;
  }
}

export default ProjectionSwitcher;
