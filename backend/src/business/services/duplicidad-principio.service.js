// CU59 · Alertar duplicidad de principio activo en la venta
// Usa la composición ya registrada (CU19). No bloquea la venta: solo advierte
// al Vendedor que dos medicamentos distintos comparten un principio activo.
import { duplicidadPrincipioRepository } from '../../data/repositories/duplicidad-principio.repository.js';

const toPlain = r => r.get ? r.get({ plain: true }) : r;

export class duplicidadPrincipioService {
    static async verificar(idsMedicamento) {
        const ids = [...new Set(idsMedicamento)];
        const filas = (await duplicidadPrincipioRepository.findComposicion(ids)).map(toPlain);

        // Agrupar por principio activo
        const porPrincipio = new Map();
        for (const fila of filas) {
            const clave = fila.id_principio_activo;
            if (!porPrincipio.has(clave)) {
                porPrincipio.set(clave, { idPrincipioActivo: clave, principioActivo: fila.principioActivo?.nombre, medicamentos: [] });
            }
            porPrincipio.get(clave).medicamentos.push({
                idMedicamento: fila.id_medicamento,
                nombreComercial: fila.medicamento?.nombre_comercial,
                concentracion: `${Number(fila.cantidad_principio_activo)} ${fila.unidad_principio_activo}`
            });
        }

        // Duplicidad = mismo principio activo en 2 o más medicamentos distintos
        const duplicados = [...porPrincipio.values()].filter(p => p.medicamentos.length > 1)
            .map(p => ({ ...p, mensaje: `${p.principioActivo} está en ${p.medicamentos.length} medicamentos de esta venta: ${p.medicamentos.map(m => m.nombreComercial).join(', ')}. Riesgo de doble dosis.` }));

        const conComposicion = new Set(filas.map(f => f.id_medicamento));
        const sinComposicion = ids.filter(id => !conComposicion.has(id));

        return { hayDuplicidad: duplicados.length > 0, duplicados, sinComposicion };
    }
}
