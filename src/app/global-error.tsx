'use client';

import { useEffect } from 'react';

import { siteCopy } from '@/content/site';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const copy = siteCopy.error;

  useEffect(() => {
    console.error(error.digest ? `Global application error (${error.digest})` : 'Global application error');
  }, [error]);

  return (
    <html lang="en" dir="ltr" data-theme="dark">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '2rem',
          background: '#0c0d11',
          color: '#f5f5f7',
          fontFamily: 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif',
        }}
      >
        <main
          role="alert"
          style={{
            width: 'min(100%, 40rem)',
            padding: '2.25rem',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: '1.25rem',
            background: '#14161d',
          }}
        >
          <p style={{ margin: 0, color: '#ff5b6e', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.16em' }}>
            {copy.eyebrow}
          </p>
          <h1 style={{ margin: '0.75rem 0 0', fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', lineHeight: 1.15 }}>
            {copy.title.en}
          </h1>
          <p style={{ margin: '0.9rem 0 0', color: '#c1c5ce', lineHeight: 1.65 }}>
            {copy.description.en}
          </p>
          <div lang="ar" dir="rtl" style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <h2 style={{ margin: 0, fontSize: 'clamp(1.4rem, 3.5vw, 2rem)', lineHeight: 1.25 }}>
              {copy.title.ar}
            </h2>
            <p style={{ margin: '0.75rem 0 0', color: '#c1c5ce', lineHeight: 1.7 }}>
              {copy.description.ar}
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.75rem' }}>
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: '3rem',
                padding: '0.75rem 1.25rem',
                border: 0,
                borderRadius: '0.85rem',
                background: 'linear-gradient(135deg, #c81e3a, #b93815)',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {copy.retry.en} · {copy.retry.ar}
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              style={{
                minHeight: '3rem',
                padding: '0.75rem 1.25rem',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '0.85rem',
                background: 'transparent',
                color: '#f5f5f7',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {copy.home.en} · {copy.home.ar}
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
