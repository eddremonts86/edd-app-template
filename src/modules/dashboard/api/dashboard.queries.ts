import { getAllAiUsageFn, getMyAiUsageFn } from '@/modules/ai'
import { getMyAccountFn, getMyNoticesFn } from '@/modules/users'
import { useTQuery } from '@/shared/lib/query'
import { getDashboardStatsFn } from './dashboard.fn'
import { getMyPlanFn } from './plan.fn'
import { getSystemFailuresFn, getSystemHealthFn } from './system.fn'

const DASHBOARD_REFRESH_INTERVAL = 30 * 1000

export const dashboardKeys = {
  all: ['dashboard'] as const,
  stats: () => [...dashboardKeys.all, 'stats'] as const,
  myAiUsage: () => [...dashboardKeys.all, 'my-ai-usage'] as const,
  myNotices: () => [...dashboardKeys.all, 'my-notices'] as const,
  myAccount: () => [...dashboardKeys.all, 'my-account'] as const,
  myPlan: () => [...dashboardKeys.all, 'my-plan'] as const,
  allAiUsage: () => [...dashboardKeys.all, 'all-ai-usage'] as const,
  health: () => [...dashboardKeys.all, 'system-health'] as const,
  failures: () => [...dashboardKeys.all, 'system-failures'] as const,
}

export const useDashboardStats = () => {
  return useTQuery(dashboardKeys.stats(), () => getDashboardStatsFn({ data: undefined }), {
    cache: 'realtime',
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    refetchOnWindowFocus: true,
  })
}

/** The reader's own use of the AI. */
export const useMyAiUsage = () => {
  return useTQuery(dashboardKeys.myAiUsage(), () => getMyAiUsageFn({ data: undefined }), {
    cache: 'realtime',
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    refetchOnWindowFocus: true,
  })
}

export const useMyNotices = () =>
  useTQuery(dashboardKeys.myNotices(), () => getMyNoticesFn(), { cache: 'realtime' })

export const useMyAccount = () =>
  useTQuery(dashboardKeys.myAccount(), () => getMyAccountFn(), { cache: 'realtime' })

/** The state of the reader's subscription, or null without one. */
export const useMyPlan = () => useTQuery(dashboardKeys.myPlan(), () => getMyPlanFn()).data

/** Everybody's use of the AI, for whoever may read everyone's log. */
export const useAllAiUsage = () =>
  useTQuery(dashboardKeys.allAiUsage(), () => getAllAiUsageFn(), { cache: 'realtime' })

export const useSystemHealth = () =>
  useTQuery(dashboardKeys.health(), () => getSystemHealthFn(), { cache: 'realtime' })

export const useSystemFailures = () =>
  useTQuery(dashboardKeys.failures(), () => getSystemFailuresFn(), { cache: 'realtime' })
