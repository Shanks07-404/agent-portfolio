import { Knowledge } from "./schema";

export type ParseResult =
  | { ok: true; data: Knowledge }
  | { ok: false; errors: string[] };

/** Validate raw knowledge input and return human-readable errors. */
export function parseKnowledge(raw: unknown): ParseResult {
  const result = Knowledge.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
  };
}

export function formatErrors(errors: string[]): string {
  return ["Knowledge base is invalid:", ...errors.map((e) => `  ✗ ${e}`)].join("\n");
}
