const filas = document.querySelector("#filas-admin");
const estadoAdmin = document.querySelector("#estado-admin");

// Modal Agregar (POST)
const modalAgregar = document.querySelector("#modal-agregar");
const formAgregar = document.querySelector("#form-agregar");
const estadoAgregar = document.querySelector("#estado-agregar");

// Modal Editar (PUT / PATCH)
const modalEditar = document.querySelector("#modal-editar");
const formEditar = document.querySelector("#form-editar");
const infoActual = document.querySelector("#info-actual");
const chkNombre = document.querySelector("#chk-nombre");
const chkPrecio = document.querySelector("#chk-precio");
const chkStock = document.querySelector("#chk-stock");
const chkDescripcion = document.querySelector("#chk-descripcion");
const chkImagen = document.querySelector("#chk-imagen");
const editarNombre = document.querySelector("#editar-nombre");
const editarPrecio = document.querySelector("#editar-precio");
const editarStock = document.querySelector("#editar-stock");
const editarDescripcion = document.querySelector("#editar-descripcion");
const editarImagen = document.querySelector("#editar-imagen");
const indicadorMetodo = document.querySelector("#indicador-metodo");
const btnGuardarEditar = document.querySelector("#guardar-editar");
const estadoEditar = document.querySelector("#estado-editar");

let productoEditando = null;

// 1. Cargar tabla
async function cargarCatalogo() {
    try {
        const respuesta = await fetch("/api/productos");
        if (!respuesta.ok) throw new Error("Error HTTP");
        const productos = await respuesta.json();

        filas.replaceChildren();
        for (const prod of productos) {
            const fila = filas.insertRow();
            fila.insertCell().textContent = prod.id;
            fila.insertCell().textContent = prod.nombre;
            fila.insertCell().textContent = prod.descripcion;
            fila.insertCell().textContent = `$${prod.precio.toFixed(2)}`;
            fila.insertCell().textContent = prod.stock;

            const celdaAcciones = fila.insertCell();
            celdaAcciones.className = "celda-acciones";

            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "boton-chico";
            btnEditar.textContent = "Editar";
            btnEditar.addEventListener("click", () => abrirModalEditar(prod));

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "boton-chico";
            btnEliminar.textContent = "Eliminar";
            btnEliminar.addEventListener("click", () => eliminarProducto(prod));

            celdaAcciones.append(btnEditar, btnEliminar);
        }
        estadoAdmin.textContent = productos.length ? "" : "El catálogo está vacío.";
    } catch {
        estadoAdmin.textContent = "No se pudo cargar el catálogo.";
    }
}

// 2. CREATE (POST)
document.querySelector("#btn-agregar").addEventListener("click", () => {
    formAgregar.reset();
    estadoAgregar.textContent = "";
    modalAgregar.showModal();
});
document.querySelector("#cerrar-agregar").addEventListener("click", () => modalAgregar.close());

formAgregar.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    estadoAgregar.textContent = "Guardando…";

    try {
        const respuesta = await fetch("/api/productos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                nombre: document.querySelector("#agregar-nombre").value.trim(),
                precio: document.querySelector("#agregar-precio").valueAsNumber,
                stock: document.querySelector("#agregar-stock").valueAsNumber,
                descripcion: document.querySelector("#agregar-descripcion").value.trim(),
                imagen: document.querySelector("#agregar-img").value.trim(),
            }),
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) {
            estadoAgregar.textContent = datos.error || "No se pudo agregar.";
            return;
        }
        await cargarCatalogo();
        modalAgregar.close();
    } catch {
        estadoAgregar.textContent = "Error de conexión con el servidor.";
    }
});

// 3. EDITAR (PUT si marca los 4 campos principales, PATCH si es parcial)
function actualizarEstadoCampos() {
    editarNombre.disabled = !chkNombre.checked;
    editarNombre.required = chkNombre.checked;

    editarPrecio.disabled = !chkPrecio.checked;
    editarPrecio.required = chkPrecio.checked;

    editarStock.disabled = !chkStock.checked;
    editarStock.required = chkStock.checked;

    editarDescripcion.disabled = !chkDescripcion.checked;
    editarDescripcion.required = chkDescripcion.checked;

    editarImagen.disabled = !chkImagen.checked;

    const hayAlgo = chkNombre.checked || chkPrecio.checked || chkStock.checked || chkDescripcion.checked || chkImagen.checked;
    const esReemplazoCompleto = chkNombre.checked && chkPrecio.checked && chkStock.checked && chkDescripcion.checked;

    btnGuardarEditar.disabled = !hayAlgo;

    if (!hayAlgo) {
        indicadorMetodo.textContent = "Selecciona al menos un campo.";
    } else if (esReemplazoCompleto) {
        indicadorMetodo.textContent = "Método HTTP: PUT (Reemplazo completo)";
    } else {
        indicadorMetodo.textContent = "Método HTTP: PATCH (Actualización parcial)";
    }
}

for (const chk of [chkNombre, chkPrecio, chkStock, chkDescripcion, chkImagen]) {
    chk.addEventListener("change", actualizarEstadoCampos);
}

function abrirModalEditar(prod) {
    productoEditando = prod;
    infoActual.textContent = `ID ${prod.id} · ${prod.nombre} · $${prod.precio.toFixed(2)} · Stock: ${prod.stock}`;

    for (const chk of [chkNombre, chkPrecio, chkStock, chkDescripcion, chkImagen]) {
        chk.checked = false;
    }

    editarNombre.value = prod.nombre;
    editarPrecio.value = prod.precio;
    editarStock.value = prod.stock;
    editarDescripcion.value = prod.descripcion;
    editarImagen.value = prod.imagen || "";

    estadoEditar.textContent = "";
    actualizarEstadoCampos();
    modalEditar.showModal();
}

document.querySelector("#cerrar-editar").addEventListener("click", () => modalEditar.close());

formEditar.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!productoEditando) return;

    const usarPut = chkNombre.checked && chkPrecio.checked && chkStock.checked && chkDescripcion.checked;
    const metodo = usarPut ? "PUT" : "PATCH";
    let cuerpo;

    if (usarPut) {
        cuerpo = {
            nombre: editarNombre.value.trim(),
            precio: editarPrecio.valueAsNumber,
            stock: editarStock.valueAsNumber,
            descripcion: editarDescripcion.value.trim(),
            imagen: chkImagen.checked ? editarImagen.value.trim() : (productoEditando.imagen || ""),
        };
    } else {
        cuerpo = {};
        if (chkNombre.checked) cuerpo.nombre = editarNombre.value.trim();
        if (chkPrecio.checked) cuerpo.precio = editarPrecio.valueAsNumber;
        if (chkStock.checked) cuerpo.stock = editarStock.valueAsNumber;
        if (chkDescripcion.checked) cuerpo.descripcion = editarDescripcion.value.trim();
        if (chkImagen.checked) cuerpo.imagen = editarImagen.value.trim();
    }

    btnGuardarEditar.disabled = true;
    estadoEditar.textContent = `Enviando ${metodo}…`;

    try {
        const respuesta = await fetch(`/api/productos/${productoEditando.id}`, {
            method: metodo,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cuerpo),
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) {
            estadoEditar.textContent = datos.error || `Error al aplicar ${metodo}.`;
            return;
        }
        await cargarCatalogo();
        modalEditar.close();
    } catch {
        estadoEditar.textContent = "Error de conexión con el servidor.";
    } finally {
        btnGuardarEditar.disabled = false;
    }
});

// 4. DELETE
async function eliminarProducto(prod) {
    const confirmado = confirm(`¿Seguro que deseas eliminar "${prod.nombre}" (ID ${prod.id})?`);
    if (!confirmado) return;

    try {
        const respuesta = await fetch(`/api/productos/${prod.id}`, { method: "DELETE" });
        const datos = await respuesta.json();
        if (!respuesta.ok) {
            estadoAdmin.textContent = datos.error || "No se pudo eliminar el producto.";
            return;
        }
        await cargarCatalogo();
    } catch {
        estadoAdmin.textContent = "Error de conexión al eliminar.";
    }
}

const listaImagenes = document.querySelector("#lista-imagenes");

async function cargarListaImagenes() {
    try {
        const respuesta = await fetch("/api/imagenes");
        if (!respuesta.ok) return;
        const rutas = await respuesta.json();

        listaImagenes.replaceChildren();
        for (const ruta of rutas) {
            const opcion = document.createElement("option");
            opcion.value = ruta;
            listaImagenes.appendChild(opcion);
        }
    } catch {
        // Si falla, el usuario aún puede escribir la ruta manualmente
    }
}

cargarCatalogo();