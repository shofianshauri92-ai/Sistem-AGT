import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '8mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'sistem-administrasi-guru-terpadu' });
});

// Server-side OCR endpoint for scanned PDFs / document images using Gemini API
app.post('/api/ocr', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan OCR belum aktif karena GEMINI_API_KEY belum dikonfigurasi pada Settings > Secrets.',
      });
      return;
    }

    const { base64Data, mimeType, fileName } = req.body as {
      base64Data?: string;
      mimeType?: string;
      fileName?: string;
    };

    if (!base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'Data berkas tidak valid.' });
      return;
    }

    const allowedMimes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    const safeMime = mimeType && allowedMimes.includes(mimeType) ? mimeType : 'image/png';

    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    if (cleanBase64.length > 7 * 1024 * 1024) {
      res.status(413).json({ error: 'Ukuran berkas melebihi batas maksimal OCR (5 MB).' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: cleanBase64,
            },
          },
          {
            text: `Ekstrak seluruh teks dari dokumen pendidikan ini (${fileName || 'dokumen'}) secara akurat dan rapi dalam Bahasa Indonesia. Pertahankan judul bagian, daftar poin, dan struktur tabel dalam format teks terstruktur yang mudah dibaca dan diedit.`,
          },
        ],
      },
    });

    const extractedText = response.text?.trim() || '';
    res.json({ text: extractedText });
  } catch (err) {
    console.error('OCR processing error:', err);
    res.status(500).json({
      error: 'Gagal mengekstrak teks OCR. Pastikan berkas tidak rusak dan coba kembali.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
