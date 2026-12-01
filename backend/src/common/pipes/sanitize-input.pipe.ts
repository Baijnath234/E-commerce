import { ArgumentMetadata, Injectable, PipeTransform } from '@nestjs/common';

function stripDangerousTags(value: string): string {
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
    .trim();
}

function sanitizeValue(input: unknown): unknown {
  if (typeof input === 'string') {
    return stripDangerousTags(input);
  }
  if (Array.isArray(input)) {
    return input.map(sanitizeValue);
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      sanitized[key] = sanitizeValue(val);
    }
    return sanitized;
  }
  return input;
}

@Injectable()
export class SanitizeInputPipe implements PipeTransform {
  transform(value: unknown, _metadata: ArgumentMetadata) {
    return sanitizeValue(value);
  }
}
