import type { VirtualCursorHandle } from "../types";
import { htmlToElement } from "../utils";
import { CURSOR_IMAGES, detectPlatform } from "./cursor-images";

/**
 * Built-in virtual cursor: one fixed `<img>` on `document.body`, styled by `blender-controls.css`.
 * Shows the OS-looking cursor by default, or the image at `src`.
 */
class DomVirtualCursor implements VirtualCursorHandle {
  private readonly element: HTMLImageElement;

  constructor(src?: string) {
    const { src: platformSrc, modifier } = CURSOR_IMAGES[detectPlatform()];
    // ? A custom image keeps its natural size, the built-in ones get their platform sizing.
    const modifierClass: string = src ? "" : `bc-cursor--${modifier}`;

    this.element = htmlToElement<HTMLImageElement>(
      /* html */ `<img class="bc-cursor ${modifierClass}" alt="" hidden>`,
    );
    // ? Set as a property, not in the template, so a custom URL is never parsed as HTML.
    this.element.src = src ?? platformSrc;

    document.body.append(this.element);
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
