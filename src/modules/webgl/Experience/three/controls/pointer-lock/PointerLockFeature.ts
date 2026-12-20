import type { Destroyable } from "@/utils/types/lifecycle.type";

/**
 * Pointer lock base for `MiddleDragNavigator` and `WalkController`: calls `onPointerLockAcquired`
 * and `onPointerLockReleased` when the lock changes.
 *
 * Every subclass hears every lock change, including the ones another subclass asked for, so each
 * hook must check that the lock was its own request.
 */
abstract class PointerLockFeature implements Destroyable {
  private readonly lifetimeAbortController = new AbortController();

  protected abstract get domElement(): HTMLElement | SVGElement | null;

  protected abstract onPointerLockAcquired(): void;
  protected abstract onPointerLockReleased(): void;

  protected get lifetimeSignal(): AbortSignal {
    return this.lifetimeAbortController.signal;
  }

  private readonly onPointerLockChange = (): void => {
    const isLocked: boolean = document.pointerLockElement === this.domElement;

    if (isLocked) {
      this.onPointerLockAcquired();
      return;
    }

    this.onPointerLockReleased();
  };

  constructor() {
    document.addEventListener("pointerlockchange", this.onPointerLockChange, {
      signal: this.lifetimeSignal,
    });
  }

  /** Asks for pointer lock on `domElement`, `onDenied` runs if the browser refuses. */
  protected requestLock(onDenied: () => void): void {
    this.domElement?.requestPointerLock()?.catch(() => {
      console.warn(
        `${this.constructor.name}: pointer lock request was denied.`,
      );
      onDenied();
    });
  }

  public destroy(): void {
    this.lifetimeAbortController.abort();
  }
}

export default PointerLockFeature;
