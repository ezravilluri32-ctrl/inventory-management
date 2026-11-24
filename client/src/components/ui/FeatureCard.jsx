function FeatureCard({ icon, title, description, detail }) {
  return (
    <article className="feature-card">
      <div className="feature-card__icon" aria-hidden="true">
        {icon}
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {detail && <span className="feature-card__detail">{detail}</span>}
    </article>
  )
}

export default FeatureCard
