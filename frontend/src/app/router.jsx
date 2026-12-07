import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { RecuperacionPasswordPage } from '../features/auth/pages/RecuperacionPasswordPage.jsx';
import { DashboardPage } from '../features/dashboard/pages/DashboardPage.jsx';
import { ProveedoresPage } from '../features/proveedores/pages/ProveedoresPage.jsx';
import { ProveedorLaboratorioDetailPage } from '../features/proveedores/pages/ProveedorLaboratorioDetailPage.jsx';
import { ProveedorLaboratorioFormPage } from '../features/proveedores/pages/ProveedorLaboratorioFormPage.jsx';
import { UsuarioFormPage } from '../features/usuarios/pages/UsuarioFormPage.jsx';
import { UsuariosPage } from '../features/usuarios/pages/UsuariosPage.jsx';
import { MedicamentosPage } from '../features/medicamentos/pages/MedicamentosPage.jsx';
import { MedicamentoFormPage } from '../features/medicamentos/pages/MedicamentoFormPage.jsx';
import { MedicamentoDetailPage } from '../features/medicamentos/pages/MedicamentoDetailPage.jsx';
import { MedicamentoComposicionPage } from '../features/medicamentos/pages/MedicamentoComposicionPage.jsx';
import { PrincipiosActivosPage } from '../features/principios-activos/pages/PrincipiosActivosPage.jsx';
import { PrincipioActivoFormPage } from '../features/principios-activos/pages/PrincipioActivoFormPage.jsx';
import { InventarioPage } from '../features/inventario/pages/InventarioPage.jsx';
import { ExistenciasPage } from '../features/inventario/pages/ExistenciasPage.jsx';
import { MovimientosPage } from '../features/inventario/pages/MovimientosPage.jsx';
import { AjusteFormPage } from '../features/inventario/pages/AjusteFormPage.jsx';
import { RetiroFormPage } from '../features/inventario/pages/RetiroFormPage.jsx';
import { ComprasPage } from '../features/compras/pages/ComprasPage.jsx';
import { CompraDetailPage } from '../features/compras/pages/CompraDetailPage.jsx';
import { CompraFormPage } from '../features/compras/pages/CompraFormPage.jsx';
import { VentasPage } from '../features/ventas/pages/VentasPage.jsx';
import { VentaDetailPage } from '../features/ventas/pages/VentaDetailPage.jsx';
import { VentaFormPage } from '../features/ventas/pages/VentaFormPage.jsx';
import { RecetaFormPage } from '../features/recetas/pages/RecetaFormPage.jsx';
import { RecetasPage } from '../features/recetas/pages/RecetasPage.jsx';
import { RecetaDetailPage } from '../features/recetas/pages/RecetaDetailPage.jsx';
import { BitacoraPage } from '../features/bitacora/pages/BitacoraPage.jsx';
import { ReporteVentasPage } from '../features/reportes/pages/ReporteVentasPage.jsx';
import { ReporteComprasPage } from '../features/reportes/pages/ReporteComprasPage.jsx';
import { PerdidasPage } from '../features/reportes/pages/PerdidasPage.jsx';
import { AlertasTelegramPage } from '../features/alertas/pages/AlertasTelegramPage.jsx'; // CU57
import { BitacoraDetailPage } from '../features/bitacora/pages/BitacoraDetailPage.jsx';
import { AuthLayout } from '../layouts/AuthLayout.jsx';
import { MainLayout } from '../layouts/MainLayout.jsx';
import { ROLES } from '../constants/roles.js';
import { ProtectedRoute } from '../routes/ProtectedRoute.jsx';
import { RoleRoute } from '../routes/RoleRoute.jsx';

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      {
        path: '/login',
        element: <LoginPage />
      },
      {
        path: '/recuperar-contrasena',
        element: <RecuperacionPasswordPage />
      }
    ]
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <MainLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/dashboard" replace />
          },
          {
            path: '/dashboard',
            element: <DashboardPage />
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.ADMINISTRADOR, ROLES.REGENTE, ROLES.VENDEDOR]} />,
            children: [
              { path: '/ventas', element: <VentasPage /> },
              { path: '/ventas/:idVenta', element: <VentaDetailPage /> },
              { path: '/inventario', element: <InventarioPage /> },
              { path: '/inventario/stock-bajo', element: <InventarioPage vista="stockBajo" /> },
              { path: '/inventario/medicamentos/:idMedicamento/existencias', element: <ExistenciasPage /> },
              { path: '/medicamentos', element: <MedicamentosPage /> },
              { path: '/medicamentos/:idMedicamento', element: <MedicamentoDetailPage /> },
              { path: '/medicamentos/:idMedicamento/composicion', element: <MedicamentoComposicionPage /> }
            ]
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.REGENTE, ROLES.VENDEDOR]} />,
            children: [
              { path: '/recetas/registrar', element: <VentasPage modo="registrarReceta" /> },
              { path: '/ventas/:idVenta/recetas/nueva', element: <RecetaFormPage /> }
            ]
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.VENDEDOR]} />,
            children: [
              { path: '/ventas/nueva', element: <VentaFormPage /> }
            ]
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.ADMINISTRADOR, ROLES.REGENTE]} />,
            children: [
              { path: '/inventario/movimientos', element: <MovimientosPage /> },
              { path: '/compras', element: <ComprasPage /> },
              { path: '/compras/:idCompra', element: <CompraDetailPage /> },
              { path: '/vencimientos', element: <InventarioPage vista="proximos" /> },
              { path: '/vencimientos/vencidos', element: <InventarioPage vista="vencidos" /> },
              { path: '/principios-activos', element: <PrincipiosActivosPage /> }
            ]
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.REGENTE]} />,
            children: [
              { path: '/recetas', element: <VentasPage modo="revisarRecetas" /> },
              { path: '/ventas/:idVenta/recetas', element: <RecetasPage /> },
              { path: '/ventas/:idVenta/recetas/:idReceta', element: <RecetaDetailPage /> },
              { path: '/inventario/medicamentos/:idMedicamento/existencias/:idExistencia/ajuste', element: <AjusteFormPage /> },
              { path: '/inventario/medicamentos/:idMedicamento/existencias/:idExistencia/retiro-vencimiento', element: <RetiroFormPage tipo="vencimiento" /> },
              { path: '/inventario/medicamentos/:idMedicamento/existencias/:idExistencia/retiro-dano', element: <RetiroFormPage tipo="dano" /> },
              { path: '/medicamentos/nuevo', element: <MedicamentoFormPage mode="create" /> },
              { path: '/medicamentos/:idMedicamento/editar', element: <MedicamentoFormPage mode="edit" /> },
              { path: '/principios-activos/nuevo', element: <PrincipioActivoFormPage mode="create" /> },
              { path: '/principios-activos/:idPrincipioActivo/editar', element: <PrincipioActivoFormPage mode="edit" /> }
            ]
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.ADMINISTRADOR, ROLES.REGENTE]} />,
            children: [
              { path: '/reportes/perdidas', element: <PerdidasPage /> },
              { path: '/vencimientos/alertas-telegram', element: <AlertasTelegramPage /> }, // CU57
              {
                path: '/proveedores',
                element: <ProveedoresPage />
              },
              {
                path: '/proveedores/:idProveedorLaboratorio',
                element: <ProveedorLaboratorioDetailPage />
              }
            ]
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.ADMINISTRADOR]} />,
            children: [
              { path: '/bitacora', element: <BitacoraPage /> },
              { path: '/reportes/ventas', element: <ReporteVentasPage /> },
              { path: '/reportes/compras', element: <ReporteComprasPage /> },
              { path: '/bitacora/:idEvento', element: <BitacoraDetailPage /> },
              {
                path: '/proveedores/nuevo',
                element: <ProveedorLaboratorioFormPage mode="create" />
              },
              {
                path: '/proveedores/:idProveedorLaboratorio/editar',
                element: <ProveedorLaboratorioFormPage mode="edit" />
              },
              {
                path: '/usuarios',
                element: <UsuariosPage />
              },
              {
                path: '/usuarios/nuevo',
                element: <UsuarioFormPage mode="create" />
              },
              { path: '/compras/nueva', element: <CompraFormPage /> },
              {
                path: '/usuarios/:idUsuario/editar',
                element: <UsuarioFormPage mode="edit" />
              }
            ]
          }
        ]
      }
    ]
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />
  }
]);
