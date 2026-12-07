// CU60 · Consultar al asistente de IA de CADEFAR
// Burbuja de chat disponible en todas las pantallas. El historial vive solo en
// esta pestaña (no se guarda en la base de datos).
import { useEffect, useRef, useState } from 'react';
import { api } from '../../../api/api.js';
import { getApiErrorMessage } from '../../../utils/apiError.js';
import escudoCadefar from '../../../assets/images/brand/escudo-cadefar-160.png';
import './asistente-ia.css';

const SUGERENCIAS = {
  1: ['¿Cuánto vendimos este mes?', '¿Qué medicamentos vencen pronto?', '¿Qué hay que reponer?'],
  2: ['¿Qué medicamentos vencen pronto?', '¿Hay vencidos sin retirar?', '¿Qué medicamentos tienen paracetamol?'],
  3: ['¿Hay stock de paracetamol?', '¿Qué medicamentos tienen ibuprofeno?', '¿Qué productos están con stock bajo?']
};
const NOMBRES_CONSULTA = { buscar_medicamento: 'inventario', buscar_por_principio_activo: 'composición', consultar_stock_bajo: 'stock bajo',
  consultar_proximos_a_vencer: 'próximos a vencer', consultar_vencidos: 'vencidos', resumen_ventas: 'reporte de ventas',
  resumen_compras: 'reporte de compras', resumen_perdidas: 'reporte de pérdidas' };

// Negritas (**texto**) y listas simples, sin interpretar HTML.
const Formato = ({ texto }) => texto.split('\n').map((linea, i) => {
  const vineta = /^\s*[-*•]\s+/.test(linea);
  const partes = linea.replace(/^\s*[-*•]\s+/, '').replaceAll('`', '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    .map((p, j) => p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <strong key={j}>{p.slice(2, -2)}</strong>
      : p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <em key={j}>{p.slice(1, -1)}</em> : <span key={j}>{p}</span>);
  return vineta ? <li key={i}>{partes}</li> : linea.trim() ? <p key={i}>{partes}</p> : null;
});

export const AsistenteIa = ({ usuario }) => {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [configurado, setConfigurado] = useState(null);
  const fin = useRef(null);

  useEffect(() => {
    if (!abierto || configurado !== null) return;
    api.get('/asistente-ia/estado').then(r => setConfigurado(r.data.data.configurado)).catch(() => setConfigurado(false));
  }, [abierto, configurado]);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [mensajes, pensando]);

  const enviar = async (pregunta) => {
    const limpio = pregunta.trim();
    if (!limpio || pensando) return;
    const historial = mensajes.filter(m => !m.error).slice(-10).map(({ rol, texto: t }) => ({ rol, texto: t.slice(0, 4000) }));
    setMensajes(actual => [...actual, { rol: 'usuario', texto: limpio }]);
    setTexto(''); setPensando(true);
    try {
      const { data } = await api.post('/asistente-ia/preguntar', { mensaje: limpio.slice(0, 500), historial });
      setMensajes(actual => [...actual, { rol: 'asistente', texto: data.data.respuesta, consultas: data.data.consultasUsadas }]);
    } catch (fallo) {
      setMensajes(actual => [...actual, { rol: 'asistente', error: true, texto: getApiErrorMessage(fallo, 'No se pudo obtener respuesta del asistente.') }]);
    } finally { setPensando(false); }
  };

  if (!usuario) return null;
  return <>
    {abierto && <section className="asistente-ia" role="dialog" aria-label="Asistente de IA de CADEFAR">
      <header className="asistente-ia__cabecera">
        <div className="asistente-ia__titulo"><img src={escudoCadefar} alt="" className="asistente-ia__logo" /><div><strong>Asistente CADEFAR</strong><small>IA · solo consulta datos del sistema</small></div></div>
        <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar asistente">✕</button>
      </header>
      <div className="asistente-ia__mensajes">
        {configurado === false && <p className="asistente-ia__aviso">El asistente no está configurado. Falta <code>GEMINI_API_KEY</code> en el <code>.env</code> del backend.</p>}
        {!mensajes.length && <div className="asistente-ia__bienvenida">
          <p>Hola, <b>{usuario.nombreUsuario}</b>. Pregúntame sobre el inventario, vencimientos{usuario.idRol !== 3 ? ' o reportes' : ''} de la farmacia.</p>
          <div className="asistente-ia__sugerencias">{(SUGERENCIAS[usuario.idRol] || []).map(s => <button key={s} type="button" onClick={() => enviar(s)} disabled={!configurado}>{s}</button>)}</div>
        </div>}
        {mensajes.map((m, i) => <div key={i} className={`asistente-ia__msg asistente-ia__msg--${m.rol}${m.error ? ' asistente-ia__msg--error' : ''}`}>
          {m.rol === 'asistente' ? <div className="asistente-ia__texto"><Formato texto={m.texto} /></div> : m.texto}
          {m.consultas?.length > 0 && <small className="asistente-ia__fuente">Consultó: {[...new Set(m.consultas)].map(c => NOMBRES_CONSULTA[c] || c).join(', ')}</small>}
        </div>)}
        {pensando && <div className="asistente-ia__msg asistente-ia__msg--asistente asistente-ia__pensando">Consultando CADEFAR…</div>}
        <div ref={fin} />
      </div>
      <form className="asistente-ia__form" onSubmit={e => { e.preventDefault(); enviar(texto); }}>
        <input value={texto} onChange={e => setTexto(e.target.value)} maxLength={500} placeholder="Escribe tu pregunta…" aria-label="Pregunta para el asistente" disabled={pensando || configurado === false} />
        <button type="submit" className="button button--primary" disabled={pensando || !texto.trim() || configurado === false}>Enviar</button>
      </form>
    </section>}
    <button type="button" className="asistente-ia__burbuja" onClick={() => setAbierto(v => !v)} aria-expanded={abierto} aria-label="Abrir asistente de IA">{abierto ? '✕' : <img src={escudoCadefar} alt="" className="asistente-ia__burbuja-logo" />}</button>
  </>;
};
