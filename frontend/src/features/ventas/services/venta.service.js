import { api } from '../../../api/api.js';

export const getVentas = async (filtros = {}) => {
  const params = new URLSearchParams();
  ['idVenta', 'idUsuario', 'estadoOperacion', 'campoFecha', 'desde', 'hasta', 'pagina', 'limite'].forEach((campo) => {
    const valor = String(filtros[campo] ?? '').trim();
    if (valor) params.set(campo, valor);
  });
  const response = await api.get('/ventas', { params });
  return response.data;
};

export const getVenta = async (idVenta) => {
  const response = await api.get(`/ventas/${idVenta}`);
  return response.data;
};

export const createVenta = async ({ claveOperacion, detalles }) => {
  const response = await api.post('/ventas', {
    claveOperacion,
    detalles: detalles.map(({ idMedicamento, idExistencia, cantidad, precioUnitario }) => ({
      idMedicamento, idExistencia, cantidad, precioUnitario
    }))
  });
  return response.data;
};

export const confirmarVenta = async (idVenta) => {
  const response = await api.post(`/ventas/${idVenta}/confirmar`, {});
  return response.data;
};

export const anularVenta = async (idVenta, { motivo }) => {
  const response = await api.post(`/ventas/${idVenta}/anular`, { motivo });
  return response.data;
};

// CU54 · Generar etiqueta de indicaciones de uso
export const previsualizarEtiqueta = async (idVenta, datos) => {
  const response = await api.post(`/ventas/${idVenta}/etiqueta`, datos);
  return response.data;
};

export const descargarEtiqueta = async (idVenta, datos) => {
  const response = await api.post(`/ventas/${idVenta}/etiqueta.pdf`, datos, { responseType: 'blob' });
  if (response.data?.type?.split(';')[0] !== 'application/pdf' || !response.data.size) {
    throw new Error('El servidor no devolvió un PDF válido.');
  }
  return { blob: response.data, nombre: `CADEFAR-ETIQUETA-${idVenta}-${datos.idDetalleVenta}.pdf` };
};

// CU59 · Alertar duplicidad de principio activo en la venta
export const verificarDuplicidad = async (idsMedicamento) => {
  const response = await api.post('/ventas/verificar-duplicidad', { idsMedicamento });
  return response.data;
};
