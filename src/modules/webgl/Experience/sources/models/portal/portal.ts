import { Source } from "@modules/webgl/Experience/utils/Resources/types";

import portalModel from "@assets/models/portal/Portal-Merged.glb?url";

const portal = {
  name: "portal",
  type: "gltf",
  path: portalModel,
} as const satisfies Source;

export default portal;
