// CU55 · Consultar reportes por voz
// El usuario pulsa el micrófono y dice, por ejemplo: "reporte de ventas de
// noviembre en PDF". El navegador convierte la voz en texto (Web Speech API),
// se interpretan los filtros y se abre el reporte ya filtrado. El backend sigue
// generando el reporte con las mismas reglas y permisos de CU38, CU39 y CU41.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { ROLES } from '../../../constants/roles.js';
import { serializarConsultaReporte } from '../utils/consultaReporte.js';
import { interpretarComandoVoz, describirComando } from '../utils/comandoVoz.js';

const Reconocimiento = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const hoyLocal = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD en la hora del equipo
const permitido = (tipo, idRol) => idRol === ROLES.ADMINISTRADOR || (tipo === 'perdidas' && idRol === ROLES.REGENTE);
const hablar = texto => {
  try {
    if (!window.speechSynthesis) return;
    const voz = new SpeechSynthesisUtterance(texto);
    voz.lang = 'es-ES';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(voz);
  } catch { /* La respuesta hablada es opcional */ }
};

export const ReporteVoz = ({ tipoActual }) => {
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const [escuchando, setEscuchando] = useState(false);
  const [texto, setTexto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const reconocimiento = useRef(null);
  useEffect(() => () => reconocimiento.current?.abort(), []);

  const ejecutar = (frase) => {
    setError(''); setMensaje('');
    const comando = interpretarComandoVoz(frase, tipoActual, hoyLocal());
    if (comando.error) { setError(comando.error); hablar(comando.error); return; }
    if (!permitido(comando.tipo, usuario?.idRol)) {
      const aviso = 'No tienes permiso para ese reporte.'; setError(aviso); hablar(aviso); return;
    }
    let query;
    try { query = serializarConsultaReporte(comando.filtros, comando.tipo); }
    catch (fallo) { setError(fallo.message); return; }
    const descripcion = describirComando(comando);
    setMensaje(`Entendido: ${descripcion}${comando.formato ? '. El formato quedó seleccionado: pulsa Exportar para descargar.' : ''}`);
    hablar(`Mostrando ${descripcion.replaceAll('·', ',')}`);
    navigate(`/reportes/${comando.tipo}?${query}`, { state: { formatoVoz: comando.formato, comandoVoz: descripcion } });
  };

  const escuchar = () => {
    if (!Reconocimiento) { setError('Este navegador no permite reconocer voz. Usa Google Chrome o Microsoft Edge, o escribe el comando.'); return; }
    if (escuchando) { reconocimiento.current?.stop(); return; }
    const rec = new Reconocimiento();
    rec.lang = 'es-ES';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (evento) => {
      const frase = [...evento.results].map(r => r[0].transcript).join(' ');
      setTexto(frase);
      if (evento.results[evento.results.length - 1].isFinal) ejecutar(frase);
    };
    rec.onerror = (evento) => setError(evento.error === 'not-allowed'
      ? 'Permite el uso del micrófono en el navegador para usar la voz.'
      : evento.error === 'no-speech' ? 'No se escuchó nada. Intenta de nuevo.'
      : evento.error === 'network' ? 'Este navegador no ofrece el servicio de voz (por ejemplo, Brave). Usa Google Chrome o Microsoft Edge, o escribe el comando y pulsa Aplicar.'
      : 'No fue posible usar el micrófono.');
    rec.onend = () => setEscuchando(false);
    reconocimiento.current = rec;
    setError(''); setMensaje(''); setTexto('');
    setEscuchando(true);
    rec.start();
  };

  return <section className="reporte-voz" aria-label="Consultar reporte por voz">
    <div className="reporte-voz__fila">
      <button type="button" className={`button ${escuchando ? 'button--danger reporte-voz__activo' : 'button--primary'}`} onClick={escuchar} aria-pressed={escuchando}>
        {escuchando ? '■ Detener' : '🎤 Consultar por voz'}
      </button>
      <form className="reporte-voz__form" onSubmit={e => { e.preventDefault(); if (texto.trim()) ejecutar(texto); }}>
        <input aria-label="Comando de voz o escrito" placeholder='Ej.: "reporte de ventas de noviembre en PDF"' value={texto} maxLength={160} onChange={e => setTexto(e.target.value)} />
        <button type="submit" className="button button--secondary" disabled={!texto.trim()}>Aplicar</button>
      </form>
    </div>
    {escuchando && <p className="reporte-voz__estado" role="status">Escuchando… habla ahora.</p>}
    {mensaje && <p className="reporte-voz__ok" role="status">✔ {mensaje}</p>}
    {error && <p className="reporte-voz__error" role="alert">{error}</p>}
    <p className="form-field__help">Puedes decir: "ventas de hoy", "compras del mes pasado", "ventas anuladas del 1 al 15 de noviembre", "pérdidas por vencimiento de octubre en Excel".</p>
  </section>;
};
