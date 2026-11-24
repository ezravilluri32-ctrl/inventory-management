import { useState } from 'react'

function CounterPanel({ title, description, initialValue = 0 }) {
  const [count, setCount] = useState(initialValue)

  return (
    <section className="tool-card">
      <div className="tool-card__heading">
        <span className="tool-card__icon" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
          </svg>
        </span>
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
      <output className="counter-value" aria-live="polite">
        {count}
      </output>
      <div className="counter-controls" aria-label={`${title} controls`}>
        <button
          className="icon-button"
          type="button"
          onClick={() => setCount((currentCount) => currentCount - 1)}
          aria-label={`Decrease ${title}`}
        >
          −
        </button>
        <button
          className="button button--secondary"
          type="button"
          onClick={() => setCount(0)}
        >
          Reset
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={() => setCount((currentCount) => currentCount + 1)}
          aria-label={`Increase ${title}`}
        >
          +
        </button>
      </div>
    </section>
  )
}

export default CounterPanel
