import express from 'express';
import multer from 'multer';
import {
  searchWikimediaEducationalImages,
  searchYouTubeEducational,
} from './mediaSearch';
import {
  fetchProxiedMedia,
  generateQuizQuestions,
  generateStudyFlashcards,
  getHealthPayload,
  parseHistoryJson,
  parseProfileContextJson,
  runChatStream,
  type UploadedStudyFile,
} from './mentorCore';
import type { LearningModeId } from '../src/types/study';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 40 * 1024 * 1024, // 40 MB per file
    files: 20,
  },
});

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json(getHealthPayload());
  });

  // SSRF-safe media proxy for Wikimedia & YouTube thumbnails
  app.get('/api/media/proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const result = await fetchProxiedMedia(rawUrl);
    if (!result.ok) {
      if (result.error) {
        res.status(result.status).json({ error: result.error });
      } else {
        res.status(result.status).end();
      }
      return;
    }
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buffer);
  });

  app.get('/api/youtube/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.status(400).json({ error: 'Parâmetro q obrigatório.' });
      return;
    }
    const videos = await searchYouTubeEducational(q, 4);
    res.json({ videos });
  });

  app.get('/api/reference/images', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.status(400).json({ error: 'Parâmetro q obrigatório.' });
      return;
    }
    const images = await searchWikimediaEducationalImages(q, 4);
    res.json({ images });
  });

  // Streaming Mentor Chat Endpoint (OpenRouter Free Cascade + Gemini Fallback)
  app.post('/api/chat/stream', upload.array('files', 20), async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
    const mode = (typeof req.body?.mode === 'string' ? req.body.mode : 'mentor') as LearningModeId;
    const history = parseHistoryJson(req.body?.history);
    const profileContext = parseProfileContextJson(req.body?.profileContext);
    const rawFiles = (req.files as Express.Multer.File[] | undefined) ?? [];
    const files: UploadedStudyFile[] = rawFiles.map((f) => ({
      originalname: f.originalname,
      mimetype: f.mimetype,
      size: f.size,
      buffer: f.buffer,
    }));

    const originHeader = req.get('origin') || req.get('referer');

    await runChatStream(
      {
        prompt,
        mode,
        history,
        profileContext,
        files,
        appOrigin: originHeader,
      },
      sendEvent
    );

    if (!res.writableEnded) {
      res.end();
    }
  });

  // Active-recall Interactive Quiz Generator (OpenRouter + Gemini support)
  app.post('/api/quiz/generate', async (req, res) => {
    const originHeader = req.get('origin') || req.get('referer');
    const difficulty = req.body?.difficulty === 'desafio' ? 'desafio' : 'padrao';
    const result = await generateQuizQuestions(req.body?.context, originHeader, difficulty);
    res.status(result.status).json(result.body);
  });

  // Active-recall Flashcards Generator (OpenRouter + Gemini support)
  app.post('/api/flashcards/generate', async (req, res) => {
    const originHeader = req.get('origin') || req.get('referer');
    const result = await generateStudyFlashcards(req.body?.context, originHeader);
    res.status(result.status).json(result.body);
  });

  return app;
}
