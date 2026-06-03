export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const validationError = (message: string, details?: unknown) =>
  new AppError(400, "VALIDATION_ERROR", message, details);

export const notFoundError = (message: string, details?: unknown) =>
  new AppError(404, "NOT_FOUND", message, details);

export const conflictError = (message: string, details?: unknown) =>
  new AppError(409, "CONFLICT", message, details);
