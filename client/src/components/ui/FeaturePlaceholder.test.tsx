import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import i18n from '../../i18n/i18n'
import FeaturePlaceholder from './FeaturePlaceholder'

describe('FeaturePlaceholder', () => {
  it('renders the localized module title, description, and dashboard link', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <FeaturePlaceholder
            titleKey="navigation.billing"
            descriptionKey="features.billing.description"
          />
        </MemoryRouter>
      </I18nextProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Billing' })).toBeInTheDocument()
    expect(screen.getByText('Create bills and record payments while offline.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to dashboard' })).toHaveAttribute('href', '/')
  })
})
