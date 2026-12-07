// CU56 · Buscar medicamento escaneando el código de barras
import { z } from 'zod';
import { codigoBarrasService } from '../../business/services/codigo-barras.service.js';
import { AppError } from '../../shared/errors/app-error.js';

// EAN-8, UPC-A, EAN-13, ITF-14 y Code 128 alfanumérico corto
const codigoSchema = z.string().trim().regex(/^[0-9A-Za-z-]{4,32}$/, 'El código de barras debe tener de 4 a 32 letras, números o guiones');
const idSchema = z.coerce.number().int().positive().max(2147483647);
const validar = resultado => {
    if (!resultado.success) throw new AppError('Datos inválidos', 400, resultado.error.issues);
    return resultado.data;
};

export class codigoBarrasController {
    static async buscar(req, res, next) {
        try {
            const codigo = validar(codigoSchema.safeParse(req.params.codigoBarras));
            return res.status(200).json({ data: await codigoBarrasService.buscar(codigo) });
        } catch (error) { next(error); }
    }

    static async asignar(req, res, next) {
        try {
            const idMedicamento = validar(idSchema.safeParse(req.params.idMedicamento));
            const { codigoBarras } = validar(z.object({ codigoBarras: codigoSchema.nullable() }).strict().safeParse(req.body));
            const medicamento = await codigoBarrasService.asignar(idMedicamento, codigoBarras || null);
            return res.status(200).json({ message: codigoBarras ? 'Código de barras asignado' : 'Código de barras retirado', data: medicamento });
        } catch (error) { next(error); }
    }
}
