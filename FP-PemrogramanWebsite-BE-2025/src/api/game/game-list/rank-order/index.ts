// FILE LOCATION: src/api/game/game-list/rank-order/index.ts
// PURPOSE: API routes for Rank Order game

import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { validateAuth } from '../../../../common/middleware';
import { RankOrderController } from './controller';

const router = Router();

// TEST ROUTE - Add this at the very top to test if router is working
router.get('/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Rank Order router is working!',
    timestamp: new Date().toISOString()
  });
});

console.log('🎮 Rank Order router initialized');

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), 'uploads', 'game', 'rank-order');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log('Created upload directory:', uploadDir);
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB per file
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only .png, .jpg and .jpeg format allowed!'));
    }
  },
});

// POST /api/game/rank-order/validate
router.post('/validate', RankOrderController.validateCreate);

// POST /api/game/rank-order/create (with file uploads)
router.post(
  '/create',
  validateAuth({}),
  (req, res, next) => {
    // Dynamic fields for thumbnail + up to 10 item images
    const fields = [{ name: 'thumbnail', maxCount: 1 }];
    for (let i = 0; i < 10; i++) {
      fields.push({ name: `itemImage_${i}`, maxCount: 1 });
    }
    
    const uploadMiddleware = upload.fields(fields);
    uploadMiddleware(req, res, (err) => {
      if (err) {
        console.error('Multer error:', err);
        return res.status(400).json({
          success: false,
          message: err.message || 'File upload failed',
        });
      }
      next();
    });
  },
  RankOrderController.createWithFiles
);

// PUT /api/game/rank-order/:gameId (with file uploads)
router.put(
  '/:gameId',
  validateAuth({}),
  (req, res, next) => {
    const fields = [{ name: 'thumbnail', maxCount: 1 }];
    for (let i = 0; i < 10; i++) {
      fields.push({ name: `itemImage_${i}`, maxCount: 1 });
    }
    
    const uploadMiddleware = upload.fields(fields);
    uploadMiddleware(req, res, (err) => {
      if (err) {
        console.error('Multer error:', err);
        return res.status(400).json({
          success: false,
          message: err.message || 'File upload failed',
        });
      }
      next();
    });
  },
  RankOrderController.updateWithFiles
);

// PATCH /api/game/rank-order/:gameId/publish
router.patch('/:gameId/publish', validateAuth({}), RankOrderController.publish);

// GET /api/game/rank-order/:gameId/play (no auth required)
router.get('/:gameId/play', RankOrderController.play);

// GET /api/game/rank-order/:gameId
router.get('/:gameId', RankOrderController.getGameById);

// POST /api/game/rank-order/submit
router.post('/submit', RankOrderController.submitAnswer);

export default router;