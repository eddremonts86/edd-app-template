import { createServerFn } from '@tanstack/react-start'
import { starterUpdatesSubscriptionSchema, type StarterUpdatesSubscriptionResult } from '../model'

// The same answer for every address, so the form cannot be used to ask who is on the list.
export const subscribeToStarterUpdatesFn = createServerFn({ method: 'POST' })
  .validator(starterUpdatesSubscriptionSchema)
  .handler(async ({ data }): Promise<StarterUpdatesSubscriptionResult> => ({
    status: 'subscribed',
    email: data.email.trim().toLowerCase(),
  }))
