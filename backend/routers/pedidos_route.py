from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from database.db_mysql import get_db
from models.pedidos_modelo import PedidoRespuesta
from routers.usuarios_route import quien_es
from services.correo_servicios import enviar_correo
from services.pedidos_servicios import crear_pedido_desde_carrito, obtener_pedidos_por_id, obtener_total_pedidos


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

@router.get("/admin")
def obtener_pedidos_usarios(db: Session = Depends(get_db)):
    total_pedidos = obtener_total_pedidos(db)
    return total_pedidos