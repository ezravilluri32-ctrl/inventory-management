import { Link } from 'react-router-dom'
import FeatureCard from '../components/ui/FeatureCard.jsx'
import SectionHeading from '../components/ui/SectionHeading.jsx'
import heroImage from '../assets/media/hero.jpeg'
import creatorImage from '../assets/media/creator-profile.jpeg'

const highlights = [
  {
    icon: '◒',
    title: 'Curated energy',
    description: 'A confident, uncluttered space for the moments worth replaying.',
    detail: 'Freshly selected',
  },
  {
    icon: '✦',
    title: 'Creator first',
    description: 'Small interactions and generous spacing keep attention on the story.',
    detail: 'Built to explore',
  },
  {
    icon: '↗',
    title: 'Move with flow',
    description: 'Responsive layouts and reduced-motion support make every route feel natural.',
    detail: 'Designed for every screen',
  },
]

function HomePage() {
  return (
    <div className="page page--home">
      <section className="home-hero content-wrap">
        <div className="home-hero__copy page-enter">
          <p className="eyebrow">Short-form stories, carefully framed</p>
          <h1>Make the next minute feel unforgettable.</h1>
          
          <p className="hero-copy">
            Obito Tube is a focused home for quick ideas, textured moments, and the people
            who make them matter.
          </p>
          <div className="hero-actions">
            <Link className="button button--primary" to="/shorts">
              Explore shorts <span aria-hidden="true">→</span>
            </Link>
            <Link className="button button--ghost" to="/services">
              Open creator tools
            </Link>
          </div>
          <dl className="hero-stats">
            <div>
              <dt>01:00</dt>
              <dd>Big ideas, short runtime</dd>
            </div>
            <div>
              <dt>04</dt>
              <dd>Distinct routes to explore</dd>
            </div>
            <div>
              <dt>∞</dt>
              <dd>Reasons to make something</dd>
            </div>
          </dl>
        </div>

        <div className="home-hero__art page-enter page-enter--delay" aria-label="Obito Tube feature artwork">
          <div className="hero-orbit hero-orbit--one" aria-hidden="true" />
          <div className="hero-orbit hero-orbit--two" aria-hidden="true" />
          <div className="hero-art-card">
            <img src={heroImage} alt="Abstract red and violet wave artwork" />
            <div className="hero-art-card__overlay">
              <span>Featured pulse</span>
              <strong>Tonight, in motion</strong>
            </div>
          </div>
          <div className="hero-floating-note">
            <span aria-hidden="true">✦</span>
            <p>Welcome back, Ezra.</p>
          </div>
        </div>
      </section>

      <section className="section content-wrap">
        <SectionHeading
          eyebrow="A sharper starting point"
          title="Designed to make exploring feel effortless."
          description="Every detail is intentional: strong contrast, meaningful feedback, and room for the content to breathe."
        />
        <div className="feature-grid">
          {highlights.map((highlight) => (
            <FeatureCard key={highlight.title} {...highlight} />
          ))}
        </div>
      </section>

      <section className="creator-spotlight content-wrap">
        <div className="creator-spotlight__portrait">
          <img src={creatorImage} alt="Creator profile" />
          <span className="portrait-badge" aria-hidden="true">
            New frame
          </span>
        </div>
        <div className="creator-spotlight__copy">
          <p className="eyebrow">Creator spotlight</p>
          <h2>Bring your point of view into focus.</h2>
          <p>
            The new layout gives every kind of interaction a dedicated stage—from quick
            discoveries to practical forms and playful experiments.
          </p>
          <Link className="text-link" to="/contact">
            Start a conversation <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </div>
  )
}

export default HomePage
