import fs from "node:fs";
import path from "node:path";
import express from "express";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/**
 * Serves the built web app (client/dist) from the API server, so the site and
 * the API share one domain in production.
 *
 * - Files in /assets have content hashes in their names, so browsers may cache
 *   them for a year.
 * - index.html is never cached, so a new deployment is picked up on reload.
 * - Any other GET/HEAD page outside /api (e.g. /modules/123) gets index.html,
 *   and React Router shows the page. Paths that look like files (/x.png) and
 *   everything under /api fall through to the JSON 404.
 *
 * Returns null when the folder has no index.html (the client was not built).
 */
export const createClientHandler = (distDir) => {
  const indexFile = path.join(distDir, "index.html");
  if (!fs.existsSync(indexFile)) return null;

  const router = express.Router();

  router.use(
    express.static(distDir, {
      index: false,
      setHeaders: (res, filePath) => {
        const relative = path.relative(distDir, filePath).split(path.sep).join("/");
        res.setHeader(
          "Cache-Control",
          relative.startsWith("assets/") ? `public, max-age=${ONE_YEAR_SECONDS}, immutable` : "no-cache"
        );
      },
    })
  );

  router.use((req, res, next) => {
    const isPage = (req.method === "GET" || req.method === "HEAD") && !path.extname(req.path);
    const isApi = req.path === "/api" || req.path.startsWith("/api/");
    if (!isPage || isApi) return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexFile);
  });

  return router;
};
