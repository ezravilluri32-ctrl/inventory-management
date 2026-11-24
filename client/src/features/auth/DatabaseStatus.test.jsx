import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DatabaseStatus from './DatabaseStatus.jsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DatabaseStatus', () => {
  it('shows when the database health check succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ database: 'connected' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<DatabaseStatus />)

    expect(await screen.findByRole('status', { name: 'Database connected' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/health', { cache: 'no-store' })
  })

  it('shows when the database health check fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))

    render(<DatabaseStatus />)

    expect(await screen.findByRole('status', { name: 'Database unavailable' })).toBeInTheDocument()
  })
})
