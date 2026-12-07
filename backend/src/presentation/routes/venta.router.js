import { Router } from 'express';
import { ventaController } from '../controllers/venta.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';
import { recetaRouter } from './receta.router.js';
import { duplicidadPrincipioController } from '../controllers/duplicidad-principio.controller.js';
import { etiquetaIndicacionesController } from '../controllers/etiqueta-indicaciones.controller.js';

export const ventaRouter = Router();
ventaRouter.use(authMiddleware);
ventaRouter.use(requireRole(ROLES.ADMINISTRADOR, ROLES.REGENTE, ROLES.VENDEDOR));
ventaRouter.use('/:idVenta/recetas', recetaRouter);
// CU59 · Alertar duplicidad de principio activo en la venta (Vendedor y Regente)
ventaRouter.post('/verificar-duplicidad', requireRole(ROLES.VENDEDOR, ROLES.REGENTE), duplicidadPrincipioController.verificar);
ventaRouter.get('/', ventaController.getVentas);
ventaRouter.get('/:idVenta', ventaController.getVentaById);
ventaRouter.post('/', requireRole(ROLES.VENDEDOR), ventaController.createVenta);
ventaRouter.post('/:idVenta/confirmar', requireRole(ROLES.VENDEDOR), ventaController.confirmarVenta);
ventaRouter.post('/:idVenta/anular', requireRole(ROLES.ADMINISTRADOR), ventaController.anularVenta);
// CU54 · Generar etiqueta de indicaciones de uso (Vendedor y Regente)
ventaRouter.post('/:idVenta/etiqueta', requireRole(ROLES.VENDEDOR, ROLES.REGENTE), etiquetaIndicacionesController.previsualizar);
ventaRouter.post('/:idVenta/etiqueta.pdf', requireRole(ROLES.VENDEDOR, ROLES.REGENTE), etiquetaIndicacionesController.descargarPdf);
