import { createMiddleware } from '@tanstack/react-start'

/** Records what a server function throws: its caller only gets a 500 without the reason. */
export const failureMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next, serverFnMeta }) => {
    try {
      return await next()
    } catch (error) {
      if (error instanceof Error) {
        const { recordFailure } = await import('./error-store')
        recordFailure(serverFnMeta?.name ?? 'server function', error)
      }
      throw error
    }
  },
)
