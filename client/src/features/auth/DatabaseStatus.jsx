import { useEffect, useState } from 'react'

const labels = {
  en: {
    checking: 'Checking database…',
    connected: 'Database connected',
    unavailable: 'Database unavailable',
  },
  te: {
    checking: 'డేటాబేస్‌ను తనిఖీ చేస్తోంది…',
    connected: 'డేటాబేస్ కనెక్ట్ అయింది',
    unavailable: 'డేటాబేస్ అందుబాటులో లేదు',
  },
}

function DatabaseStatus({ language = 'en', compact = false }) {
  const [status, setStatus] = useState('checking')
  const statusLabels = labels[language] || labels.en
  const label = statusLabels[status]

  useEffect(() => {
    let isActive = true
    let timeoutId

    const checkDatabase = async () => {
      let nextStatus = 'unavailable'

      try {
        const response = await fetch('/api/health', { cache: 'no-store' })
        if (response.ok) {
          const result = await response.json()
          if (result.database === 'connected') {
            nextStatus = 'connected'
          }
        }
      } catch {
        nextStatus = 'unavailable'
      }

      if (isActive) {
        setStatus(nextStatus)
        timeoutId = window.setTimeout(checkDatabase, 15000)
      }
    }

    void checkDatabase()
    return () => {
      isActive = false
      window.clearTimeout(timeoutId)
    }
  }, [])

  return (
    <span
      className={`os-db-status os-db-status--${status}${compact ? ' os-db-status--compact' : ''}`}
      role="status"
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
        <path d="M4 8c0 1.7 3.6 3 8 3s8-1.3 8-3" />
        <path d="M4 11v6c0 1.7 3.6 3 8 3" />
        <path d="M4 14c0 1.7 3.6 3 8 3" />
      </svg>
      <span className="os-db-status__label">{label}</span>
    </span>
  )
}

export default DatabaseStatus
