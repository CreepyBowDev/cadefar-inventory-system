// CU59 · Alertar duplicidad de principio activo en la venta
import { z } from 'zod';
import { duplicidadPrincipioService } from '../../business/services/duplicidad-principio.service.js';
import { AppError } from '../../shared/errors/app-error.js';

const schema = z.object({
    idsMedicamento: z.array(z.number().int().positive().max(2147483647)).min(1).max(50)
}).strict();

export class duplicidadPrincipioController {
    static async verificar(req, res, next) {
        try {
            const resultado = schema.safeParse(req.body);
            if (!resultado.success) throw new AppError('Datos inválidos', 400, resultado.error.issues);
            const data = await duplicidadPrincipioService.verificar(resultado.data.idsMedicamento);
            return res.status(200).json({ data });
        } catch (error) { next(error); }
    }
}
