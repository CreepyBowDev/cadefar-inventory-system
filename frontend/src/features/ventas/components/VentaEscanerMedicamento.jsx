// CU56 · Buscar medicamento escaneando el código de barras (en Registrar venta)
import { useState } from 'react';
import { Modal } from '../../../components/Modal.jsx';
import { EscanerCodigoBarras } from '../../../components/EscanerCodigoBarras.jsx';
import { getApiErrorMessage } from '../../../utils/apiError.js';
import { buscarPorCodigoBarras } from '../../medicamentos/services/medicamento.service.js';

export const VentaEscanerMedicamento = ({ disabled, onEncontrado }) => {
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const buscar = async (codigo) => {
    setOcupado(true); setMensaje({ tipo: '', texto: '' });
    try {
      const medicamento = await buscarPorCodigoBarras(codigo);
      onEncontrado(medicamento);
      setMensaje({ tipo: 'ok', texto: `✔ ${medicamento.nombreComercial} agregado a la venta (código ${codigo}). Elige la existencia, cantidad y precio.` });
      setAbierto(false);
    } catch (fallo) {
      setMensaje({ tipo: 'error', texto: fallo.response?.status === 404 ? `El código ${codigo} no está registrado en ningún medicamento.` : getApiErrorMessage(fallo) });
    } finally { setOcupado(false); }
  };

  return <div className="venta-escaner">
    <button type="button" className="button button--secondary" disabled={disabled} onClick={() => { setMensaje({ tipo: '', texto: '' }); setAbierto(true); }}>📷 Escanear código de barras</button>
    {mensaje.texto && !abierto && <p className={mensaje.tipo === 'ok' ? 'venta-escaner__ok' : 'venta-escaner__error'} role="status">{mensaje.texto}</p>}
    <Modal open={abierto} title="Escanear medicamento" description="Apunta la cámara al código de barras de la caja o usa un lector USB." onClose={() => { if (!ocupado) setAbierto(false); }}>
      <EscanerCodigoBarras onCodigo={buscar} ocupado={ocupado} />
      {ocupado && <p role="status">Buscando medicamento…</p>}
      {mensaje.tipo === 'error' && <p className="venta-escaner__error" role="alert">{mensaje.texto}</p>}
    </Modal>
  </div>;
};
