// defineEvent and on (spec FR-016, option A): typed facts and the handlers that react to them.
// Handlers run inside the emitting operation's transaction, in registration order; a handler
// error rolls the whole operation back.
import type { z } from 'zod';
import type { HandlerContext } from './context.js';

export interface EventDefinition<N extends string = string, P extends z.ZodType = z.ZodType> {
  readonly type: 'event';
  /** Kebab-case; the event is `<module>.<name>`. */
  readonly name: N;
  readonly payload: P;
}

export function defineEvent<const N extends string, P extends z.ZodType>(options: { name: N; payload: P }): EventDefinition<N, P> {
  if (!/^[a-z][a-z0-9-]*$/.test(options.name)) throw new Error(`defineEvent: name "${options.name}" must be lower-case kebab-case`);
  return Object.freeze({ type: 'event', name: options.name, payload: options.payload });
}

export interface HandlerRegistration {
  readonly type: 'handler';
  readonly event: EventDefinition;
  run(ctx: HandlerContext<unknown>): Promise<void> | void;
}

/** Registers a typed handler; list it in the module's `handlers`. */
export function on<P extends z.ZodType>(event: EventDefinition<string, P>, handler: (ctx: HandlerContext<z.output<P>>) => Promise<void> | void): HandlerRegistration {
  if ((event as { type?: unknown } | null)?.type !== 'event') throw new Error('on(): the first argument must be an event from defineEvent');
  return Object.freeze({ type: 'handler', event, run: handler as (ctx: HandlerContext<unknown>) => Promise<void> | void });
}
