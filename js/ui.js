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
