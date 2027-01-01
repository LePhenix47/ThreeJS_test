import type { FallbackProps } from "react-error-boundary";

import "./SceneErrorFallback.scss";

/** Replaces the canvas once the scene throws, styled like Vite's error overlay. */
function SceneErrorFallback({ error }: FallbackProps) {
  // ? Anything can be thrown, not only Errors: `throw "oops"` still gets a message.
  const { name, message, stack = "" } =
    error instanceof Error ? error : new Error(String(error));

  // ? Chrome's stack starts with "Name: message", already shown as the heading.
  const frames: string = stack.replace(`${name}: ${message}\n`, "");

  return (
    <dialog className="scene-error-fallback" open>
      <div className="scene-error-fallback__window">
        <h2 className="scene-error-fallback__message">
          {name}: {message}
        </h2>
        <pre className="scene-error-fallback__stack">{frames}</pre>
        <p className="scene-error-fallback__tip">
          Fix the code, then reload the page.
        </p>
      </div>
    </dialog>
  );
}

export default SceneErrorFallback;
