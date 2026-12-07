// CU57 · Enviar alertas automáticas por Telegram
// Muestra si el bot está configurado, la hora del envío diario, la vista previa
// del mensaje y permite enviar la alerta en este momento.
import { useEffect, useState } from 'react';
import { CatalogoState } from '../../../components/CatalogoState.jsx';
import { FeedbackMessage } from '../../../components/FeedbackMessage.jsx';
import { getApiErrorMessage } from '../../../utils/apiError.js';
import { api } from '../../../api/api.js';

const getEstado = async () => (await api.get('/alertas-telegram/estado')).data.data;
const enviarAhora = async () => (await api.post('/alertas-telegram/enviar', {})).data;
const fechaHora = iso => iso ? new Date(iso).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : '—';
// La vista previa viene en el HTML limitado de Telegram (<b>); se muestra como texto con negritas seguras.
const VistaPrevia = ({ texto }) => <pre className="telegram-preview">{texto.split(/(<b>.*?<\/b>)/g).map((parte, i) =>
  parte.startsWith('<b>') ? <strong key={i}>{decodificar(parte.slice(3, -4))}</strong> : <span key={i}>{decodificar(parte)}</span>)}</pre>;
const decodificar = t => t.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

export const AlertasTelegramPage = () => {
  const [estado, setEstado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let activo = true;
    setCargando(true); setError('');
    getEstado().then(d => { if (activo) setEstado(d); })
      .catch(f => { if (activo) setError(getApiErrorMessage(f)); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [revision]);

  const enviar = async () => {
    setEnviando(true); setError(''); setExito('');
    try { const r = await enviarAhora(); setExito(r.message); setRevision(v => v + 1); }
    catch (f) { setError(getApiErrorMessage(f)); }
    finally { setEnviando(false); }
  };

  return <div className="catalogo-page">
    <header className="page-heading"><div><h2>Alertas por Telegram</h2>
      <p>Cada día el sistema envía al Regente un resumen de stock bajo, productos próximos a vencer y vencidos sin retirar.</p></div></header>
    {cargando ? <CatalogoState loading message="Cargando estado de las alertas…" /> : !estado ? <CatalogoState title="No se pudo consultar" message={error} onRetry={() => setRevision(v => v + 1)} /> : <>
      <section className="catalogo-panel" aria-label="Estado de las alertas">
        <dl className="catalogo-detail">
          <div><dt>Bot de Telegram</dt><dd>{estado.configurado ? '✅ Configurado' : '⚠️ Sin configurar'}</dd></div>
          <div><dt>Envío automático diario</dt><dd>{estado.configurado && estado.activas ? `Activo · ${estado.hora} (hora de Bolivia)` : 'Inactivo'}</dd></div>
          <div><dt>Próximo envío</dt><dd>{fechaHora(estado.proximoEnvio)}</dd></div>
          <div><dt>Destinatarios</dt><dd>{estado.destinatarios}</dd></div>
          <div><dt>Último envío</dt><dd>{estado.ultimoEnvio ? `${fechaHora(estado.ultimoEnvio.fechaHora)} · ${estado.ultimoEnvio.origen === 'AUTOMATICO' ? 'automático' : 'manual'} · ${estado.ultimoEnvio.enviados}/${estado.ultimoEnvio.destinatarios} enviados` : 'Sin envíos desde que se inició el servidor'}</dd></div>
        </dl>
        {!estado.configurado && <p className="venta-aviso">Para activarlo, el administrador del sistema debe completar <code>TELEGRAM_BOT_TOKEN</code> y <code>TELEGRAM_CHAT_ID</code> en el archivo <code>.env</code> del backend y reiniciar el servidor.</p>}
        <FeedbackMessage message={error} />
        <FeedbackMessage message={exito} tone="success" />
        <div className="catalogo-form__actions">
          <button type="button" className="button button--secondary" onClick={() => setRevision(v => v + 1)} disabled={enviando}>Actualizar</button>
          <button type="button" className="button button--primary" onClick={enviar} disabled={enviando || !estado.configurado}>{enviando ? 'Enviando…' : '📨 Enviar alerta ahora'}</button>
        </div>
      </section>
      <section className="catalogo-panel" aria-label="Vista previa del mensaje">
        <div className="catalogo-toolbar"><div><h3>Vista previa del mensaje</h3><p>Así llegará el mensaje al celular, con los datos actuales del inventario.</p></div></div>
        <VistaPrevia texto={estado.vistaPrevia} />
      </section>
    </>}
  </div>;
};
