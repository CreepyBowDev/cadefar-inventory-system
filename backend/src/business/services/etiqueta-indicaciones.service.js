// CU54 · Generar etiqueta de indicaciones de uso
// No crea tablas: la etiqueta se genera a partir de la venta confirmada y de la
// posología que indica el Vendedor. Es una indicación de uso para el paciente,
// no reemplaza a la receta médica (CU31/CU32).
import { ventaService } from './venta.service.js';
import { AppError } from '../../shared/errors/app-error.js';
import { obtenerFechaComercial, obtenerFechaEfectivaVencimiento } from '../../shared/utils/vencimiento.js';

const toPlain = registro => registro.get ? registro.get({ plain: true }) : registro;

const sumarDias = (fecha, dias) => {
    const [a, m, d] = fecha.split('-').map(Number);
    const resultado = new Date(Date.UTC(a, m - 1, d + dias));
    return resultado.toISOString().slice(0, 10);
};
const fechaCorta = fecha => fecha.split('-').reverse().join('/');

// Calcula las horas de toma dentro de un día a partir de la hora de inicio.
export const calcularHorarios = (horaInicio, intervaloHoras) => {
    const [h, m] = horaInicio.split(':').map(Number);
    const inicio = h * 60 + m;
    const tomas = 24 / intervaloHoras;
    return Array.from({ length: tomas }, (_, i) => {
        const minutos = (inicio + i * intervaloHoras * 60) % 1440;
        return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
    });
};

export class etiquetaIndicacionesService {
    static async generar(idVenta, datos) {
        const venta = toPlain(await ventaService.getVentaById(idVenta));
        if (venta.estado_operacion !== 'CONFIRMADA') {
            throw new AppError('Solo se generan etiquetas de ventas confirmadas', 409);
        }
        const detalle = venta.detallesVenta.find(d => d.id_detalle_venta === datos.idDetalleVenta);
        if (!detalle) throw new AppError('El producto no pertenece a esta venta', 404);

        const existencia = detalle.existencia;
        const medicamento = existencia?.medicamento;
        const fechaInicio = datos.fechaInicio || obtenerFechaComercial();
        const fechaFin = sumarDias(fechaInicio, datos.dias - 1);
        const horarios = calcularHorarios(datos.horaInicio, datos.intervaloHoras);
        const totalTomas = horarios.length * datos.dias;

        const vencimiento = existencia
            ? obtenerFechaEfectivaVencimiento(existencia.fecha_vencimiento, existencia.precision_vencimiento)
            : null;
        const advertencias = [];
        if (vencimiento && vencimiento < fechaInicio) {
            advertencias.push(`El medicamento ya está vencido (${fechaCorta(vencimiento)}): no debe usarse`);
        } else if (vencimiento && vencimiento <= fechaFin) {
            advertencias.push(`El medicamento vence (${fechaCorta(vencimiento)}) antes de terminar el tratamiento`);
        }
        const receta = venta.recetas?.find(r => r.id_receta === detalle.id_receta);

        return {
            idVenta: venta.id_venta,
            idDetalleVenta: detalle.id_detalle_venta,
            medicamento: medicamento ? `${medicamento.nombre_comercial}` : 'Medicamento',
            presentacion: medicamento ? [medicamento.forma_farmaceutica, medicamento.presentacion].filter(Boolean).join(' · ') : '',
            cantidadVendida: detalle.cantidad,
            codigoExistencia: existencia?.codigo_existencia || '',
            vencimiento: vencimiento ? fechaCorta(vencimiento) : '—',
            dosis: datos.dosis,
            intervaloHoras: datos.intervaloHoras,
            dias: datos.dias,
            horarios,
            totalTomas,
            fechaInicio: fechaCorta(fechaInicio),
            fechaFin: fechaCorta(fechaFin),
            indicaciones: datos.indicaciones || '',
            receta: receta ? `Receta #${receta.id_receta}` : null,
            advertencias
        };
    }
}
