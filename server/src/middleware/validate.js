import { AppError } from '../utils/errors.js';

/** Validate req[source] against a Zod schema and replace it with the parsed value. */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_';
        fields[key] ??= issue.message;
      }
      const first = result.error.issues[0];
      return next(
        new AppError(400, first?.message ?? 'Invalid request', {
          code: 'VALIDATION_ERROR',
          details: fields,
        }),
      );
    }
    if (source === 'query') req.validatedQuery = result.data;
    else req[source] = result.data;
    next();
  };
