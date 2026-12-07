// CU58 · Leer receta con la cámara (OCR)
// El usuario toma una foto de la receta física (cámara del equipo o archivo).
// Tesseract.js reconoce el texto DENTRO del navegador: la imagen no se envía
// ni se guarda en el servidor. Los datos encontrados se proponen para llenar
// el formulario de CU31 y el usuario los revisa antes de registrar.
import { useEffect, useRef, useState } from 'react';
import { extraerDatosReceta, ETIQUETAS_CAMPOS } from '../utils/ocrReceta.js';

// Escala de grises + contraste para mejorar la lectura del OCR
const prepararImagen = (origen, ancho, alto) => {
  const escala = Math.min(1, 1800 / Math.max(ancho, alto));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ancho * escala); canvas.height = Math.round(alto * escala);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(origen, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const gris = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
    const v = Math.max(0, Math.min(255, (gris - 128) * 1.6 + 128));
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
};

export const RecetaOcr = ({ disabled, onAplicar }) => {
  const video = useRef(null);
  const stream = useRef(null);
  const [camara, setCamara] = useState(false);
  const [vista, setVista] = useState('');
  const [progreso, setProgreso] = useState(null);
  const [texto, setTexto] = useState('');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  const apagar = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; setCamara(false); };
  useEffect(() => () => { apagar(); if (vista) URL.revokeObjectURL(vista); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const reconocer = async (canvas) => {
    setError(''); setTexto(''); setDatos(null); setProgreso(0);
    setVista(canvas.toDataURL('image/jpeg', 0.8));
    let worker;
    try {
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker('spa', 1, { logger: m => { if (m.status === 'recognizing text') setProgreso(Math.round(m.progress * 100)); } });
      const { data } = await worker.recognize(canvas);
      setTexto(data.text);
      const encontrados = extraerDatosReceta(data.text);
      setDatos(encontrados);
      if (!Object.keys(encontrados).length) setError('No se reconocieron datos de la receta. Intenta con más luz, la hoja recta y sin sombras, o llena los campos a mano.');
    } catch {
      setError('No se pudo leer la imagen. Verifica la conexión a internet (la primera vez se descarga el idioma español) o llena los campos a mano.');
    } finally { setProgreso(null); await worker?.terminate(); }
  };

  const abrirCamara = async () => {
    setError('');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } });
      setCamara(true);
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = stream.current; video.current.play(); } });
    } catch { setError('No se pudo abrir la cámara. Permite el acceso o sube una foto de la receta.'); }
  };

  const capturar = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const canvas = prepararImagen(v, v.videoWidth, v.videoHeight);
    apagar();
    reconocer(canvas);
  };

  const desdeArchivo = (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) { setError('Selecciona una imagen (JPG o PNG).'); return; }
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => { reconocer(prepararImagen(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(url); };
    img.onerror = () => setError('No se pudo abrir la imagen.');
    img.src = url;
  };

  const ocupado = progreso !== null;
  return <section className="receta-ocr" aria-label="Leer receta con la cámara">
    <h3>📷 Leer receta con la cámara (OCR)</h3>
    <p className="form-field__help">Toma una foto de la receta física y el sistema propondrá los datos. La imagen se procesa en este navegador y no se guarda.</p>
    <div className="receta-ocr__acciones">
      {camara ? <>
        <button type="button" className="button button--primary" onClick={capturar}>Capturar foto</button>
        <button type="button" className="button button--secondary" onClick={apagar}>Cancelar</button>
      </> : <>
        <button type="button" className="button button--primary" onClick={abrirCamara} disabled={disabled || ocupado}>Usar la cámara</button>
        <label className={`button button--secondary ${disabled || ocupado ? 'is-disabled' : ''}`}>Subir foto
          <input type="file" accept="image/*" capture="environment" hidden onChange={desdeArchivo} disabled={disabled || ocupado} /></label>
      </>}
    </div>
    {camara && <video ref={video} className="receta-ocr__video" playsInline muted />}
    {ocupado && <p role="status" className="receta-ocr__progreso">Leyendo receta… {progreso}%</p>}
    {error && <p role="alert" className="receta-ocr__error">{error}</p>}
    {(vista || datos) && !camara && <div className="receta-ocr__resultado">
      {vista && <img src={vista} alt="Foto de la receta procesada" />}
      {datos && Object.keys(datos).length > 0 && <div>
        <strong>Datos encontrados (revísalos):</strong>
        <dl>{Object.entries(datos).map(([campo, valor]) => <div key={campo}><dt>{ETIQUETAS_CAMPOS[campo]}</dt><dd>{valor}</dd></div>)}</dl>
        <button type="button" className="button button--primary" disabled={disabled} onClick={() => onAplicar(datos)}>Usar estos datos en el formulario</button>
      </div>}
    </div>}
    {texto && <details className="receta-ocr__texto"><summary>Ver texto reconocido</summary><pre>{texto}</pre></details>}
  </section>;
};
