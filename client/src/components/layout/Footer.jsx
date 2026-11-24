import { Link } from 'react-router-dom'

const currentYear = new Date().getFullYear()

const footerLinks = [
  { label: 'Home', to: '/' },
  { label: 'Shorts', to: '/shorts' },
  { label: 'Services', to: '/services' },
  { label: 'Contact', to: '/contact' },
]

function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div>
          <Link className="brand brand--footer" to="/" aria-label="Obito Tube home">
            <span className="brand__mark" aria-hidden="true">
              O
            </span>
            <span>
              OBITO<span className="brand__accent">TUBE</span>
            </span>
          </Link>
          <p className="site-footer__summary">
            A focused, expressive space for short-form stories and creative practice.
          </p>
        </div>

        <nav aria-label="Footer navigation">
          <ul className="footer-links">
            {footerLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-footer__meta">
          <a href="#top">Back to top ↑</a>
          <p>© {currentYear} Obito Tube</p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
