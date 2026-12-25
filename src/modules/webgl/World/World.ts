import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import Helpers from "./Helpers";

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  private readonly experience: Experience | null;

  public environment?: Environment;
  // ? Blender's grid and axes, with their debug GUI.
  public helpers: Helpers;

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.environment = new Environment();
    this.helpers = new Helpers();

    console.log("World");
  }

  // ? Nothing to do per frame yet.
  public update(): void {}

  public destroy(): void {
    this.environment?.destroy();

    this.helpers.destroy();
  }
}

export default World;
