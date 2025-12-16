// FILE LOCATION: src/api/game/game-list/rank-order/controller.ts
// PURPOSE: Business logic and request handlers for Rank Order game

import { type Prisma } from '@prisma/client';
import { type Request, type Response } from 'express';
import { StatusCodes } from 'http-status-codes';

import { ErrorResponse, prisma } from '../../../../common';
import {
  type RankOrderGameData,
  type RankOrderGameplay,
  type RankOrderResult,
  type RankOrderSubmission,
} from '../../../../common/interface/games/rank-order.interface';
import { CreateRankOrderSchema, SubmitRankOrderSchema } from './validation';

export class RankOrderController {
  // Validate game data when creating
  static validateCreate(request: Request, response: Response) {
    try {
      const validated = CreateRankOrderSchema.parse(request.body);

      return response.status(200).json({
        success: true,
        message: 'Rank Order game data is valid',
        data: validated,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: message,
      });
    }
  }

  // Transform game data for gameplay (hide correct answers)
  static getGameplay(gameData: RankOrderGameData): RankOrderGameplay {
    const itemsWithoutAnswers = gameData.items.map(item => {
      const copy = { ...item } as Record<string, unknown>;
      delete copy.correctOrder;
      return copy as unknown as typeof item;
    });

    // DON'T shuffle here - let frontend do it
    return {
      items: itemsWithoutAnswers,
      timeLimit: gameData.timeLimit,
    };
  }

  // Calculate score and check answers
  static checkAnswers(
    gameData: RankOrderGameData,
    submission: RankOrderSubmission,
  ): RankOrderResult {
    const { orderedItems } = submission;
    const correctOrder = [...gameData.items].sort(
      (a, b) => a.correctOrder - b.correctOrder,
    );

    let correctCount = 0;
    let score = 0;

    // Check each position
    for (
      let index = 0;
      index < Math.min(orderedItems.length, correctOrder.length);
      index++
    ) {
      if (orderedItems[index] === correctOrder[index].id) {
        correctCount++;
      }
    }

    // Calculate score (percentage)
    const maxScore = gameData.items.length;
    score = correctCount;

    // Bonus for speed if time limit exists
    if (gameData.timeLimit && submission.timeTaken) {
      const timeBonus = Math.max(
        0,
        Math.floor((gameData.timeLimit - submission.timeTaken) / 10),
      );
      score += timeBonus;
    }

    return {
      score,
      maxScore,
      correctOrder,
      userOrder: orderedItems,
      isCorrect: correctCount === maxScore,
      correctCount,
    };
  }

  // Submit answer endpoint
  static async submitAnswer(request: Request, response: Response) {
    try {
      const submission = SubmitRankOrderSchema.parse(request.body);
      const { gameId } = submission;

      // Fetch the game data with correct answers
      const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: {
          id: true,
          game_json: true,
          game_template: { select: { slug: true } },
        },
      });

      if (!game || game.game_template.slug !== 'rank-order') {
        return response.status(404).json({
          success: false,
          message: 'Game not found',
        });
      }

      const gameData = game.game_json as unknown as RankOrderGameData;

      if (!gameData) {
        return response.status(404).json({
          success: false,
          message: 'Game data not found',
        });
      }

      // Calculate the result with score
      const result = RankOrderController.checkAnswers(gameData, submission);

      return response.status(200).json({
        success: true,
        message: 'Answer submitted successfully',
        data: result,
      });
    } catch (error: unknown) {
      console.error('Submit answer error:', error);
      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: message,
      });
    }
  }

  // Get game by ID (example endpoint)
  static async getGameById(request: Request, response: Response) {
    try {
      const { gameId } = request.params;

      // Fetch game from database
      const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: {
          id: true,
          name: true,
          description: true,
          game_json: true,
          game_template: { select: { slug: true } },
          is_published: true,
        },
      });

      if (!game || game.game_template.slug !== 'rank-order') {
        return response
          .status(404)
          .json({ success: false, message: 'Game not found' });
      }

      const gameJson = game.game_json as unknown as RankOrderGameData | null;

      if (!gameJson) {
        return response
          .status(404)
          .json({ success: false, message: 'Game data not found' });
      }

      // normalize response: include title/description from DB if available
      const responseData: RankOrderGameData = {
        title: gameJson.title ?? game.name,
        description: (gameJson.description ?? game.description) as string,
        items: gameJson.items ?? [],
        timeLimit: gameJson.timeLimit,
        showImages: gameJson.showImages ?? false,
      };

      return response.status(200).json({
        success: true,
        message: 'Game retrieved successfully',
        data: responseData,
      });
    } catch (error: unknown) {
      console.error('Get game error:', error);
      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(500).json({
        success: false,
        message: 'Failed to retrieve game',
        errors: message,
      });
    }
  }

  // Create and persist a new Rank Order game (Original JSON-based method)
  static async create(request: Request, response: Response) {
    try {
      const validated = CreateRankOrderSchema.parse(
        request.body,
      ) as RankOrderGameData;

      // require authentication: ensure creator id is available from request
      // Note: validateAuth middleware should set request.user
      const anyRequest = request as unknown as { user?: { user_id?: string } };
      const creatorId = anyRequest.user?.user_id;

      if (!creatorId) {
        return response
          .status(401)
          .json({ success: false, message: 'Authentication required' });
      }

      // find rank-order game template
      const template = await prisma.gameTemplates.findUnique({
        where: { slug: 'rank-order' },
      });
      if (!template)
        throw new ErrorResponse(
          StatusCodes.NOT_FOUND,
          'Game template not found',
        );

      // Generate unique name by appending timestamp and random string
      const uniqueName = `${validated.title}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const created = await prisma.games.create({
        data: {
          name: uniqueName,
          description: validated.description || undefined,
          thumbnail_image: '',
          game_template_id: template.id,
          creator_id: creatorId,
          is_published: false,
          game_json: validated as unknown as Prisma.InputJsonValue,
        },
        select: { id: true, name: true },
      });

      return response
        .status(201)
        .json({ success: true, message: 'Game created', data: created });
    } catch (error: unknown) {
      console.error('Create game error:', error);

      if (error instanceof ErrorResponse) {
        return response
          .status(error.code)
          .json({ success: false, message: error.message });
      }

      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response
        .status(400)
        .json({ success: false, message: message || 'Failed to create game' });
    }
  }

  // NEW: Create game with file uploads (FormData)
  static async createWithFiles(request: Request, response: Response) {
    try {
      console.log('=== Create Rank Order with Files ===');
      console.log('Body:', request.body);
      console.log('Files:', request.files);

      // Get uploaded files
      const files = request.files as { [fieldname: string]: Express.Multer.File[] };
      const thumbnail = files?.['thumbnail']?.[0];

      if (!thumbnail) {
        return response.status(400).json({
          success: false,
          message: 'Thumbnail image is required',
        });
      }
      const thumbnailPath = `uploads/game/rank-order/${thumbnail.filename}`;
      console.log('📸 Thumbnail path:', thumbnailPath);

      // Parse items from JSON string
      let itemsData;
      try {
        itemsData = JSON.parse(request.body.items);
      } catch (error) {
        return response.status(400).json({
          success: false,
          message: 'Invalid items data format',
        });
      }

      // Process items with their images
      const processedItems = itemsData.map((item: any, index: number) => {
        const itemImageKey = `itemImage_${index}`;
        const itemImage = files?.[itemImageKey]?.[0];

        return {
          id: item.id,
          content: item.content,
          correctOrder: item.correctOrder,
          imageUrl: itemImage ? `uploads/game/rank-order/${itemImage.filename}` : '',
        };
      });

      // Construct game data
      const gameData = {
        title: request.body.title,
        description: request.body.description || '',
        items: processedItems,
        timeLimit: request.body.timeLimit ? parseInt(request.body.timeLimit) : undefined,
        showImages: processedItems.some((item: any) => item.imageUrl),
      };

      // Validate with schema
      const validated = CreateRankOrderSchema.parse(gameData);

      // Get user ID
      const anyRequest = request as unknown as { user?: { user_id?: string } };
      const creatorId = anyRequest.user?.user_id;

      if (!creatorId) {
        return response.status(401).json({
          success: false,
          message: 'Authentication required',
        });
      }

      // Find rank-order template
      const template = await prisma.gameTemplates.findUnique({
        where: { slug: 'rank-order' },
      });

      if (!template) {
        return response.status(404).json({
          success: false,
          message: 'Game template not found',
        });
      }

      // Generate unique name
      const uniqueName = `${validated.title}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      // Create game in database
      const created = await prisma.games.create({
        data: {
          name: uniqueName,
          description: validated.description || '',
          thumbnail_image: thumbnailPath, // ← Save path yang benar
          game_template_id: template.id,
          creator_id: creatorId,
          is_published: false,
          game_json: validated as unknown as Prisma.InputJsonValue,
        },
        select: { 
          id: true, 
          name: true,
          thumbnail_image: true,
        },
      });
      console.log('✅ Game created with thumbnail:', created.thumbnail_image);

      return response.status(201).json({
        success: true,
        message: 'Game created successfully',
        data: created,
      });

    } catch (error: unknown) {
      console.error('Create game with files error:', error);

      if (error instanceof ErrorResponse) {
        return response.status(error.code).json({
          success: false,
          message: error.message,
        });
      }

      const message = error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(400).json({
        success: false,
        message: message || 'Failed to create game',
      });
    }
  }

  // Original update method (JSON-based)
  static async update(request: Request, response: Response) {
    try {
      const { gameId } = request.params;
      const validated = CreateRankOrderSchema.parse(
        request.body,
      ) as RankOrderGameData;

      const anyRequest = request as unknown as { user?: { user_id?: string } };
      const userId = anyRequest.user?.user_id;

      if (!userId) {
        return response
          .status(401)
          .json({ success: false, message: 'Authentication required' });
      }

      // Check if game exists and user is the creator
      const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: { 
          id: true, 
          creator_id: true,
          game_template: { select: { slug: true } }
        },
      });

      if (!game) {
        return response.status(404).json({
          success: false,
          message: 'Game not found',
        });
      }

      if (game.game_template.slug !== 'rank-order') {
        return response.status(400).json({
          success: false,
          message: 'Invalid game type',
        });
      }

      if (game.creator_id !== userId) {
        return response.status(403).json({
          success: false,
          message: 'You do not have permission to edit this game',
        });
      }

      // Update game
      const updated = await prisma.games.update({
        where: { id: gameId },
        data: {
          name: validated.title,
          description: validated.description || undefined,
          game_json: validated as unknown as Prisma.InputJsonValue,
        },
        select: { id: true, name: true },
      });

      return response.status(200).json({
        success: true,
        message: 'Game updated successfully',
        data: updated,
      });
    } catch (error: unknown) {
      console.error('Update game error:', error);

      if (error instanceof ErrorResponse) {
        return response
          .status(error.code)
          .json({ success: false, message: error.message });
      }

      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(400).json({
        success: false,
        message: message || 'Failed to update game',
      });
    }
  }

  // NEW: Update game with file uploads (FormData)
  static async updateWithFiles(request: Request, response: Response) {
    try {
      const { gameId } = request.params;
      
      console.log('=== Update Rank Order with Files ===');
      console.log('Game ID:', gameId);
      console.log('Body:', request.body);
      console.log('Files:', request.files);

      // Get user ID
      const anyRequest = request as unknown as { user?: { user_id?: string } };
      const userId = anyRequest.user?.user_id;

      if (!userId) {
        return response.status(401).json({
          success: false,
          message: 'Authentication required',
        });
      }

      // Check if game exists and user is creator
      const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: { 
          id: true, 
          creator_id: true,
          thumbnail_image: true,
          game_json: true,
          game_template: { select: { slug: true } }
        },
      });

      if (!game) {
        return response.status(404).json({
          success: false,
          message: 'Game not found',
        });
      }

      if (game.game_template.slug !== 'rank-order') {
        return response.status(400).json({
          success: false,
          message: 'Invalid game type',
        });
      }

      if (game.creator_id !== userId) {
        return response.status(403).json({
          success: false,
          message: 'You do not have permission to edit this game',
        });
      }

      // Get uploaded files
      const files = request.files as { [fieldname: string]: Express.Multer.File[] };
      const thumbnail = files?.['thumbnail']?.[0];

      // Parse items from JSON string
      let itemsData;
      try {
        itemsData = JSON.parse(request.body.items);
      } catch (error) {
        return response.status(400).json({
          success: false,
          message: 'Invalid items data format',
        });
      }

      // Process items with their images
      const processedItems = itemsData.map((item: any, index: number) => {
        const itemImageKey = `itemImage_${index}`;
        const itemImage = files?.[itemImageKey]?.[0];

        return {
          id: item.id,
          content: item.content,
          correctOrder: item.correctOrder,
          imageUrl: itemImage ? `uploads/game/rank-order/${itemImage.filename}` : (item.imageUrl || ''),
        };
      });

      // Construct game data
      const gameData = {
        title: request.body.title,
        description: request.body.description || '',
        items: processedItems,
        timeLimit: request.body.timeLimit ? parseInt(request.body.timeLimit) : undefined,
        showImages: processedItems.some((item: any) => item.imageUrl),
      };

      // Validate with schema
      const validated = CreateRankOrderSchema.parse(gameData);

      // Determine thumbnail path
      const thumbnailPath = thumbnail 
        ? `uploads/game/rank-order/${thumbnail.filename}`
        : game.thumbnail_image;

      // Update game
      const updated = await prisma.games.update({
        where: { id: gameId },
        data: {
          name: validated.title,
          description: validated.description || '',
          thumbnail_image: thumbnailPath,
          game_json: validated as unknown as Prisma.InputJsonValue,
        },
        select: { 
          id: true, 
          name: true,
          thumbnail_image: true,
        },
      });

      return response.status(200).json({
        success: true,
        message: 'Game updated successfully',
        data: updated,
      });

    } catch (error: unknown) {
      console.error('Update game with files error:', error);

      if (error instanceof ErrorResponse) {
        return response.status(error.code).json({
          success: false,
          message: error.message,
        });
      }

      const message = error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(400).json({
        success: false,
        message: message || 'Failed to update game',
      });
    }
  }

  // Publish game endpoint
  static async publish(request: Request, response: Response) {
    try {
      const { gameId } = request.params;

      // Check authentication
      const anyRequest = request as unknown as { user?: { user_id?: string } };
      const userId = anyRequest.user?.user_id;

      if (!userId) {
        return response.status(401).json({
          success: false,
          message: 'Authentication required',
        });
      }

      // Find game and verify ownership
      const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: { 
          id: true, 
          creator_id: true, 
          is_published: true,
          game_template: { select: { slug: true } }
        },
      });

      if (!game) {
        return response.status(404).json({
          success: false,
          message: 'Game not found',
        });
      }

      if (game.game_template.slug !== 'rank-order') {
        return response.status(400).json({
          success: false,
          message: 'Invalid game type',
        });
      }

      if (game.creator_id !== userId) {
        return response.status(403).json({
          success: false,
          message: 'You do not have permission to publish this game',
        });
      }

      // Update publish status
      const updated = await prisma.games.update({
        where: { id: gameId },
        data: { is_published: true },
        select: { id: true, name: true, is_published: true },
      });

      return response.status(200).json({
        success: true,
        message: 'Game published successfully',
        data: updated,
      });
    } catch (error: unknown) {
      console.error('Publish game error:', error);
      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(500).json({
        success: false,
        message: 'Failed to publish game',
        errors: message,
      });
    }
  }

  // Play game endpoint - gets gameplay data without answers
  static async play(request: Request, response: Response) {
    try {
      const { gameId } = request.params;

      console.log('Attempting to play game with ID:', gameId);

      // Fetch game from database
      const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: {
          id: true,
          name: true,
          description: true,
          game_json: true,
          is_published: true,
          game_template: { select: { slug: true } },
        },
      });

      console.log('Game found:', game ? 'Yes' : 'No');

      if (!game) {
        return response.status(404).json({
          success: false,
          message: 'Game not found',
        });
      }

      if (game.game_template.slug !== 'rank-order') {
        return response.status(400).json({
          success: false,
          message: 'Invalid game type',
        });
      }

      if (!game.is_published) {
        return response.status(403).json({
          success: false,
          message: 'Game is not published yet',
        });
      }

      const gameJson = game.game_json as unknown as RankOrderGameData | null;

      if (!gameJson) {
        return response.status(404).json({
          success: false,
          message: 'Game data not found',
        });
      }

      // Get gameplay data (without correct answers)
      const gameplay = RankOrderController.getGameplay(gameJson);

      return response.status(200).json({
        success: true,
        message: 'Game loaded successfully',
        data: {
          id: game.id,
          name: game.name,
          description: game.description,
          gameplay,
        },
      });
    } catch (error: unknown) {
      console.error('Play game error:', error);
      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      return response.status(500).json({
        success: false,
        message: 'Failed to load game',
        errors: message,
      });
    }
  }
}