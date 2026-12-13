import { BadRequestException, NotFoundException, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

/** Validates and normalizes a body or query with a shared Zod schema. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value ?? {});
    if (result.success) return result.data;
    const first = result.error.issues[0];
    const field = first?.path.join('.');
    throw new BadRequestException({
      statusCode: 400,
      message: field ? `${field}: ${first?.message}` : (first?.message ?? 'Invalid request'),
      issues: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Path ids that are not UUIDs cannot exist: answer 404 like any unknown record. */
export class IdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!UUID.test(value)) throw new NotFoundException('Not found');
    return value;
  }
}
