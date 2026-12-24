import portal from "./portal/portal";

const models = [
  //
  portal,
] as const;
export type ModelNames = (typeof models)[number]["name"];

export default models;
