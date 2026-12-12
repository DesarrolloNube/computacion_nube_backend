import api from "./api";

export async function obtenerProductos(params = {}) {
  const { data } = await api.get("/productos", { params });
  return data;
}

export async function obtenerCategorias() {
  const { data } = await api.get("/categorias");
  return data;
}

export async function obtenerSubcategorias(idCategoria = null) {
  const params = idCategoria == null ? {} : { id_categoria: idCategoria };
  const { data } = await api.get("/subcategorias", { params });
  return data;
}

export async function obtenerTags() {
  const { data } = await api.get("/tags");
  return data;
}

export async function crearProducto(producto) {
  const { data } = await api.post("/productos", producto);
  return data;
}

export async function eliminarProducto(idProducto) {
  const { data } = await api.delete(`/productos/${idProducto}`);
  return data;
}
