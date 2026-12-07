// CU54 · Generar etiqueta de indicaciones de uso
import { etiquetaIndicacionesService } from '../../business/services/etiqueta-indicaciones.service.js';
import { etiquetaIndicacionesValidator } from '../../business/validators/etiqueta-indicaciones.validator.js';
import { generarEtiquetaPdf } from '../../shared/utils/etiqueta-indicaciones-pdf.js';
import { AppError } from '../../shared/errors/app-error.js';

const validar = resultado => {
    if (!resultado.success) throw new AppError('Datos inválidos', 400, resultado.error.issues);
    return resultado.data;
};

export class etiquetaIndicacionesController {
    // Vista previa (JSON) de la etiqueta calculada
    static async previsualizar(req, res, next) {
        try {
            const { idVenta } = validar(etiquetaIndicacionesValidator.validateId(req.params));
            const datos = validar(etiquetaIndicacionesValidator.validateEtiqueta(req.body));
            const etiqueta = await etiquetaIndicacionesService.generar(idVenta, datos);
            return res.status(200).json({ data: etiqueta });
        } catch (error) { next(error); }
    }

    // PDF listo para imprimir
    static async descargarPdf(req, res, next) {
        try {
            const { idVenta } = validar(etiquetaIndicacionesValidator.validateId(req.params));
            const datos = validar(etiquetaIndicacionesValidator.validateEtiqueta(req.body));
            const etiqueta = await etiquetaIndicacionesService.generar(idVenta, datos);
            const archivo = await generarEtiquetaPdf(etiqueta);
            return res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store',
                'Content-Disposition': `attachment; filename="CADEFAR-ETIQUETA-${idVenta}-${datos.idDetalleVenta}.pdf"` }).send(archivo);
        } catch (error) { next(error); }
    }
}
