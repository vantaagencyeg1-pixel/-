import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ADMIN_EMAIL = 'vanta.agency.eg1@gmail.com';
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const MODELS_DIR = path.resolve(UPLOADS_DIR, 'models');
const IMAGES_DIR = path.resolve(UPLOADS_DIR, 'images');

fs.mkdirSync(MODELS_DIR, { recursive: true });
fs.mkdirSync(IMAGES_DIR, { recursive: true });

interface VerifiedUser {
  localId: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!idToken || idToken.length > 4096) return null;
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email || !user.emailVerified) {
      return null;
    }
    return {
      localId: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch (error) {
    console.error('Token verification failed:', error);
    return null;
  }
}

async function requireAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = await verifyFirebaseIdToken(token);
  if (!user || user.email.toLowerCase() !== ADMIN_EMAIL) {
    res.status(403).json({ error: 'Forbidden: Store administrator access required.' });
    return;
  }
  next();
}

function sanitizeBaseName(name: string): string {
  const stem = path.basename(name, path.extname(name));
  const cleaned = stem.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  return cleaned || 'asset';
}

function validateModelBuffer(ext: string, buffer: Buffer): boolean {
  if (ext === '.glb') {
    // GLB binary header magic "glTF" (0x67 0x6C 0x54 0x46)
    return (
      buffer.length >= 12 &&
      buffer[0] === 0x67 &&
      buffer[1] === 0x6c &&
      buffer[2] === 0x54 &&
      buffer[3] === 0x46
    );
  }
  if (ext === '.gltf') {
    try {
      const parsed = JSON.parse(buffer.toString('utf8')) as { asset?: { version?: string } };
      return Boolean(parsed && parsed.asset && typeof parsed.asset.version === 'string');
    } catch {
      return false;
    }
  }
  return false;
}

function validateImageBuffer(ext: string, buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === '.webp') {
    return (
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'store-flow' });
  });

  app.post('/api/upload/model', requireAdminAuth, (req, res) => {
    try {
      const { fileName, dataBase64 } = req.body as {
        fileName?: string;
        dataBase64?: string;
      };
      if (!fileName || !dataBase64) {
        res.status(400).json({ error: 'Missing fileName or file payload.' });
        return;
      }

      const ext = path.extname(fileName).toLowerCase();
      if (ext !== '.glb' && ext !== '.gltf') {
        res.status(400).json({ error: 'Only .glb and .gltf 3D models are supported.' });
        return;
      }

      const base64Body = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
      const buffer = Buffer.from(base64Body, 'base64');
      if (buffer.length > 18 * 1024 * 1024) {
        res.status(413).json({ error: '3D model exceeds 18 MB limit.' });
        return;
      }
      if (!validateModelBuffer(ext, buffer)) {
        res.status(400).json({ error: 'Invalid GLB/GLTF file header.' });
        return;
      }

      const safeName = `${sanitizeBaseName(fileName)}_${crypto.randomBytes(4).toString('hex')}${ext}`;
      const targetPath = path.resolve(MODELS_DIR, safeName);
      if (!targetPath.startsWith(MODELS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file path.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/uploads/models/${safeName}` });
    } catch (error) {
      console.error('Model upload error:', error);
      res.status(500).json({ error: 'Failed to store 3D model.' });
    }
  });

  app.post('/api/upload/image', requireAdminAuth, (req, res) => {
    try {
      const { fileName, dataBase64 } = req.body as {
        fileName?: string;
        dataBase64?: string;
      };
      if (!fileName || !dataBase64) {
        res.status(400).json({ error: 'Missing fileName or image payload.' });
        return;
      }

      const ext = path.extname(fileName).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
        res.status(400).json({ error: 'Supported image formats: JPG, PNG, WebP.' });
        return;
      }

      const base64Body = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
      const buffer = Buffer.from(base64Body, 'base64');
      if (buffer.length > 6 * 1024 * 1024) {
        res.status(413).json({ error: 'Image exceeds 6 MB limit.' });
        return;
      }
      if (!validateImageBuffer(ext, buffer)) {
        res.status(400).json({ error: 'Invalid image file signature.' });
        return;
      }

      const safeName = `${sanitizeBaseName(fileName)}_${crypto.randomBytes(4).toString('hex')}${ext}`;
      const targetPath = path.resolve(IMAGES_DIR, safeName);
      if (!targetPath.startsWith(IMAGES_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file path.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/uploads/images/${safeName}` });
    } catch (error) {
      console.error('Image upload error:', error);
      res.status(500).json({ error: 'Failed to store product photograph.' });
    }
  });

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '1h' }));

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && fs.existsSync(path.resolve(__dirname, 'dist'))) {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`STORE FLOW server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
