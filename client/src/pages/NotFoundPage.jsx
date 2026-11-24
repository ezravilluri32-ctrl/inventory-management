import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="shell not-found">
      <p className="eyebrow">404 Error • పేజీ కనుగొనబడలేదు</p>
      <span className="not-found__code">404</span>
      <h1>Page Not Found</h1>
      <p>
        The page you are looking for does not exist or has been moved.
        <br />
        మీరు వెతుకుతున్న పేజీ అందుబాటులో లేదు లేదా తరలించబడింది.
      </p>
      <Link to="/" className="button button--primary">
        Return to Dashboard • డాష్‌బోర్డ్‌కి తిరిగి వెళ్లండి
      </Link>
    </main>
  )
}
