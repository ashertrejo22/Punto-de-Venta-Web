const grid = document.querySelector("#catalogo-grid");
const estadoTienda = document.querySelector("#estado-tienda");

// Modal Detalle (GET /api/productos/:id)
const modalDetalle = document.querySelector("#modal-detalle");
const detalleNombre = document.querySelector("#detalle-nombre");
const detalleImg = document.querySelector("#detalle-img");
const detalleId = document.querySelector("#detalle-id");
const detallePrecio = document.querySelector("#detalle-precio");
const detalleStock = document.querySelector("#detalle-stock");
const detalleDescripcion = document.querySelector("#detalle-descripcion");
const btnAgregarDetalle = document.querySelector("#btn-agregar-detalle");

// Modal Consulta manual por ID
const modalConsulta = document.querySelector("#modal-consulta");
const formConsulta = document.querySelector("#form-consulta");
const consultaId = document.querySelector("#consulta-id");
const resultadoConsulta = document.querySelector("#resultado-consulta");
const btnEnviarConsulta = document.querySelector("#btn-enviar-consulta");

// Modal Carrito (de tienda-catalogo2)
const modalCarrito = document.querySelector("#modal-carrito");
const filasCarrito = document.querySelector("#filas-carrito");
const abrirCarrito = document.querySelector("#abrir-carrito");
const totalCarrito = document.querySelector("#total-carrito");
const estadoCarrito = document.querySelector("#estado-carrito");
const btnIrPagar = document.querySelector("#btn-ir-pagar");
const vaciarCarrito = document.querySelector("#vaciar-carrito");

// Modal Pago Openpay
const modalPago = document.querySelector("#modal-pago");
const formularioPago = document.querySelector("#formulario-pago");
const pagoResumen = document.querySelector("#pago-resumen");
const btnPagar = document.querySelector("#pagar");
const mensajePago = document.querySelector("#resultado-pago");
const campoAnio = document.querySelector("#anio");

// Modal Ticket de pago
const modalTicket = document.querySelector("#modal-ticket");
const ticketIcono = document.querySelector("#ticket-icono");
const ticketTitulo = document.querySelector("#ticket-titulo");
const ticketSubtitulo = document.querySelector("#ticket-subtitulo");
const ticketFecha = document.querySelector("#ticket-fecha");
const ticketCliente = document.querySelector("#ticket-cliente");
const ticketCorreo = document.querySelector("#ticket-correo");
const ticketFilaId = document.querySelector("#ticket-fila-id");
const ticketId = document.querySelector("#ticket-id");
const ticketFilaRef = document.querySelector("#ticket-fila-ref");
const ticketReferencia = document.querySelector("#ticket-referencia");
const ticketFilaMotivo = document.querySelector("#ticket-fila-motivo");
const ticketMotivo = document.querySelector("#ticket-motivo");
const ticketDetalleCompra = document.querySelector("#ticket-detalle-compra");
const ticketFilas = document.querySelector("#ticket-filas");
const ticketTotal = document.querySelector("#ticket-total");
const btnImprimirTicket = document.querySelector("#btn-imprimir-ticket");
const btnReintentarPago = document.querySelector("#btn-reintentar-pago");

const imgPorDefecto =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
            <rect width="100%" height="100%" fill="#155e59"/>
            <text x="50%" y="50%" fill="white" font-family="system-ui,sans-serif"
                  font-size="24" text-anchor="middle" dominant-baseline="middle">Sin imagen</text>
        </svg>`
    );
const carrito = [];
let productoActivo = null;
let idSesion = null;
let openpayListo = false;
let ocupado = false;

campoAnio.min = new Date().getFullYear();
campoAnio.max = new Date().getFullYear() + 15;

// ================= 1. CATÁLOGO EN TARJETAS (GET) =================
async function cargarTienda() {
    try {
        const respuesta = await fetch("/api/productos");
        if (!respuesta.ok) throw new Error("Error HTTP");
        const productos = await respuesta.json();

        grid.replaceChildren();
        if (!productos.length) {
            estadoTienda.textContent = "No hay productos disponibles.";
            return;
        }

        estadoTienda.textContent = "";
        for (const prod of productos) {
            const tarjeta = document.createElement("article");
            tarjeta.className = "tarjeta";

            const img = document.createElement("img");
            img.src = prod.imagen || imgPorDefecto;
            img.alt = prod.nombre;
            img.onerror = () => {
                img.onerror = null;
                img.src = imgPorDefecto;
            };

            const nombre = document.createElement("h3");
            nombre.textContent = prod.nombre;

            const precio = document.createElement("p");
            precio.className = "precio";
            precio.textContent = `$${prod.precio.toFixed(2)} MXN`;

            const stock = document.createElement("p");
            stock.className = "stock-tarjeta";
            stock.textContent = prod.stock > 0 ? `Disponibles: ${prod.stock}` : "Agotado";

            const btnAgregar = document.createElement("button");
            btnAgregar.type = "button";
            btnAgregar.className = "boton-chico";
            btnAgregar.textContent = prod.stock > 0 ? "Agregar al carrito" : "Sin stock";
            btnAgregar.disabled = prod.stock === 0;
            btnAgregar.addEventListener("click", (evento) => {
                evento.stopPropagation(); // Evita abrir el modal de detalle al dar clic en el botón
                agregarAlCarrito(prod);
            });

            tarjeta.append(img, nombre, precio, stock, btnAgregar);
            tarjeta.addEventListener("click", () => consultarDetalle(prod.id));
            grid.appendChild(tarjeta);
        }
    } catch {
        estadoTienda.textContent = "No se pudo cargar la tienda.";
    }
}

// ================= 2. DETALLE POR ID =================
async function consultarDetalle(id) {
    try {
        const respuesta = await fetch(`/api/productos/${id}`);
        if (!respuesta.ok) throw new Error("No encontrado");
        const prod = await respuesta.json();

        productoActivo = prod;
        detalleNombre.textContent = prod.nombre;
        detalleImg.onerror = () => {
            detalleImg.onerror = null;
            detalleImg.src = imgPorDefecto;
        };
        detalleImg.src = prod.imagen || imgPorDefecto;
        detalleImg.alt = prod.nombre;
        detalleId.textContent = `ID: ${prod.id}`;
        detallePrecio.textContent = `Precio: $${prod.precio.toFixed(2)} MXN`;
        detalleStock.textContent = prod.stock > 0 ? `Stock disponible: ${prod.stock}` : "Stock disponible: Agotado";
        detalleDescripcion.textContent = `Descripción: ${prod.descripcion}`;

        btnAgregarDetalle.disabled = prod.stock === 0;
        btnAgregarDetalle.textContent = prod.stock > 0 ? "Agregar al carrito" : "Sin stock";

        modalDetalle.showModal();
    } catch (error) {
        console.error("Error al consultar detalle:", error);
        estadoTienda.textContent = "No se pudo consultar el producto.";
    }
}

btnAgregarDetalle.addEventListener("click", () => {
    if (!productoActivo) return;
    agregarAlCarrito(productoActivo);
    modalDetalle.close();
});

document.querySelector("#btn-cerrar-detalle").addEventListener("click", () => modalDetalle.close());

// ================= 3. CONSULTA MANUAL POR ID =================
document.querySelector("#btn-buscar-id").addEventListener("click", () => {
    formConsulta.reset();
    resultadoConsulta.textContent = "";
    modalConsulta.showModal();
});
document.querySelector("#btn-cerrar-consulta").addEventListener("click", () => modalConsulta.close());

formConsulta.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const id = consultaId.valueAsNumber;
    btnEnviarConsulta.disabled = true;
    resultadoConsulta.textContent = "Buscando…";

    try {
        const respuesta = await fetch(`/api/productos/${id}`);
        if (respuesta.status === 404) {
            resultadoConsulta.textContent = "Producto no encontrado.";
            return;
        }
        if (!respuesta.ok) throw new Error("Error HTTP");
        const prod = await respuesta.json();
        modalConsulta.close();
        consultarDetalle(prod.id);
    } catch {
        resultadoConsulta.textContent = "No se pudo consultar el producto.";
    } finally {
        btnEnviarConsulta.disabled = false;
    }
});

// ================= 4. CARRITO DE COMPRAS =================
function agregarAlCarrito(producto) {
    if (producto.stock <= 0) {
        estadoTienda.textContent = `${producto.nombre} está agotado.`;
        return;
    }

    const limite = Math.min(99, producto.stock);
    const articulo = carrito.find(elemento => elemento.id === producto.id);

    if (articulo) {
        articulo.stock = producto.stock;
        if (articulo.cantidad >= limite) {
            estadoTienda.textContent = `No puedes agregar más unidades de ${producto.nombre} (máximo disponible: ${limite}).`;
            return;
        }
        articulo.cantidad += 1;
    } else {
        carrito.push({
            id: producto.id,
            nombre: producto.nombre,
            precio: producto.precio,
            stock: producto.stock,
            cantidad: 1,
        });
    }

    actualizarCarrito();
    estadoTienda.textContent = `${producto.nombre} agregado al carrito.`;
}

// Calcula en centavos para evitar errores de redondeo
function calcularTotalCentavos() {
    let total = 0;
    for (const articulo of carrito) {
        total += Math.round(articulo.precio * 100) * articulo.cantidad;
    }
    return total;
}

function actualizarCarrito() {
    filasCarrito.replaceChildren();
    let unidades = 0;

    for (const articulo of carrito) {
        unidades += articulo.cantidad;
        const limite = Math.min(99, articulo.stock);
        const fila = filasCarrito.insertRow();

        fila.insertCell().textContent = articulo.nombre;
        fila.insertCell().textContent = articulo.precio.toFixed(2);

        const cantidad = document.createElement("input");
        cantidad.type = "number";
        cantidad.min = "1";
        cantidad.max = String(limite);
        cantidad.step = "1";
        cantidad.value = articulo.cantidad;
        cantidad.setAttribute("aria-label", "Cantidad de " + articulo.nombre);

        cantidad.addEventListener("change", () => {
            const valor = cantidad.valueAsNumber;
            if (!Number.isInteger(valor) || valor < 1 || valor > limite) {
                cantidad.setCustomValidity(`Escribe un número entero de 1 a ${limite}.`);
                cantidad.reportValidity();
                cantidad.value = articulo.cantidad;
                cantidad.setCustomValidity("");
                return;
            }
            articulo.cantidad = valor;
            actualizarCarrito();
        });

        fila.insertCell().append(cantidad);

        const subtotal = Math.round(articulo.precio * 100) * articulo.cantidad;
        fila.insertCell().textContent = (subtotal / 100).toFixed(2);

        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "boton-chico";
        quitar.textContent = "Quitar";
        quitar.setAttribute("aria-label", "Quitar " + articulo.nombre);
        quitar.addEventListener("click", () => {
            const indice = carrito.findIndex(elemento => elemento.id === articulo.id);
            if (indice !== -1) carrito.splice(indice, 1);
            actualizarCarrito();
        });
        fila.insertCell().append(quitar);
    }

    abrirCarrito.textContent = `Ver carrito (${unidades})`;
    totalCarrito.textContent = "$" + (calcularTotalCentavos() / 100).toFixed(2);
    btnIrPagar.disabled = carrito.length === 0;
    vaciarCarrito.disabled = carrito.length === 0;

    estadoCarrito.textContent = carrito.length === 0
        ? "El carrito está vacío."
        : "Puedes cambiar las cantidades o quitar productos.";
}

abrirCarrito.addEventListener("click", () => {
    actualizarCarrito();
    modalCarrito.showModal();
});

document.querySelector("#cerrar-carrito").addEventListener("click", () => modalCarrito.close());

vaciarCarrito.addEventListener("click", () => {
    carrito.length = 0;
    actualizarCarrito();
});

// ================= 5. PASARELA OPENPAY SANDBOX =================
async function configurarOpenpay() {
    try {
        const respuesta = await fetch("/configuracion");
        if (!respuesta.ok) throw new Error("Sin config");
        const datos = await respuesta.json();

        OpenPay.setId(datos.id);
        OpenPay.setApiKey(datos.llavePublica);
        OpenPay.setSandboxMode(true);
        idSesion = OpenPay.deviceData.setup("formulario-pago", "campo-sesion");
        openpayListo = true;
    } catch {
        openpayListo = false;
    }
}

// Del botón "Pagar" del carrito al modal de Openpay
btnIrPagar.addEventListener("click", () => {
    if (carrito.length === 0) return;

    const total = calcularTotalCentavos() / 100;
    const totalUnidades = carrito.reduce((acc, item) => acc + item.cantidad, 0);

    modalCarrito.close();
    formularioPago.reset();
    ocupado = false;
    pagoResumen.textContent = `${totalUnidades} artículo(s) · Total a pagar: $${total.toFixed(2)} MXN`;

    if (!openpayListo) {
        mensajePago.textContent = "Openpay no está configurado. Revisa el archivo .env.";
        btnPagar.disabled = true;
    } else {
        mensajePago.textContent = "";
        btnPagar.disabled = false;
    }
    modalPago.showModal();
});

document.querySelector("#btn-cerrar-pago").addEventListener("click", () => modalPago.close());

formularioPago.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (ocupado || !openpayListo || carrito.length === 0 || !formularioPago.reportValidity()) return;

    const mes = Number(document.querySelector("#mes").value);
    const fecha = new Date();
    if (Number(campoAnio.value) === fecha.getFullYear() && mes < fecha.getMonth() + 1) {
        mensajePago.textContent = "La tarjeta de prueba tiene una fecha vencida.";
        return;
    }

    ocupado = true;
    btnPagar.disabled = true;
    mensajePago.textContent = "Generando token…";

    OpenPay.token.create({
        card_number: document.querySelector("#tarjeta").value.replace(/\s/g, ""),
        holder_name: document.querySelector("#titular").value.trim(),
        expiration_month: String(mes).padStart(2, "0"),
        expiration_year: campoAnio.value.slice(-2),
        cvv2: document.querySelector("#cvv").value,
    }, tokenExitoso, tokenError);
});

function mostrarTicket({ exito, titulo, subtitulo, cliente, correo, idOperacion, referencia, motivo, articulos, total }) {
    ticketIcono.src = exito ? "/img_pago/exito.png" : "/img_pago/rechazo.png";
    ticketIcono.alt = exito ? "Pago exitoso" : "Pago rechazado";

    ticketTitulo.textContent = titulo;
    ticketSubtitulo.textContent = subtitulo;
    ticketFecha.textContent = new Date().toLocaleString("es-MX");
    ticketCliente.textContent = cliente || "—";
    ticketCorreo.textContent = correo || "—";

    ticketFilaId.hidden = !idOperacion;
    ticketId.textContent = idOperacion || "";

    ticketFilaRef.hidden = !referencia;
    ticketReferencia.textContent = referencia || "";

    ticketFilaMotivo.hidden = !motivo;
    ticketMotivo.textContent = motivo || "";

    ticketFilas.replaceChildren();
    if (exito && Array.isArray(articulos) && articulos.length > 0) {
        for (const item of articulos) {
            const fila = ticketFilas.insertRow();
            fila.insertCell().textContent = item.nombre;
            fila.insertCell().textContent = item.cantidad;
            const subtotal = (Math.round(item.precio * 100) * item.cantidad) / 100;
            fila.insertCell().textContent = `$${subtotal.toFixed(2)}`;
        }
        ticketTotal.textContent = `$${Number(total).toFixed(2)}`;
        ticketDetalleCompra.hidden = false;
    } else {
        ticketDetalleCompra.hidden = true;
    }

    btnImprimirTicket.hidden = !exito;
    btnReintentarPago.hidden = exito;

    if (modalPago.open) modalPago.close();
    modalTicket.showModal();
}

document.querySelector("#btn-cerrar-ticket").addEventListener("click", () => modalTicket.close());

btnImprimirTicket.addEventListener("click", () => window.print());

btnReintentarPago.addEventListener("click", () => {
    modalTicket.close();
    mensajePago.textContent = "";
    btnPagar.disabled = false;
    modalPago.showModal();
});

function tokenError(respuesta) {
    const detalle = respuesta?.data?.description || respuesta?.message || "No se pudo validar la tarjeta.";
    ocupado = false;
    btnPagar.disabled = false;

    mostrarTicket({
        exito: false,
        titulo: "Pago rechazado",
        subtitulo: "No fue posible procesar los datos de la tarjeta.",
        cliente: document.querySelector("#titular").value.trim(),
        correo: document.querySelector("#email").value.trim(),
        motivo: detalle,
    });
}

async function tokenExitoso(respuesta) {
    mensajePago.textContent = "Token creado. Solicitando el cargo…";

    const cliente = document.querySelector("#titular").value.trim();
    const correo = document.querySelector("#email").value.trim();
    // Copia de los artículos antes de vaciar el carrito
    const copiaCarrito = carrito.map(item => ({ ...item }));

    try {
        const resp = await fetch("/procesar-pago", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                articulos: copiaCarrito.map(a => ({ id: a.id, cantidad: a.cantidad })),
                token: respuesta.data.id,
                device_session_id: idSesion,
                customer: { name: cliente, email: correo },
            }),
        });

        const datos = await resp.json();
        if (!resp.ok) {
            btnPagar.disabled = false;
            mostrarTicket({
                exito: false,
                titulo: "Pago rechazado",
                subtitulo: "El cargo no pudo completarse.",
                cliente,
                correo,
                referencia: datos.referencia,
                motivo: datos.error || "Openpay rechazó la transacción.",
            });
            return;
        }

        // Vacía el carrito y recarga las tarjetas con el nuevo stock
        carrito.length = 0;
        actualizarCarrito();
        await cargarTienda();

        const completado = datos.estado === "completed";
        mostrarTicket({
            exito: true,
            titulo: completado ? "Pago exitoso" : "Cargo recibido",
            subtitulo: completado
                ? "Gracias por tu compra. Conserva este comprobante."
                : `Estado del cargo: ${datos.estado}. Revisa el dashboard.`,
            cliente,
            correo,
            idOperacion: datos.id,
            referencia: datos.referencia,
            articulos: copiaCarrito,
            total: datos.monto,
        });
    } catch {
        mostrarTicket({
            exito: false,
            titulo: "Resultado sin confirmar",
            subtitulo: "Hubo un problema de conexión con el servidor.",
            cliente,
            correo,
            motivo: "Revisa el dashboard de Openpay antes de reintentar.",
        });
    } finally {
        ocupado = false;
        document.querySelector("#cvv").value = "";
        document.querySelector("#tarjeta").value = "";
    }
}

cargarTienda();
configurarOpenpay();