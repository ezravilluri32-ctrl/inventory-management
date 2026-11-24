import { lazy } from 'react'
import type { ShopPlugin, ShopRole } from './types'

export const pluginRegistry: readonly ShopPlugin[] = [
  {
    id: 'dashboard',
    path: '/',
    titleKey: 'navigation.dashboard',
    allowedRoles: ['owner', 'cashier', 'accountant'],
    Component: lazy(() => import('../../features/dashboard/PluginEntry')),
  },
  {
    id: 'billing',
    path: '/billing',
    titleKey: 'navigation.billing',
    descriptionKey: 'features.billing.description',
    allowedRoles: ['owner', 'cashier'],
    Component: lazy(() => import('../../features/billing/PluginEntry')),
  },
  {
    id: 'inventory',
    path: '/inventory',
    titleKey: 'navigation.inventory',
    descriptionKey: 'features.inventory.description',
    allowedRoles: ['owner', 'cashier'],
    Component: lazy(() => import('../../features/inventory/PluginEntry')),
  },
  {
    id: 'customers',
    path: '/customers',
    titleKey: 'navigation.customers',
    descriptionKey: 'features.customers.description',
    allowedRoles: ['owner', 'cashier', 'accountant'],
    Component: lazy(() => import('../../features/customers/PluginEntry')),
  },
  {
    id: 'reports',
    path: '/reports',
    titleKey: 'navigation.reports',
    descriptionKey: 'features.reports.description',
    allowedRoles: ['owner', 'accountant'],
    Component: lazy(() => import('../../features/reports/PluginEntry')),
  },
  {
    id: 'settings',
    path: '/settings',
    titleKey: 'navigation.settings',
    descriptionKey: 'features.settings.description',
    allowedRoles: ['owner'],
    Component: lazy(() => import('../../features/settings/PluginEntry')),
  },
]

export function getPluginsForRole(role: ShopRole): readonly ShopPlugin[] {
  return pluginRegistry.filter((plugin) => plugin.allowedRoles.includes(role))
}

export function getPluginByPath(path: string): ShopPlugin | undefined {
  return pluginRegistry.find((plugin) => plugin.path === path)
}
