import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth.js'

const navigationItems = [
  { label: 'Home', to: '/' },
  { label: 'Shorts', to: '/shorts' },
  { label: 'Services', to: '/services' },
  { label: 'Contact', to: '/contact' },
]

function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [hoverPosition, setHoverPosition] = useState({
    top: 0,
    height: 0,
    isVisible: false,
  })
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()
  const username = user?.email.split('@')[0]

  useEffect(() => {
    if (!isMenuOpen) {
      return undefined
    }

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isMenuOpen])

  const handleSearch = (event) => {
    event.preventDefault()
    const query = searchTerm.trim()
    setIsMenuOpen(false)
    navigate(query ? `/shorts?search=${encodeURIComponent(query)}` : '/shorts')
  }

  const handleNavigationHover = (event) => {
    const navigation = event.currentTarget.closest('.site-navigation')
    if (!navigation) {
      return
    }

    const navigationBounds = navigation.getBoundingClientRect()
    const linkBounds = event.currentTarget.getBoundingClientRect()

    setHoverPosition({
      top: linkBounds.top - navigationBounds.top,
      height: linkBounds.height,
      isVisible: true,
    })
  }

  return (
    <>
      <header className="site-header" id="top">
        <div className="site-header__inner">
          <NavLink
            className="brand"
            to="/"
            end
            aria-label="Obito Tube home"
            onClick={() => setIsMenuOpen(false)}
          >
            <span className="brand__mark" aria-hidden="true">
              O
            </span>
            <span>
              OBITO<span className="brand__accent">TUBE</span>
            </span>
          </NavLink>

          <div className="site-header__actions">
            <form className="site-search" role="search" onSubmit={handleSearch}>
              <label className="sr-only" htmlFor="site-search-input">
                Search shorts
              </label>
              <input
                id="site-search-input"
                name="search"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search shorts"
                autoComplete="off"
              />
              <button className="search-button" type="submit" aria-label="Search shorts">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            </form>
            {!isLoading &&
              (user ? (
                <NavLink
                  className="account-link"
                  to="/sign-in"
                  aria-label={`Signed in as ${username}`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  <span className="account-link__avatar" aria-hidden="true">
                    {username.charAt(0).toUpperCase()}
                  </span>
                  <span className="account-link__name">{username}</span>
                </NavLink>
              ) : (
                <NavLink
                  className="button button--small button--primary"
                  to="/sign-in"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Sign in
                </NavLink>
              ))}
          </div>

          <button
            className="menu-toggle"
            type="button"
            aria-controls="primary-navigation"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
          >
            <span className="sr-only">Toggle navigation</span>
            {isMenuOpen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </header>

      <aside className={`site-sidebar ${isMenuOpen ? 'is-open' : ''}`}>
        <nav
          className="site-navigation"
          id="primary-navigation"
          aria-label="Primary navigation"
          onMouseLeave={() =>
            setHoverPosition((position) => ({ ...position, isVisible: false }))
          }
        >
          <span
            className={`site-navigation__highlight ${hoverPosition.isVisible ? 'is-visible' : ''}`}
            style={{
              height: hoverPosition.height,
              transform: `translateY(${hoverPosition.top}px)`,
            }}
            aria-hidden="true"
          />
          <ul>
            {navigationItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'is-active' : ''}`
                  }
                  to={item.to}
                  end={item.to === '/'}
                  onMouseEnter={handleNavigationHover}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  )
}

export default Header
