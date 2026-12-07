// CU59 · Alertar duplicidad de principio activo en la venta
import db from '../models/index.js';

const { ComposicionMedicamento, PrincipioActivo, Medicamento } = db;

export class duplicidadPrincipioRepository {
    // Composición (principio activo) de un grupo de medicamentos.
    static async findComposicion(idsMedicamento) {
        return ComposicionMedicamento.findAll({
            where: { id_medicamento: idsMedicamento },
            attributes: ['id_medicamento', 'id_principio_activo', 'cantidad_principio_activo', 'unidad_principio_activo'],
            include: [
                { model: PrincipioActivo, as: 'principioActivo', attributes: ['id_principio_activo', 'nombre'] },
                { model: Medicamento, as: 'medicamento', attributes: ['id_medicamento', 'nombre_comercial'] }
            ],
            order: [['id_principio_activo', 'ASC'], ['id_medicamento', 'ASC']]
        });
    }
}
