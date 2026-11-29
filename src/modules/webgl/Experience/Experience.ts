import World from "@modules/webgl/World/World";
import Camera from "./three/Camera";
import Renderer from "./three/Renderer";
import CSSRenderer from "./three/CSSRenderer";
import Sizes from "./utils/Sizes";
import Time from "./utils/Time";
import GlobalUniforms from "./utils/GlobalUniforms";
import LabelManager from "./utils/LabelManager";

import GUI from "lil-gui";
import * as THREE from "three";
import Resources from "./utils/Resources/Resources";
import { Source } from "./utils/Resources/types";
import Debug from "./utils/Debug/Debug";
import { InputCanvas, resolveCanvas } from "@utils/dom/canvas";
import type {
  Resizable,
  Updatable,
  Destroyable,
} from "@utils/types/lifecycle.type";

type ExperienceConstructor = {
  canvas: InputCanvas;
  debugMode?: boolean;
  loadingManager: THREE.LoadingManager;
  sources?: Source[];
};

// ? Defined in utils so that modules outside of webgl/ can use them, re-exported to keep the existing imports working
export type { Resizable, Updatable, Destroyable };

class Experience implements Resizable, Updatable, Destroyable {
  public static CONFIG = {
    debugKeyName: "DEBUG_EXPERIENCE",
  } as const;
  public static instance: Experience | null = null;

  public canvas: HTMLCanvasElement;
  public debug: Debug;

  public sizes: Sizes;
  public time: Time;
  public resources: Resources;

  public globalUniforms: GlobalUniforms;
  public scene: THREE.Scene<THREE.Object3DEventMap>;
  public camera: Camera;

  public renderer: Renderer;
  public css3dRenderer: CSSRenderer;

  public world: World;

  public labelManager: LabelManager;

  constructor({
    canvas,
    debugMode = false,
    loadingManager,
    sources = [],
  }: ExperienceConstructor) {
    if (Experience.instance) {
      console.warn(
        "Experience instance already exists, returning existing instance",
      );
      return Experience.instance;
    }
    Experience.instance = this;

    console.log("Let us commence fourth");
    this.canvas = resolveCanvas(canvas);
    this.setDebugMode(debugMode);

    // *  ⚠ ORDER MATTERS, CALLS MUST BE MADE IN THE CORRECT ORDER

    // * Sizes
    const parent: HTMLElement | null = this.canvas.parentElement;
    if (!parent) throw new Error("Canvas has no parent element");
    this.sizes = new Sizes(parent.clientWidth, parent.clientHeight);
    this.sizes.beginObserve(parent);
    this.sizes.on("resize", this.resize);

    // * Time
    this.time = new Time();
    this.time.on("tick", this.update);

    // * Resources (texture loading)
    this.resources = new Resources(sources, { loadingManager });
    this.resources.on("textures-loaded", () =>
      console.log("ALL TEXTURES LOADED !!!", this.resources.items),
    );

    // * THREE stuff
    // ? Global uniforms
    this.globalUniforms = new GlobalUniforms();

    // ? Scene
    this.scene = new THREE.Scene();

    // ? Camera
    this.camera = new Camera({ persistence: true });

    // ? Render
    this.renderer = new Renderer();
    this.css3dRenderer = new CSSRenderer();

    // ? World
    this.world = new World();

    // ? Label manager (HTML labels tracking Object3D positions)
    this.labelManager = new LabelManager();
  }

  public resize = (): void => {
    console.log("RESIZING");

    // * In order to avoid race conditions OR order of operations issues
    this.camera.resize();
    this.renderer.resize();
    this.css3dRenderer.resize();
    this.globalUniforms.resize();
  };

  public update = (): void => {
    try {
      // console.log("TICKING");
      this.globalUniforms.update();

      this.camera.update();
      this.renderer.update();
      this.css3dRenderer.update();
      this.world.update();

      // ? Must run after renderer.update(): that render() call is what refreshes
      // ? camera.matrixWorldInverse for this frame, which label projection reads
      this.labelManager.update();
    } catch (error) {
      console.error(error);
      console.error("Tick has been stopped due to an error");
      this.time.off("tick", this.update);
    }
  };

  public setDebugMode(debugMode: boolean): this {
    const { debugKeyName } = Experience.CONFIG;

    if (!debugMode) {
      console.log("Debug mode disabled");
      Reflect.deleteProperty(window, debugKeyName);
      return this;
    }

    console.log("Debug mode enabled");
    Reflect.set(window, debugKeyName, this);
    this.debug = new Debug({ title: "Experience debug", isActive: true });

    return this;
  }

  public destroy(): void {
    this.sizes.destroy();
    this.time.destroy();
    this.camera.destroy();
    this.renderer.destroy();
    this.css3dRenderer.destroy();
    this.world.destroy();
    this.labelManager.destroy();

    /**
     *
     * Read @link {https://threejs.org/docs/#manual/en/introduction/How-to-dispose-of-objects}
     */
    this.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      child.geometry.dispose();

      for (const key in child.material) {
        const value = child.material[key];
        if (!value || typeof value.dispose !== "function") continue;

        value.dispose();
      }
    });

    if (this.debug?.isActive) {
      this.debug.destroy();
    }

    Experience.instance = null;
  }
}

export default Experience;
