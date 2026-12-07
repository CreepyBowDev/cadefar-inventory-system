// CU55 · Consultar reportes por voz
// Convierte una frase en español ("reporte de ventas de noviembre en PDF") en
// los filtros que ya usan los reportes (CU38, CU39, CU41). No consulta datos:
// solo arma la URL del reporte para que el backend lo genere como siempre.

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NUMEROS = { primero: 1, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, treinta: 30 };

const dos = n => String(n).padStart(2, '0');
const fecha = (a, m, d) => `${a}-${dos(m)}-${dos(d)}`;
const diasDelMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
const sumarDias = (iso, dias) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
};
const normalizar = texto => texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/setiembre/g, 'septiembre').replace(/[.,;:¿?¡!]/g, ' ')
  .replace(/\b(primero|uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|veinte|treinta)\b/g, p => String(NUMEROS[p]))
  .replace(/\s+/g, ' ').trim();

const mesEnTexto = t => MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t)) + 1;
const anioEnTexto = t => Number(t.match(/\b(20\d{2})\b/)?.[1]) || null;

export const interpretarComandoVoz = (texto, tipoActual = 'ventas', hoy = new Date().toISOString().slice(0, 10)) => {
  const t = normalizar(texto || '');
  if (!t) return { error: 'No se escuchó ningún comando.' };
  const [aHoy, mHoy] = hoy.split('-').map(Number);

  // 1. Qué reporte
  const tipo = /\bperdid|\bretir|\bmerma|\bdan/.test(t) ? 'perdidas'
    : /\bcompra/.test(t) ? 'compras' : /\bventa/.test(t) ? 'ventas' : tipoActual;

  // 2. Período
  const filtros = {};
  let periodo = '';
  const mesNombre = mesEnTexto(t);
  const anioDicho = anioEnTexto(t);
  const anioDelMes = m => anioDicho || (m > mHoy ? aHoy - 1 : aHoy);
  const rango = t.match(/\bdel? (\d{1,2})(?: de (\w+))? (?:al|hasta el|a) (\d{1,2})(?: de (\w+))?/);
  const ultimos = t.match(/\bultimos? (\d{1,3}) dias\b/);

  if (/\bhoy\b/.test(t)) { filtros.dia = hoy; periodo = 'hoy'; }
  else if (/\bayer\b/.test(t)) { filtros.dia = sumarDias(hoy, -1); periodo = 'ayer'; }
  else if (ultimos) { filtros.desde = sumarDias(hoy, -(Number(ultimos[1]) - 1)); filtros.hasta = hoy; periodo = `últimos ${ultimos[1]} días`; }
  else if (/\besta semana\b/.test(t)) { filtros.desde = sumarDias(hoy, -6); filtros.hasta = hoy; periodo = 'últimos 7 días'; }
  else if (rango && (mesNombre || rango[2] || rango[4])) {
    const m1 = rango[2] && MESES.indexOf(rango[2]) + 1 || rango[4] && MESES.indexOf(rango[4]) + 1 || mesNombre;
    const m2 = rango[4] && MESES.indexOf(rango[4]) + 1 || m1;
    if (!m1 || !m2) return { error: 'No entendí el mes del período.' };
    const a1 = anioDelMes(m1), a2 = anioDelMes(m2);
    const d1 = Number(rango[1]), d2 = Number(rango[3]);
    if (d1 < 1 || d1 > diasDelMes(a1, m1) || d2 < 1 || d2 > diasDelMes(a2, m2)) return { error: 'El día indicado no existe en ese mes.' };
    filtros.desde = fecha(a1, m1, d1); filtros.hasta = fecha(a2, m2, d2);
    if (filtros.desde > filtros.hasta) return { error: 'La fecha inicial es posterior a la final.' };
    periodo = `del ${filtros.desde} al ${filtros.hasta}`;
  }
  else if (mesNombre && t.match(new RegExp(`\\b(\\d{1,2}) de ${MESES[mesNombre - 1]}\\b`))) {
    const d = Number(t.match(new RegExp(`\\b(\\d{1,2}) de ${MESES[mesNombre - 1]}\\b`))[1]);
    const a = anioDelMes(mesNombre);
    if (d < 1 || d > diasDelMes(a, mesNombre)) return { error: 'El día indicado no existe en ese mes.' };
    filtros.dia = fecha(a, mesNombre, d); periodo = filtros.dia;
  }
  else if (mesNombre) { filtros.mes = `${anioDelMes(mesNombre)}-${dos(mesNombre)}`; periodo = `${MESES[mesNombre - 1]} ${anioDelMes(mesNombre)}`; }
  else if (/\beste mes\b/.test(t)) { filtros.mes = `${aHoy}-${dos(mHoy)}`; periodo = 'este mes'; }
  else if (/\bmes pasado\b|\bmes anterior\b/.test(t)) {
    const m = mHoy === 1 ? 12 : mHoy - 1, a = mHoy === 1 ? aHoy - 1 : aHoy;
    filtros.mes = `${a}-${dos(m)}`; periodo = 'mes pasado';
  }
  else if (/\beste ano\b/.test(t) || anioDicho) {
    const a = anioDicho || aHoy;
    filtros.desde = `${a}-01-01`; filtros.hasta = a === aHoy ? hoy : `${a}-12-31`; periodo = `año ${a}`;
  }
  else return { error: 'No entendí el período. Di por ejemplo "hoy", "noviembre", "mes pasado" o "del 1 al 15 de noviembre".' };

  // 3. Estado o motivo (opcional)
  if (tipo === 'perdidas') {
    if (/\bvencim|\bvencid/.test(t)) filtros.motivo = 'VENCIMIENTO';
    else if (/\bdan(o|os|ad)/.test(t)) filtros.motivo = 'DAÑO';
  } else if (/\bconfirmad/.test(t)) filtros.estadoOperacion = 'CONFIRMADA';
  else if (/\banulad/.test(t)) filtros.estadoOperacion = 'ANULADA';
  else if (/\bpendiente/.test(t) && tipo === 'ventas') filtros.estadoOperacion = 'PENDIENTE';

  // 4. Formato de exportación (opcional)
  const formato = /\bpdf\b/.test(t) ? 'PDF' : /\bexcel\b|\bxlsx\b/.test(t) ? 'XLSX' : /\bcsv\b/.test(t) ? 'CSV' : null;

  return { tipo, filtros, formato, periodo, texto: t };
};

export const describirComando = ({ tipo, filtros, formato, periodo }) => {
  const nombre = { ventas: 'Reporte de ventas', compras: 'Reporte de compras', perdidas: 'Consulta de pérdidas' }[tipo];
  const extra = filtros.estadoOperacion ? ` · ${filtros.estadoOperacion.toLowerCase()}s` : filtros.motivo ? ` · motivo ${filtros.motivo.toLowerCase()}` : '';
  return `${nombre} · ${periodo}${extra}${formato ? ` · exportar en ${formato}` : ''}`;
};
