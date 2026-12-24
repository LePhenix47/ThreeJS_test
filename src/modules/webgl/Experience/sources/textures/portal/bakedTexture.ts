import { Source } from "@modules/webgl/Experience/utils/Resources/types";

import baked from "@assets/textures/portal/baked.jpg";

const bakedTexture = {
  name: "bakedTexture",
  type: "shaderTexture",
  paths: {
    baked,
  },
} as const satisfies Source;

export default bakedTexture;
