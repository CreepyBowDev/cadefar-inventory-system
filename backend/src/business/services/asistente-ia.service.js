// CU60 · Consultar al asistente de IA de CADEFAR
// El usuario pregunta en lenguaje natural ("¿qué vence este mes?"). Gemini
// decide qué consulta del sistema necesita (function calling), el backend la
// ejecuta con los MISMOS servicios y permisos del rol, y Gemini redacta la
// respuesta. El asistente solo CONSULTA: no registra, modifica ni elimina datos.
import { Op } from 'sequelize';
import db from '../../data/models/index.js';
import { inventarioService } from './inventario.service.js';
import { medicamentoService } from './medicamento.service.js';
import { reporteService } from './reporte.service.js';
import { reporteValidator } from '../validators/reporte.validator.js';
import { AppError } from '../../shared/errors/app-error.js';
import { ROLES } from '../../shared/constants/roles.js';
import { obtenerFechaComercial } from '../../shared/utils/vencimiento.js';

const { ADMINISTRADOR: ADM, REGENTE: REG, VENDEDOR: VEN } = ROLES;
const MAX_RONDAS = 4;
const MAX_ITEMS = 25;
const TIMEOUT_MS = 30000;      // tiempo máximo por llamada a un modelo
const PRESUPUESTO_MS = 60000;  // tiempo máximo por defecto de una ronda (con respaldos)
const fecha = { type: 'STRING', description: 'Fecha en formato YYYY-MM-DD' };
const recortar = lista => ({ total: lista.length, items: lista.slice(0, MAX_ITEMS) });

// Herramientas de solo lectura. Cada una indica qué roles pueden usarla.
const HERRAMIENTAS = [
    {
        roles: [ADM, REG, VEN],
        declaracion: { name: 'buscar_medicamento', description: 'Busca medicamentos por nombre comercial o código y devuelve su stock vendible y sus existencias con vencimiento.',
            parameters: { type: 'OBJECT', properties: { texto: { type: 'STRING', description: 'Nombre o parte del nombre del medicamento' } }, required: ['texto'] } },
        ejecutar: async ({ texto }) => {
            const { data } = await inventarioService.getInventario({ nombreComercial: String(texto).slice(0, 150) });
            return recortar(data.map(m => ({ codigo: m.codigoMedicamento, nombre: m.nombreComercial, presentacion: m.presentacion,
                activo: m.estado, stockVendible: m.stockVendible, stockFisico: m.stockFisico, stockMinimo: m.stockMinimo,
                existencias: (m.existencias || []).map(e => ({ codigo: e.codigoExistencia, vence: e.fechaEfectivaVencimiento, vencida: e.vencida, unidades: e.stockFisico })) })));
        }
    },
    {
        roles: [ADM, REG, VEN],
        declaracion: { name: 'buscar_por_principio_activo', description: 'Lista los medicamentos que contienen un principio activo (por ejemplo paracetamol o ibuprofeno).',
            parameters: { type: 'OBJECT', properties: { principio: { type: 'STRING', description: 'Nombre del principio activo' } }, required: ['principio'] } },
        ejecutar: async ({ principio }) => {
            const principios = await db.PrincipioActivo.findAll({ where: { nombre: { [Op.like]: `%${String(principio).slice(0, 100)}%` } }, attributes: ['id_principio_activo', 'nombre'], limit: 10 });
            if (!principios.length) return { total: 0, items: [], mensaje: 'No existe ese principio activo en el catálogo' };
            const medicamentos = await medicamentoService.getMedicamentos({ idPrincipioActivo: principios.map(p => p.id_principio_activo) });
            return recortar(medicamentos.map(m => ({ codigo: m.codigoMedicamento, nombre: m.nombreComercial, activo: m.estado, condicionVenta: m.condicionVenta,
                composicion: m.composicion.map(c => `${c.principioActivo?.nombre} ${Number(c.cantidadPrincipioActivo)} ${c.unidadPrincipioActivo}`) })));
        }
    },
    {
        roles: [ADM, REG, VEN],
        declaracion: { name: 'consultar_stock_bajo', description: 'Medicamentos activos cuyo stock vendible está en o por debajo del stock mínimo (para reponer).' },
        ejecutar: async () => {
            const { data } = await inventarioService.getStockBajo({});
            return recortar(data.map(m => ({ nombre: m.nombreComercial, stockVendible: m.stockVendible, stockMinimo: m.stockMinimo, faltaParaMinimo: Math.max(0, m.stockMinimo - m.stockVendible) })));
        }
    },
    {
        roles: [ADM, REG],
        declaracion: { name: 'consultar_proximos_a_vencer', description: 'Existencias con unidades que vencen dentro de los próximos 3 meses.' },
        ejecutar: async () => {
            const { data } = await inventarioService.getProximosAVencer({});
            return recortar(data.map(e => ({ medicamento: e.medicamento.nombreComercial, existencia: e.codigoExistencia, vence: e.fechaEtiquetaNormalizada, unidades: e.stockFisico })));
        }
    },
    {
        roles: [ADM, REG],
        declaracion: { name: 'consultar_vencidos', description: 'Existencias vencidas que todavía tienen unidades físicas sin retirar.' },
        ejecutar: async () => {
            const { data } = await inventarioService.getVencidos({});
            return recortar(data.map(e => ({ medicamento: e.medicamento.nombreComercial, existencia: e.codigoExistencia, vencio: e.fechaEfectivaVencimiento, unidades: e.stockFisico })));
        }
    },
    {
        roles: [ADM],
        declaracion: { name: 'resumen_ventas', description: 'Resumen de ventas (cantidad e importe por estado) entre dos fechas.',
            parameters: { type: 'OBJECT', properties: { desde: fecha, hasta: fecha }, required: ['desde', 'hasta'] } },
        ejecutar: async ({ desde, hasta }, auditoria) => resumenReporte('ventas', { desde, hasta }, auditoria)
    },
    {
        roles: [ADM],
        declaracion: { name: 'resumen_compras', description: 'Resumen de compras (cantidad e importe) entre dos fechas.',
            parameters: { type: 'OBJECT', properties: { desde: fecha, hasta: fecha }, required: ['desde', 'hasta'] } },
        ejecutar: async ({ desde, hasta }, auditoria) => resumenReporte('compras', { desde, hasta }, auditoria)
    },
    {
        roles: [ADM, REG],
        declaracion: { name: 'resumen_perdidas', description: 'Resumen de pérdidas por retiros (vencimiento o daño) entre dos fechas.',
            parameters: { type: 'OBJECT', properties: { desde: fecha, hasta: fecha }, required: ['desde', 'hasta'] } },
        ejecutar: async ({ desde, hasta }, auditoria) => resumenReporte('perdidas', { desde, hasta }, auditoria)
    }
];

// Reutiliza la validación y el servicio de los reportes CU38/CU39/CU41.
const resumenReporte = async (tipo, { desde, hasta }, auditoria) => {
    const validar = { ventas: 'validateVentas', compras: 'validateCompras', perdidas: 'validatePerdidas' }[tipo];
    const consultar = { ventas: 'consultarVentas', compras: 'consultarCompras', perdidas: 'consultarPerdidas' }[tipo];
    const validacion = reporteValidator[validar]({ desde: String(desde), hasta: String(hasta), limite: '1' });
    if (!validacion.success) return { error: 'Fechas inválidas: use YYYY-MM-DD y que desde no sea mayor que hasta' };
    const resultado = await reporteService[consultar](validacion.data, auditoria);
    return { periodo: { desde, hasta }, resumen: resultado.data.resumen, cantidadRegistros: resultado.paginacion.total };
};

const NOMBRE_ROL = { [ADM]: 'Administrador', [REG]: 'Regente (farmacéutico)', [VEN]: 'Vendedor' };

const instrucciones = (idRol, nombreUsuario) => `Eres el asistente virtual de la Farmacia CADEFAR (Bolivia).
Hoy es ${obtenerFechaComercial()}. Hablas con ${nombreUsuario}, rol ${NOMBRE_ROL[idRol]}.
Reglas:
- Responde SIEMPRE en español, breve y claro. Usa listas cortas cuando haya varios elementos. Moneda: Bs.
- Para datos del sistema usa SOLO las herramientas disponibles; nunca inventes cantidades, fechas ni medicamentos.
- Si una herramienta devuelve vacío, dilo. Si hay más resultados de los mostrados, indícalo.
- Solo puedes CONSULTAR. Si te piden registrar, modificar, anular o eliminar algo, explica en qué pantalla de CADEFAR hacerlo.
- Si piden algo que su rol no permite consultar, indica que no tiene permiso.
- No des diagnósticos ni recomendaciones médicas o de dosis: indica que eso corresponde a un profesional de salud o al Regente con la receta.
- Si la pregunta no tiene relación con la farmacia, responde amablemente que solo ayudas con CADEFAR.`;

const esperar = (ms) => new Promise(r => setTimeout(r, ms));

// Modelos a probar en orden: el principal y luego los de respaldo (GEMINI_MODELOS_RESPALDO, separados por coma)
const modelosDisponibles = () => {
    const principal = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';
    const respaldo = (process.env.GEMINI_MODELOS_RESPALDO ?? 'gemini-3.5-flash-lite,gemini-3.6-flash,gemini-flash-lite-latest,gemini-4-hydrogen,gemini-3.8-flash')
        .split(',').map(m => m.trim()).filter(Boolean);
    return [...new Set([principal, ...respaldo])];
};

const llamarModelo = async (modelo, { contents, herramientas, sistema }, limiteMs) => {
    const controlador = new AbortController();
    const reloj = setTimeout(() => controlador.abort(), limiteMs);
    const inicio = Date.now();
    try {
        const respuesta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
            method: 'POST', signal: controlador.signal,
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY?.trim() },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents,
                tools: [{ functionDeclarations: herramientas.map(h => h.declaracion) }],
                generationConfig: { temperature: 0.2, maxOutputTokens: 1024 } })
        });
        const cuerpo = await respuesta.json().catch(() => ({}));
        console.info(`[asistente-ia] ${modelo} HTTP ${respuesta.status} en ${Date.now() - inicio} ms`);
        return { status: respuesta.status, ok: respuesta.ok, cuerpo };
    } catch (error) {
        if (error.name === 'AbortError') {
            console.warn(`[asistente-ia] ${modelo} sin respuesta en ${limiteMs} ms, se prueba el siguiente modelo`);
            return { status: 504, ok: false, cuerpo: { error: { message: 'tiempo de espera agotado' } } };
        }
        throw error;
    } finally { clearTimeout(reloj); }
};

// Reintenta ante saturación (503/500), pasa al modelo de respaldo si uno falla o se demora, con un límite total de tiempo
const llamarGemini = async (datos, PRESUPUESTO_MS = 60000) => {
    const inicio = Date.now();
    let ultimoError = null;
    try {
        for (const modelo of modelosDisponibles()) {
            for (let intento = 1; intento <= 2; intento++) {
                const restante = PRESUPUESTO_MS - (Date.now() - inicio);
                if (restante < 3000) break;
                const { status, ok, cuerpo } = await llamarModelo(modelo, datos, Math.min(TIMEOUT_MS, restante));
                if (ok) {
                    const contenido = cuerpo.candidates?.[0]?.content;
                    if (contenido?.parts?.length) return contenido;
                    ultimoError = { status: 502, mensaje: 'respuesta vacía' };
                    break;
                }
                ultimoError = { status, mensaje: cuerpo.error?.message || String(status) };
                if (![404, 429, 500, 503, 504].includes(status)) throw new AppError(`El servicio de IA respondió con error: ${ultimoError.mensaje}`, 502);
                if (status !== 503 && status !== 500) break; // 404, 429 o demora: pasar al siguiente modelo
                if (intento < 2) await esperar(1200);
            }
            if (PRESUPUESTO_MS - (Date.now() - inicio) < 3000) break;
        }
    } catch (error) {
        if (error instanceof AppError) throw error;
        console.error('[asistente-ia] error de conexión:', error.message);
        throw new AppError('No se pudo conectar con el servicio de IA. Verifique la conexión a internet.', 503);
    }
    if (ultimoError?.status === 429) throw new AppError('El asistente alcanzó el límite gratuito de consultas. Intente en unos minutos.', 503);
    if (ultimoError?.status === 504) throw new AppError('El asistente tardó demasiado en responder. Intente de nuevo.', 504);
    throw new AppError('El servicio de IA de Google está saturado en este momento. Intente de nuevo en unos segundos.', 503);
};

// ---------- Respaldo sin IA: si Gemini no responde, el servidor arma la respuesta con los datos consultados ----------
const NOTA_BASICO = '\n\n*Respuesta en modo básico: el servicio de IA de Google no respondió a tiempo.*';
const bs = v => `Bs ${Number(v || 0).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dmy = f => (f ? String(f).slice(0, 10).split('-').reverse().join('/') : '');
const lista = (r, fila) => {
    if (r?.error) return r.error;
    if (!r?.items?.length) return 'No se encontraron registros.';
    const extra = r.total > r.items.length ? `\n- … y ${r.total - r.items.length} más` : '';
    return r.items.map(i => `- ${fila(i)}`).join('\n') + extra;
};
const formatearResultado = (nombre, args, r) => {
    const periodo = r?.periodo ? `del ${dmy(r.periodo.desde)} al ${dmy(r.periodo.hasta)}` : '';
    const z = r?.resumen;
    switch (nombre) {
        case 'resumen_ventas':
            if (!z) return r?.error ?? 'No se pudo obtener el resumen de ventas.';
            return `**Ventas ${periodo}:**\n- Confirmadas: ${z.confirmadas?.cantidad ?? 0} (${bs(z.confirmadas?.importe)})\n- Pendientes: ${z.pendientes?.cantidad ?? 0} (${bs(z.pendientes?.importe)})\n- Anuladas: ${(z.anuladasConfirmadas?.cantidad ?? 0) + (z.anuladasSinConfirmar?.cantidad ?? 0)}\n- **Total vendido: ${bs(z.totalVentasRealizadas)}**`;
        case 'resumen_compras':
            if (!z) return r?.error ?? 'No se pudo obtener el resumen de compras.';
            return `**Compras ${periodo}:**\n- Confirmadas: ${z.confirmadas?.cantidad ?? 0} (${bs(z.confirmadas?.importe)})\n- Anuladas: ${z.anuladas?.cantidad ?? 0} (${bs(z.anuladas?.importe)})\n- **Total comprado: ${bs(z.totalComprasRealizadas)}**`;
        case 'resumen_perdidas':
            if (!z) return r?.error ?? 'No se pudo obtener el resumen de pérdidas.';
            return `**Pérdidas ${periodo}:**\n- Por vencimiento: ${z.vencimiento?.cantidadRetiros ?? 0} retiros, ${z.vencimiento?.cantidadRetirada ?? 0} unidades (${bs(z.vencimiento?.perdida)})\n- Por daño: ${z.dano?.cantidadRetiros ?? 0} retiros, ${z.dano?.cantidadRetirada ?? 0} unidades (${bs(z.dano?.perdida)})\n- **Pérdida total: ${bs(z.perdidaTotal)}**`;
        case 'consultar_stock_bajo':
            return `**Medicamentos para reponer:**\n${lista(r, i => `**${i.nombre}**: ${i.stockVendible} disponibles (mínimo ${i.stockMinimo}, faltan ${i.faltaParaMinimo})`)}`;
        case 'consultar_proximos_a_vencer':
            return `**Próximos a vencer:**\n${lista(r, i => `**${i.medicamento}** (${i.existencia}): ${i.unidades} unidades, vence ${dmy(i.vence)}`)}`;
        case 'consultar_vencidos':
            return `**Vencidos pendientes de retiro:**\n${lista(r, i => `**${i.medicamento}** (${i.existencia}): ${i.unidades} unidades, venció ${dmy(i.vencio)}`)}`;
        case 'buscar_por_principio_activo':
            return `**Medicamentos con ${args.principio}:**\n${lista(r, i => `**${i.nombre}** (${i.condicionVenta === 'RECETA_MEDICA' ? 'con receta' : 'venta libre'}): ${i.composicion.join(' + ')}`)}`;
        case 'buscar_medicamento':
            return `**Resultado para "${args.texto}":**\n${lista(r, i => `**${i.nombre}**: ${i.stockVendible} disponibles para venta (mínimo ${i.stockMinimo})`)}`;
        default: return '';
    }
};

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const sinTildes = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const periodoDe = texto => {
    const hoy = obtenerFechaComercial();
    const [a, m] = hoy.split('-').map(Number);
    const finMes = (anio, mes) => `${anio}-${String(mes).padStart(2, '0')}-${String(new Date(Date.UTC(anio, mes, 0)).getUTCDate()).padStart(2, '0')}`;
    if (/\bhoy\b/.test(texto)) return { desde: hoy, hasta: hoy };
    if (/\bayer\b/.test(texto)) { const d = new Date(Date.parse(hoy + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10); return { desde: d, hasta: d }; }
    if (/semana/.test(texto)) return { desde: new Date(Date.parse(hoy + 'T12:00:00Z') - 6 * 86400000).toISOString().slice(0, 10), hasta: hoy };
    const idx = MESES.findIndex(mes => texto.includes(mes) || (mes === 'septiembre' && texto.includes('setiembre')));
    if (idx >= 0) {
        const mes = idx + 1, anioTxt = texto.match(/\b(20\d\d)\b/)?.[1];
        const anio = anioTxt ? Number(anioTxt) : (mes > m ? a - 1 : a);
        const hasta = finMes(anio, mes);
        return { desde: `${anio}-${String(mes).padStart(2, '0')}-01`, hasta: hasta > hoy ? hoy : hasta };
    }
    return { desde: `${a}-${String(m).padStart(2, '0')}-01`, hasta: hoy }; // por defecto: este mes
};
const PALABRAS_VACIAS = new Set(['cuanto', 'cuantos', 'cuantas', 'hay', 'tenemos', 'queda', 'quedan', 'stock', 'del', 'de', 'la', 'el', 'los', 'las', 'que', 'tiene', 'tienen', 'medicamento', 'medicamentos', 'unidades', 'existe', 'existen', 'busca', 'buscar', 'sobre', 'para', 'con', 'una', 'un']);
const interpretar = mensaje => {
    const t = sinTildes(mensaje);
    if (/repon|stock bajo|bajo stock|agotad|falta|minimo/.test(t)) return ['consultar_stock_bajo', {}];
    if (/por vencer|proxim|a vencer|va a vencer|van a vencer/.test(t)) return ['consultar_proximos_a_vencer', {}];
    if (/vencid|caducad/.test(t)) return ['consultar_vencidos', {}];
    if (/perdid|merma|retir|dano|danad/.test(t)) return ['resumen_perdidas', periodoDe(t)];
    if (/compr/.test(t)) return ['resumen_compras', periodoDe(t)];
    if (/vend|venta|factur|ingres/.test(t)) return ['resumen_ventas', periodoDe(t)];
    const pa = t.match(/(?:principio activo|contiene[n]?|con)\s+([a-z]{4,})/);
    if (pa && /principio|contiene/.test(t)) return ['buscar_por_principio_activo', { principio: pa[1] }];
    const palabras = t.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !PALABRAS_VACIAS.has(w));
    if (/stock|hay|tenemos|queda|existencia|busca/.test(t) && palabras.length) return ['buscar_medicamento', { texto: palabras[0] }];
    return null;
};
const modoBasico = async (mensaje, herramientas, auditoria) => {
    const intencion = interpretar(mensaje);
    if (!intencion) return null;
    const [nombre, args] = intencion;
    const herramienta = herramientas.find(h => h.declaracion.name === nombre);
    if (!herramienta) return { respuesta: 'Su rol no tiene permiso para esa consulta.' + NOTA_BASICO, consultasUsadas: [] };
    const resultado = await herramienta.ejecutar(args, auditoria);
    console.info(`[asistente-ia] modo básico: ${nombre}`);
    return { respuesta: formatearResultado(nombre, args, resultado) + NOTA_BASICO, consultasUsadas: [nombre] };
};

export class asistenteIaService {
    static configurado() { return Boolean(process.env.GEMINI_API_KEY?.trim()); }

    static async preguntar({ mensaje, historial = [] }, usuario, auditoria) {
        if (!this.configurado()) throw new AppError('El asistente de IA no está configurado: falta GEMINI_API_KEY en el .env del backend', 503);
        const herramientas = HERRAMIENTAS.filter(h => h.roles.includes(usuario.idRol));
        const contents = [
            ...historial.map(m => ({ role: m.rol === 'asistente' ? 'model' : 'user', parts: [{ text: m.texto }] })),
            { role: 'user', parts: [{ text: mensaje }] }
        ];
        const consultasUsadas = [];
        const resultadosObtenidos = [];
        for (let ronda = 0; ronda <= MAX_RONDAS; ronda++) {
            let contenido;
            try {
                contenido = await llamarGemini({ contents, herramientas, sistema: instrucciones(usuario.idRol, usuario.nombreUsuario) }, ronda === 0 ? 60000 : 40000);
            } catch (error) {
                if (!(error instanceof AppError) || ![502, 503, 504].includes(error.statusCode)) throw error;
                if (resultadosObtenidos.length) {
                    console.info('[asistente-ia] respuesta armada con los datos ya consultados');
                    return { respuesta: resultadosObtenidos.map(r => formatearResultado(r.nombre, r.args, r.resultado)).filter(Boolean).join('\n\n') + NOTA_BASICO, consultasUsadas };
                }
                const basico = await modoBasico(mensaje, herramientas, auditoria);
                if (basico) return basico;
                throw error;
            }
            const llamadas = contenido.parts.filter(p => p.functionCall);
            if (!llamadas.length) {
                const texto = contenido.parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
                return { respuesta: texto || 'No encontré una respuesta para esa pregunta.', consultasUsadas };
            }
            if (ronda === MAX_RONDAS) break;
            contents.push(contenido); // se conserva tal cual (incluye firmas de razonamiento de Gemini 3)
            const respuestas = [];
            for (const { functionCall } of llamadas) {
                const herramienta = herramientas.find(h => h.declaracion.name === functionCall.name);
                let resultado;
                try {
                    // Una herramienta fuera del rol simplemente no existe para el modelo.
                    const t = Date.now();
                    resultado = herramienta ? await herramienta.ejecutar(functionCall.args || {}, auditoria)
                        : { error: 'El usuario no tiene permiso para esta consulta' };
                    console.info(`[asistente-ia] herramienta ${functionCall.name} en ${Date.now() - t} ms`);
                } catch (error) {
                    console.error(`[asistente-ia] herramienta ${functionCall.name} falló:`, error.message);
                    resultado = { error: 'La consulta no se pudo completar' };
                }
                consultasUsadas.push(functionCall.name);
                resultadosObtenidos.push({ nombre: functionCall.name, args: functionCall.args || {}, resultado });
                respuestas.push({ functionResponse: { name: functionCall.name, response: { resultado },
                    ...(functionCall.id ? { id: functionCall.id } : {}) } });
            }
            contents.push({ role: 'user', parts: respuestas });
        }
        return { respuesta: 'La pregunta requiere demasiadas consultas. Intente con una pregunta más concreta.', consultasUsadas };
    }
}
