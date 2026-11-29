import { CSS3DRenderer } from "three/examples/jsm/Addons.js";
import Experience, {
  Destroyable,
  Resizable,
  Updatable,
} from "@modules/webgl/Experience/Experience";

/** Renders CSS3DObjects (HTML elements synced to a 3D transform) layered over the WebGL canvas. */
class CSSRenderer implements Resizable, Updatable, Destroyable {
  public instance: CSS3DRenderer;
  private readonly experience: Experience;

  private get sizes() {
    return this.experience.sizes;
  }

  private get scene() {
    return this.experience.scene;
  }

  private get camera() {
    return this.experience.camera;
  }

  private get canvas() {
    return this.experience.canvas;
  }

  constructor() {
    if (!Experience.instance) throw new Error("Experience instance not found");
    this.experience = Experience.instance;

    this.setRenderer();
    console.log("CSSRenderer instantiated");
  }

  private setRenderer(): void {
    const renderer = new CSS3DRenderer();

    const { style } = renderer.domElement;
    style.position = "absolute";
    style.top = "0";
    style.left = "0";
    // ? Lets clicks/orbit-drag pass through to the canvas underneath. CSS3DObject sets
    // ? pointerEvents: "auto" on its own element, so individual labels stay clickable.
    style.pointerEvents = "none";

    const { width, height } = this.sizes;
    renderer.setSize(width, height);

    const parent: HTMLElement | null = this.canvas.parentElement;
    if (!parent) throw new Error("Canvas has no parent element");
    parent.appendChild(renderer.domElement);

    this.instance = renderer;
  }

  public resize(): void {
    const { width, height } = this.sizes;
    this.instance.setSize(width, height);
  }

  public update(): void {
    this.instance.render(this.scene, this.camera.instance);
  }

  public destroy(): void {
    this.instance.domElement.remove();
  }
}

export default CSSRenderer;
