// CU57 · Enviar alertas automáticas por Telegram
// Cliente mínimo de la API de bots de Telegram (sin dependencias nuevas: fetch de Node).
const TIMEOUT_MS = 10000;

export const escaparHtml = texto => String(texto ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const enviarMensajeTelegram = async ({ token, chatId, texto }) => {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS);
    try {
        const respuesta = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: texto, parse_mode: 'HTML', disable_web_page_preview: true }),
            signal: controlador.signal
        });
        const cuerpo = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok || !cuerpo.ok) {
            // Nunca devolver el token: solo la descripción que entrega Telegram.
            throw new Error(cuerpo.description || `Telegram respondió ${respuesta.status}`);
        }
        return cuerpo.result?.message_id;
    } catch (error) {
        if (error.name === 'AbortError') throw new Error('Telegram no respondió a tiempo');
        throw error;
    } finally { clearTimeout(temporizador); }
};
