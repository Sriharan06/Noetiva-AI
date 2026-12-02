import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { apiRouter } from './server/routes/apiRoutes.ts';
import { warmMarketDataSession } from './server/services/marketDataService.ts';
import { warmIndianListingCatalogue } from './server/services/nseCatalogue.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliArg(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

function resolvePort(): number {
  const cliPort = getCliArg('--port');
  if (cliPort && Number.isFinite(Number(cliPort))) {
    return Number(cliPort);
  }
  if (process.env.NODE_ENV === 'production') {
    return Number(process.env.PORT) || 3000;
  }
  // In dev mode, container env may expose PORT=8080 for the outer proxy; keep dev server on 3000 unless explicitly overridden.
  const envPort = Number(process.env.PORT);
  if (Number.isFinite(envPort) && envPort > 0 && envPort !== 8080) {
    return envPort;
  }
  return 3000;
}

async function startServer() {
  const app = express();
  const PORT = resolvePort();
  const EXPLICIT_HOST = getCliArg('--host') || process.env.HOST;

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Mount Noetiva AI API endpoints
  app.use('/api', apiRouter);

  let closeVite: (() => Promise<void>) | undefined;

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: !disableHmr,
          ws: disableHmr ? false : undefined,
        },
        appType: 'spa',
      })
    );

    vitePromise
      .then((vite) => {
        closeVite = () => vite.close();
      })
      .catch((err) => {
        console.error('Failed to initialize Vite dev middleware:', err);
        process.exit(1);
      });

    app.use((req, res, next) => {
      vitePromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  }

  const onListening = () => {
    const displayHost =
      !EXPLICIT_HOST || EXPLICIT_HOST === '0.0.0.0' || EXPLICIT_HOST === '::'
        ? 'localhost'
        : EXPLICIT_HOST;
    console.log(`Noetiva AI server running at http://${displayHost}:${PORT}`);
    warmMarketDataSession();
    warmIndianListingCatalogue();
  };

  const server = EXPLICIT_HOST
    ? app.listen(PORT, EXPLICIT_HOST, onListening)
    : app.listen(PORT, onListening);

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use. Close the other server or run: npm run dev -- --port ${PORT + 1}`
      );
      process.exit(1);
    }
    throw err;
  });

  const shutdown = () => {
    server.close(async () => {
      if (closeVite) {
        await closeVite().catch(() => {});
      }
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Noetiva AI server:', err);
  process.exit(1);
});
