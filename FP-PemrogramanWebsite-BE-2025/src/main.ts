/* eslint-disable unicorn/prefer-module */
import { mkdir } from 'node:fs/promises';

import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { StatusCodes } from 'http-status-codes';

import AppRouter from './api/router';
import { ErrorHandler } from './common';
import slidingPuzzleRoutes from './modules/sliding-puzzle/sliding-puzzle.route.js';

import multer from 'multer';
import path from 'path';

const envResult = dotenv.config({ quiet: true });

// Expand ${VAR} patterns in environment values so .env files that reference
// other variables (e.g. DATABASE_URL using POSTGRES_USER) work without
// requiring an external dotenv-expand dependency.
if (envResult.parsed) {
  // iterate over loaded keys and expand any ${VAR} in their values
  const parsed = envResult.parsed as Record<string, string> | undefined;

  for (const [key, value] of Object.entries(parsed ?? {})) {
    if (typeof value === 'string' && value.includes('${')) {
      // replace ${VAR} occurrences with process.env[VAR] (loaded by dotenv)
      process.env[key] = value.replaceAll(
        /\${([^}]+)}/g,
        (_m: string, name: string) => process.env[name] ?? '',
      );
    } else if (value !== undefined) {
      process.env[key] = value;
    }
  }
}

const uploadPath = path.join(__dirname, '..', 'uploads');
mkdir(uploadPath, { recursive: true });

const app = express();

app.use(
  cors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: '*',
    preflightContinue: false,
    optionsSuccessStatus: 204,
  }),
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use('/api/sliding-puzzle', slidingPuzzleRoutes);
app.use('/health', (_, response) =>
  response.status(200).json({
    success: true,
    statusCode: StatusCodes.OK,
    message: `🌟 Server is healthy. Current time is ${new Date(Date.now()).toLocaleString('ID-id')}`,
  }),
);

app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use((req, res, next) => {
  console.log(`📨 ${req.method} ${req.originalUrl}`);
  next();
});

app.use('/api', AppRouter);
app.use(ErrorHandler);

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`🚀 Server running on http://localhost:${port}`);
  console.log(`📍 API Base: http://localhost:${port}/api`);
  console.log(`📁 Uploads: http://localhost:${port}/uploads`);
});

// const upload = multer({
//   dest: 'uploads/game/rank-order/',
//   limits: { fileSize: 2 * 1024 * 1024 }
// });

// app.post('/api/game/rank-order/create', 
//   // Add your auth middleware here if needed
//   (req, res, next) => {
//     const fields = [{ name: 'thumbnail', maxCount: 1 }];
//     for (let i = 0; i < 10; i++) {
//       fields.push({ name: `itemImage_${i}`, maxCount: 1 });
//     }
//     upload.fields(fields)(req, res, next);
//   },
//   (req, res) => {
//     console.log('=== DIRECT ROUTE HIT ===');
//     console.log('Body:', req.body);
//     console.log('Files:', req.files);
    
//     res.json({
//       success: true,
//       message: 'Direct route works!',
//       body: req.body,
//       files: Object.keys(req.files || {})
//     });
//   }
// );
// console.log('✅ Direct rank-order route registered at /api/game/rank-order/create');