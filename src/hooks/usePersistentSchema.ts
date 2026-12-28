import { useState } from "react";

import { useControls } from "leva";
import { WebStorage } from "@lephenix47/webstorage-utility";

// ? leva doesn't export its `Schema` type, `useControls`' first parameter is a schema, a function or a folder name.
type LevaSchema = Exclude<
  Parameters<typeof useControls>[0],
  string | ((...args: never[]) => unknown)
>;
type SavedValues = Record<string, unknown>;

/**
 * Makes a leva `useControls` schema persistent: inputs start from their saved values and save
 * every change under `storageKey`, in the session storage.
 * Only inputs written as objects with a `value` are persisted, inside `folder()`s too.
 *
 * @example
 * const schema = usePersistentSchema("lights-gui-state", { intensity: { value: 1, min: 0, max: 5 } });
 * const { intensity } = useControls("Lights", schema);
 */
export function usePersistentSchema<S extends LevaSchema>(storageKey: string, schema: S): S {
  // ? Built once: leva reads the initial values on mount only, later schemas are ignored anyway.
  const [persistentSchema] = useState<S>(() => withPersistence(storageKey, schema));

  return persistentSchema;
}

function hasValue(input: unknown): input is { value: unknown } {
  return typeof input === "object" && input !== null && "value" in input;
}

// ? What leva's `folder()` returns: the inputs it groups sit in `schema`.
function isFolder(input: unknown): input is { schema: Record<string, unknown> } {
  return typeof input === "object" && input !== null && "schema" in input && "settings" in input;
}

function withPersistence<S extends LevaSchema>(storageKey: string, schema: S): S {
  const savedValues: SavedValues = WebStorage.getKey<SavedValues>(storageKey, true) ?? {};

  return persistInputs(storageKey, schema, savedValues) as S;
}

/** Adds saving to every input of `schema`, folders included. leva names inputs uniquely across folders, so the saved values stay flat. */
function persistInputs(
  storageKey: string,
  schema: Record<string, unknown>,
  savedValues: SavedValues,
): Record<string, unknown> {
  const persistentSchema: Record<string, unknown> = { ...schema };

  for (const [name, input] of Object.entries(schema)) {
    if (isFolder(input)) {
      persistentSchema[name] = { ...input, schema: persistInputs(storageKey, input.schema, savedValues) };
      continue;
    }
    if (!hasValue(input)) continue;

    persistentSchema[name] = {
      ...input,
      value: savedValues[name] ?? input.value,
      // ? An `onChange` makes leva stop re-rendering on changes, `transient: false` keeps it.
      transient: false,
      onChange: (value: unknown) => {
        const currentValues: SavedValues = WebStorage.getKey<SavedValues>(storageKey, true) ?? {};
        WebStorage.setKey(storageKey, { ...currentValues, [name]: value }, true);
      },
    };
  }

  // ? Same keys and value types as `schema`, so leva infers the same types from it.
  return persistentSchema;
}
