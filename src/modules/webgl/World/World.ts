import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import Helpers from "./Helpers";
import Portal from "./Portal";
import Fireflies from "./Fireflies";

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  private readonly experience: Experience | null;

  public environment: Environment;
  public fireflies?: Fireflies;
  // ? Blender's grid and axes, with their debug GUI.
  public helpers: Helpers;
  public portal?: Portal;

  private get resources() {
    return this.experience!.resources;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.environment = new Environment();
    this.helpers = new Helpers();

    this.resources.on("textures-loaded", () => {
      this.portal = new Portal();

      const bounds = this.portal.getBoundingBox();
      this.fireflies = new Fireflies({ bounds });
    });

    console.log("World");
  }

  public update(): void {
    this.portal?.update();
    this.fireflies?.update();
  }

  public destroy(): void {
    this.environment.destroy();

    this.helpers.destroy();
    this.fireflies?.destroy();

    this.portal?.destroy();
  }
}

export default World;
