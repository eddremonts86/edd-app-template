/**
 * Runtime environment constants derived from env vars.
 * Evaluated once at module load — safe because env vars don't change at runtime.
 */
// Never in production: it answers with sample data before anyone is checked.
export const isE2E = process.env.VITE_E2E === 'true' && process.env.NODE_ENV !== 'production'
