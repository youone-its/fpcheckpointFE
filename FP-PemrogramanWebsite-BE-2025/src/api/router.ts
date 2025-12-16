/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable import/no-default-export */
import { Router } from 'express';
import { AuthController } from './auth/auth.controller';
import { GameController } from './game/game.controller';
import { UserController } from './user/user.controller';

const AppRouter = Router();

console.log('🚀 AppRouter: Initializing main router...');

AppRouter.use('/auth', AuthController);
console.log('✅ AppRouter: /auth registered');

AppRouter.use('/user', UserController);
console.log('✅ AppRouter: /user registered');

AppRouter.use('/game', GameController);
console.log('✅ AppRouter: /game registered');

export default AppRouter;