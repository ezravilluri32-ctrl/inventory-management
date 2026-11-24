import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application error caught by ErrorBoundary:', error, errorInfo)
  }

  handleReload = (): void => {
    window.location.reload()
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="os-feature-placeholder" role="alert">
          <div style={{ textAlign: 'center', maxWidth: '480px', margin: '2rem auto', padding: '2rem' }}>
            <h2>Something went wrong</h2>
            <p style={{ margin: '1rem 0', color: 'var(--muted, #666)' }}>
              {this.state.error?.message || 'An unexpected error occurred while rendering this view.'}
            </p>
            <button
              type="button"
              className="button button--primary"
              onClick={this.handleReload}
            >
              Reload application
            </button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
