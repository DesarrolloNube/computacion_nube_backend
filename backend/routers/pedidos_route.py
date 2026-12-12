from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database.db_mysql import get_db
from models.pedidos_modelo import (
    PedidoRespuesta,
    PedidoAdminResumen,
    PedidoAdminRespuesta,
    ActualizacionEstadoPedido,
)
from routers.usuarios_route import quien_es
from routers.items_route import requiere_admin
from services.correo_servicios import enviar_correo
from services.pedidos_servicios import (
    crear_pedido_desde_carrito,
    obtener_pedidos_por_id,
    obtener_total_pedidos,
    obtener_pedido_admin_por_id,
    obtener_pedido_por_id,
    actualizar_estado_pedido,
)


router = APIRouter(prefix="/pedidos", tags=["Pedidos"])


@router.post(
    "",
    response_model=PedidoRespuesta,
    status_code=status.HTTP_201_CREATED,
)
def completar_compra(
    background_tasks: BackgroundTasks,
    usuario=Depends(quien_es),
    db: Session = Depends(get_db),
):
    respuesta, envio = crear_pedido_desde_carrito(
        db=db,
        id_usuario=int(usuario["user_id"]),
    )

    # El correo se envía después de responder: si falla, la compra ya quedó guardada
    background_tasks.add_task(enviar_correo, *envio)

    return respuesta

@router.get("/usuario")
def obtener_ordenes(usuario = Depends(quien_es), db: Session = Depends(get_db)):
    id_usuario = int(usuario["user_id"])
    resultado = obtener_pedidos_por_id(db, id_usuario)

    if resultado is None:
        return {"ordenes": [], "total": 0}

    # carrito, items = resultado
    return resultado

@router.get("/admin", response_model=list[PedidoAdminResumen])
def obtener_pedidos_usarios(
    estado: Literal["pendiente", "confirmado"] | None = None,
    buscar: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    admin: dict = Depends(requiere_admin),
):
    """
    Lista de todos los pedidos, del más reciente al más viejo **(Solo administrador)**

    **Valores necesarios:**

    - **Ninguno**

    **Valores opcionales (query):**

    -- ```estado``` **(```pendiente``` o ```confirmado```)**

    -- ```buscar``` **(Busca por código de retiro o nombre del cliente)**

    -- ```skip``` **(Por defecto ```0```)**

    -- ```limit``` **(Entre ```1``` y ```100```, por defecto ```50```)**
    """
    return obtener_total_pedidos(
        db,
        estado=estado,
        buscar=buscar,
        skip=skip,
        limit=limit,
    )

@router.get("/admin/{id_pedido}", response_model=PedidoAdminRespuesta)
def ver_pedido_admin(
    id_pedido: int,
    db: Session = Depends(get_db),
    admin: dict = Depends(requiere_admin),
):
    """
    Detalle de un pedido con sus productos **(Solo administrador)**

    **Valores necesarios:**

    -- ```id_pedido``` **(En la ruta)**
    """
    pedido = obtener_pedido_admin_por_id(db, id_pedido)
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado")
    return pedido

@router.patch("/admin/{id_pedido}/estado", response_model=PedidoAdminRespuesta)
def cambiar_estado_pedido(
    id_pedido: int,
    datos: ActualizacionEstadoPedido,
    db: Session = Depends(get_db),
    admin: dict = Depends(requiere_admin),
):
    """
    Cambia el estado de un pedido **(Solo administrador)**

    **Valores necesarios:**

    -- ```id_pedido``` **(En la ruta)**

    -- ```estado``` **(```pendiente``` o ```confirmado```)**
    """
    db_pedido = obtener_pedido_por_id(db, id_pedido)
    if not db_pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado")

    actualizar_estado_pedido(db=db, db_pedido=db_pedido, estado=datos.estado)
    return obtener_pedido_admin_por_id(db, id_pedido)
