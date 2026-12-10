
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { obtenerPedidosUsuario } from "../services/pedidosServices";

function Perfil() {
  const { user, loadingAuth, isAuthenticated } = useAuth();

  const [pedidos, setPedidos] = useState([]);
  const [loadingPedidos, setLoadingPedidos] = useState(true);
  const [errorPedidos, setErrorPedidos] = useState("");

  useEffect(() => {
    if (!isAuthenticated || loadingAuth) return;

    async function cargarPedidos() {
      try {
        const data = await obtenerPedidosUsuario();
        setPedidos(data.ordenes || []);
      } catch {
        setErrorPedidos("No se pudieron cargar tus pedidos.");
      } finally {
        setLoadingPedidos(false);
      }
    }

    cargarPedidos();
  }, [isAuthenticated, loadingAuth]);

  if (loadingAuth) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <span className="loading loading-spinner loading-lg text-warning" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center bg-white px-4 text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          Inicia sesión
        </h1>

        <p className="mt-2 text-gray-500">
          Debes iniciar sesión para consultar tu perfil.
        </p>

        <Link
          to="/login"
          className="btn mt-6 border-[#efb60e] bg-[#efb60e] text-black hover:border-[#d9a40b] hover:bg-[#d9a40b]"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">

        <h1 className="mb-8 text-3xl font-bold text-gray-900">
          Mi perfil
        </h1>

        <section className="mb-12">
          <div className="mb-6 border-b border-gray-200 pb-3">
            <h2 className="text-xl font-semibold text-gray-900">
              Información personal
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-sm text-gray-500">
                Nombre de usuario
              </p>
              <p className="font-medium text-gray-900">
                {user.username}
              </p>
            </div>

            <div>
              <p className="mb-1 text-sm text-gray-500">
                Correo electrónico
              </p>
              <p className="font-medium text-gray-900">
                {user.email}
              </p>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-6 border-b border-gray-200 pb-3">
            <h2 className="text-xl font-semibold text-gray-900">
              Mis pedidos
            </h2>
          </div>

          {loadingPedidos ? (
            <div className="flex justify-center py-10">
              <span className="loading loading-spinner loading-lg text-warning" />
            </div>
          ) : errorPedidos ? (
            <p role="alert" className="py-8 text-center text-red-600">
              {errorPedidos}
            </p>
          ) : pedidos.length === 0 ? (
            <div className="py-10 text-center">
              <Package
                size={40}
                className="mx-auto mb-3 text-gray-300"
              />

              <h3 className="font-semibold text-gray-800">
                No hay pedidos disponibles
              </h3>


            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {pedidos.map((pedido) => (
                <article key={pedido.id} className="py-6">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

                    <div>
                      <p className="text-sm text-gray-500">
                        Código de retiro
                      </p>
                      <p className="font-medium text-gray-900">
                        {pedido.codigo_retiro}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-gray-500">Fecha</p>
                      <p className="font-medium text-gray-900">
                        {new Date(pedido.fecha).toLocaleDateString("es-CR")}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-gray-500">Total</p>
                      <p className="font-semibold text-gray-900">
                        ₡{Number(pedido.total).toLocaleString("es-CR")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <span
                      className={`badge ${
                        pedido.estado === "confirmado"
                          ? "badge-success"
                          : "badge-warning"
                      }`}
                    >
                      {pedido.estado === "confirmado"
                        ? "Confirmado"
                        : "Pendiente"}
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-sm font-semibold text-gray-700">
                      Productos
                    </p>

                    {pedido.detalles.map((detalle) => (
                      <div
                        key={detalle.id}
                        className="flex justify-between gap-4 py-2 text-sm"
                      >
                        <span className="text-gray-600">
                          {detalle.nombre_producto} - cantidad: {detalle.cantidad}
                        </span>

                        <span className="font-medium text-gray-900">
                          ₡{Number(detalle.precio_unitario).toLocaleString("es-CR")}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}

export default Perfil;
