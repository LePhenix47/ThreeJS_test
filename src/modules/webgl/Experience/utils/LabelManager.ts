import * as THREE from "three";
import Experience from "@modules/webgl/Experience/Experience";
import type { Destroyable, Updatable } from "@utils/types/lifecycle.type";
import type { LabelHandle } from "@components/Label/Label";
import { remap } from "@/utils/numbers/range";

type LabelEntry = {
  object3D: THREE.Object3D;
  handle: LabelHandle;
};

/** Projects registered Object3D world positions to screen space every frame and drives each label's imperative handle directly, no React state involved. */
class LabelManager implements Updatable, Destroyable {
  private readonly experience: Experience;
  private readonly labels = new Map<string, LabelEntry>();

  // * Property to avoid recreating a new vec3 instance on each frame
  private readonly screenPosition = new THREE.Vector3();

  private get camera() {
    return this.experience.camera.instance;
  }

  private get sizes() {
    return this.experience.sizes;
  }

  constructor() {
    if (!Experience.instance) throw new Error("Experience instance not found");
    this.experience = Experience.instance;
  }

  public register = (
    id: string,
    object3D: THREE.Object3D,
    handle: LabelHandle,
  ): void => {
    this.labels.set(id, { object3D, handle });
  };

  public unregister = (id: string): void => {
    this.labels.delete(id);
  };

  public update(): void {
    const { width, height } = this.sizes;

    for (const { object3D, handle } of this.labels.values()) {
      this.screenPosition.setFromMatrixPosition(object3D.matrixWorld);
      this.screenPosition.project(this.camera);

      // ? z > 1 means the point sits behind the near plane, not actually visible
      const visible: boolean = this.screenPosition.z < 1;

      // * Clip position
      const x: number = remap({
        value: this.screenPosition.x,
        input: [-1, 1],
        output: [0, width],
      });
      const y: number = remap({
        value: this.screenPosition.y,
        // ? Reversed input: NDC +1 is top, screen +y is down
        input: [1, -1],
        output: [0, height],
      });

      handle.setScreenPosition(x, y, visible);
    }
  }

  public destroy(): void {
    this.labels.clear();
  }
}

export default LabelManager;
