import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import {
  actualizarEstadoPedido,
  obtenerPedidoAdminPorId,
  obtenerPedidosAdmin,
} from "../services/adminPedidosServices";

const moneda = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "CRC",
});
const fecha = new Intl.DateTimeFormat("es-CR", {
  dateStyle: "medium",
  timeStyle: "short",
});
const botonPrincipal =
  "btn border-[#efb60e] bg-[#efb60e] text-black hover:border-[#d9a40b] hover:bg-[#d9a40b]";
const botonSecundario = "btn border-gray-300 bg-white text-gray-900 hover:bg-gray-100";
const limite = 100;

function Cargando({ texto }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-8">
      <span className="loading loading-spinner text-warning" aria-hidden="true" />
      {texto}
    </div>
  );
}

function AvisoAcceso({ mensaje, mostrarLogin = false }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6">
      <p role="alert">{mensaje}</p>
      {mostrarLogin && (
        <Link to="/login" className={`${botonPrincipal} mt-4`}>Iniciar sesión</Link>
      )}
    </div>
  );
}

function EstadoPedido({ estado }) {
  const completada = estado === "confirmado";
  return (
    <span className={`badge ${completada ? "badge-success" : "badge-warning"}`}>
      {completada ? "Completada" : "Pendiente"}
    </span>
  );
}

function DetallePedido({ pedido, cerrar, ocupado }) {
  const seccion = useRef(null);

  useEffect(() => {
    seccion.current?.focus();
  }, []);

  const datos = [
    ["Usuario", pedido.usuario],
    ["Correo", pedido.correo],
    ["Código de retiro", pedido.codigo_retiro],
    ["Fecha", fecha.format(new Date(pedido.fecha))],
    ["Total", moneda.format(Number(pedido.total))],
    ["Estado", <EstadoPedido estado={pedido.estado} />],
  ];

  return (
    <section
      ref={seccion}
      tabIndex={-1}
      aria-labelledby="titulo-detalle-pedido"
      className="mb-6 rounded-xl border border-gray-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-detalle-pedido" className="text-xl font-semibold">Detalle del pedido #{pedido.id}</h2>
        <button type="button" className={botonSecundario} onClick={cerrar} disabled={ocupado}>
          Cerrar detalle
        </button>
      </div>
      <dl className="my-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {datos.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="min-w-0">
            <dt className="text-sm text-gray-500">{etiqueta}</dt>
            <dd className="break-words font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 font-semibold">Productos</h3>
      {pedido.detalles.length === 0 ? (
        <p className="text-gray-600">No hay productos en este pedido.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="text-gray-600">
              <tr>
                <th scope="col">Nombre del producto</th>
                <th scope="col">Cantidad</th>
                <th scope="col">Precio unitario</th>
                <th scope="col">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {pedido.detalles.map((producto) => (
                <tr key={producto.id_producto}>
                  <td>{producto.nombre_producto}</td>
                  <td>{producto.cantidad}</td>
                  <td>{moneda.format(Number(producto.precio_unitario))}</td>
                  <td>{moneda.format(Number(producto.subtotal))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PanelOrdenes() {
  const [buscar, setBuscar] = useState("");
  const [estado, setEstado] = useState("");
  const [filtros, setFiltros] = useState({});
  const [pedidos, setPedidos] = useState([]);
  const [detalle, setDetalle] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [operacion, setOperacion] = useState("");
  const [errorLista, setErrorLista] = useState("");
  const [errorAccion, setErrorAccion] = useState("");
  const [exito, setExito] = useState("");
  const [errorAcceso, setErrorAcceso] = useState(null);
  const bloqueo = useRef(false);
  const ocupado = cargando || Boolean(operacion);

  useEffect(() => {
    if (errorAcceso) return;
    let activo = true;

    async function cargarPedidos() {
      const ordenes = [];
      try {
        // El endpoint limita cada respuesta a 100 pedidos.
        while (activo) {
          const lote = await obtenerPedidosAdmin({ ...filtros, skip: ordenes.length, limit: limite });
          if (!activo) return;
          ordenes.push(...lote);
          if (lote.length < limite) break;
        }
        if (activo) setPedidos(ordenes);
      } catch (error) {
        if (!activo) return;
        const status = error.response?.status;
        if (status === 401 || status === 403) {
          setErrorAcceso(status);
        } else {
          setErrorLista("No se pudieron cargar las órdenes. Inténtalo de nuevo.");
        }
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarPedidos();
    return () => {
      activo = false;
    };
  }, [filtros, errorAcceso]);

  function recargarLista(params) {
    setCargando(true);
    setErrorLista("");
    setFiltros(params);
  }

  function aplicarFiltros(event) {
    event.preventDefault();
    if (ocupado) return;
    setDetalle(null);
    const params = {};
    if (buscar.trim()) params.buscar = buscar.trim();
    if (estado) params.estado = estado;
    recargarLista(params);
  }

  function limpiarFiltros() {
    if (ocupado) return;
    setBuscar("");
    setEstado("");
    setDetalle(null);
    recargarLista({});
  }

  async function ejecutar(accion, nombre, mensajeError) {
    if (ocupado || bloqueo.current) return;
    bloqueo.current = true;
    setOperacion(nombre);
    setErrorAccion("");
    setExito("");

    try {
      await accion();
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 403) {
        setErrorAcceso(status);
      } else if (status === 404) {
        setErrorAccion("No se encontró el pedido. Actualiza la lista e inténtalo de nuevo.");
      } else {
        setErrorAccion(mensajeError);
      }
    } finally {
      bloqueo.current = false;
      setOperacion("");
    }
  }

  function verDetalle(idPedido) {
    ejecutar(async () => {
      setDetalle(null);
      setDetalle(await obtenerPedidoAdminPorId(idPedido));
    }, "detalle", "No se pudo cargar el detalle del pedido. Inténtalo de nuevo.");
  }

  function completarPedido(idPedido) {
    if (ocupado || bloqueo.current) return;
    if (!window.confirm(`¿Marcar el pedido #${idPedido} como completado?`)) return;

    ejecutar(async () => {
      const actualizado = await actualizarEstadoPedido(idPedido, "confirmado");
      setDetalle((actual) => actual?.id === idPedido ? actualizado : actual);
      setExito(`El pedido #${idPedido} se marcó como completado.`);
      recargarLista({ ...filtros });
    }, "estado", "No se pudo actualizar el estado del pedido. Inténtalo de nuevo.");
  }

  if (errorAcceso === 401) {
    return <AvisoAcceso mensaje="Tu sesión no es válida. Vuelve a iniciar sesión." mostrarLogin />;
  }
  if (errorAcceso === 403) {
    return <AvisoAcceso mensaje="No tienes permisos de administrador" />;
  }

  return (
    <>
      <form onSubmit={aplicarFiltros} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="flex w-full flex-col gap-1 text-sm font-semibold sm:w-72">
          Buscar
          <input
            type="search"
            value={buscar}
            onChange={(event) => setBuscar(event.target.value)}
            placeholder="Usuario o código de retiro"
            className="input w-full border-gray-300 bg-white focus:border-[#efb60e]"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Estado
          <select
            value={estado}
            onChange={(event) => setEstado(event.target.value)}
            className="select border-gray-300 bg-white focus:border-[#efb60e]"
          >
            <option value="">Todos</option>
            <option value="pendiente">Pendientes</option>
            <option value="confirmado">Completadas</option>
          </select>
        </label>
        <button type="submit" className={botonPrincipal} disabled={ocupado}>Aplicar filtros</button>
        <button type="button" className={botonSecundario} onClick={limpiarFiltros} disabled={ocupado}>
          Limpiar filtros
        </button>
      </form>

      {exito && <p role="status" className="alert alert-success mb-4">{exito}</p>}
      {errorAccion && <p role="alert" className="alert alert-error mb-4">{errorAccion}</p>}
      {operacion === "estado" && <p role="status" className="mb-4">Actualizando el pedido…</p>}
      {operacion === "detalle" && <Cargando texto="Cargando detalle del pedido…" />}
      {detalle && (
        <DetallePedido key={detalle.id} pedido={detalle} cerrar={() => setDetalle(null)} ocupado={ocupado} />
      )}

      {cargando ? (
        <Cargando texto="Cargando órdenes…" />
      ) : errorLista ? (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p role="alert" className="mb-3 text-red-700">{errorLista}</p>
          <button type="button" className={botonSecundario} onClick={() => recargarLista({ ...filtros })}>
            Reintentar
          </button>
        </div>
      ) : pedidos.length === 0 ? (
        <p className="rounded-xl border border-gray-200 bg-white p-5 text-gray-600">
          No hay órdenes para mostrar.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="table">
            <thead className="text-gray-600">
              <tr>
                <th scope="col">ID del pedido</th>
                <th scope="col">Usuario</th>
                <th scope="col">Correo</th>
                <th scope="col">Código de retiro</th>
                <th scope="col">Fecha</th>
                <th scope="col">Total</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((pedido) => (
                <tr key={pedido.id}>
                  <th scope="row">#{pedido.id}</th>
                  <td>{pedido.usuario}</td>
                  <td>{pedido.correo}</td>
                  <td>{pedido.codigo_retiro}</td>
                  <td>{fecha.format(new Date(pedido.fecha))}</td>
                  <td className="whitespace-nowrap font-semibold">{moneda.format(Number(pedido.total))}</td>
                  <td><EstadoPedido estado={pedido.estado} /></td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={`${botonSecundario} btn-sm`} disabled={ocupado}
                        onClick={() => verDetalle(pedido.id)}>
                        Ver detalle
                      </button>
                      {pedido.estado === "pendiente" && (
                        <button type="button" className={`${botonPrincipal} btn-sm`} disabled={ocupado}
                          onClick={() => completarPedido(pedido.id)}>
                          Marcar como completada
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

    </>
  );
}

export default function AdminOrdenes() {
  const { user, isAuthenticated, loadingAuth } = useAuth();
  let contenido;

  if (loadingAuth) {
    contenido = <Cargando texto="Comprobando sesión…" />;
  } else if (!isAuthenticated || !user) {
    contenido = <AvisoAcceso mensaje="Debes iniciar sesión para administrar las órdenes." mostrarLogin />;
  } else if (Number(user.tipo_usuario) !== 1) {
    contenido = <AvisoAcceso mensaje="No tienes permisos de administrador" />;
  } else {
    contenido = <PanelOrdenes key={user.user_id} />;
  }

  return (
    <main className="min-h-[60vh] bg-gray-50 px-4 py-8 text-gray-900 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <h1 className="mb-6 text-3xl font-bold">Administración de órdenes</h1>
        {contenido}
      </div>
    </main>
  );
}
