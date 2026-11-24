import type { ComponentType, LazyExoticComponent } from 'react'
import type { TranslationKey } from '../../i18n/resources'

export type ShopRole = 'owner' | 'cashier' | 'accountant'

export type PluginId =
  | 'dashboard'
  | 'billing'
  | 'inventory'
  | 'customers'
  | 'reports'
  | 'settings'

export type PluginTitleKey =
  | 'navigation.dashboard'
  | 'navigation.billing'
  | 'navigation.inventory'
  | 'navigation.customers'
  | 'navigation.reports'
  | 'navigation.settings'

export type PluginDescriptionKey = Extract<
  TranslationKey,
  `features.${string}.description`
>

export interface ShopPlugin {
  id: PluginId
  path: string
  titleKey: PluginTitleKey
  descriptionKey?: PluginDescriptionKey
  allowedRoles: readonly ShopRole[]
  Component: LazyExoticComponent<ComponentType>
}
