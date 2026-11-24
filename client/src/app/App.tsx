import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { pluginRegistry } from './plugins/registry'
import { AuthProvider } from '../features/auth/AuthProvider.jsx'
import RequireAuth from '../features/auth/RequireAuth.jsx'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'
import { SparkCursor } from '../components/ui/SparkCursor'
import SignInPage from '../pages/SignInPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import LandingPage from '../pages/LandingPage.jsx'
import BusinessOS from '../features/business/BusinessOS.jsx'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
  }, [pathname])
  return null
}

function LoadingFallback() {
  const { t } = useTranslation()

  return (
    <main className="os-feature-placeholder">
      <p role="status">{t('app.loading')}</p>
    </main>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <SparkCursor />
        <ErrorBoundary>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/landing" element={<LandingPage />} />
              <Route
                path="/app"
                element={
                  <RequireAuth>
                    <BusinessOS />
                  </RequireAuth>
                }
              />
              {pluginRegistry
                .filter(({ path }) => path !== '/')
                .map(({ id, path, Component }) => (
                  <Route
                    key={id}
                    path={path}
                    element={
                      <RequireAuth>
                        <Component />
                      </RequireAuth>
                    }
                  />
                ))}
              <Route path="/sign-in" element={<SignInPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  )
}
