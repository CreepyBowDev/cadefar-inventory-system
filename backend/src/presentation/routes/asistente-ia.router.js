// CU60 · Consultar al asistente de IA de CADEFAR (todos los roles; cada rol ve solo sus consultas)
import { Router } from 'express';
import { asistenteIaController } from '../controllers/asistente-ia.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';

export const asistenteIaRouter = Router();
asistenteIaRouter.use(authMiddleware);
asistenteIaRouter.use(requireRole(ROLES.ADMINISTRADOR, ROLES.REGENTE, ROLES.VENDEDOR));
asistenteIaRouter.get('/estado', asistenteIaController.estado);
asistenteIaRouter.post('/preguntar', asistenteIaController.preguntar);
