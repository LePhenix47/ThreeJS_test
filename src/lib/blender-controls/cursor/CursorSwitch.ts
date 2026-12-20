import type { VirtualCursorHandle } from "../types";
import type { CursorImageSource } from "./cursor-images";
import DomVirtualCursor from "./DomVirtualCursor";

/** `true` for the OS-looking cursor, `{ src }` for a custom image, `false` for no built-in cursor. */
export type VirtualCursorOption = boolean | { src: CursorImageSource };

/**
 * Routes the drag's cursor calls to one cursor: an attached one (e.g. a React component) if any, else the
 * built-in one, created on first use. With the built-in disabled and nothing attached, calls do nothing.
 */
class CursorSwitch {
  private attachedHandle: VirtualCursorHandle | null = null;
  private builtIn: DomVirtualCursor | null = null;
  private readonly isBuiltInEnabled: boolean;
  // ? Kept so the built-in, created lazily, starts with the latest image.
  private builtInImage: CursorImageSource | undefined;

  constructor(option: VirtualCursorOption) {
    this.isBuiltInEnabled = option !== false;
    this.builtInImage = typeof option === "object" ? option.src : undefined;
  }

  /** Uses `handle` instead of the built-in cursor from now on. */
  public attach(handle: VirtualCursorHandle): void {
    this.builtIn?.destroy();
    this.builtIn = null;
    this.attachedHandle = handle;
  }

  /** Swaps the built-in cursor's image, `undefined` goes back to the OS-looking one. */
  public setBuiltInImage(image?: CursorImageSource): void {
    this.builtInImage = image;
    this.builtIn?.setImage(image);
  }

  public show(x: number, y: number): void {
    this.getTarget()?.show(x, y);
  }

  public hide(): void {
    (this.attachedHandle ?? this.builtIn)?.hide();
  }

  public setPosition(x: number, y: number): void {
    this.getTarget()?.setPosition(x, y);
  }

  public destroy(): void {
    this.builtIn?.destroy();
    this.builtIn = null;
    this.attachedHandle = null;
  }

  private getTarget(): VirtualCursorHandle | null {
    if (this.attachedHandle) return this.attachedHandle;
    if (!this.isBuiltInEnabled) return null;

    this.builtIn ??= new DomVirtualCursor(this.builtInImage);
    return this.builtIn;
  }
}

export default CursorSwitch;
