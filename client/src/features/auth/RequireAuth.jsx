import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth.js'

function RequireAuth({ children }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <p role="status">Checking your sign-in…</p>
  }

  if (!user) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />
  }

  return children
}

export default RequireAuth
