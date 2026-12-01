const tienda = {
    nombre: "Papeleria Coapa S.A. de C.V.",
    direccion: "Calz. del Hueso 519, Coapa, Acoxpa, Tlalpan, 14300 Ciudad de México, CDMX",
    horario: "Lunes a Domingo, 11:00 a 21:30",
    lat: 19.302628,
    lng: -99.123185,
    foto: "/img_mapa/fachadaGalerias.jpeg"
};

const ubicacion = [tienda.lat, tienda.lng];
const mapa = L.map("mapa").setView(ubicacion, 16);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(mapa);

const marcador = L.marker(ubicacion, {
    title: tienda.nombre,
    alt: tienda.direccion
}).addTo(mapa);

const contenido = `
    <div class="popup-tienda">
        <h3>${tienda.nombre}</h3>
        <img class="foto-tienda" src="${tienda.foto}" alt="Fachada de ${tienda.nombre}">
        <p>${tienda.direccion}</p>
        <p><strong>Horario:</strong> ${tienda.horario}</p>
    </div>
`;

marcador.bindPopup(contenido, { maxWidth: 280 });
marcador.openPopup();

const destino = encodeURIComponent(`${tienda.lat},${tienda.lng}`);
const urlBase = "https://www.google.com/maps/dir/?api=1&destination=" + destino;

document.querySelector("#como-llegar-caminando").href = urlBase + "&travelmode=walking";
document.querySelector("#como-llegar-coche").href = urlBase + "&travelmode=driving";
document.querySelector("#como-llegar-publico").href = urlBase + "&travelmode=public_transport";
