import logging
import secrets
from decimal import Decimal

from fastapi import HTTPException, Depends, Response
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from database.db_mysql import get_db
from sqlalchemy import select, func, or_
from routers.usuarios_route import quien_es

from models.carrito_modelo import Carrito, CarritoItem
from models.items_modelo import Producto
from models.pedidos_modelo import (
    DetallePedido,
    DetallePedidoRespuesta,
    Pedido,
    PedidoRespuesta,
)
from models.usuarios_modelo import Usuario
from services.correo_servicios import plantilla_pedido


logger = logging.getLogger(__name__)

MAX_TOTAL = Decimal("99999999.99")
MAX_INT_MYSQL = 2147483647
MAX_INTENTOS_CODIGO = 3


def _es_clave_duplicada(error: IntegrityError) -> bool:
    argumentos = getattr(error.orig, "args", ())
    return bool(argumentos) and argumentos[0] == 1062


def _insertar_pedido(
    db: Session,
    id_usuario: int,
    total: Decimal,
) -> Pedido:
    for _ in range(MAX_INTENTOS_CODIGO):
        try:
            # El savepoint permite reintentar una colisión del código
            # sin deshacer la transacción completa.
            with db.begin_nested():
                pedido = Pedido(
                    id_usuario=id_usuario,
                    codigo_retiro=secrets.token_hex(10).upper(),
                    estado="pendiente",
                    total=total,
                )
                db.add(pedido)
                db.flush()

            return pedido

        except IntegrityError as error:
            # En este INSERT no enviamos id; según el esquema existente,
            # la única clave única susceptible de colisión es codigo_retiro.
            if not _es_clave_duplicada(error):
                raise

    raise HTTPException(
        status_code=503,
        detail="No se pudo generar el código de retiro. Inténtalo de nuevo.",
    )


def crear_pedido_desde_carrito(
    db: Session,
    id_usuario: int,
) -> PedidoRespuesta:
    try:
        with db.begin():
            # Serializa las compras de este usuario que utilicen
            # este servicio, incluso cuando su carrito ya fue eliminado.
            usuario = (
                db.query(Usuario)
                .filter(Usuario.id == id_usuario)
                .with_for_update()
                .first()
            )

            if usuario is None:
                raise HTTPException(
                    status_code=401,
                    detail="El usuario de la sesión no existe.",
                )

            # Consultamos todos para detectar datos inconsistentes
            # en lugar de comprar silenciosamente uno de varios carritos.
            carritos = (
                db.query(Carrito)
                .filter(Carrito.id_usuario == id_usuario)
                .order_by(Carrito.id)
                .with_for_update()
                .all()
            )

            if not carritos:
                raise HTTPException(
                    status_code=409,
                    detail="El carrito está vacío.",
                )

            if len(carritos) > 1:
                raise HTTPException(
                    status_code=409,
                    detail="El usuario tiene varios carritos. "
                    "No se puede completar la compra.",
                )

            carrito = carritos[0]

            items = (
                db.query(CarritoItem)
                .filter(CarritoItem.id_carrito == carrito.id)
                .order_by(CarritoItem.id_producto)
                .with_for_update()
                .all()
            )

            if not items:
                raise HTTPException(
                    status_code=409,
                    detail="El carrito está vacío.",
                )

            ids_productos = [item.id_producto for item in items]

            productos = (
                db.query(Producto)
                .filter(Producto.id.in_(ids_productos))
                .order_by(Producto.id)
                .with_for_update()
                .all()
            )

            productos_por_id = {
                producto.id: producto
                for producto in productos
            }

            total = Decimal("0.00")
            lineas = []

            for item in items:
                producto = productos_por_id.get(item.id_producto)

                if producto is None:
                    raise HTTPException(
                        status_code=409,
                        detail="Un producto del carrito ya no existe.",
                    )

                if (
                    not isinstance(item.cantidad, int)
                    or item.cantidad < 1
                    or item.cantidad > MAX_INT_MYSQL
                ):
                    raise HTTPException(
                        status_code=409,
                        detail="El carrito contiene una cantidad inválida.",
                    )

                if producto.precio_producto is None:
                    raise HTTPException(
                        status_code=409,
                        detail="Un producto del carrito no tiene precio.",
                    )

                precio = Decimal(str(producto.precio_producto))

                if not precio.is_finite() or precio <= 0:
                    raise HTTPException(
                        status_code=409,
                        detail="Un producto del carrito tiene un precio inválido.",
                    )

                # Revisa la cantidad disponible al poner la orden
                if producto.cantidad_producto < item.cantidad:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Stock insuficiente para '{producto.nombre_producto}'.",
                    )
                
                total += precio * item.cantidad
                lineas.append(
                    (item.id_producto, item.cantidad, precio)
                )

            if total > MAX_TOTAL:
                raise HTTPException(
                    status_code=409,
                    detail="El total supera el máximo permitido.",
                )

            pedido = _insertar_pedido(db, id_usuario, total)

            detalles = [
                DetallePedido(
                    id_pedido=pedido.id,
                    id_producto=id_producto,
                    cantidad=cantidad,
                    precio_unitario=precio,
                )
                for id_producto, cantidad, precio in lineas
            ]

            db.add_all(detalles)

            # Verifica la inserción de todos los detalles antes de vaciar.
            # Todavía no hay commit.
            db.flush()
            db.refresh(pedido)

            # Elimina exactamente los ítems procesados.
            for item in items:
                productos_por_id[item.id_producto].cantidad_producto -= item.cantidad
                db.delete(item)

            # Respeta el orden de las claves foráneas.
            db.flush()

            db.delete(carrito)
            db.flush()

            # Construimos una respuesta independiente de la sesión.
            # Si su validación falla, también se revierte la transacción.
            respuesta = PedidoRespuesta(
                id=pedido.id,
                id_usuario=pedido.id_usuario,
                codigo_retiro=pedido.codigo_retiro,
                fecha=pedido.fecha,
                estado=pedido.estado,
                total=pedido.total,
                detalles=[
                    DetallePedidoRespuesta.model_validate(detalle)
                    for detalle in detalles
                ],
            )

            # Datos del correo de confirmación: (destinatario, asunto, html).
            # Se arman aquí porque usuario y productos ya están cargados.
            envio = (
                usuario.correo,
                f"Super Ferre - Confirmación de tu pedido {pedido.codigo_retiro}",
                plantilla_pedido(
                    nombre=usuario.primer_nombre,
                    codigo_retiro=pedido.codigo_retiro,
                    fecha=pedido.fecha,
                    lineas=[
                        (productos_por_id[id_producto].nombre_producto, cantidad, precio)
                        for id_producto, cantidad, precio in lineas
                    ],
                    total=pedido.total,
                ),
            )

        # Solo llegamos aquí si el commit de db.begin() fue satisfactorio.
        return respuesta, envio

    except HTTPException:
        raise

    except SQLAlchemyError as error:
        logger.exception("Error al crear el pedido desde el carrito")
        raise HTTPException(
            status_code=500,
            detail="No se pudo completar la compra. "
            "Inténtalo de nuevo.",
        ) from error

#Obtener pedidos por usuario
def obtener_pedidos_por_id(db: Session, user_id: int):
    ordenes = (
        db.query(Pedido)
        .filter(Pedido.id_usuario == user_id)
        .order_by(Pedido.fecha.desc(), Pedido.id.desc())
        .all()
    )

    if not ordenes:
        return {"ordenes": [], "total": 0}

    resultado = []

    for orden in ordenes:
        detalles = (
            db.query(
                DetallePedido.id,
                DetallePedido.id_producto,
                Producto.nombre_producto,
                DetallePedido.cantidad,
                DetallePedido.precio_unitario,
            )
            .join(Producto, DetallePedido.id_producto == Producto.id)
            .filter(DetallePedido.id_pedido == orden.id)
            .all()
        )

        resultado.append({
            "id": orden.id,
            "id_usuario": orden.id_usuario,
            "codigo_retiro": orden.codigo_retiro,
            "fecha": orden.fecha,
            "estado": orden.estado,
            "total": orden.total,
            "detalles": [
                {
                    "id": d.id,
                    "id_producto": d.id_producto,
                    "nombre_producto": d.nombre_producto,
                    "cantidad": d.cantidad,
                    "precio_unitario": d.precio_unitario,
                }
                for d in detalles
            ],
        })

    return {
        "ordenes": resultado,
        "total": len(resultado),
    }

#Obtener pedidos total
# def obtener_total_pedidos(db: Session) -> list[Pedido]:
#     stmt = select(Pedido)
#     return list(db.scalars(stmt).all())

#Columnas que ve el administrador de cada pedido (con el nombre y correo del cliente)
def _consulta_pedidos_admin():
    return (
        select (
            Pedido.id,
            Pedido.id_usuario,
            func.concat(Usuario.primer_nombre, " ", Usuario.apellido).label("usuario"),
            Usuario.correo,
            Pedido.fecha,
            Pedido.total,
            Pedido.codigo_retiro,
            Pedido.estado
        )
        .join(Usuario, Pedido.id_usuario == Usuario.id)
    )

#Obtener todos los pedidos (dashboard de administración), del más reciente al más viejo
def obtener_total_pedidos(
        db: Session,
        estado: str | None = None,
        buscar: str | None = None,
        skip: int = 0,
        limit: int = 50,
):
    stmt = _consulta_pedidos_admin()

    if estado is not None:
        stmt = stmt.where(Pedido.estado == estado)
    if buscar:
        #Busca por código de retiro o por nombre del cliente
        stmt = stmt.where(
            or_(
                Pedido.codigo_retiro.ilike(f"%{buscar}%"),
                func.concat(Usuario.primer_nombre, " ", Usuario.apellido).ilike(f"%{buscar}%"),
            )
        )

    stmt = stmt.order_by(Pedido.fecha.desc(), Pedido.id.desc()).offset(skip).limit(limit)
    return [dict(fila) for fila in db.execute(stmt).mappings().all()]

#Obtener un pedido con sus productos (detalle para el administrador)
def obtener_pedido_admin_por_id(db: Session, id_pedido: int):
    pedido = db.execute(
        _consulta_pedidos_admin().where(Pedido.id == id_pedido)
    ).mappings().first()

    if not pedido:
        return None

    detalles = db.execute(
        select(
            DetallePedido.id_producto,
            Producto.nombre_producto,
            DetallePedido.cantidad,
            DetallePedido.precio_unitario,
            (DetallePedido.cantidad * DetallePedido.precio_unitario).label("subtotal"),
        )
        .join(Producto, DetallePedido.id_producto == Producto.id)
        .where(DetallePedido.id_pedido == id_pedido)
        .order_by(DetallePedido.id)
    ).mappings().all()

    return {**pedido, "detalles": [dict(detalle) for detalle in detalles]}

def obtener_pedido_por_id(db: Session, id_pedido: int):
    return db.query(Pedido).filter(Pedido.id == id_pedido).first()

#Cambia el estado del pedido (por ejemplo, a "confirmado" cuando el cliente lo retira)
def actualizar_estado_pedido(db: Session, db_pedido: Pedido, estado: str):
    db_pedido.estado = estado
    db.commit()
    db.refresh(db_pedido)
    return db_pedido


# def get_loan_records(db: Session):
#     stmt = (
#         select(
#             Loan.id.label("loan_id"),
#             Loan.loan_date,
#             func.concat(Member.first_name, " ", Member.last_name).label("member_name"),
#             Book.title.label("book_title"),
#             Loan.quantity,
#         )
#         .join(Member, Loan.member_id == Member.id)
#         .join(Book, Loan.book_id == Book.id)
#         .order_by(Loan.loan_date.desc())
#     )
#     return db.execute(stmt).mappings().all()