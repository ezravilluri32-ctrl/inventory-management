import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import NotFoundPage from './NotFoundPage.jsx'

describe('NotFoundPage', () => {
  it('renders 404 code, error title, and dashboard link', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Page Not Found')
    const link = screen.getByRole('link', { name: /Return to Dashboard/i })
    expect(link).toHaveAttribute('href', '/')
  })
})
