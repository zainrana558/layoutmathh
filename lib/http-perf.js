import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(Object.keys(MIME_TYPES));
const HASHED_ASSET_RE = /\.[a-f0-9]{8,12}\.(css|js|webp|png|jpg|svg|woff2)$/i;

/**
 * Determine whether a file path is worth HTTP compression (text/code/SVG).
 */
export function isCompressiblePath(filePath) {
  const dot = filePath.lastIndexOf('.');
  if (dot < 0) return false;
  return COMPRESSIBLE_EXTS.has(filePath.slice(dot).toLowerCase());
}

/**
 * Choose best supported content encoding from Accept-Encoding header.
 */
export function pickEncoding(acceptEncoding = '') {
  const header = String(acceptEncoding).toLowerCase();
  if (header.includes('br')) return 'br';
  if (header.includes('gzip')) return 'gzip';
  return null;
}

/**
 * Return optimal Cache-Control policy based on URL path and asset immutability.
 */
export function getCacheControl(urlPath) {
  const clean = String(urlPath || '').split('?')[0];
  if (clean.startsWith('/vendor/three/') || HASHED_ASSET_RE.test(clean)) {
    return 'public, max-age=31536000, immutable';
  }
  if (/\.(webp|png|jpg|jpeg|svg|ico|woff2)$/i.test(clean)) {
    return 'public, max-age=604800, stale-while-revalidate=86400';
  }
  if (/\.(css|js|mjs)$/i.test(clean)) {
    return 'public, max-age=300, stale-while-revalidate=86400';
  }
  return 'public, max-age=120, stale-while-revalidate=600';
}

/**
 * Resolve a request URL safely within one of the mounted static roots.
 */
function resolveStaticFile(reqPath, mounts) {
  let decoded;
  try {
    decoded = decodeURIComponent(reqPath);
  } catch {
    return null;
  }

  for (const { prefix, dir } of mounts) {
    if (prefix && !decoded.startsWith(prefix)) continue;
    const rel = prefix ? decoded.slice(prefix.length) : decoded;
    const safeRel = rel.replace(/^\/+/, '');
    const fullRoot = path.resolve(dir);
    let candidate = path.resolve(fullRoot, safeRel);
    if (candidate !== fullRoot && !candidate.startsWith(fullRoot + path.sep)) {
      continue;
    }

    try {
      const stat = fs.statSync(candidate);
      if (stat.isDirectory()) {
        // Let express.static handle trailing-slash redirects cleanly
        if (!decoded.endsWith('/')) return null;
        candidate = path.join(candidate, 'index.html');
        const idxStat = fs.statSync(candidate);
        if (!idxStat.isFile()) return null;
        return { filePath: candidate, stat: idxStat, urlPath: decoded + 'index.html' };
      }
      if (stat.isFile()) {
        return { filePath: candidate, stat, urlPath: decoded };
      }
    } catch {
      // Try next mount or fall through to express.static
    }
  }
  return null;
}

/**
 * High-speed Brotli/Gzip static middleware with mtime-keyed bounded cache
 * and ETag / 304 conditional response support.
 */
export function createStaticCompressionMiddleware(mounts, { maxCacheEntries = 240 } = {}) {
  const cache = new Map();

  return function serveCompressedStatic(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const encoding = pickEncoding(req.headers['accept-encoding']);
    if (!encoding) return next();

    const resolved = resolveStaticFile(req.path, mounts);
    if (!resolved || !isCompressiblePath(resolved.filePath)) return next();
    if (resolved.stat.size < 860) return next();

    const ext = path.extname(resolved.filePath).toLowerCase();
    const mime = MIME_TYPES[ext];
    if (!mime) return next();

    const etag = `W/"${resolved.stat.size.toString(16)}-${Math.trunc(resolved.stat.mtimeMs).toString(16)}-${encoding}"`;
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', getCacheControl(resolved.urlPath));
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    const cacheKey = `${encoding}:${resolved.filePath}:${resolved.stat.mtimeMs}`;
    let compressed = cache.get(cacheKey);
    if (!compressed) {
      const raw = fs.readFileSync(resolved.filePath);
      compressed =
        encoding === 'br'
          ? zlib.brotliCompressSync(raw, {
              params: {
                [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
              },
            })
          : zlib.gzipSync(raw, { level: 6 });

      if (cache.size >= maxCacheEntries) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
      }
      cache.set(cacheKey, compressed);
    }

    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Content-Length', String(compressed.length));
    if (req.method === 'HEAD') {
      return res.status(200).end();
    }
    return res.status(200).send(compressed);
  };
}
