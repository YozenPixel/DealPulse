export class AppError extends Error {
  readonly status: number;
  readonly error: string;
  readonly details: string | string[];

  constructor(status: number, error: string, message: string | string[]) {
    super(Array.isArray(message) ? message.join('; ') : message);
    this.status = status;
    this.error = error;
    this.details = message;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string | string[] = 'Bad Request') {
    super(400, 'Bad Request', message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(401, 'Unauthorized', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not Found') {
    super(404, 'Not Found', message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = 'Request body too large') {
    super(413, 'Payload Too Large', message);
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message = 'Content-Type must be application/json') {
    super(415, 'Unsupported Media Type', message);
  }
}

export class MisdirectedRequestError extends AppError {
  constructor(message = 'Unknown Host header') {
    super(421, 'Misdirected Request', message);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too Many Requests') {
    super(429, 'Too Many Requests', message);
  }
}
