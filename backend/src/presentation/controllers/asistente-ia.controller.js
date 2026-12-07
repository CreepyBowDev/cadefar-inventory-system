// CU60 · Consultar al asistente de IA de CADEFAR
import { z } from 'zod';
import { asistenteIaService } from '../../business/services/asistente-ia.service.js';
import { AppError } from '../../shared/errors/app-error.js';
import { ejecutarConAuditoria } from '../../shared/utils/auditoria-http.js';

const texto = max => z.string().trim().min(1).max(max);
const schema = z.object({
    mensaje: texto(500),
    historial: z.array(z.object({ rol: z.enum(['usuario', 'asistente']), texto: texto(4000) }).strict()).max(10).default([])
}).strict();

export class asistenteIaController {
    static estado(req, res) {
        return res.status(200).json({ data: { configurado: asistenteIaService.configurado() } });
    }

    static async preguntar(req, res, next) {
        try {
            const validacion = schema.safeParse(req.body);
            if (!validacion.success) throw new AppError('Escriba una pregunta de hasta 500 caracteres', 400, validacion.error.issues);
            const data = await ejecutarConAuditoria(req, auditoria =>
                asistenteIaService.preguntar(validacion.data, req.usuario, auditoria));
            return res.status(200).json({ data });
        } catch (error) { next(error); }
    }
}
