// CU54 · Generar etiqueta de indicaciones de uso
import { z } from 'zod';
import { esFechaCivilValida } from '../../shared/utils/vencimiento.js';

const textoLinea = (max) => z.string().trim().min(1).max(max)
    .refine(valor => !/[\x00-\x1f\x7f<>]/.test(valor), 'No se permiten saltos de línea ni caracteres especiales');

const etiquetaSchema = z.object({
    idDetalleVenta: z.number().int().positive().max(2147483647),
    dosis: textoLinea(40),
    intervaloHoras: z.number().int().refine(valor => [4, 6, 8, 12, 24].includes(valor),
        'El intervalo debe ser 4, 6, 8, 12 o 24 horas'),
    dias: z.number().int().min(1, 'Mínimo 1 día').max(90, 'Máximo 90 días'),
    horaInicio: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida (HH:MM)'),
    fechaInicio: z.string().length(10).refine(esFechaCivilValida, 'Debe indicar una fecha válida YYYY-MM-DD').optional(),
    indicaciones: textoLinea(120).optional()
}).strict();

const idSchema = z.object({
    idVenta: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().positive().max(2147483647))
}).strict();

export class etiquetaIndicacionesValidator {
    static validateId(params) { return idSchema.safeParse(params); }
    static validateEtiqueta(body) { return etiquetaSchema.safeParse(body); }
}
