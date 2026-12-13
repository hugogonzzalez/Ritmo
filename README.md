# Ritmo: funcionalidades

Ritmo es una web de venta de entradas para conciertos. Este documento recoge todo lo que hace la página, separado entre lo que ve el cliente, lo que hace el administrador y lo que pasa por detrás.

## 1. Tienda para el cliente

- **Catálogo de conciertos**: listado de conciertos con sus sesiones, y página de detalle de cada uno.
- **Variantes por sesión**: cada sesión tiene varios tipos de entrada (por ejemplo, general o VIP), cada uno con su propio precio y su propio stock.
- **Stock por variante**: se muestra cuántas entradas quedan de cada tipo.
- **Estado agotado**:
  - Si una variante se agota, aparece en gris, con la opacidad reducida y un sello **SOLD OUT**.
  - Si todas las variantes de un concierto se agotan, aparece un sello grande **SOLD OUT** bajo el apartado de entradas.
- **Carrito**:
  - Se añaden entradas por variante, con un máximo de 10 por tipo.
  - Cada línea muestra el tipo de entrada, el precio unitario, la ciudad y el subtotal.
  - Se pueden cambiar cantidades, quitar líneas o vaciar el carrito.
  - Si el carrito cambia desde otra pestaña, se evita que se pisen los cambios (control de versiones).
- **Icono del carrito** con el número de entradas, visible en toda la tienda.
- **Un clic no suma dos veces**: si se pulsa dos veces "Añadir", solo cuenta una vez.
- **Finalizar compra**: pide confirmación antes de crear el pedido.
- **Página de pago con temporizador**:
  - Muestra la hora límite para pagar y un contador de tiempo restante en formato mm:ss.
  - Cuando quedan 5 minutos o menos, el contador se pone en rojo.
  - Cuando se acaba el tiempo, el botón de pagar se desactiva y aparece un aviso.
  - Si el pedido caduca, la página lo muestra como cancelado y se actualiza sola para reflejar el estado real.
- **Pago con tarjeta (Stripe)**:
  - Campo de tarjeta de Stripe dentro de la propia página.
  - Si el pago se rechaza, aparece el motivo debajo del campo y se puede volver a intentar con otra tarjeta, sin crear otro pedido.
  - El botón se bloquea mientras se procesa el pago, así que un doble clic no hace dos cobros.
  - Si la página se cierra después de pagar, al volver a pulsar **Pagar** no se cobra otra vez: solo se confirma el pago que ya estaba hecho.
  - Si se recarga la página mientras se crea el pedido, se reutiliza la misma clave de pedido, así no se duplica (la clave se guarda en la sesión del navegador).
- **Pantalla de pedido completado**: "¡Pago completado!" con el número de pedido.
- **Mis reservas** (en el perfil del cliente): lista de sus reservas con el tipo de entrada, la sesión y el estado.
- **Lista de deseos** (wishlist).
- **Perfil de usuario**: datos personales y edición del perfil.
- **Registro e inicio de sesión**, con cierre de sesión que revoca el token.
- **Chatbot** (widget flotante) y **previsión del tiempo** para el concierto: son servicios aparte que tienen que estar en marcha.
- **Resumen del concierto**: generado por un servicio aparte.

## 2. Panel de administración

- **Conciertos, sesiones y variantes**: crear, editar, activar, desactivar y eliminar.
- **Imágenes, artistas, categorías y recintos**: gestión del catálogo.
- **Pedidos**:
  - Listado con el número de pedido, el email del cliente, el importe y la fecha.
  - Los estados se muestran en español y con colores: **pagado** en verde, **cancelado** en rojo y **pendiente** en azul.
- **Reservas**: listado con el mismo sistema de estados y colores.
- **Usuarios, roles y perfiles**: solo accesible para administradores.
- **Comentarios**: moderación de comentarios de los conciertos, con análisis del sentimiento de las opiniones (servicio aparte).

## 3. Reglas de negocio

- **Solo los clientes (rol USER) pueden pagar.** Los administradores no pueden crear pedidos de pago.
- **Reserva con plazo de 15 minutos**: si no se paga a tiempo, la reserva caduca, las entradas vuelven a quedar disponibles y el pedido se cancela.
- **Stock reservado al crear el pedido**: las entradas se bloquean en el momento del checkout, así que el stock no puede llegar a 0 mientras el cliente está pagando.
- **Un solo cobro por pedido**: cada pedido tiene un único intento de pago en Stripe.
- **El backend decide los estados**: Stripe y el frontend no cambian nunca el estado de un pedido o una reserva. Solo se confirma el pago si Stripe responde con éxito y el importe y la moneda coinciden con el pedido.
- **Reserva caducada justo al pagar**: si la reserva caduca mientras se procesa el pago, no se confirma y se devuelve el importe al cliente. Si la reserva ya caducó antes de pagar, no se crea ningún cobro.
- **Integridad de datos**: no se puede desactivar ni eliminar una variante, una sesión o un concierto que tenga reservas activas (pendientes de pago o confirmadas). Se muestra el motivo en el panel.
- **Caducidad automática**: un proceso revisa cada 60 segundos las reservas caducadas, libera el stock y las plazas, y cancela los pedidos sin reservas pendientes.

## 4. Seguridad y control de acceso

- **Autenticación con JWT** guardado en cookie, con revocación al cerrar sesión.
- **Roles**: ADMIN y USER, con control de acceso por ruta.
- **Recursos propios**: un usuario solo puede ver y tocar sus propios datos, salvo que sea administrador.
- **Validación de datos** en las peticiones, con mensajes de error claros.
- **Cabeceras de seguridad** (helmet) y registro de accesos (morgan).
- **Documentación de la API** con Swagger, en `/api/docs`.

## 5. Consistencia y concurrencia

- **Transacciones de MongoDB**: crear pedidos, confirmar pagos y caducar reservas se hacen todo o nada.
- **Reintentos automáticos** cuando hay conflictos transitorios de la base de datos.
- **Idempotencia**: crear pedido y añadir al carrito llevan una clave única, así que un reintento de red no duplica nada.
- **Control de versiones en el carrito**: si dos peticiones intentan cambiar el carrito a la vez, la segunda se reintenta en vez de pisar la primera.
- **Actualizaciones atómicas de stock y plazas**: el stock y las plazas solo se descuentan si todavía hay suficientes, en una sola operación.

## 6. Limitaciones conocidas

- No hay webhook de Stripe. La confirmación del pago depende de que la página llame a confirmar; si el cliente cierra la página tras pagar, la confirmación se hace al volver a pulsar **Pagar**.
- Algunos mensajes de error del backend todavía mencionan "plazas".
- El chatbot, la previsión del tiempo y el resumen del concierto necesitan sus propios servicios en marcha.