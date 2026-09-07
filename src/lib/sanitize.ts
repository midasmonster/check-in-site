/**
 * Input normalisation and sanitisation.
 *
 * React escapes everything it renders, so this is not an HTML-escaping layer -
 * it removes classes of input that cause problems *elsewhere*:
 *
 *   * C0/C1 control characters (log injection, terminal escape sequences)
 *   * Unicode bidirectional overrides (Trojan Source style visual spoofing)
 *   * Zero-width and invisible characters (homograph and filter evasion)
 *   * Unbounded whitespace runs and unbounded length
 *
 * Every value written to the database passes through here after Zod validation.
 *
 * The unsafe set is expressed as explicit code-point ranges rather than as a
 * regular expression literal, so this file contains no invisible characters of
 * its own and the intent of each range stays readable.
 */

type Range = readonly [start: number, end: number, reason: string];

const UNSAFE_RANGES: readonly Range[] = [
  // C0 controls, keeping TAB (0x09) and LF (0x0A) which legitimate multi-line
  // input needs. CR (0x0D) is normalised separately.
  [0x00, 0x08, 'C0 controls'],
  [0x0b, 0x0c, 'vertical tab / form feed'],
  [0x0e, 0x1f, 'C0 controls'],
  [0x7f, 0x9f, 'DEL and C1 controls'],

  // Bidirectional formatting. Can visually reverse text and is never needed in
  // a name, a handle or an airport code.
  [0x061c, 0x061c, 'Arabic letter mark'],
  [0x200e, 0x200f, 'LTR / RTL marks'],
  [0x202a, 0x202e, 'bidi embedding and override'],
  [0x2066, 0x2069, 'bidi isolates'],

  // Zero-width and invisible characters.
  [0x200b, 0x200d, 'zero-width space / joiners'],
  [0x2060, 0x2064, 'word joiner and invisible operators'],
  [0xfeff, 0xfeff, 'byte order mark'],
];

function isUnsafeCodePoint(codePoint: number): boolean {
  for (const [start, end] of UNSAFE_RANGES) {
    if (codePoint >= start && codePoint <= end) return true;
  }
  return false;
}

function stripUnsafe(input: string): string {
  let out = '';
  for (const char of input) {
    const codePoint = char.codePointAt(0);
    if (codePoint === undefined || isUnsafeCodePoint(codePoint)) continue;
    out += char;
  }
  return out;
}

function baseClean(input: string): string {
  // NFKC first so look-alike compatibility forms are folded before filtering.
  return stripUnsafe(input.normalize('NFKC'));
}

/** Single-line field: collapses every whitespace run to a single space. */
export function cleanLine(input: string, maxLength = 500): string {
  return baseClean(input).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Multi-line field: preserves paragraph breaks but caps runaway blank lines
 * and trailing whitespace.
 */
export function cleanParagraph(input: string, maxLength = 4000): string {
  return baseClean(input)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ +\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

/**
 * `maxLength` defaults to the RFC bound. Callers that intend to *validate* the
 * length rather than enforce it should pass one character of headroom, so an
 * over-long address is reported rather than silently truncated into a
 * different — possibly deliverable — address.
 */
export function normalizeEmail(input: string, maxLength = 254): string {
  return cleanLine(input, maxLength).toLowerCase();
}

/**
 * Accepts anything a person might paste - "@handle", a profile URL, or the
 * bare handle - and returns the canonical handle.
 */
export function normalizeInstagramHandle(input: string, maxLength = 30): string {
  let value = cleanLine(input, 200);

  const urlMatch = value.match(
    /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([^/?#\s]+)/i
  );
  if (urlMatch?.[1]) value = urlMatch[1];

  return value.replace(/^@+/, '').replace(/\/+$/, '').slice(0, maxLength);
}

/** Canonical form of an application reference as typed by a human. */
export function normalizeReference(input: string): string {
  return cleanLine(input, 32).replace(/\s+/g, '').toUpperCase();
}

/**
 * Neutralises spreadsheet formula injection in CSV exports.
 *
 * A cell beginning with = + - @ (or tab/CR) is executed as a formula by Excel,
 * Sheets and Numbers. Prefixing with an apostrophe forces it to be text.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';

  // Trim BEFORE testing: a leading tab, carriage return or space would
  // otherwise hide the payload from the guard while some spreadsheets still
  // parse the cell as a formula.
  const text = stripUnsafe(String(value)).replace(/\s+/g, ' ').trim();
  const needsGuard = /^[=+\-@]/.test(text);
  const guarded = needsGuard ? `'${text}` : text;

  return `"${guarded.replace(/"/g, '""')}"`;
}

export function toCsvRow(values: unknown[]): string {
  return values.map(csvCell).join(',');
}

/**
 * Redacts anything token-shaped before an error string is logged or stored.
 * Applied to every Instagram / Graph API error before it reaches the database.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/access_token=[^&\s"']+/gi, 'access_token=[REDACTED]')
    .replace(/client_secret=[^&\s"']+/gi, 'client_secret=[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\bEA[A-Za-z0-9]{20,}\b/g, '[REDACTED_TOKEN]')
    .replace(/\bIG[A-Za-z0-9]{20,}\b/g, '[REDACTED_TOKEN]')
    .replace(
      /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
      '[REDACTED_JWT]'
    )
    .replace(/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, '[REDACTED_KEY]')
    // Resend API keys, which appear in mailer error payloads.
    .replace(/\bre_[A-Za-z0-9_-]{8,}/g, '[REDACTED_KEY]');
}
