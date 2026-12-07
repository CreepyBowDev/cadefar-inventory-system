// CU58 · Leer receta con la cámara (OCR)
// A partir del texto que reconoce el OCR, busca los datos típicos de una receta
// médica boliviana. Todo dato encontrado es una SUGERENCIA: el usuario debe
// revisarlo y corregirlo antes de registrar la receta (CU31).

const MESES = { ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3, abr: 4, abril: 4, may: 5, mayo: 5, jun: 6, junio: 6,
  jul: 7, julio: 7, ago: 8, agosto: 8, sep: 9, sept: 9, septiembre: 9, setiembre: 9, oct: 10, octubre: 10, nov: 11, noviembre: 11, dic: 12, diciembre: 12 };
const dos = n => String(n).padStart(2, '0');
const limpiar = v => v.replace(/[|_*•:;]+/g, ' ').replace(/\s+/g, ' ').trim();
const tituloPropio = v => limpiar(v).toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, e, l) => e + l.toUpperCase());
const fechaValida = (a, m, d) => a >= 1900 && a <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(a, m, 0)).getUTCDate();

// Valor que sigue a una etiqueta en la misma línea ("Paciente: Juan Pérez")
const despuesDe = (lineas, etiquetas) => {
  for (const linea of lineas) {
    const m = linea.match(new RegExp(`(?:^|\\s)(?:${etiquetas})\\s*[:.\\-]?\\s*(.+)$`, 'i'));
    if (m && limpiar(m[1]).length >= 3) return limpiar(m[1]);
  }
  return '';
};

const buscarFecha = texto => {
  const numerica = texto.match(/\b(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{2,4})\b/);
  if (numerica) {
    let [, d, m, a] = numerica.map(Number);
    if (a < 100) a += 2000;
    if (fechaValida(a, m, d)) return `${a}-${dos(m)}-${dos(d)}`;
  }
  const larga = texto.match(/\b(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(?:de|del)?\s*(\d{4})\b/i);
  if (larga) {
    const m = MESES[larga[2].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
    const d = Number(larga[1]), a = Number(larga[3]);
    if (m && fechaValida(a, m, d)) return `${a}-${dos(m)}-${dos(d)}`;
  }
  return '';
};

export const extraerDatosReceta = (textoOcr) => {
  const texto = String(textoOcr || '');
  const lineas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const datos = {};

  // Número de receta: "Receta N° 12345", "Nro. 4587", "No 001-234"
  const numero = texto.match(/(?:^|\s)(?:receta\s*)?(?:n[°º]\.?|no\.|nro\.?|n[úu]mero)\s*[:.]?\s*([A-Z0-9\-/]*\d[A-Z0-9\-/]*)/i);
  // Respaldo: el OCR a veces lee mal el símbolo "N°" (N*, Nº, N?): aceptar "Receta" + hasta 3 signos + número
  const numeroRespaldo = texto.match(/receta\s*\S{0,3}\s*[:.]?\s*(\d[\d\-/]{2,30})/i);
  if (numero) datos.numeroReceta = numero[1];
  else if (numeroRespaldo) datos.numeroReceta = numeroRespaldo[1];

  // Fecha: 05/12/2026, 5-12-26 o "5 de diciembre de 2026"
  const fecha = buscarFecha(texto);
  if (fecha) datos.fechaReceta = fecha;

  // Paciente
  const paciente = despuesDe(lineas, 'paciente|nombre del paciente|sr\\.?|sra\\.?|nombre');
  if (paciente) {
    // Un nombre solo lleva letras: quitar Edad/CI y los signos sueltos que agrega el OCR (—, |, ~)
    const nombre = tituloPropio(paciente.replace(/\b(edad|c\.?\s*i\.?|ci|fecha)\b.*$/i, '').replace(/[^\p{L}\s'.-]/gu, ' ').replace(/[\s.'-]+$/u, ''));
    if (nombre.length >= 3) datos.nombrePaciente = nombre.slice(0, 150);
  }

  // Documento: "C.I. 1234567 SC", "CI: 7654321-1A"
  const ci = texto.match(/\bc\.?\s*i\.?\s*(?:n[°ºo.]{1,2})?\s*[:.]?\s*(\d{5,10}(?:\s*-\s*\w{1,3})?(?:\s+(?:SC|LP|CB|OR|PT|CH|TJ|BE|PD))?)/i);
  if (ci) datos.documentoPaciente = limpiar(ci[1]).toUpperCase();

  // Médico: "Dr. Juan Pérez", "Dra. Ana López", "Médico: ..."
  const medico = texto.match(/(?:^|\s)([Dd][Rr][Aa]?\.?[ \t]+[A-ZÁÉÍÓÚÑ][\p{L}.]+(?:[ \t]+[A-ZÁÉÍÓÚÑ][\p{L}.]+){0,3})/u) ||
    texto.match(/\bm[ée]dico\s*(?:tratante)?\s*[:.]?\s*([\p{L} .]{5,80})/iu);
  if (medico) datos.nombreMedico = tituloPropio(medico[1]).replace(/^Dra?\.?/i, m => m.endsWith('.') ? m : `${m}.`).slice(0, 150);

  // Modalidad (si la receta la indica)
  const modalidad = texto.match(/\b(receta\s+(?:valorada|controlada|simple|retenida|archivada)|psicotr[oó]pico|estupefaciente)\b/i);
  if (modalidad) datos.modalidad = tituloPropio(modalidad[1]);

  return datos;
};

export const ETIQUETAS_CAMPOS = { numeroReceta: 'Número de receta', fechaReceta: 'Fecha de receta', nombrePaciente: 'Nombre del paciente',
  documentoPaciente: 'Documento del paciente', nombreMedico: 'Nombre del médico', modalidad: 'Modalidad' };
