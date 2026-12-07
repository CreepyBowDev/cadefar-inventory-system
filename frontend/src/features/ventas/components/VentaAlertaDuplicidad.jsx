// CU59 · Alertar duplicidad de principio activo en la venta
// Cada vez que cambian los medicamentos del borrador, consulta al backend si dos
// de ellos comparten un principio activo. La alerta no bloquea la venta.
import { useEffect, useState } from 'react';
import { verificarDuplicidad } from '../services/venta.service.js';

export const useDuplicidadPrincipio = (detalles) => {
  const ids = [...new Set(detalles.map(d => Number(d.idMedicamento)).filter(id => id > 0))].sort((a, b) => a - b);
  const clave = ids.join(',');
  const [resultado, setResultado] = useState(null);
  useEffect(() => {
    if (ids.length < 2) { setResultado(null); return undefined; }
    let vigente = true;
    verificarDuplicidad(ids)
      .then(response => { if (vigente) setResultado(response.data); })
      .catch(() => { if (vigente) setResultado(null); });
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return resultado;
};

export const VentaAlertaDuplicidad = ({ resultado, compacta = false }) => {
  if (!resultado?.hayDuplicidad) return null;
  return <section className="venta-duplicidad" role="alert" aria-label="Alerta de duplicidad de principio activo">
    <strong>⚠ Duplicidad de principio activo</strong>
    <ul>{resultado.duplicados.map(d => <li key={d.idPrincipioActivo}>
      <b>{d.principioActivo}</b> está en {d.medicamentos.length} medicamentos: {d.medicamentos.map(m => `${m.nombreComercial} (${m.concentracion})`).join(', ')}.
    </li>)}</ul>
    {!compacta && <p>Riesgo de doble dosis para el paciente. Puedes <b>quitar uno de los medicamentos</b> o <b>continuar de todas formas</b> si el cliente lo necesita.</p>}
  </section>;
};
