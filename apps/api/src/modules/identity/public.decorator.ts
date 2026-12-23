/**
 * Marks a route as reachable without signing in. Every route is protected unless
 * it carries this decorator. Re-exported here so that application code never
 * imports the authentication library directly (docs/decisions/ADR-004).
 */
export { AllowAnonymous as Public } from '@thallesp/nestjs-better-auth';
