import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import {
  crearProducto,
  eliminarProducto,
  obtenerCategorias,
  obtenerProductos,
  obtenerSubcategorias,
  obtenerTags,
} from "../services/productosServices";

const moneda = new Intl.NumberFormat("es-CR", { style: "currency", currency: "CRC" });
const productosPorPagina = 24;
const botonPrincipal =
  "btn border-[#efb60e] bg-[#efb60e] text-black hover:border-[#d9a40b] hover:bg-[#d9a40b]";
const botonSecundario = "btn border-gray-300 bg-white text-gray-900 hover:bg-gray-100";
const campo = "w-full border-gray-300 bg-white focus:border-[#efb60e]";
const etiqueta = "flex flex-col gap-1 text-sm font-semibold";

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

function FormularioProducto({ ocupado, guardando, alGuardar, informarErrorAcceso }) {
  const [catalogos, setCatalogos] = useState(null);
  const [idCategoria, setIdCategoria] = useState("");
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;

    async function cargarCatalogos() {
      try {
        const [categorias, subcategorias, tags] = await Promise.all([
          obtenerCategorias(),
          obtenerSubcategorias(),
          obtenerTags(),
        ]);
        if (activo) setCatalogos({ categorias, subcategorias, tags });
      } catch (error) {
        if (!activo) return;
        const status = error.response?.status;
        if (status === 401 || status === 403) informarErrorAcceso(status);
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarCatalogos();
    return () => {
      activo = false;
    };
  }, [intento, informarErrorAcceso]);

  function enviar(event) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const datos = new FormData(formulario);
    const nombre = datos.get("nombre_producto").trim();
    if (!nombre) {
      formulario.elements.nombre_producto.setCustomValidity("Escribe el nombre del producto.");
      formulario.elements.nombre_producto.reportValidity();
      return;
    }

    const producto = {
      nombre_producto: nombre,
      id_subcategoria: Number(datos.get("id_subcategoria")),
      precio_producto: Number(datos.get("precio_producto")),
      descripcion_producto: datos.get("descripcion_producto").trim() || null,
      imagen_producto: datos.get("imagen_producto").trim() || null,
      cantidad_producto: Number(datos.get("cantidad_producto")),
      tags: datos.getAll("tags").map(Number),
    };
    alGuardar(producto, () => {
      formulario.reset();
      setIdCategoria("");
    });
  }

  if (cargando) return <Cargando texto="Cargando opciones del formulario…" />;
  if (!catalogos) {
    return (
      <div>
        <p role="alert" className="mb-3 text-red-700">No se pudieron cargar las opciones del formulario.</p>
        <button type="button" className={botonSecundario} disabled={ocupado} onClick={() => {
          setCargando(true);
          setIntento(intento + 1);
        }}>
          Reintentar carga de opciones
        </button>
      </div>
    );
  }

  const subcategorias = idCategoria
    ? catalogos.subcategorias.filter((subcategoria) => String(subcategoria.id_categoria) === idCategoria)
    : catalogos.subcategorias;

  return (
    <form onSubmit={enviar}>
      <fieldset disabled={ocupado} className="grid gap-4 sm:grid-cols-2">
        <label className={etiqueta}>
          Nombre del producto
          <input name="nombre_producto" required maxLength={255} className={`input ${campo}`}
            onChange={(event) => event.target.setCustomValidity("")} />
        </label>
        <label className={etiqueta}>
          Categoría
          <select className={`select ${campo}`} value={idCategoria}
            onChange={(event) => setIdCategoria(event.target.value)}>
            <option value="">Todas las categorías</option>
            {catalogos.categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>
            ))}
          </select>
        </label>
        <label className={etiqueta}>
          Subcategoría
          <select key={idCategoria} name="id_subcategoria" required defaultValue="" className={`select ${campo}`}>
            <option value="" disabled>
              {subcategorias.length ? "Selecciona una subcategoría" : "No hay subcategorías disponibles"}
            </option>
            {subcategorias.map((subcategoria) => (
              <option key={subcategoria.id} value={subcategoria.id}>{subcategoria.nombre}</option>
            ))}
          </select>
        </label>
        <label className={etiqueta}>
          Precio en CRC
          <input name="precio_producto" type="number" min="0.01" max="99999999.99" step="0.01"
            required className={`input ${campo}`} />
        </label>
        <label className={etiqueta}>
          Stock (opcional)
          <input name="cantidad_producto" type="number" min="0" max="2147483647" step="1"
            placeholder="0" className={`input ${campo}`} />
        </label>
        <label className={etiqueta}>
          URL de la imagen (opcional)
          <input name="imagen_producto" maxLength={255} className={`input ${campo}`} />
        </label>
        <label className={`${etiqueta} sm:col-span-2`}>
          Descripción (opcional)
          <textarea name="descripcion_producto" rows={3} className={`textarea ${campo}`} />
        </label>
        {catalogos.tags.length > 0 && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-semibold">Etiquetas (opcional)</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {catalogos.tags.map((tag) => (
                <label key={tag.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="tags" value={tag.id} className="checkbox checkbox-sm checkbox-warning" />
                  {tag.nombre}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="sm:col-span-2">
          <button type="submit" className={botonPrincipal} disabled={!subcategorias.length}>
            {guardando ? "Guardando…" : "Guardar producto"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function PanelProductos() {
  const [buscar, setBuscar] = useState("");
  const [consulta, setConsulta] = useState({ buscarAplicado: "", pagina: 1 });
  const [productos, setProductos] = useState([]);
  const [haySiguiente, setHaySiguiente] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [operacion, setOperacion] = useState(null);
  const [errorLista, setErrorLista] = useState("");
  const [aviso, setAviso] = useState(null);
  const [errorAcceso, setErrorAcceso] = useState(null);
  const bloqueo = useRef(false);
  const { buscarAplicado, pagina } = consulta;
  const ocupado = cargando || operacion !== null;

  useEffect(() => {
    if (errorAcceso) return;
    let activo = true;

    async function cargarProductos() {
      try {
        const params = {
          skip: (consulta.pagina - 1) * productosPorPagina,
          limit: productosPorPagina + 1,
        };
        if (consulta.buscarAplicado) params.buscar = consulta.buscarAplicado;
        const lista = await obtenerProductos(params);
        if (!activo) return;
        setProductos(lista.slice(0, productosPorPagina));
        setHaySiguiente(lista.length > productosPorPagina);
      } catch (error) {
        if (!activo) return;
        const status = error.response?.status;
        if (status === 401 || status === 403) setErrorAcceso(status);
        else setErrorLista("No se pudieron cargar los productos. Inténtalo de nuevo.");
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarProductos();
    return () => {
      activo = false;
    };
  }, [consulta, errorAcceso]);

  function cargarPagina(busqueda, numero) {
    setCargando(true);
    setErrorLista("");
    setConsulta({ buscarAplicado: busqueda, pagina: numero });
  }

  async function ejecutar(accion, tipo, mensaje, mensajeError) {
    if (ocupado || bloqueo.current) return;
    bloqueo.current = true;
    setOperacion(tipo);
    setAviso(null);

    try {
      await accion();
      setAviso({ texto: mensaje, error: false });
      cargarPagina(buscarAplicado, 1);
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 403) {
        setErrorAcceso(status);
      } else {
        const detalle = error.response?.data?.detail;
        let texto = mensajeError;
        if (tipo === "eliminar" && status === 409) {
          texto = "Este producto tiene pedidos asociados y no se puede eliminar.";
        } else if (status === 400 && typeof detalle === "string") {
          texto = detalle;
        } else if (status === 422) {
          texto = "Revisa los datos del producto e inténtalo de nuevo.";
        }
        setAviso({ texto, error: true });
      }
    } finally {
      bloqueo.current = false;
      setOperacion(null);
    }
  }

  function guardar(producto, limpiar) {
    ejecutar(async () => {
      await crearProducto(producto);
      limpiar();
    }, "crear", "Producto creado correctamente.", "No se pudo crear el producto. Inténtalo de nuevo.");
  }

  function eliminar(producto) {
    if (ocupado || bloqueo.current) return;
    if (!window.confirm(`¿Eliminar «${producto.nombre_producto}»?`)) return;
    ejecutar(
      () => eliminarProducto(producto.id),
      "eliminar",
      "Producto eliminado correctamente.",
      "No se pudo eliminar el producto. Inténtalo de nuevo.",
    );
  }

  if (errorAcceso === 401) {
    return <AvisoAcceso mensaje="Tu sesión no es válida. Vuelve a iniciar sesión." mostrarLogin />;
  }
  if (errorAcceso === 403) {
    return <AvisoAcceso mensaje="No tienes permisos de administrador" />;
  }

  return (
    <>
      <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-xl font-semibold">Agregar producto</h2>
        <FormularioProducto ocupado={ocupado} guardando={operacion === "crear"} alGuardar={guardar}
          informarErrorAcceso={setErrorAcceso} />
      </section>

      {aviso && (
        <p role={aviso.error ? "alert" : "status"}
          className={`alert mb-4 ${aviso.error ? "alert-error" : "alert-success"}`}>
          {aviso.texto}
        </p>
      )}
      {operacion === "eliminar" && <p role="status" className="mb-4">Eliminando producto…</p>}

      <form onSubmit={(event) => {
        event.preventDefault();
        if (!ocupado) cargarPagina(buscar.trim(), 1);
      }} className="mb-6 flex flex-wrap items-end gap-3">
        <label className={`${etiqueta} w-full sm:w-72`}>
          Buscar por nombre
          <input type="search" value={buscar} onChange={(event) => setBuscar(event.target.value)}
            className={`input ${campo}`} />
        </label>
        <button type="submit" disabled={ocupado} className={botonPrincipal}>Buscar</button>
        <button type="button" disabled={ocupado} className={botonSecundario} onClick={() => {
          setBuscar("");
          cargarPagina("", 1);
        }}>
          Limpiar búsqueda
        </button>
      </form>

      {cargando ? (
        <Cargando texto="Cargando productos…" />
      ) : errorLista ? (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p role="alert" className="mb-3 text-red-700">{errorLista}</p>
          <button type="button" disabled={ocupado} className={botonSecundario}
            onClick={() => cargarPagina(buscarAplicado, pagina)}>Reintentar</button>
        </div>
      ) : productos.length === 0 ? (
        <p className="rounded-xl border border-gray-200 bg-white p-5 text-gray-600">
          No se encontraron productos.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="table">
            <thead className="text-gray-600">
              <tr>
                <th scope="col">Imagen</th>
                <th scope="col">Nombre</th>
                <th scope="col">Subcategoría</th>
                <th scope="col">Precio</th>
                <th scope="col">Stock</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((producto) => (
                <tr key={producto.id}>
                  <td>
                    {producto.imagen_producto && (
                      <img src={producto.imagen_producto} alt="" loading="lazy"
                        className="size-12 max-w-none rounded-lg object-cover" />
                    )}
                  </td>
                  <th scope="row">{producto.nombre_producto}</th>
                  <td>{producto.subcategoria.nombre}</td>
                  <td className="whitespace-nowrap">{moneda.format(producto.precio_producto)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      {producto.cantidad_producto}
                      {producto.cantidad_producto === 0 && (
                        <span className="badge badge-warning whitespace-nowrap">Sin stock</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <button type="button" className="btn btn-outline btn-error btn-sm" disabled={ocupado}
                      onClick={() => eliminar(producto)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!cargando && !errorLista && (pagina > 1 || haySiguiente) && (
        <nav aria-label="Páginas de productos" className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <button type="button" className={botonSecundario} disabled={ocupado || pagina === 1}
            onClick={() => cargarPagina(buscarAplicado, pagina - 1)}>Anterior</button>
          <span>Página {pagina}</span>
          <button type="button" className={botonSecundario} disabled={ocupado || !haySiguiente}
            onClick={() => cargarPagina(buscarAplicado, pagina + 1)}>Siguiente</button>
        </nav>
      )}
    </>
  );
}

export default function AdminProductos() {
  const { user, isAuthenticated, loadingAuth } = useAuth();
  let contenido;

  if (loadingAuth) {
    contenido = <Cargando texto="Comprobando sesión…" />;
  } else if (!isAuthenticated || !user) {
    contenido = <AvisoAcceso mensaje="Debes iniciar sesión para administrar los productos." mostrarLogin />;
  } else if (Number(user.tipo_usuario) !== 1) {
    contenido = <AvisoAcceso mensaje="No tienes permisos de administrador" />;
  } else {
    contenido = <PanelProductos key={user.user_id} />;
  }

  return (
    <main className="min-h-[60vh] bg-gray-50 px-4 py-8 text-gray-900 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <h1 className="mb-6 text-3xl font-bold">Administración de productos</h1>
        {contenido}
      </div>
    </main>
  );
}
