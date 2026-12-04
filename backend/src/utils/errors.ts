export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors?: Array<{ field?: string; message: string }>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    errors?: Array<{ field?: string; message: string }>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export const Errors = {
  validation: (message: string, errors?: Array<{ field?: string; message: string }>) =>
    new AppError(400, 'VALIDATION_ERROR', message, errors),
  unauthorized: (message = 'Authentication required') =>
    new AppError(401, 'UNAUTHORIZED', message),
  forbidden: (message = 'You do not have permission to perform this action', code = 'FORBIDDEN') =>
    new AppError(403, code, message),
  notFound: (message = 'Resource not found') =>
    new AppError(404, 'NOT_FOUND', message),
  conflict: (message: string, code = 'CONFLICT') =>
    new AppError(409, code, message),
  tooManyRequests: (message = 'Too many requests, please try again later', code = 'RATE_LIMIT_EXCEEDED') =>
    new AppError(429, code, message),
};
