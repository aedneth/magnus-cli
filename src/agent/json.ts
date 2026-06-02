import { z } from 'zod';

/** Bumped only on breaking changes to the envelope shape. */
export const JSON_SCHEMA_VERSION = 1;

export const errorObjectSchema = z.object({
  code: z.string(),
  message: z.string(),
  hint: z.string().optional(),
});
export type ErrorObject = z.infer<typeof errorObjectSchema>;

/** The stable machine-readable envelope every command emits with `--json`. */
export const envelopeSchema = z.object({
  schemaVersion: z.literal(JSON_SCHEMA_VERSION),
  command: z.string(),
  ok: z.boolean(),
  data: z.unknown().nullable(),
  error: errorObjectSchema.nullable(),
  meta: z.object({
    magnusVersion: z.string(),
    durationMs: z.number().nonnegative(),
  }),
});
export type Envelope<T = unknown> = {
  schemaVersion: typeof JSON_SCHEMA_VERSION;
  command: string;
  ok: boolean;
  data: T | null;
  error: ErrorObject | null;
  meta: { magnusVersion: string; durationMs: number };
};

export function makeEnvelope<T>(args: {
  command: string;
  ok: boolean;
  data: T | null;
  error: ErrorObject | null;
  magnusVersion: string;
  durationMs: number;
}): Envelope<T> {
  return {
    schemaVersion: JSON_SCHEMA_VERSION,
    command: args.command,
    ok: args.ok,
    data: args.data,
    error: args.error,
    meta: { magnusVersion: args.magnusVersion, durationMs: args.durationMs },
  };
}
