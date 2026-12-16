const VALID_REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const HIDDEN_META_PATHS = new Set(['/_headers', '/_redirects']);

/**
 * Parse a Cloudflare Pages `_redirects` file into structured rules.
 * @param {string} raw
 * @returns {Array<{ from: string, to: string, status: number }>}
 */
export function parseRedirects(raw) {
  if (!raw || typeof raw !== 'string') {
    return [];
  }

  const rules = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) {
      continue;
    }

    const [from, to, rawStatus] = parts;
    const parsedStatus = rawStatus ? Number.parseInt(rawStatus, 10) : 301;
    const status = VALID_REDIRECT_STATUSES.has(parsedStatus) ? parsedStatus : 301;

    rules.push({ from, to, status });
  }

  return rules;
}

/**
 * Match a request pathname against parsed redirect rules, supporting
 * exact matches as well as trailing-slash variants for clean URLs.
 * @param {string} pathname
 * @param {Array<{ from: string, to: string, status: number }>} rules
 * @returns {{ to: string, status: number } | null}
 */
export function matchRedirect(pathname, rules) {
  if (!pathname || !Array.isArray(rules) || rules.length === 0) {
    return null;
  }

  const exact = rules.find((rule) => rule.from === pathname);
  if (exact) {
    return { to: exact.to, status: exact.status };
  }

  if (pathname !== '/') {
    const alt = pathname.endsWith('/') ? pathname.slice(0, -1) : `${pathname}/`;
    const normalized = rules.find((rule) => rule.from === alt);
    if (normalized) {
      return { to: normalized.to, status: normalized.status };
    }
  }

  return null;
}

/**
 * Append an incoming query string to a redirect target when appropriate.
 * @param {string} target
 * @param {string} search
 * @returns {string}
 */
export function buildRedirectLocation(target, search) {
  if (!search || !search.startsWith('?') || search === '?' || target.includes('?')) {
    return target;
  }
  return `${target}${search}`;
}

/**
 * Return true if the pathname refers to a Cloudflare Pages config file
 * that should not be served publicly.
 * @param {string} pathname
 * @returns {boolean}
 */
export function isHiddenMetaFile(pathname) {
  if (!pathname || typeof pathname !== 'string') {
    return false;
  }
  return HIDDEN_META_PATHS.has(pathname.toLowerCase());
}
