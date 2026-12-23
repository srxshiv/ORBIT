/**
 * Who a piece of work is being done for, and what kind of caller is doing it.
 *
 * Every service method that touches user data takes this as its first argument.
 * There is no "current user" global: the same service method is called by a web
 * request today and by assistant tools and background jobs in later phases.
 *
 * `userId` is only ever produced from a verified session (see identity/ctx.decorator.ts)
 * or, later, from a persisted run or job. It is never read from a request body,
 * a query string, a client-set header or model output.
 */
export interface RequestContext {
  readonly userId: string;
  readonly actor: Actor;
}

export type Actor = 'user' | 'assistant' | 'system';
