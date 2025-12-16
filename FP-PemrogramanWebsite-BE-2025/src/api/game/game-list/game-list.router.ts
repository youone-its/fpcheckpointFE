/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable import/no-default-export */
import { Router } from 'express';
import { QuizController } from './quiz/quiz.controller';
import RankOrderRouter from './rank-order';

const GameListRouter = Router();

console.log('🎮 GameListRouter initialized');

GameListRouter.use('/quiz', QuizController);
GameListRouter.use('/rank-order', RankOrderRouter);

console.log('✅ Rank-order router registered at /rank-order');

export default GameListRouter;