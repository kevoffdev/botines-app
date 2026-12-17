let botines = [], user = null;

/* ---------- Sesión ---------- */
async function init() {
  const { data } = await db.auth.getSession();
  data.session ? iniciar(data.session.user) : mostrarLogin();
}
function mostrarLogin() {
  ["login"].forEach(i => $(i).classList.remove("hide"));
  ["app", "top", "tabs"].forEach(i => $(i).classList.add("hide"));
}
async function iniciar(u) {
  user = u;
  $("quien").textContent = u.email;
  $("login").classList.add("hide");
  ["app", "top", "tabs"].forEach(i => $(i).classList.remove("hide"));
  await cargar();
}
$("entrar").onclick = async () => {
  const { data, error } = await db.auth.signInWithPassword({ email: $("em").value.trim(), password: $("pw").value });
  if (error) return aviso("Email o contraseña incorrectos", true);
  iniciar(data.user);
};
$("pw").onkeydown = e => { if (e.key === "Enter") $("entrar").click(); };

$("salir").onclick = async () => {
  if (!await confirmar("¿Salir de la app?", "Tendrás que volver a ingresar tu email y contraseña.", "Sí, salir")) return;
  await db.auth.signOut();
  location.reload();
};

/* ---------- Pestañas ---------- */
document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x === b));
  ["stock", "vender", "ventas"].forEach(t => $("t-" + t).classList.toggle("hide", t !== b.dataset.t));
  if (b.dataset.t === "ventas") historial();
  scrollTo(0, 0);
});

/* ---------- Stock ---------- */
async function cargar() {
  const d = await run(db.from("botines").select("*").order("marca").order("modelo").order("talle"));
  if (!d) return;
  botines = d;
  pintarLista(); pintarSelect();
  $("s-pares").textContent = d.reduce((s, b) => s + b.stock, 0);
  $("s-valor").textContent = money(d.reduce((s, b) => s + b.stock * b.precio, 0));
}
function pintarLista() {
  const q = $("buscar").value.toLowerCase();
  const l = botines.filter(b => [b.marca, b.modelo, b.talle, b.color, b.suela].join(" ").toLowerCase().includes(q));
  $("lista").innerHTML = l.length ? l.map(b => `
    <div class="item" data-suela="${esc(b.suela)}">
      <div>
        <b>${esc(b.marca)} ${esc(b.modelo)}</b>
        <small><span class="talle">T${esc(b.talle)}</span> ${esc(b.suela)} · ${esc(b.color)}</small>
        <small>${money(b.precio)}</small>
      </div>
      <div class="qty">
        <button data-a="-1" data-id="${b.id}" aria-label="Restar uno">−</button>
        <span class="${b.stock <= 1 ? "low" : ""}">${b.stock}</span>
        <button data-a="1" data-id="${b.id}" aria-label="Sumar uno">+</button>
        <button class="del" data-del="${b.id}" aria-label="Eliminar botín">✕</button>
      </div>
    </div>`).join("") : `<p class="vacio">${botines.length ? "Ningún botín coincide con la búsqueda." : "Todavía no hay botines. Agregá el primero arriba."}</p>`;
}
$("buscar").oninput = pintarLista;

$("lista").onclick = async e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.a) {
    const b = botines.find(x => x.id == t.dataset.id), n = b.stock + Number(t.dataset.a);
    if (n < 0) return;
    if (await run(db.from("botines").update({ stock: n }).eq("id", b.id))) cargar();
  } else if (t.dataset.del) {
    const b = botines.find(x => x.id == t.dataset.del);
    if (!await confirmar("¿Eliminar botín?", `${b.marca} ${b.modelo} talle ${b.talle} y sus ventas se borrarán.`, "Eliminar", true)) return;
    if (await run(db.from("botines").delete().eq("id", b.id))) { aviso("Botín eliminado"); cargar(); }
  }
};

$("guardar").onclick = async () => {
  const r = {
    marca: $("n-marca").value.trim(), modelo: $("n-modelo").value.trim(), suela: $("n-suela").value,
    talle: $("n-talle").value.trim(), color: $("n-color").value.trim(),
    stock: +$("n-stock").value || 0, costo: +$("n-costo").value || 0, precio: +$("n-precio").value || 0
  };
  if (!r.marca || !r.modelo || !r.talle) return aviso("Completá marca, modelo y talle", true);
  if (await run(db.from("botines").insert(r))) {
    ["marca", "modelo", "talle", "color", "costo", "precio"].forEach(k => $("n-" + k).value = "");
    $("n-stock").value = 1;
    $("nuevo").open = false;
    aviso("Botín guardado"); cargar();
  }
};

/* ---------- Venta ---------- */
function pintarSelect() {
  const disp = botines.filter(b => b.stock > 0);
  $("v-botin").innerHTML = disp.map(b => `<option value="${b.id}">${esc(b.marca)} ${esc(b.modelo)} · T${esc(b.talle)} (${b.stock})</option>`).join("") || "<option value=''>Sin stock</option>";
  precioSel();
}
function precioSel() {
  const b = botines.find(x => x.id == $("v-botin").value);
  if (b) $("v-precio").value = b.precio;
  total();
}
function total() { $("v-tot").textContent = money($("v-cant").value * $("v-precio").value); }
$("v-botin").onchange = precioSel; $("v-cant").oninput = total; $("v-precio").oninput = total;

$("vender").onclick = async () => {
  const id = $("v-botin").value; if (!id) return aviso("No hay botín seleccionado", true);
  const r = { botin_id: +id, cantidad: +$("v-cant").value, precio: +$("v-precio").value, pago: $("v-pago").value, vendedor: user.email };
  if (!(r.cantidad > 0)) return aviso("La cantidad debe ser 1 o más", true);
  if (await run(db.from("ventas").insert(r))) { aviso("Venta registrada"); $("v-cant").value = 1; cargar(); }
};

/* ---------- Historial ---------- */
async function historial() {
  const d = await run(db.from("ventas").select("*, botines(marca,modelo,talle,costo,suela)").order("fecha", { ascending: false }).limit(100));
  if (!d) return;
  $("h-total").textContent = money(d.reduce((s, v) => s + v.cantidad * v.precio, 0));
  $("h-gan").textContent = money(d.reduce((s, v) => s + v.cantidad * (v.precio - (v.botines?.costo || 0)), 0));
  $("hist").innerHTML = d.length ? d.map(v => `
    <div class="item" data-suela="${esc(v.botines?.suela)}">
      <div>
        <b>${esc(v.botines?.marca)} ${esc(v.botines?.modelo)} <span class="talle">T${esc(v.botines?.talle)}</span></b>
        <small>${v.cantidad} × ${money(v.precio)} = ${money(v.cantidad * v.precio)} · ${esc(v.pago)}</small>
        <small>${esc(v.vendedor)} · ${new Date(v.fecha).toLocaleString("es-AR")}</small>
      </div>
      <button class="ghost" data-v="${v.id}">Anular</button>
    </div>`).join("") : `<p class="vacio">Todavía no hay ventas registradas.</p>`;
}
$("hist").onclick = async e => {
  const id = e.target.dataset.v; if (!id) return;
  if (!await confirmar("¿Anular la venta?", "El stock de ese botín se devuelve.", "Anular venta", true)) return;
  if (await run(db.from("ventas").delete().eq("id", id))) { aviso("Venta anulada"); historial(); cargar(); }
};

init();
