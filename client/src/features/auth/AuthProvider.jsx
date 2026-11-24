import { useEffect, useState } from 'react'
import { AuthContext } from './AuthContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true

    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.status === 401) {
          return null
        }

        const result = await response.json()
        if (!response.ok) {
          throw new Error(result.error || 'Could not check your sign-in status.')
        }

        return result.user
      })
      .then((signedInUser) => {
        if (isActive) {
          setUser(signedInUser)
        }
      })
      .catch(() => {
        if (isActive) {
          setError('Could not reach the sign-in service. Start the server and try again.')
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isLoading,
        error,
        clearError: () => setError(''),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
