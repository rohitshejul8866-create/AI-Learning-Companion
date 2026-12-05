/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { TutorRequestSchema } from './src/lib/tutor/schemas';
import {
  InvalidSessionTokenError,
  processTutorTurn,
  TurnLimitExceededError,
} from './src/lib/tutor/service';
import { getGeminiProviderStatus } from './src/lib/ai/gemini-client';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json());

  // API Routes
  app.post('/api/tutor', async (req, res) => {
    try {
      const parsed = TutorRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Request failed schema validation.',
          code: 'VALIDATION_ERROR',
        });
      }

      const result = await processTutorTurn(parsed.data);
      res.setHeader('Cache-Control', 'no-store');
      return res.json(result);
    } catch (error) {
      if (error instanceof TurnLimitExceededError) {
        return res.status(400).json({ error: error.message, code: error.code });
      }
      if (error instanceof InvalidSessionTokenError) {
        return res.status(400).json({ error: error.message, code: error.code });
      }
      console.error('Tutor API Error:', error);
      return res.status(500).json({
        error: 'Unable to evaluate your response right now. Please try again.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.get('/api/tutor/status', async (req, res) => {
    try {
      const status = await getGeminiProviderStatus();
      res.setHeader('Cache-Control', 'no-store');
      return res.json({
        tutorName: 'MINDSTEP Socratic Tutor',
        available: status.available,
        configured: status.configured,
        mode: status.mode,
        model: status.model,
        notice:
          status.mode === 'gemini'
            ? 'Live Gemini AI tutor ready.'
            : 'Temporary rule-based fallback mode active until GEMINI_API_KEY is configured.',
      });
    } catch (error) {
      console.error('Status API Error:', error);
      return res.status(500).json({ error: 'Failed to get status' });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
