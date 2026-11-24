import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RequireAuth from './RequireAuth.jsx'
import { useAuth } from './useAuth.js'

vi.mock('./useAuth.js', () => ({ useAuth: vi.fn() }))

function SignInTarget() {
  const location = useLocation()
  return (
    <>
      <h1>Sign in</h1>
      <p>{location.state?.from?.pathname}</p>
    </>
  )
}

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/inventory']}>
      <Routes>
        <Route
          path="/inventory"
          element={<RequireAuth><p>Private shop</p></RequireAuth>}
        />
        <Route path="/sign-in" element={<SignInTarget />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RequireAuth', () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReset()
  })

  it('redirects signed-out visitors to sign in and preserves their destination', () => {
    vi.mocked(useAuth).mockReturnValue({ user: null, isLoading: false })

    renderProtectedRoute()

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByText('/inventory')).toBeInTheDocument()
  })

  it('shows the protected page to a signed-in user', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { email: 'owner@example.com' },
      isLoading: false,
    })

    renderProtectedRoute()

    expect(screen.getByText('Private shop')).toBeInTheDocument()
  })
})
