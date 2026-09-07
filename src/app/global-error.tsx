'use client';

/**
 * Last-resort boundary: catches failures in the root layout itself, so it has
 * to render its own <html> and cannot rely on any of the app's styling.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#050505',
          color: '#faf9f6',
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          padding: '2rem',
        }}
      >
        <main style={{ maxWidth: '32rem' }}>
          <svg width="44" height="43" viewBox="0 0 66 64" aria-label="V1 Spotting">
            <path d="M6 12h10l8 30 8-30h10L29 52h-10L6 12Z" fill="#faf9f6" />
            <path d="M44 18l7-6h9v40h-9V21l-7 3v-6Z" fill="#faf9f6" />
          </svg>

          <h1
            style={{
              marginTop: '2rem',
              fontSize: '2rem',
              letterSpacing: '-0.03em',
              fontWeight: 600,
            }}
          >
            Something went wrong.
          </h1>

          <p
            style={{
              marginTop: '1rem',
              lineHeight: 1.7,
              color: '#93939b',
            }}
          >
            The page could not be loaded. Please try again.
          </p>

          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: '2rem',
              padding: '0.875rem 1.5rem',
              background: '#faf9f6',
              color: '#050505',
              border: 0,
              borderRadius: 2,
              fontSize: '0.9375rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>

          {error.digest ? (
            <p
              style={{
                marginTop: '2.5rem',
                fontSize: '0.6875rem',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#5a5a64',
                fontFamily: 'ui-monospace, monospace',
              }}
            >
              Reference {error.digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
