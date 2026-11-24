import { describe, expect, it } from 'vitest'
import { getPluginByPath, getPluginsForRole, pluginRegistry } from './registry'

describe('plugin registry', () => {
  it('registers each ShopOS module at a unique path', () => {
    const paths = pluginRegistry.map(({ path }) => path)

    expect(new Set(paths).size).toBe(paths.length)
    expect(getPluginByPath('/billing')?.id).toBe('billing')
  })

  it('limits module visibility by role', () => {
    expect(getPluginsForRole('cashier').map(({ id }) => id)).toEqual([
      'dashboard',
      'billing',
      'inventory',
      'customers',
    ])
    expect(getPluginsForRole('accountant').map(({ id }) => id)).toEqual([
      'dashboard',
      'customers',
      'reports',
    ])
  })
})
