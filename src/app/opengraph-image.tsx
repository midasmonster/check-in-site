import { ImageResponse } from 'next/og';
import { siteConfig } from '@/lib/site';

export const runtime = 'nodejs';
export const alt = `${siteConfig.name} — ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Social card.
 *
 * Drawn rather than photographed: the same monochrome identity as the site,
 * with the V1 mark as geometry so it renders identically everywhere and needs
 * no font or image fetch at request time.
 */
export default async function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#050505',
          padding: '72px 80px',
          position: 'relative',
        }}
      >
        {/* Altitude rules */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 200,
            height: 1,
            background: 'rgba(241,241,240,0.07)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 430,
            height: 1,
            background: 'rgba(241,241,240,0.05)',
            display: 'flex',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <svg width="72" height="70" viewBox="0 0 66 64">
            <path d="M6 12h10l8 30 8-30h10L29 52h-10L6 12Z" fill="#FAF9F6" />
            <path d="M44 18l7-6h9v40h-9V21l-7 3v-6Z" fill="#FAF9F6" />
          </svg>
          <div
            style={{
              display: 'flex',
              fontSize: 26,
              letterSpacing: 10,
              color: '#93939b',
              textTransform: 'uppercase',
            }}
          >
            V1 Spotting
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              fontSize: 92,
              lineHeight: 1,
              letterSpacing: -4,
              color: '#FAF9F6',
              fontWeight: 700,
            }}
          >
            Where Aviation
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 92,
              lineHeight: 1.05,
              letterSpacing: -4,
              color: '#FAF9F6',
              fontWeight: 700,
            }}
          >
            Meets Community.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div
            style={{
              display: 'flex',
              fontSize: 26,
              color: '#77777f',
              maxWidth: 700,
              lineHeight: 1.4,
            }}
          >
            Aviation spotting and photography community
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 26,
              letterSpacing: 2,
              color: '#FAF9F6',
              border: '1px solid rgba(241,241,240,0.25)',
              padding: '14px 24px',
            }}
          >
            {siteConfig.instagram.display}
          </div>
        </div>
      </div>
    ),
    size
  );
}
