import api from "./api";

export async function obtenerPedidosAdmin(params = {}) {
  const { data } = await api.get("/pedidos/admin", { params });
  return data;
}

export async function obtenerPedidoAdminPorId(idPedido) {
  const { data } = await api.get(`/pedidos/admin/${idPedido}`);
  return data;
}

export async function actualizarEstadoPedido(idPedido, estado) {
  const { data } = await api.patch(`/pedidos/admin/${idPedido}/estado`, { estado });
  return data;
}
