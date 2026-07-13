import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Renders every error as `{ "error": "<message>" }`.
 *
 * Nest's default shape is `{ statusCode, message, error }`, where `error` is
 * the status name ("Bad Request") and `message` holds the useful text. The
 * frontend reads `data.error`, so without this filter every failure surfaces to
 * the user as the literal string "Bad Request".
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      response.status(status).json({ error: this.messageOf(body, exception.message) });
      return;
    }

    this.logger.error('Unhandled exception', exception instanceof Error ? exception.stack : exception);

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: 'Something went wrong on our end. Please try again.',
    });
  }

  /** Validation errors arrive as a string[]; everything else as a string. */
  private messageOf(body: string | object, fallback: string): string {
    if (typeof body === 'string') return body;

    const message = (body as { message?: string | string[] }).message;
    if (Array.isArray(message)) return message.join('; ');
    if (typeof message === 'string') return message;

    return fallback;
  }
}
