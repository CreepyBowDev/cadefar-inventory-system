// CU56 · Buscar medicamento escaneando el código de barras
// Lee el código con la cámara (librería html5-qrcode) o con un lector USB, que
// funciona como un teclado: escribe el código y presiona Enter.
import { useEffect, useId, useRef, useState } from 'react';

export const EscanerCodigoBarras = ({ onCodigo, ocupado = false }) => {
  const id = useId().replace(/:/g, '');
  const escaner = useRef(null);
  const leido = useRef(false);
  const [camara, setCamara] = useState(false);
  const [manual, setManual] = useState('');
  const [error, setError] = useState('');

  const detener = async () => {
    const actual = escaner.current;
    escaner.current = null;
    if (actual) { try { await actual.stop(); actual.clear(); } catch { /* ya detenida */ } }
    setCamara(false);
  };
  useEffect(() => () => { detener(); }, []); // apagar la cámara al cerrar

  const iniciar = async () => {
    setError(''); leido.current = false;
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode');
      const lector = new Html5Qrcode(`escaner-${id}`, { verbose: false,
        formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.ITF, F.QR_CODE] });
      escaner.current = lector;
      setCamara(true);
      await lector.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 280, height: 140 } }, async (texto) => {
        if (leido.current) return;
        leido.current = true;
        await detener();
        onCodigo(texto.trim());
      }, () => { /* sin lectura en este cuadro */ });
    } catch (fallo) {
      await detener();
      setError(String(fallo?.message || fallo).includes('Permission') || String(fallo).includes('NotAllowed')
        ? 'Permite el uso de la cámara en el navegador para escanear.'
        : 'No se pudo abrir la cámara. Puedes usar un lector USB o escribir el código.');
    }
  };

  return <div className="escaner">
    <div id={`escaner-${id}`} className={`escaner__video ${camara ? '' : 'escaner__video--oculto'}`} />
    <div className="escaner__acciones">
      {camara ? <button type="button" className="button button--secondary" onClick={detener}>Detener cámara</button>
        : <button type="button" className="button button--primary" onClick={iniciar} disabled={ocupado}>📷 Usar la cámara</button>}
    </div>
    <form className="escaner__manual" onSubmit={e => { e.preventDefault(); if (manual.trim()) { onCodigo(manual.trim()); setManual(''); } }}>
      <label htmlFor={`manual-${id}`}>Lector USB o código escrito</label>
      <div><input id={`manual-${id}`} autoFocus inputMode="numeric" maxLength={32} placeholder="Escanea o escribe el código y presiona Enter" value={manual} onChange={e => setManual(e.target.value)} disabled={ocupado} />
        <button type="submit" className="button button--secondary" disabled={ocupado || !manual.trim()}>Buscar</button></div>
    </form>
    {error && <p className="escaner__error" role="alert">{error}</p>}
  </div>;
};
