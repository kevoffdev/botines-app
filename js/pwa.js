// Instalación como app y aviso de conexión
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
window.addEventListener("offline", () => aviso("Sin conexión: no se pueden guardar cambios", true));
window.addEventListener("online", () => aviso("Conexión recuperada"));
