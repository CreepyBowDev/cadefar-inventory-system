// CU54 · PDF de la etiqueta (10 cm x 7 cm) para pegar en la caja del medicamento.
import PDFDocument from 'pdfkit';
import { fileURLToPath } from 'node:url';

const fuente = fileURLToPath(new URL('../resources/fonts/NotoSans-Regular.ttf', import.meta.url));
const CM = 28.3465;

export const generarEtiquetaPdf = etiqueta => new Promise((resolve, reject) => {
    const ancho = 10 * CM, alto = 7 * CM, m = 10;
    const doc = new PDFDocument({ size: [ancho, alto], margin: m, font: fuente,
        info: { Title: `CADEFAR · Etiqueta venta ${etiqueta.idVenta}`, Author: 'CADEFAR', Creator: 'CADEFAR' } });
    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    try {
        const w = ancho - 2 * m;
        doc.rect(4, 4, ancho - 8, alto - 8).lineWidth(1).strokeColor('#16645c').stroke();
        doc.rect(4, 4, ancho - 8, 20).fill('#16645c');
        doc.fillColor('#ffffff').fontSize(10).text('FARMACIA CADEFAR · Indicaciones de uso', m, 9, { width: w, align: 'center' });
        let y = 30;
        doc.fillColor('#172b36').fontSize(12).text(etiqueta.medicamento, m, y, { width: w, ellipsis: true, lineBreak: false });
        y += 15;
        if (etiqueta.presentacion) { doc.fontSize(7.5).fillColor('#52636b').text(etiqueta.presentacion, m, y, { width: w, lineBreak: false, ellipsis: true }); y += 11; }
        doc.fillColor('#172b36').fontSize(9.5)
            .text(`Tomar: ${etiqueta.dosis} cada ${etiqueta.intervaloHoras} horas por ${etiqueta.dias} día(s)`, m, y, { width: w });
        y += 14;
        doc.fontSize(8).fillColor('#52636b').text('Horarios:', m, y);
        y += 10;
        const caja = Math.min(44, (w - 4 * (etiqueta.horarios.length - 1)) / etiqueta.horarios.length);
        etiqueta.horarios.forEach((hora, i) => {
            const x = m + i * (caja + 4);
            doc.roundedRect(x, y, caja, 18, 3).fill('#e8f1ef');
            doc.fillColor('#16645c').fontSize(10).text(hora, x, y + 3.5, { width: caja, align: 'center' });
        });
        y += 24;
        doc.fillColor('#172b36').fontSize(8.5)
            .text(`Desde ${etiqueta.fechaInicio} hasta ${etiqueta.fechaFin}  ·  ${etiqueta.totalTomas} tomas en total`, m, y, { width: w });
        y += 12;
        if (etiqueta.indicaciones) { doc.fontSize(8).text(`Indicaciones: ${etiqueta.indicaciones}`, m, y, { width: w, height: 20, ellipsis: true }); y += 20; }
        doc.fontSize(7).fillColor('#52636b')
            .text(`Vence: ${etiqueta.vencimiento} · Existencia ${etiqueta.codigoExistencia}${etiqueta.receta ? ' · ' + etiqueta.receta : ''} · Venta #${etiqueta.idVenta}`, m, alto - 26, { width: w, lineBreak: false, ellipsis: true });
        if (etiqueta.advertencias.length) {
            doc.fillColor('#b42318').fontSize(7).text(`⚠ ${etiqueta.advertencias[0]}`, m, alto - 17, { width: w, lineBreak: false, ellipsis: true });
        }
        doc.end();
    } catch (error) { doc.destroy(); reject(error); }
});
