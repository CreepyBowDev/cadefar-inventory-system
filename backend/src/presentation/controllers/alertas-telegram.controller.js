// CU57 · Enviar alertas automáticas por Telegram
import { alertasTelegramService } from '../../business/services/alertas-telegram.service.js';

export class alertasTelegramController {
    static async estado(req, res, next) {
        try { return res.status(200).json({ data: await alertasTelegramService.estado() }); }
        catch (error) { next(error); }
    }

    static async enviar(req, res, next) {
        try {
            const data = await alertasTelegramService.enviar('MANUAL');
            return res.status(200).json({ message: `Alerta enviada a ${data.enviados} destinatario(s) de Telegram`, data });
        } catch (error) { next(error); }
    }
}
