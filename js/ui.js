// Utilidades de interfaz: atajos, formato, avisos y ventana de confirmación
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "$" + Number(n || 0).toLocaleString("es-AR");

let toastTimer;
function aviso(texto, error = false) {
  const t = $("toast");
  t.textContent = texto;
  t.className = "show" + (error ? " err" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.className = "", 2800);
}

// Devuelve una promesa: true si la persona confirma, false si cancela
function confirmar(titulo, texto, boton = "Confirmar", peligro = false) {
  return new Promise(resolver => {
    const d = $("dlg");
    d.returnValue = ""; // si se cierra con Esc no debe quedar el "ok" anterior
    $("dlg-t").textContent = titulo;
    $("dlg-p").textContent = texto;
    const ok = $("dlg-ok");
    ok.textContent = boton;
    ok.className = peligro ? "danger" : "p";
    d.addEventListener("close", () => resolver(d.returnValue === "ok"), { once: true });
    d.showModal();
  });
}

// Ejecuta una consulta de Supabase y avisa si falla
async function run(promesa) {
  const { data, error } = await promesa;
  if (error) { aviso(error.message, true); return null; }
  return data ?? true;
}

// Ventana con campos para editar. Devuelve null si se cancela,
// { eliminar: true } si se toca Eliminar, o { eliminar: false, datos: {...} } al guardar
function formulario(titulo, campos, conEliminar = false) {
  return new Promise(resolver => {
    const d = $("frm");
    d.returnValue = "";
    $("frm-t").textContent = titulo;
    $("frm-c").innerHTML = campos.map(c => `<label for="f-${c.k}">${esc(c.l)}</label>` + (c.op
      ? `<select id="f-${c.k}">${c.op.map(o => `<option ${o === c.v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : `<input id="f-${c.k}" type="${c.tipo || "text"}" ${c.tipo === "number" ? 'min="0"' : ""} value="${esc(c.v)}">`)).join("");
    $("frm-del").classList.toggle("hide", !conEliminar);
    d.addEventListener("close", () => {
      if (d.returnValue === "ok") resolver({ eliminar: false, datos: Object.fromEntries(campos.map(c => [c.k, $("f-" + c.k).value.trim()])) });
      else if (d.returnValue === "del") resolver({ eliminar: true });
      else resolver(null);
    }, { once: true });
    d.showModal();
  });
}
