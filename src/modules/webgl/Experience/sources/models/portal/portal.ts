import portalModel from "@assets/models/portal/Portal.glb?url";

import { Source } from "@modules/webgl/Experience/utils/Resources/types";

const portal = {
  name: "portal",
  type: "gltf",
  path: portalModel,
} as const satisfies Source;

export default portal;
