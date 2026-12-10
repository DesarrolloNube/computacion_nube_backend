import smtplib
from email.message import EmailMessage
from datetime import datetime, timedelta, timezone
from html import escape
from config import SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM


#Envía un correo HTML. Si no hay SMTP configurado (desarrollo local), lo imprime en consola
def enviar_correo(destinatario: str, asunto: str, cuerpo_html: str):
    if not SMTP_USER or not SMTP_PASSWORD:
        #flush=True: dentro de Docker la salida queda en buffer y no aparece en los logs
        print(f"[correo] SMTP no configurado. Para: {destinatario} | Asunto: {asunto}\n{cuerpo_html}", flush=True)
        return

    mensaje = EmailMessage()
    mensaje["From"] = SMTP_FROM
    mensaje["To"] = destinatario
    mensaje["Subject"] = asunto
    mensaje.set_content("Abre este correo en un cliente que soporte HTML.")
    mensaje.add_alternative(cuerpo_html, subtype="html")

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as servidor:
            servidor.starttls()
            servidor.login(SMTP_USER, SMTP_PASSWORD)
            servidor.send_message(mensaje)
    except Exception as error:
        #Se corre en segundo plano: no se puede devolver error al cliente, solo se registra
        print(f"[correo] Error enviando correo a {destinatario}: {error}", flush=True)


#Costa Rica no usa horario de verano: siempre UTC-6
ZONA_CR = timezone(timedelta(hours=-6))


#Cloud SQL guarda los TIMESTAMP en UTC y los devuelve sin zona horaria
def _hora_costa_rica(fecha: datetime) -> datetime:
    if fecha.tzinfo is None:
        fecha = fecha.replace(tzinfo=timezone.utc)
    return fecha.astimezone(ZONA_CR)


def _colones(monto) -> str:
    return f"₡{monto:,.2f}"


#lineas: lista de (nombre_producto, cantidad, precio_unitario)
def plantilla_pedido(nombre: str, codigo_retiro: str, fecha, lineas: list, total) -> str:
    filas = "".join(
        f"""
        <tr>
            <td style="padding:6px;border-bottom:1px solid #ddd;">{escape(producto)}</td>
            <td style="padding:6px;border-bottom:1px solid #ddd;text-align:center;">{cantidad}</td>
            <td style="padding:6px;border-bottom:1px solid #ddd;text-align:right;">{_colones(precio)}</td>
            <td style="padding:6px;border-bottom:1px solid #ddd;text-align:right;">{_colones(precio * cantidad)}</td>
        </tr>"""
        for producto, cantidad, precio in lineas
    )
    fecha_texto = _hora_costa_rica(fecha).strftime("%d/%m/%Y %H:%M") if fecha else ""

    return f"""
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #000;">
    <h1>¡Gracias por tu compra!</h1>
    <p>Hola {escape(nombre)},</p>
    <p>Recibimos tu pedido. Presenta este código al retirarlo en la tienda:</p>
    <p style="font-size:22px;font-weight:bold;background:#efb60e;display:inline-block;padding:10px 18px;border-radius:6px;">
        {escape(codigo_retiro)}
    </p>
    <p>Fecha: {fecha_texto}</p>
    <table style="border-collapse:collapse;width:100%;max-width:600px;">
        <thead>
            <tr style="background:#f2f2f2;">
                <th style="padding:6px;text-align:left;">Producto</th>
                <th style="padding:6px;">Cantidad</th>
                <th style="padding:6px;text-align:right;">Precio</th>
                <th style="padding:6px;text-align:right;">Subtotal</th>
            </tr>
        </thead>
        <tbody>{filas}
        </tbody>
        <tfoot>
            <tr>
                <td colspan="3" style="padding:6px;text-align:right;font-weight:bold;">Total</td>
                <td style="padding:6px;text-align:right;font-weight:bold;">{_colones(total)}</td>
            </tr>
        </tfoot>
    </table>
    <p>Estado del pedido: pendiente.</p>
</body>
</html>
"""


def plantilla_recuperacion(link: str, nombre: str, minutos: int) -> str:
    return f"""
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #000;">
    <h1>Recuperación de contraseña</h1>
    <p>Hola {escape(nombre)},</p>
    <p>Recibimos una solicitud para restablecer tu contraseña. Haz clic en el siguiente botón para continuar:</p>
    <p>
        <a href="{link}" style="background:#efb60e;color:#000;padding:10px 18px;text-decoration:none;border-radius:6px;font-weight:bold;">
            Restablecer contraseña
        </a>
    </p>
    <p>Este enlace vence en {minutos} minutos y solo se puede usar una vez.</p>
    <p>Si no solicitaste este cambio, ignora este correo; tu contraseña no cambiará.</p>
</body>
</html>
"""
