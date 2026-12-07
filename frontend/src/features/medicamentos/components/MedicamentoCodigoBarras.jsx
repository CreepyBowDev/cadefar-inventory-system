// CU56 · El Regente registra el código de barras del fabricante en el medicamento
import { useState } from 'react';
import { FeedbackMessage } from '../../../components/FeedbackMessage.jsx';
import { EscanerCodigoBarras } from '../../../components/EscanerCodigoBarras.jsx';
import { getApiErrorMessage } from '../../../utils/apiError.js';
import { asignarCodigoBarras } from '../services/medicamento.service.js';

export const MedicamentoCodigoBarras = ({ medicamento, puedeEditar, onActualizado }) => {
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const guardar = async (codigo) => {
    setOcupado(true); setError(''); setExito('');
    try {
      const actualizado = await asignarCodigoBarras(medicamento.idMedicamento, codigo);
      setExito(codigo ? `Código de barras ${codigo} asignado.` : 'Código de barras retirado.');
      setEditando(false); onActualizado(actualizado);
    } catch (fallo) {
      setError(fallo.response?.data?.errors?.[0]?.message || getApiErrorMessage(fallo));
    } finally { setOcupado(false); }
  };

  return <section className="catalogo-panel" aria-label="Código de barras">
    <div className="catalogo-toolbar"><div><h3>Código de barras</h3>
      <p>{medicamento.codigoBarras ? <>Registrado: <strong className="codigo-barras">{medicamento.codigoBarras}</strong></> : 'Este medicamento todavía no tiene código de barras.'}</p></div>
      {puedeEditar && !editando && <div className="medicamento-detail-actions">
        <button type="button" className="button button--primary" onClick={() => { setEditando(true); setError(''); setExito(''); }}>{medicamento.codigoBarras ? 'Cambiar código' : 'Registrar código'}</button>
        {medicamento.codigoBarras && <button type="button" className="button button--secondary" disabled={ocupado} onClick={() => guardar(null)}>Quitar</button>}
      </div>}</div>
    {editando && <><EscanerCodigoBarras onCodigo={guardar} ocupado={ocupado} /><button type="button" className="button button--secondary" onClick={() => setEditando(false)} disabled={ocupado}>Cancelar</button></>}
    <FeedbackMessage message={error} />
    <FeedbackMessage message={exito} tone="success" />
    <p className="catalogo-note">Usa el código impreso por el fabricante en la caja (EAN-13, UPC, etc.). Permite agregar el medicamento a una venta escaneándolo.</p>
  </section>;
};
