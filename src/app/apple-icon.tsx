import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/**
 * Apple touch icon.
 *
 * Generated rather than shipped as a file: the `apple-icon` metadata
 * convention does not accept SVG, and drawing it here keeps a single source of
 * truth for the mark's geometry.
 */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#050505',
        }}
      >
        <svg width="128" height="124" viewBox="0 0 66 64">
          <path d="M6 12h10l8 30 8-30h10L29 52h-10L6 12Z" fill="#FAF9F6" />
          <path d="M44 18l7-6h9v40h-9V21l-7 3v-6Z" fill="#FAF9F6" />
        </svg>
      </div>
    ),
    size
  );
}
