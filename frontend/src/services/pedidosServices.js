import api from "./api";

export async function completarCompra() {
  const { data } = await api.post("/pedidos");
  return data;
}

export async function obtenerPedidosUsuario() {
  const { data } = await api.get("/pedidos/usuario");
  return data;
}