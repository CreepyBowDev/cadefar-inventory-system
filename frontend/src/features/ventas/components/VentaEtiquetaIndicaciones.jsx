// CU54 · Generar etiqueta de indicaciones de uso
// El Vendedor indica la posología de un producto de la venta confirmada y el
// backend calcula los horarios y genera la etiqueta en PDF para la caja.
import { useState } from 'react';
import { FeedbackMessage } from '../../../components/FeedbackMessage.jsx';
import { getApiErrorMessage } from '../../../utils/apiError.js';
import { activarDescarga } from '../../../utils/activarDescarga.js';
import { previsualizarEtiqueta, descargarEtiqueta } from '../services/venta.service.js';

const INTERVALOS = [4, 6, 8, 12, 24];
const inicial = { idDetalleVenta: '', dosis: '', intervaloHoras: 8, dias: 7, horaInicio: '08:00', indicaciones: '' };

const mensajeError = async (failure) => {
  const data = failure.response?.data;
  if (data instanceof Blob) {
    try { const json = JSON.parse(await data.text()); return json.errors?.[0]?.message || json.message; } catch { /* sin cuerpo */ }
  }
  return failure.response?.data?.errors?.[0]?.message || getApiErrorMessage(failure);
};

export const VentaEtiquetaIndicaciones = ({ venta }) => {
  const [form, setForm] = useState({ ...inicial, idDetalleVenta: String(venta.detalles[0]?.idDetalleVenta ?? '') });
  const [vista, setVista] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const cambiar = (campo) => (event) => { setVista(null); setError(''); setForm(actual => ({ ...actual, [campo]: event.target.value })); };
  const datos = () => ({
    idDetalleVenta: Number(form.idDetalleVenta), dosis: form.dosis.trim(),
    intervaloHoras: Number(form.intervaloHoras), dias: Number(form.dias), horaInicio: form.horaInicio,
    ...(form.indicaciones.trim() ? { indicaciones: form.indicaciones.trim() } : {})
  });

  const previsualizar = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try { setVista((await previsualizarEtiqueta(venta.idVenta, datos())).data); }
    catch (failure) { setError(await mensajeError(failure)); }
    finally { setBusy(false); }
  };

  const descargar = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try { activarDescarga(await descargarEtiqueta(venta.idVenta, datos())); }
    catch (failure) { setError(await mensajeError(failure)); }
    finally { setBusy(false); }
  };

  return <section className="catalogo-panel etiqueta-panel" aria-label="Etiqueta de indicaciones de uso">
    <div className="catalogo-toolbar"><div><h3>Etiqueta de indicaciones de uso</h3>
      <p>Indica cómo debe tomarse el medicamento. El sistema calcula los horarios y genera la etiqueta para pegar en la caja.</p></div></div>
    <form className="catalogo-form etiqueta-form" onSubmit={previsualizar} aria-busy={busy}>
      <div className="etiqueta-form__grid">
        <div className="form-field etiqueta-form__producto"><label htmlFor="etq-detalle">Producto</label>
          <select id="etq-detalle" value={form.idDetalleVenta} onChange={cambiar('idDetalleVenta')} required>
            {venta.detalles.map(detalle => <option key={detalle.idDetalleVenta} value={detalle.idDetalleVenta}>
              {detalle.existencia?.medicamento?.nombreComercial || `Detalle #${detalle.idDetalleVenta}`} · {detalle.existencia?.codigoExistencia}</option>)}
          </select></div>
        <div className="form-field"><label htmlFor="etq-dosis">Dosis por toma</label>
          <input id="etq-dosis" maxLength={40} placeholder="Ej.: 1 cápsula" value={form.dosis} onChange={cambiar('dosis')} required /></div>
        <div className="form-field"><label htmlFor="etq-intervalo">Cada</label>
          <select id="etq-intervalo" value={form.intervaloHoras} onChange={cambiar('intervaloHoras')}>
            {INTERVALOS.map(h => <option key={h} value={h}>{h} horas</option>)}
          </select></div>
        <div className="form-field"><label htmlFor="etq-dias">Durante (días)</label>
          <input id="etq-dias" type="number" min={1} max={90} value={form.dias} onChange={cambiar('dias')} required /></div>
        <div className="form-field"><label htmlFor="etq-hora">Primera toma</label>
          <input id="etq-hora" type="time" value={form.horaInicio} onChange={cambiar('horaInicio')} required /></div>
        <div className="form-field etiqueta-form__indicaciones"><label htmlFor="etq-ind">Indicaciones adicionales (opcional)</label>
          <input id="etq-ind" maxLength={120} placeholder="Ej.: Tomar después de las comidas" value={form.indicaciones} onChange={cambiar('indicaciones')} /></div>
      </div>
      <FeedbackMessage message={error} />
      <div className="etiqueta-form__acciones">
        <button className="button button--secondary" type="submit" disabled={busy}>Calcular horarios</button>
        <button className="button button--primary" type="button" disabled={busy || !vista} onClick={descargar}>Descargar etiqueta PDF</button>
      </div>
    </form>
    {vista && <div className="etiqueta-preview" aria-label="Vista previa de la etiqueta">
      <div className="etiqueta-preview__cabecera">FARMACIA CADEFAR · Indicaciones de uso</div>
      <strong className="etiqueta-preview__medicamento">{vista.medicamento}</strong>
      {vista.presentacion && <small>{vista.presentacion}</small>}
      <p>Tomar: <b>{vista.dosis}</b> cada <b>{vista.intervaloHoras} horas</b> por <b>{vista.dias} día(s)</b></p>
      <div className="etiqueta-preview__horarios">{vista.horarios.map(hora => <span key={hora}>{hora}</span>)}</div>
      <p>Desde {vista.fechaInicio} hasta {vista.fechaFin} · {vista.totalTomas} tomas en total</p>
      {vista.indicaciones && <p>Indicaciones: {vista.indicaciones}</p>}
      <small>Vence: {vista.vencimiento} · Existencia {vista.codigoExistencia}{vista.receta ? ` · ${vista.receta}` : ''} · Venta #{vista.idVenta}</small>
      {vista.advertencias.map(texto => <p key={texto} className="etiqueta-preview__alerta">⚠ {texto}</p>)}
    </div>}
  </section>;
};
