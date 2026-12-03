import type { Resolver } from 'react-hook-form';
import type { z } from 'zod';

export function zodFormResolver<T extends z.ZodType>(schema: T): Resolver<z.infer<T>> {
  return (async (values) => {
    const parsed = schema.safeParse(values);
    if (parsed.success) return { values: parsed.data, errors: {} };
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '');
      if (key && !errors[key]) errors[key] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors };
  }) as Resolver<z.infer<T>>;
}
