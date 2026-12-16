import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  parseRedirects,
  matchRedirect,
  buildRedirectLocation,
  isHiddenMetaFile,
} from './lib/redirects.js';
import { createStaticCompressionMiddleware, getCacheControl } from './lib/http-perf.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.join(__dirname, 'site');
const threeDir = path.join(__dirname, 'node_modules', 'three');
const notFoundPath = path.join(siteDir, '404.html');
const serverErrorPath = path.join(siteDir, '500.html');
const redirectsPath = path.join(siteDir, '_redirects');

const redirectRules = fs.existsSync(redirectsPath)
  ? parseRedirects(fs.readFileSync(redirectsPath, 'utf8'))
  : [];

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');

app.use((req, res, next) => {
  if (isHiddenMetaFile(req.path)) {
    return res.status(404).sendFile(notFoundPath);
  }

  const matched = matchRedirect(req.path, redirectRules);
  if (matched) {
    const queryIndex = req.originalUrl.indexOf('?');
    const search = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
    return res.redirect(matched.status, buildRedirectLocation(matched.to, search));
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  return next();
});

app.use(
  createStaticCompressionMiddleware([
    { prefix: '/vendor/three', dir: threeDir },
    { prefix: '', dir: siteDir },
  ]),
);

app.use(
  '/vendor/three',
  express.static(threeDir, {
    etag: true,
    setHeaders(res, _filePath) {
      res.setHeader('Cache-Control', getCacheControl('/vendor/three/module.js'));
    },
  }),
);

app.use(
  express.static(siteDir, {
    extensions: ['html'],
    redirect: true,
    etag: true,
    setHeaders(res, filePath) {
      const rel = '/' + path.relative(siteDir, filePath).replace(/\\/g, '/');
      res.setHeader('Cache-Control', getCacheControl(rel));
    },
  }),
);

app.use((req, res) => {
  if (fs.existsSync(notFoundPath)) {
    return res.status(404).sendFile(notFoundPath);
  }
  return res.status(404).send('Not Found');
});

app.use((err, req, res, _next) => {
  console.error(err);
  if (fs.existsSync(serverErrorPath)) {
    return res.status(500).sendFile(serverErrorPath);
  }
  return res.status(500).send('Internal Server Error');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`LayoutMath server listening on http://0.0.0.0:${PORT}`);
});
