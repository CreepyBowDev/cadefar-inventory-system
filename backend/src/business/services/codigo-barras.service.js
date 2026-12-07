// CU56 · Buscar medicamento escaneando el código de barras
import db from '../../data/models/index.js';
import { AppError } from '../../shared/errors/app-error.js';
import { medicamentoService } from './medicamento.service.js';

const { Medicamento } = db;

export class codigoBarrasService {
    // Vendedor/Regente/Administrador: el lector o la cámara entregan el código
    // y se devuelve el medicamento del catálogo al que pertenece.
    static async buscar(codigoBarras) {
        const medicamento = await Medicamento.findOne({ where: { codigo_barras: codigoBarras }, attributes: ['id_medicamento', 'estado'] });
        if (!medicamento) throw new AppError('No hay ningún medicamento registrado con ese código de barras', 404);
        if (!medicamento.estado) throw new AppError('El medicamento de ese código de barras está inactivo', 409);
        return medicamentoService.getMedicamentoById(medicamento.id_medicamento);
    }

    // Regente: asigna (o quita con null) el código de barras de un medicamento.
    static async asignar(idMedicamento, codigoBarras) {
        return db.sequelize.transaction(async transaction => {
            const medicamento = await Medicamento.findByPk(idMedicamento, { transaction, lock: transaction.LOCK.UPDATE });
            if (!medicamento) throw new AppError('Medicamento no encontrado', 404);
            if (codigoBarras) {
                const otro = await Medicamento.findOne({ where: { codigo_barras: codigoBarras }, attributes: ['id_medicamento', 'nombre_comercial'], transaction });
                if (otro && otro.id_medicamento !== idMedicamento) {
                    throw new AppError(`Ese código de barras ya pertenece a ${otro.nombre_comercial}`, 409);
                }
            }
            await medicamento.update({ codigo_barras: codigoBarras }, { transaction });
            return medicamentoService.getMedicamentoById(idMedicamento, transaction);
        });
    }
}
