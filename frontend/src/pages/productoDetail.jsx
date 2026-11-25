
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ShoppingCart, ChevronRight } from "lucide-react";

import api from "../services/api";
import { agregarItem } from "../services/carritoServices";
import { useAuth } from "../context/useAuth";

function ProductoDetalle() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { isAuthenticated, loadingAuth, refreshCart } = useAuth();

  const [producto, setProducto] = useState(null);
  const [cantidad, setCantidad] = useState(1);

  const [cargando, setCargando] = useState(true);
  const [agregando, setAgregando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const bloqueo = useRef(false);

  useEffect(() => {
    let activo = true;

    async function obtenerProducto() {
      setCargando(true);
      setError("");
      setProducto(null);
      setCantidad(1);

      try {
        const respuesta = await api.get(`/productos/${id}`);

        if (activo) {
          setProducto(respuesta.data);
        }
      } catch (err) {
        if (!activo) return;

        if (err.response?.status === 404) {
          setError("No encontramos el producto solicitado.");
        } else {
          setError("No se pudo cargar el producto. Inténtalo de nuevo.");
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    obtenerProducto();

    return () => {
      activo = false;
    };
  }, [id]);

  function cambiarCantidad(valor) {
    const numero = Number(valor);

    if (!producto || producto.cantidad_producto <= 0) {
      setCantidad(1);
      return;
    }

    if (!Number.isFinite(numero)) return;

    setCantidad(
      Math.min(
        producto.cantidad_producto,
        Math.max(1, Math.floor(numero))
      )
    );
  }

  async function handleAgregar() {
    if (loadingAuth || agregando || bloqueo.current || !producto) {
      return;
    }

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (producto.cantidad_producto <= 0) {
      setError("Este producto no tiene existencias disponibles.");
      return;
    }

    bloqueo.current = true;
    setAgregando(true);
    setMensaje("");
    setError("");

    try {
      await agregarItem(producto.id, cantidad);
      await refreshCart();

      setMensaje("Producto agregado al carrito.");
    } catch (err) {
      const status = err.response?.status;

      if (status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      if (status === 404) {
        setError("Este producto ya no está disponible.");
      } else if (status === 409) {
        const detail = err.response?.data?.detail;

        setError(
          typeof detail === "string"
            ? detail
            : "No se pudo agregar el producto en este momento."
        );
      } else if (!err.response || status >= 500) {
        setError(
          "No pudimos confirmar si se agregó. Revisa el carrito antes de intentarlo otra vez."
        );
      } else {
        setError("No se pudo agregar el producto. Inténtalo de nuevo.");
      }
    } finally {
      bloqueo.current = false;
      setAgregando(false);
    }
  }

  if (cargando) {
    return (
      <section className="flex min-h-[60vh] items-center justify-center bg-gray-50">
        <span className="loading loading-spinner loading-lg text-[#efb60e]" />
      </section>
    );
  }

  if (error && !producto) {
    return (
      <section className="min-h-[60vh] bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-lg text-red-600">{error}</p>

          <Link
            to="/productos"
            className="mt-6 inline-block rounded-lg bg-[#efb60e] px-6 py-3 font-semibold text-gray-900 transition hover:bg-[#d9a40b]"
          >
            Volver a productos
          </Link>
        </div>
      </section>
    );
  }

  if (!producto) return null;

  const agotado = producto.cantidad_producto <= 0;

  return (
    <section className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">

        <nav className="mb-8 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <Link to="/" className="hover:text-gray-900">
            Inicio
          </Link>

          <ChevronRight size={16} />

          <Link to="/productos" className="hover:text-gray-900">
            Productos
          </Link>

          <ChevronRight size={16} />

          <span className="font-medium text-gray-900">
            {producto.nombre_producto}
          </span>
        </nav>

        <div className="grid grid-cols-1 gap-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:grid-cols-2 md:p-8">

          <div className="flex min-h-[300px] items-center justify-center rounded-xl bg-gray-50 p-6 sm:min-h-[420px]">
            {producto.imagen_producto ? (
              <img
                src={producto.imagen_producto}
                alt={producto.nombre_producto}
                className="max-h-[420px] w-full object-contain"
              />
            ) : (
              <div className="text-center text-gray-400">
                Imagen no disponible
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              {producto.subcategoria?.categoria?.nombre}
            </p>

            <h1 className="mt-2 text-2xl font-bold text-gray-900 sm:text-3xl">
              {producto.nombre_producto}
            </h1>

            <p className="mt-5 text-3xl font-bold text-gray-900">
              ₡{Number(producto.precio_producto).toLocaleString("es-CR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>

            <div className="mt-6 space-y-3 border-y border-gray-200 py-5 text-sm">
              <p className="text-gray-600">
                Categoría:{" "}
                <span className="font-semibold text-gray-900">
                  {producto.subcategoria?.categoria?.nombre || "No disponible"}
                </span>
              </p>

              <p className="text-gray-600">
                Subcategoría:{" "}
                <span className="font-semibold text-gray-900">
                  {producto.subcategoria?.nombre || "No disponible"}
                </span>
              </p>

              <p className="text-gray-600">
                Disponibilidad:{" "}
                <span
                  className={`font-semibold ${
                    agotado ? "text-red-600" : "text-green-700"
                  }`}
                >
                  {agotado
                    ? "Agotado"
                    : `${producto.cantidad_producto} unidades disponibles`}
                </span>
              </p>
            </div>

            <div className="mt-6">
              <label
                htmlFor="cantidad-producto"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Cantidad
              </label>

              <input
                id="cantidad-producto"
                type="number"
                min="1"
                max={producto.cantidad_producto}
                value={cantidad}
                onChange={(e) => cambiarCantidad(e.target.value)}
                disabled={agotado}
                className="w-28 rounded-lg border border-gray-300 px-3 py-2 text-center text-gray-900 outline-none focus:border-[#efb60e] focus:ring-2 focus:ring-[#efb60e]/30 disabled:bg-gray-100"
              />

              <button
                type="button"
                onClick={handleAgregar}
                disabled={loadingAuth || agregando || agotado}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#efb60e] px-5 py-3 font-semibold text-gray-900 transition hover:bg-[#d9a40b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingCart size={20} />

                {loadingAuth
                  ? "Comprobando sesión..."
                  : agregando
                    ? "Agregando..."
                    : agotado
                      ? "Producto agotado"
                      : "Agregar al carrito"}
              </button>

              {mensaje && (
                <p role="status" className="mt-3 text-sm text-green-700">
                  {mensaje}
                </p>
              )}

              {error && producto && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {error}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-gray-900">
            Descripción del producto
          </h2>

          <p className="mt-4 whitespace-pre-line leading-relaxed text-gray-600">
            {producto.descripcion_producto || "No hay una descripción disponible para este producto."}
          </p>
        </div>

      </div>
    </section>
  );
}

export default ProductoDetalle;
