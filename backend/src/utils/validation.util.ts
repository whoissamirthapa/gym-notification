import * as yup from 'yup';

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: string[] };

/**
 * Validates unknown input synchronously against a Yup schema, returning a typed result union.
 */
export function validateWithSchema<T>(schema: yup.Schema<T>, data: unknown): ValidationResult<T> {
  try {
    const validated = schema.validateSync(data, {
      abortEarly: false,
      stripUnknown: false,
    });
    return { success: true, data: validated };
  } catch (err: unknown) {
    if (err instanceof yup.ValidationError) {
      return { success: false, errors: err.errors };
    }
    throw err;
  }
}
