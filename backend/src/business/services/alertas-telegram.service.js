// CU57 · Enviar alertas automáticas por Telegram
// Cada día, a la hora configurada, el sistema envía al Regente (y a quien se
// configure) un resumen con: medicamentos con stock bajo (CU37), productos
// próximos a vencer en 30 días (CU33) y vencidos pendientes de retiro (CU34).
// No crea tablas: reutiliza las consultas de inventario existentes.
import { inventarioService } from './inventario.service.js';
import { AppError } from '../../shared/errors/app-error.js';
import { obtenerFechaComercial } from '../../shared/utils/vencimiento.js';
import { enviarMensajeTelegram, escaparHtml } from '../../shared/utils/telegram.js';

const MAX_ITEMS = 8;
const DIAS_PROXIMOS = 30;
const OFFSET_LA_PAZ_MIN = -4 * 60; // Bolivia: UTC-4 todo el año

const fechaCorta = iso => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—';
const sumarDias = (iso, dias) => {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
};
const lista = (items, render) => {
    if (!items.length) return '  ✅ Ninguno\n';
    const lineas = items.slice(0, MAX_ITEMS).map(i => `  • ${render(i)}`).join('\n');
    return `${lineas}\n${items.length > MAX_ITEMS ? `  … y ${items.length - MAX_ITEMS} más\n` : ''}`;
};

const config = () => ({
    token: process.env.TELEGRAM_BOT_TOKEN?.trim() || '',
    chatIds: (process.env.TELEGRAM_CHAT_ID || '').split(',').map(c => c.trim()).filter(Boolean),
    hora: /^([01]\d|2[0-3]):[0-5]\d$/.test(process.env.TELEGRAM_HORA_ALERTA || '') ? process.env.TELEGRAM_HORA_ALERTA : '08:00',
    activas: process.env.TELEGRAM_ALERTAS_ACTIVAS !== 'false'
});

let ultimoEnvio = null;
let temporizador = null;
let proximoEnvio = null;

export class alertasTelegramService {
    static async construirResumen(fechaComercial = obtenerFechaComercial()) {
        const [stockBajo, proximos, vencidos] = await Promise.all([
            inventarioService.getStockBajo({}, fechaComercial),
            inventarioService.getProximosAVencer({}, fechaComercial),
            inventarioService.getVencidos({}, fechaComercial)
        ]);
        const limite = sumarDias(fechaComercial, DIAS_PROXIMOS);
        const proximos30 = proximos.data.filter(e => e.fechaEtiquetaNormalizada <= limite);
        return {
            fecha: fechaComercial,
            stockBajo: stockBajo.data.map(m => ({ nombre: m.nombreComercial, codigo: m.codigoMedicamento, stockVendible: m.stockVendible, stockMinimo: m.stockMinimo })),
            proximos: proximos30.map(e => ({ nombre: e.medicamento.nombreComercial, existencia: e.codigoExistencia, vence: e.fechaEtiquetaNormalizada, unidades: e.stockFisico })),
            vencidos: vencidos.data.map(e => ({ nombre: e.medicamento.nombreComercial, existencia: e.codigoExistencia, vence: e.fechaEfectivaVencimiento, unidades: e.stockFisico }))
        };
    }

    static formatearMensaje(r) {
        const total = r.stockBajo.length + r.proximos.length + r.vencidos.length;
        return `<b>💊 CADEFAR · Alertas del día ${fechaCorta(r.fecha)}</b>\n\n`
            + `<b>📉 Stock bajo (${r.stockBajo.length})</b>\n`
            + lista(r.stockBajo, m => `${escaparHtml(m.nombre)}: ${m.stockVendible} disp. (mín. ${m.stockMinimo})`)
            + `\n<b>⏳ Vencen en ${DIAS_PROXIMOS} días (${r.proximos.length})</b>\n`
            + lista(r.proximos, e => `${escaparHtml(e.nombre)} · ${escaparHtml(e.existencia)} · ${fechaCorta(e.vence)} · ${e.unidades} u.`)
            + `\n<b>⛔ Vencidos sin retirar (${r.vencidos.length})</b>\n`
            + lista(r.vencidos, e => `${escaparHtml(e.nombre)} · ${escaparHtml(e.existencia)} · ${e.unidades} u.`)
            + `\n${total ? '👉 Revise CADEFAR para reponer o registrar los retiros.' : '✅ Todo en orden.'}`;
    }

    static async enviar(origen = 'MANUAL') {
        const { token, chatIds } = config();
        if (!token || !chatIds.length) {
            throw new AppError('Las alertas por Telegram no están configuradas: falta TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID en el .env del backend', 503);
        }
        const resumen = await this.construirResumen();
        const texto = this.formatearMensaje(resumen);
        const resultados = await Promise.allSettled(chatIds.map(chatId => enviarMensajeTelegram({ token, chatId, texto })));
        const enviados = resultados.filter(r => r.status === 'fulfilled').length;
        const error = resultados.find(r => r.status === 'rejected')?.reason?.message || null;
        ultimoEnvio = { fechaHora: new Date().toISOString(), origen, enviados, destinatarios: chatIds.length, error };
        if (!enviados) throw new AppError(`No se pudo enviar la alerta: ${error}`, 502);
        return { ...ultimoEnvio, resumen: { stockBajo: resumen.stockBajo.length, proximos: resumen.proximos.length, vencidos: resumen.vencidos.length } };
    }

    static async estado() {
        const { token, chatIds, hora, activas } = config();
        const resumen = await this.construirResumen();
        return {
            configurado: Boolean(token && chatIds.length),
            activas, hora, destinatarios: chatIds.length,
            proximoEnvio, ultimoEnvio,
            vistaPrevia: this.formatearMensaje(resumen)
        };
    }

    // Programa el envío diario a la hora de Bolivia, sin librerías externas.
    static programar() {
        const { token, chatIds, hora, activas } = config();
        if (temporizador) clearTimeout(temporizador);
        if (!activas || !token || !chatIds.length) { proximoEnvio = null; return; }
        const [h, m] = hora.split(':').map(Number);
        const ahora = Date.now();
        const local = new Date(ahora + OFFSET_LA_PAZ_MIN * 60000);
        let objetivo = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), h, m) - OFFSET_LA_PAZ_MIN * 60000;
        if (objetivo <= ahora) objetivo += 24 * 3600000;
        proximoEnvio = new Date(objetivo).toISOString();
        temporizador = setTimeout(async () => {
            try { await this.enviar('AUTOMATICO'); console.log('Alerta diaria de Telegram enviada'); }
            catch (error) { console.error({ name: 'TelegramAlertaError', message: error.message }); }
            finally { this.programar(); }
        }, objetivo - ahora);
        temporizador.unref?.();
    }

    static detener() { if (temporizador) clearTimeout(temporizador); temporizador = null; }
}
