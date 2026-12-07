// CU57 · Enviar alertas automáticas por Telegram
import { Router } from 'express';
import { alertasTelegramController } from '../controllers/alertas-telegram.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';

export const alertasTelegramRouter = Router();
alertasTelegramRouter.use(authMiddleware);
alertasTelegramRouter.use(requireRole(ROLES.ADMINISTRADOR, ROLES.REGENTE));
alertasTelegramRouter.get('/estado', alertasTelegramController.estado);
alertasTelegramRouter.post('/enviar', alertasTelegramController.enviar);
