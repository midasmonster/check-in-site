import { getNonce } from '@/lib/nonce';

/**
 * Renders a JSON-LD block.
 *
 * The payload is serialised with `JSON.stringify` and the `<` character is
 * escaped, so a value that ever came from user input could not terminate the
 * script element early. Everything passed in today is static site data.
 */
export async function StructuredData({ data }: { data: Record<string, unknown> }) {
  const nonce = await getNonce();
  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
