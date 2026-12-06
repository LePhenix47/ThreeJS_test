import * as THREE from "three";
import Experience from "@modules/webgl/Experience/Experience";
import type { Destroyable, Updatable } from "@utils/types/lifecycle.type";
import type { LabelHandle } from "@components/Label/Label";
import { remap } from "@/utils/numbers/range";
import RaycasterManager from "./RaycasterManager";

type LabelEntry = {
  position: THREE.Vector3;
  handle: LabelHandle;
};

/** Projects registered static world positions to screen space every frame and drives each label's imperative handle directly, no React state involved. */
class LabelManager implements Updatable, Destroyable {
  private readonly experience: Experience;
  private readonly labels = new Map<string, LabelEntry>();

  // * Property to avoid recreating a new vec3 instance on each frame
  private readonly screenPosition = new THREE.Vector3();

  // ? Occlusion check only, never assigned onEnter/onLeave/onClick — reused across every
  // ? label each frame since each check is a fresh, self-contained ray cast
  private readonly raycasterManager = new RaycasterManager();

  private get camera() {
    return this.experience.camera;
  }

  private get sizes() {
    return this.experience.sizes;
  }

  private get resources() {
    return this.experience.resources;
  }

  private get world() {
    return this.experience.world;
  }

  constructor() {
    if (!Experience.instance) throw new Error("Experience instance not found");
    this.experience = Experience.instance;
  }

  public register = (
    id: string,
    position: THREE.Vector3,
    handle: LabelHandle,
  ): void => {
    this.labels.set(id, { position, handle });
  };

  public unregister = (id: string): void => {
    this.labels.delete(id);
  };

  public update(): void {
    // ? Skip entirely until resources finish loading, leaving every label in its default
    // ? hidden state instead of showing up over content that isn't actually ready yet
    if (
      !this.resources.allLoaded ||
      !this.world.loadingPlaneBackdrop.revealAnimationFinished
    )
      return;

    const { width, height } = this.sizes;

    for (const { position, handle } of this.labels.values()) {
      this.screenPosition.copy(position);
      this.screenPosition.project(this.camera.instance);

      const visible: boolean = this.isUnoccluded(position);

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

  /** Casts a ray from the camera through the label's own screen position and checks whether anything in the scene sits closer than the label itself. */
  private isUnoccluded(position: THREE.Vector3): boolean {
    this.raycasterManager.updatePointer(
      this.screenPosition.x,
      this.screenPosition.y,
    );

    // ? Only the helmet itself should ever occlude a label — scene.children also holds
    // ? helpers, the loading backdrop quad, and the name tag box, none of which are real
    // ? obstructions a label should hide behind.
    const occluders: THREE.Object3D[] = this.world.damagedHelmet
      ? [this.world.damagedHelmet.helmetModel]
      : [];

    const intersection = this.raycasterManager.checkIntersections(
      occluders,
      this.camera.instance,
      true,
    );
    if (!intersection) return true;

    /*
    ? If there's an intersection, we need to know if the label is in front of the 
    ? intersecting point or not
    */
    const distanceToLabelSquared: number =
      this.camera.instance.position.distanceToSquared(position);
    const distanceToIntersectionSquared: number = intersection.distance ** 2;

    return distanceToLabelSquared < distanceToIntersectionSquared;
  }

  public destroy(): void {
    this.labels.clear();
  }
}

export default LabelManager;
