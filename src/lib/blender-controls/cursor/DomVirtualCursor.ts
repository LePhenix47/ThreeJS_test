import type { VirtualCursorHandle } from "../types";
import { htmlToElement } from "../utils";
import { resolveCursorImage } from "./cursor-images";
import type { CursorImageSource } from "./cursor-images";

/**
 * Built-in virtual cursor: one fixed `<img>` on `document.body`, styled by `blender-controls.css`.
 * Shows the OS-looking cursor by default, or a custom image, see `setImage`.
 */
class DomVirtualCursor implements VirtualCursorHandle {
  private readonly element: HTMLImageElement;

  constructor(image?: CursorImageSource) {
    this.element = htmlToElement<HTMLImageElement>(
      /* html */ `<img class="bc-cursor" alt="" hidden>`,
    );
    this.setImage(image);

    document.body.append(this.element);
  }

  /** Swaps the image, `undefined` goes back to the OS-looking one. */
  public setImage(image?: CursorImageSource): void {
    const { src, modifier } = resolveCursorImage(image);
    const { element } = this;

    // ? Set as a property, not in the template, so a custom URL is never parsed as HTML.
    element.src = src;
    // ? Built-in images get their platform sizing, custom ones keep their natural size.
    element.className = modifier ? `bc-cursor bc-cursor--${modifier}` : "bc-cursor";
  }

  public show(x: number, y: number): void {
    this.element.hidden = false;
    this.setPosition(x, y);
  }

  public hide(): void {
    this.element.hidden = true;
  }

  public setPosition(x: number, y: number): void {
    const { style } = this.element;
    style.setProperty("--bc-cursor-x", `${x}px`);
    style.setProperty("--bc-cursor-y", `${y}px`);
  }

  public destroy(): void {
    this.element.remove();
  }
}

export default DomVirtualCursor;
