import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GET as uploadSignCheck, POST as uploadSign } from './api/upload-sign';
import { POST as assistantPost } from './api/assistant';
import { POST as aiAdminPost } from './api/ai-admin';
import { GET as healthGet } from './api/health';
import { toWebRequest, sendWebResponse } from './webAdapter';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Rate limit sederhana per IP (in-memory) supaya key NVIDIA tidak dikuras orang lain.
  const RATE_WINDOW_MS = 60_000;
  const RATE_MAX = 15;
  const hits = new Map<string, { count: number; resetAt: number }>();
  const rateLimit = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const key = req.ip || 'unknown';
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
      return next();
    }
    entry.count += 1;
    if (entry.count > RATE_MAX) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000).toString());
      return res.status(429).json({
        error: 'Too many requests',
        fallback: 'Terlalu banyak permintaan. Coba lagi sebentar lagi ya.',
      });
    }
    next();
  };
  const cleanupTimer: any = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }, RATE_WINDOW_MS);
  cleanupTimer.unref?.();

  // Dev lokal: route di bawah memakai handler yang SAMA dengan Vercel Functions (folder api/),
  // jadi perilaku lokal = production, termasuk streaming jawaban AI.
  app.post('/api/assistant', async (req, res) => {
    await sendWebResponse(res, await assistantPost(toWebRequest(req, 'POST')));
  });

  app.get('/api/health', async (req, res) => {
    await sendWebResponse(res, await healthGet(toWebRequest(req, 'GET')));
  });

  app.post('/api/ai-admin', async (req, res) => {
    await sendWebResponse(res, await aiAdminPost(toWebRequest(req, 'POST')));
  });

  app.get('/api/upload-sign', async (_req, res) => {
    await sendWebResponse(res, await uploadSignCheck());
  });

  app.post('/api/upload-sign', rateLimit, async (req, res) => {
    await sendWebResponse(res, await uploadSign(toWebRequest(req, 'POST')));
  });

  app.post('/api/contact', (req, res) => {
    const { name, email, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    // Return success response; frontend also stores in localStorage for the Admin CMS
    return res.json({ success: true, message: 'Message sent successfully' });
  });

  // Route for admin page
  app.get('/admin', (_req, res) => {
    res.redirect('/admin.html');
  });

  // In development, hook Vite middleware
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static dist
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('/admin.html', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'admin.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
