// Ejecutar con: node --env-file=.env servidor.js
const { createServer } = require("node:http");
const { readFile, readdir } = require("node:fs/promises");
const { join, extname } = require("node:path");
const { randomUUID } = require("node:crypto");

const host = "127.0.0.1";
const puerto = 3000;
const origen = `http://${host}:${puerto}`;

const { OPENPAY_ID, OPENPAY_PUBLIC_KEY, OPENPAY_PRIVATE_KEY } = process.env;
const openpayActivo = Boolean(OPENPAY_ID && OPENPAY_PUBLIC_KEY && OPENPAY_PRIVATE_KEY);
const baseOpenpay = openpayActivo ? "https://sandbox-api.openpay.mx/v1/" + OPENPAY_ID : "";

if (!openpayActivo) {
    console.warn("Aviso: Faltan credenciales de Openpay en .env. El catálogo funcionará, pero los pagos estarán deshabilitados.");
}

const tiposImagen = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp"
};

const imgPorDefecto =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
            <rect width="100%" height="100%" fill="#155e59"/>
            <text x="50%" y="50%" fill="white" font-family="system-ui,sans-serif"
                  font-size="24" text-anchor="middle" dominant-baseline="middle">Sin imagen</text>
        </svg>`
    );

const productos = [
    {
        id: 1,
        nombre: "Cuaderno",
        precio: 85,
        stock: 15,
        descripcion: "Cuaderno Scribe de 100 hojas cuadro chico.",
        imagen: "/img/cuaderno.png"
    },
    {
        id: 2,
        nombre: "Mochila",
        precio: 250,
        stock: 8,
        descripcion: "Mochila escolar resistente con compartimento para laptop.",
        imagen: "/img/mochila.webp"
    },
    {
        id: 3,
        nombre: "Lápiz",
        precio: 10,
        stock: 50,
        descripcion: "Lápiz de grafito HB #2 con goma integrada.",
        imagen: "/img/lapiz.png"
    },
    {
        id: 4,
        nombre: "Goma",
        precio: 10,
        stock: 40,
        descripcion: "Goma bicolor para borrar lápiz y tinta.",
        imagen: "/img/goma.webp"
    },
    {
        id: 5,
        nombre: "Regla",
        precio: 35,
        stock: 20,
        descripcion: "Regla flexible graduada de 30 cm.",
        imagen: "/img/regla.webp"
    },
    {
        id: 6,
        nombre: "Pluma",
        precio: 15,
        stock: 30,
        descripcion: "Bolígrafo de tinta negra punto mediano.",
        imagen: "/img/pluma.png"
    }
];

const archivos = {
    "/": ["tienda.html", "text/html"],
    "/administracion": ["administracion.html", "text/html"],
    "/tienda.js": ["tienda.js", "text/javascript"],
    "/administracion.js": ["administracion.js", "text/javascript"],
    "/mapa.js": ["mapa.js", "text/javascript"],
    "/estilos.css": ["estilos.css", "text/css"],
};

const tokensUsados = new Set();

function enviarJSON(respuesta, estado, datos) {
    respuesta.writeHead(estado, { "Content-Type": "application/json" });
    respuesta.end(JSON.stringify(datos));
}

async function servirArchivo(respuesta, archivo, tipo) {
    const contenido = await readFile(join(__dirname, "public", archivo));
    respuesta.writeHead(200, { "Content-Type": tipo + "; charset=utf-8" });
    respuesta.end(contenido);
}

async function leerJSON(peticion, limite = 16384) {
    const tipo = (peticion.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (tipo !== "application/json") {
        return { estado: 415, error: "Envía los datos como application/json." };
    }
    try {
        const fragmentos = [];
        let bytes = 0;
        for await (const fragmento of peticion) {
            bytes += fragmento.length;
            if (bytes > limite) {
                return { estado: 413, error: "El cuerpo de la petición es demasiado grande." };
            }
            fragmentos.push(fragmento);
        }
        return { datos: JSON.parse(Buffer.concat(fragmentos).toString("utf8")) };
    } catch {
        return { estado: 400, error: "El cuerpo debe contener JSON válido." };
    }
}

function validarProductoCompleto(datos) {
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
        return "Envía un objeto JSON válido.";
    }
    if (typeof datos.nombre !== "string" || !datos.nombre.trim() || datos.nombre.trim().length > 100) {
        return "El nombre debe tener entre 1 y 100 caracteres.";
    }
    if (typeof datos.precio !== "number" || !Number.isFinite(datos.precio) || datos.precio < 0) {
        return "El precio debe ser un número mayor o igual a cero.";
    }
    if (typeof datos.stock !== "number" || !Number.isInteger(datos.stock) || datos.stock < 0) {
        return "El stock debe ser un número entero mayor o igual a cero.";
    }
    if (typeof datos.descripcion !== "string" || !datos.descripcion.trim() || datos.descripcion.trim().length > 250) {
        return "La descripción debe tener entre 1 y 250 caracteres.";
    }
    if (datos.imagen !== undefined && typeof datos.imagen !== "string") {
        return "La imagen debe ser una URL en texto.";
    }
    return null;
}

const servidor = createServer(async (peticion, respuesta) => {
    const { pathname } = new URL(peticion.url, origen);
    const coincidencia = pathname.match(/^\/api\/productos\/([0-9]+)$/);

    // ================= PASARELA OPENPAY (CARRITO) =================
    if (peticion.method === "GET" && pathname === "/configuracion") {
        if (!openpayActivo) {
            return enviarJSON(respuesta, 503, { error: "Faltan credenciales de Openpay en .env." });
        }
        return enviarJSON(respuesta, 200, {
            id: OPENPAY_ID,
            llavePublica: OPENPAY_PUBLIC_KEY,
            sandbox: true,
        });
    }

    if (peticion.method === "POST" && pathname === "/procesar-pago") {
        if (!openpayActivo) {
            return enviarJSON(respuesta, 503, { error: "Faltan credenciales de Openpay en .env." });
        }

        const lectura = await leerJSON(peticion, 8192);
        if (lectura.estado) return enviarJSON(respuesta, lectura.estado, { error: lectura.error });

        const { articulos, token, device_session_id, customer } = lectura.datos || {};

        if (!Array.isArray(articulos) || articulos.length === 0) {
            return enviarJSON(respuesta, 400, { error: "El carrito no puede estar vacío." });
        }

        if (
            typeof token !== "string" || !token || token.length > 100 ||
            typeof device_session_id !== "string" || !device_session_id ||
            !customer || typeof customer.name !== "string" || !customer.name.trim() ||
            typeof customer.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)
        ) {
            return enviarJSON(respuesta, 400, { error: "Revisa token, sesión, nombre y correo." });
        }

        const cantidadesPorId = new Map();
        for (const item of articulos) {
            const id = Number(item?.id);
            const cantidad = Number(item?.cantidad);
            if (!Number.isInteger(id) || !Number.isInteger(cantidad) || cantidad < 1) {
                return enviarJSON(respuesta, 400, { error: "Artículos o cantidades inválidas en el carrito." });
            }
            cantidadesPorId.set(id, (cantidadesPorId.get(id) || 0) + cantidad);
        }

        let totalCentavos = 0;
        const resumenCompra = [];
        const itemsValidados = [];

        for (const [id, cantidad] of cantidadesPorId) {
            const producto = productos.find(p => p.id === id);
            if (!producto) {
                return enviarJSON(respuesta, 404, { error: `El producto con ID ${id} ya no existe.` });
            }
            if (cantidad > producto.stock) {
                return enviarJSON(respuesta, 409, {
                    error: `Stock insuficiente para "${producto.nombre}" (disponible: ${producto.stock}).`
                });
            }
            totalCentavos += Math.round(producto.precio * 100) * cantidad;
            resumenCompra.push(`${producto.nombre} x${cantidad}`);
            itemsValidados.push({ producto, cantidad });
        }

        const montoTotal = totalCentavos / 100;
        if (montoTotal <= 0) {
            return enviarJSON(respuesta, 400, { error: "El total a cobrar debe ser mayor a $0." });
        }

        if (tokensUsados.has(token)) {
            return enviarJSON(respuesta, 409, { error: "Token ya enviado. Revisa el dashboard antes de reintentar." });
        }
        tokensUsados.add(token);

        const referencia = randomUUID();
        const descripcionCargo = ("Compra: " + resumenCompra.join(", ")).slice(0, 250);

        try {
            const cargo = await fetch(baseOpenpay + "/charges", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": "Basic " + Buffer.from(OPENPAY_PRIVATE_KEY + ":").toString("base64"),
                    "X-Forwarded-For": peticion.socket.remoteAddress,
                },
                body: JSON.stringify({
                    source_id: token,
                    method: "card",
                    amount: montoTotal,
                    currency: "MXN",
                    description: descripcionCargo,
                    order_id: referencia,
                    device_session_id,
                    customer: {
                        name: customer.name.trim(),
                        email: customer.email.trim(),
                    },
                }),
                signal: AbortSignal.timeout(30000),
            });

            const resultado = await cargo.json();
            if (!cargo.ok) {
                return enviarJSON(respuesta, 400, {
                    error: resultado.description || "Openpay rechazó la solicitud.",
                    codigo: resultado.error_code,
                    referencia,
                });
            }

            for (const { producto, cantidad } of itemsValidados) {
                producto.stock -= cantidad;
            }

            return enviarJSON(respuesta, 200, {
                id: resultado.id,
                estado: resultado.status,
                monto: resultado.amount,
                descripcion: descripcionCargo,
                referencia,
            });
        } catch {
            return enviarJSON(respuesta, 502, {
                error: "Resultado sin confirmar. Revisa el dashboard antes de reintentar.",
                referencia,
            });
        }
    }

    // ================= API PRODUCTOS (CRUD) =================
    // POST (Create)
    if (peticion.method === "POST" && pathname === "/api/productos") {
        const lectura = await leerJSON(peticion);
        if (lectura.estado) return enviarJSON(respuesta, lectura.estado, { error: lectura.error });
        const datos = lectura.datos;

        const errorValidacion = validarProductoCompleto(datos);
        if (errorValidacion) return enviarJSON(respuesta, 400, { error: errorValidacion });

        const nuevoProducto = {
            id: Math.max(0, ...productos.map(p => p.id)) + 1,
            nombre: datos.nombre.trim(),
            precio: datos.precio,
            stock: datos.stock,
            descripcion: datos.descripcion.trim(),
            imagen: typeof datos.imagen === "string" && datos.imagen.trim()
                ? datos.imagen.trim()
                : imgPorDefecto,
        };

        productos.push(nuevoProducto);
        respuesta.setHeader("Location", "/api/productos/" + nuevoProducto.id);
        return enviarJSON(respuesta, 201, nuevoProducto);
    }

    // PUT (Reemplazo completo)
    if (peticion.method === "PUT" && coincidencia) {
        const id = coincidencia[1];
        const producto = productos.find(p => String(p.id) === id);
        if (!producto) return enviarJSON(respuesta, 404, { error: "Producto no encontrado" });

        const lectura = await leerJSON(peticion);
        if (lectura.estado) return enviarJSON(respuesta, lectura.estado, { error: lectura.error });
        const datos = lectura.datos;

        const errorValidacion = validarProductoCompleto(datos);
        if (errorValidacion) return enviarJSON(respuesta, 400, { error: errorValidacion });

        producto.nombre = datos.nombre.trim();
        producto.precio = datos.precio;
        producto.stock = datos.stock;
        producto.descripcion = datos.descripcion.trim();
        if (typeof datos.imagen === "string") {
            producto.imagen = datos.imagen.trim() || imgPorDefecto;
        }
        return enviarJSON(respuesta, 200, producto);
    }

    // PATCH (Actualización parcial)
    if (peticion.method === "PATCH" && coincidencia) {
        const id = coincidencia[1];
        const producto = productos.find(p => String(p.id) === id);
        if (!producto) return enviarJSON(respuesta, 404, { error: "Producto no encontrado" });

        const lectura = await leerJSON(peticion);
        if (lectura.estado) return enviarJSON(respuesta, lectura.estado, { error: lectura.error });
        const datos = lectura.datos;

        if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
            return enviarJSON(respuesta, 400, { error: "Envía un objeto JSON con los campos a actualizar." });
        }

        const tieneNombre = datos.nombre !== undefined;
        const tienePrecio = datos.precio !== undefined;
        const tieneStock = datos.stock !== undefined;
        const tieneDescripcion = datos.descripcion !== undefined;
        const tieneImagen = datos.imagen !== undefined;

        if (!tieneNombre && !tienePrecio && !tieneStock && !tieneDescripcion && !tieneImagen) {
            return enviarJSON(respuesta, 400, {
                error: "Envía al menos un campo: 'nombre', 'precio', 'stock', 'descripcion' o 'imagen'."
            });
        }

        if (tieneNombre && (typeof datos.nombre !== "string" || !datos.nombre.trim() || datos.nombre.trim().length > 100)) {
            return enviarJSON(respuesta, 400, { error: "El nombre debe tener entre 1 y 100 caracteres." });
        }
        if (tienePrecio && (typeof datos.precio !== "number" || !Number.isFinite(datos.precio) || datos.precio < 0)) {
            return enviarJSON(respuesta, 400, { error: "El precio debe ser un número mayor o igual a cero." });
        }
        if (tieneStock && (typeof datos.stock !== "number" || !Number.isInteger(datos.stock) || datos.stock < 0)) {
            return enviarJSON(respuesta, 400, { error: "El stock debe ser un número entero mayor o igual a cero." });
        }
        if (tieneDescripcion && (typeof datos.descripcion !== "string" || !datos.descripcion.trim() || datos.descripcion.trim().length > 250)) {
            return enviarJSON(respuesta, 400, { error: "La descripción debe tener entre 1 y 250 caracteres." });
        }
        if (tieneImagen && typeof datos.imagen !== "string") {
            return enviarJSON(respuesta, 400, { error: "La imagen debe ser una URL en texto." });
        }

        if (tieneNombre) producto.nombre = datos.nombre.trim();
        if (tienePrecio) producto.precio = datos.precio;
        if (tieneStock) producto.stock = datos.stock;
        if (tieneDescripcion) producto.descripcion = datos.descripcion.trim();
        if (tieneImagen) producto.imagen = datos.imagen.trim() || imgPorDefecto;

        return enviarJSON(respuesta, 200, producto);
    }

    // DELETE
    if (peticion.method === "DELETE" && coincidencia) {
        const id = coincidencia[1];
        const indice = productos.findIndex(p => String(p.id) === id);
        if (indice === -1) return enviarJSON(respuesta, 404, { error: "Producto no encontrado" });

        const [eliminado] = productos.splice(indice, 1);
        return enviarJSON(respuesta, 200, { mensaje: "Producto eliminado", producto: eliminado });
    }

    // Bloqueo de métodos no permitidos
    if (peticion.method !== "GET") {
        let permitidos = "GET";
        if (pathname === "/api/productos") permitidos = "GET, POST";
        else if (coincidencia) permitidos = "GET, PUT, PATCH, DELETE";
        else if (pathname === "/procesar-pago") permitidos = "POST";

        respuesta.setHeader("Allow", permitidos);
        return enviarJSON(respuesta, 405, { error: "Método no permitido" });
    }

    // ================= RUTAS GET =================
    if (pathname === "/api/productos") {
        return enviarJSON(respuesta, 200, productos);
    }

    if (coincidencia) {
        const id = coincidencia[1];
        const producto = productos.find(p => String(p.id) === id);
        if (producto) return enviarJSON(respuesta, 200, producto);
        return enviarJSON(respuesta, 404, { error: "Producto no encontrado" });
    }

    // Lista de imágenes en public/img/
    if (pathname === "/api/imagenes") {
        try {
            const lista = await readdir(join(__dirname, "public", "img"));
            const rutas = lista
                .filter(archivo => Object.hasOwn(tiposImagen, extname(archivo).toLowerCase()))
                .map(archivo => "/img/" + archivo);
            return enviarJSON(respuesta, 200, rutas);
        } catch {
            return enviarJSON(respuesta, 200, []);
        }
    }

    // Imágenes locales
    const carpetasImg = ["img", "img_mapa", "img_pago"];
    const carpeta = carpetasImg.find(c => pathname.startsWith(`/${c}/`));

    if (carpeta) {
        const prefijo = `/${carpeta}/`;

        let nombreArchivo;
        try {
            nombreArchivo = decodeURIComponent(pathname.slice(prefijo.length));
        } catch {
            return enviarJSON(respuesta, 400, { error: "Ruta de imagen inválida" });
        }

        if (!nombreArchivo || nombreArchivo.includes("/") || nombreArchivo.includes("\\") || nombreArchivo.includes("..")) {
            return enviarJSON(respuesta, 400, { error: "Nombre de imagen inválido" });
        }

        const extension = extname(nombreArchivo).toLowerCase();
        const tipoMime = tiposImagen[extension];
        if (!tipoMime) {
            return enviarJSON(respuesta, 415, { error: "Formato de imagen no soportado" });
        }

        try {
            const contenido = await readFile(join(__dirname, "public", carpeta, nombreArchivo));
            respuesta.writeHead(200, { "Content-Type": tipoMime });
            return respuesta.end(contenido);
        } catch {
            return enviarJSON(respuesta, 404, { error: "Imagen no encontrada" });
        }
    }

    // Archivos estáticos (HTML, JS, CSS)
    if (Object.hasOwn(archivos, pathname)) {
        const [archivo, tipo] = archivos[pathname];
        try {
            return await servirArchivo(respuesta, archivo, tipo);
        } catch (error) {
            console.error(error.message);
            return enviarJSON(respuesta, 500, { error: "No se pudo abrir el archivo" });
        }
    }

    enviarJSON(respuesta, 404, { error: "Ruta no encontrada" });
});

servidor.listen(puerto, host, () => {
    console.log(`Tienda: ${origen}/`);
    console.log(`Administración: ${origen}/administracion`);
});