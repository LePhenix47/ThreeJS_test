import { useEffect } from "react";

import { useThree } from "@react-three/fiber";
import { useControls } from "leva";

import { usePersistentSchema } from "@/hooks/usePersistentSchema";

const GUI_STORAGE_KEY = "environment-gui-state";

/*
  ? The vanilla template's `Environment` panel. Not named `Environment`: drei's <Environment> is
  ? the env map component, it belongs in here once the scene gets one.
*/
function SceneEnvironment() {
  const gl = useThree(({ gl }) => gl);

  const guiSchema = usePersistentSchema(GUI_STORAGE_KEY, {
    environmentColor: { value: "#160920", label: "Renderer clear color" },
  });

  const { environmentColor } = useControls("Environment", guiSchema);

  useEffect(() => {
    gl.setClearColor(environmentColor);
  }, [gl, environmentColor]);

  return null;
}

export default SceneEnvironment;
