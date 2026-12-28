import GUI from "lil-gui";
import { WebStorage } from "@lephenix47/webstorage-utility";

/** lil-gui's options object (`{ parent, title, width, ... }`), the 1st and only parameter of the `GUI` constructor. */
type GUIOptions = ConstructorParameters<typeof GUI>[0];

/** lil-gui `GUI` that remembers which folders are open or closed across reloads, in sessionStorage. */
class PersistentGUI extends GUI {
  private static readonly STORAGE_KEY = "lil-gui-closed-folders";

  /** Folder title path (e.g. `"Debug/World/Axes"`) → whether that folder was closed. */
  private static readonly closedByPath: Record<string, unknown> =
    WebStorage.getKey<Record<string, unknown>>(PersistentGUI.STORAGE_KEY, true) || {};

  constructor(options?: GUIOptions) {
    super(options);

    this.restoreOpenState();

    // ? Only the root listens: lil-gui bubbles every descendant folder's open/close up to it
    if (this.parent) return;
    this.onOpenClose(PersistentGUI.saveOpenState);
  }

  public addFolder(title: string): PersistentGUI {
    // ? Same as lil-gui's own addFolder, but nested folders must be PersistentGUI too to restore their state
    return new PersistentGUI({ parent: this, title });
  }

  /** Opens or closes this folder the way it was saved, if it was saved. */
  private restoreOpenState(): void {
    const { closedByPath, getPath } = PersistentGUI;

    const path: string = getPath(this);
    const isClosed: unknown = closedByPath[path];
    if (typeof isClosed !== "boolean") return;

    this.open(!isClosed);
  }

  /** Saves the open/closed state of `changedGUI`. */
  private static saveOpenState(changedGUI: GUI): void {
    const { closedByPath, STORAGE_KEY, getPath } = PersistentGUI;

    const path: string = getPath(changedGUI);
    closedByPath[path] = changedGUI._closed;
    WebStorage.setKey(STORAGE_KEY, closedByPath, true);
  }

  /** Joins the titles from the root down to `gui`, e.g. `"Debug/World/Axes"`. */
  private static getPath(gui: GUI): string {
    const titles: string[] = [];

    for (let current: GUI | undefined = gui; current; current = current.parent) {
      titles.unshift(current._title);
    }

    return titles.join("/");
  }
}

export default PersistentGUI;
