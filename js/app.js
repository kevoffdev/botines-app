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
  if (error) return aviso(error.message === "Invalid login credentials" ? "Email o contraseña incorrectos" : error.message, true);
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
const porTalle = (a, b) => parseFloat(a) - parseFloat(b);

// Orden fijo: marca, modelo, talle (numérico) y color. Así nada cambia de lugar al tocar + o −
const orden = (a, b) => a.marca.localeCompare(b.marca, "es") || a.modelo.localeCompare(b.modelo, "es")
  || porTalle(a.talle, b.talle) || (a.color || "").localeCompare(b.color || "", "es") || a.id - b.id;

function actualizarStats() {
  $("s-pares").textContent = botines.reduce((s, b) => s + b.stock, 0);
  $("s-valor").textContent = money(botines.reduce((s, b) => s + b.stock * b.precio, 0));
}
function refrescar() { pintarLista(); pintarSelect(); actualizarStats(); }

async function cargar() {
  const d = await run(db.from("botines").select("*"));
  if (!d) return;
  botines = d.sort(orden);
  refrescar();
}

function chip(b) {
  const cls = b.stock === 0 ? "cero" : b.stock <= 1 ? "low" : "";
  return `<div class="chip ${cls}">
    <button data-a="-1" data-id="${b.id}" aria-label="Restar uno a ${esc(b.color)}">−</button>
    <button class="cn" data-edit="${b.id}" aria-label="Editar ${esc(b.color)} talle ${esc(b.talle)}">${esc(b.color || "sin color")}</button><b>${b.stock}</b>
    <button data-a="1" data-id="${b.id}" aria-label="Sumar uno a ${esc(b.color)}">+</button></div>`;
}

function pintarLista() {
  const q = $("buscar").value.toLowerCase();
  const abiertos = new Set([...document.querySelectorAll(".grupo[open]")].map(d => d.dataset.g));
  const grupos = {};
  botines.filter(b => [b.marca, b.modelo, b.talle, b.color, b.suela].join(" ").toLowerCase().includes(q))
    .forEach(b => (grupos[b.marca + "|" + b.modelo] ||= []).push(b));
  const claves = Object.keys(grupos);
  $("lista").innerHTML = claves.length ? claves.map(k => {
    const f = grupos[k], [marca, modelo] = k.split("|");
    const talles = [...new Set(f.map(b => b.talle))].sort(porTalle);
    return `<details class="grupo" data-g="${esc(k)}" data-suela="${esc(f[0].suela)}" ${q || abiertos.has(k) ? "open" : ""}>
      <summary>
        <span class="gi"><b class="gn">${esc(marca)} ${esc(modelo)}</b><small>${f[0].suela ? esc(f[0].suela) + " · " : ""}${money(f[0].precio)}</small>
          <span class="tps">${talles.map(t => { const n = f.filter(b => b.talle === t).reduce((s, b) => s + b.stock, 0); return `<span class="tp ${n ? "" : "cero"}"><b>${esc(t)}</b>${n}</span>`; }).join("")}</span></span>
        <span class="gt">${f.reduce((s, b) => s + b.stock, 0)}<small>pares</small></span>
      </summary>
      ${talles.map(t => `<div class="fila"><span class="talle">T${esc(t)}</span><div class="chips">${f.filter(b => b.talle === t).map(chip).join("")}</div></div>`).join("")}
      <div class="pie">
        <button data-agregar="${esc(k)}">Agregar talles o colores</button>
        <button data-editar="${esc(k)}">Editar modelo</button>
        <button class="ghost borrar" data-borrar="${esc(k)}">Borrar modelo</button>
      </div>
    </details>`;
  }).join("") : `<p class="vacio">${botines.length ? "Ningún botín coincide con la búsqueda." : "Todavía no hay botines. Usá “Cargar botines” arriba."}</p>`;
}
$("buscar").oninput = pintarLista;

$("lista").onclick = async e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.a) {
    const b = botines.find(x => x.id == t.dataset.id), antes = b.stock, n = antes + Number(t.dataset.a);
    if (n < 0) return;
    b.stock = n; refrescar();
    if (!await run(db.from("botines").update({ stock: n }).eq("id", b.id))) { b.stock = antes; refrescar(); }
  } else if (t.dataset.edit) {
    editarFila(botines.find(x => x.id == t.dataset.edit));
  } else if (t.dataset.editar) {
    editarModelo(t.dataset.editar);
  } else if (t.dataset.agregar) {
    const f = botines.find(b => b.marca + "|" + b.modelo === t.dataset.agregar);
    $("n-marca").value = f.marca; $("n-modelo").value = f.modelo; $("n-suela").value = f.suela || "";
    $("n-costo").value = f.costo; $("n-precio").value = f.precio; $("n-texto").value = "";
    $("nuevo").open = true;
    $("nuevo").scrollIntoView({ behavior: "smooth", block: "start" });
    $("n-texto").focus({ preventScroll: true });
  } else if (t.dataset.borrar) {
    const k = t.dataset.borrar, ids = botines.filter(b => b.marca + "|" + b.modelo === k).map(b => b.id);
    if (!await confirmar("¿Borrar este modelo?", `Se borran ${ids.length} combinaciones de talle y color, y sus ventas.`, "Borrar", true)) return;
    if (await run(db.from("botines").delete().in("id", ids))) { aviso("Modelo borrado"); cargar(); }
  }
};

const SUELAS = ["Sin definir", "FG", "AG", "Turf", "Futsal"];

// Cambia color, talle o cantidad de una fila, o la elimina
async function editarFila(b) {
  const r = await formulario(`${b.marca} ${b.modelo}`, [
    { k: "color", l: "Color", v: b.color },
    { k: "talle", l: "Talle", v: b.talle },
    { k: "stock", l: "Pares en stock", v: b.stock, tipo: "number" }
  ], true);
  if (!r) return;
  if (r.eliminar) {
    if (!await confirmar("¿Eliminar este color?", `${b.color || "Sin color"} talle ${b.talle}: se borra también su historial de ventas. Si solo se agotó, mejor dejalo en 0.`, "Eliminar", true)) return;
    if (await run(db.from("botines").delete().eq("id", b.id))) { aviso("Color eliminado"); cargar(); }
    return;
  }
  const color = r.datos.color.toLowerCase(), talle = r.datos.talle.replace(",", "."), stock = Number(r.datos.stock);
  if (!talle) return aviso("El talle no puede quedar vacío", true);
  if (!Number.isInteger(stock) || stock < 0) return aviso("La cantidad tiene que ser un número entero, 0 o más", true);
  if (botines.some(x => x.id !== b.id && x.marca === b.marca && x.modelo === b.modelo && x.talle === talle && (x.color || "").toLowerCase() === color))
    return aviso("Ya existe ese color en ese talle", true);
  if (await run(db.from("botines").update({ color, talle, stock }).eq("id", b.id))) { aviso("Cambios guardados"); cargar(); }
}

// Cambia marca, modelo, suela y precios de todo el modelo a la vez
async function editarModelo(k) {
  const f = botines.filter(b => b.marca + "|" + b.modelo === k), p = f[0];
  const r = await formulario("Editar modelo", [
    { k: "marca", l: "Marca", v: p.marca },
    { k: "modelo", l: "Modelo", v: p.modelo },
    { k: "suela", l: "Suela", v: p.suela || "Sin definir", op: SUELAS },
    { k: "costo", l: "Costo (cada par)", v: p.costo, tipo: "number" },
    { k: "precio", l: "Precio de venta", v: p.precio, tipo: "number" }
  ]);
  if (!r) return;
  const d = r.datos, nuevaK = d.marca + "|" + d.modelo;
  if (!d.marca || !d.modelo) return aviso("Completá marca y modelo", true);
  if (nuevaK.toLowerCase() !== k.toLowerCase() && botines.some(b => (b.marca + "|" + b.modelo).toLowerCase() === nuevaK.toLowerCase()))
    return aviso("Ya existe un modelo con ese nombre", true);
  const datos = { marca: d.marca, modelo: d.modelo, suela: d.suela === "Sin definir" ? "" : d.suela, costo: +d.costo || 0, precio: +d.precio || 0 };
  if (await run(db.from("botines").update(datos).in("id", f.map(b => b.id)))) { aviso("Modelo actualizado"); cargar(); }
}

/* Lee texto tipo "39 rojo-rosa-negro-rosa" (un color repetido suma un par; "negro x3" también) */
function parsear(txt) {
  const m = {}; let total = 0;
  txt.split(/\n+/).forEach(linea => {
    const x = linea.trim().match(/^(\d{1,2}(?:[.,]5)?)\s*[-:–]?\s*(.+)$/);
    if (!x) return;
    const talle = x[1].replace(",", ".");
    x[2].split(/\s*[-–,]\s*/).map(s => s.trim().toLowerCase()).filter(Boolean).forEach(c => {
      const q = c.match(/^(.*?)\s*[x×]\s*(\d+)$/);
      const color = q ? q[1].trim() : c, n = q ? +q[2] : 1;
      m[talle + "|" + color] = (m[talle + "|" + color] || 0) + n; total += n;
    });
  });
  return { m, total };
}

$("guardar").onclick = async () => {
  const marca = $("n-marca").value.trim(), modelo = $("n-modelo").value.trim();
  if (!marca || !modelo) return aviso("Completá marca y modelo", true);
  const { m, total } = parsear($("n-texto").value), claves = Object.keys(m);
  if (!claves.length) return aviso("Escribí al menos una línea, por ejemplo: 41 negro-azul", true);

  const base = { marca, modelo, suela: $("n-suela").value, costo: +$("n-costo").value || 0, precio: +$("n-precio").value || 0 };
  const nuevos = [], sumar = [];
  claves.forEach(k => {
    const [talle, color] = k.split("|");
    const ex = botines.find(b => b.marca.toLowerCase() === marca.toLowerCase() && b.modelo.toLowerCase() === modelo.toLowerCase()
      && b.talle === talle && (b.color || "").toLowerCase() === color);
    ex ? sumar.push([ex, m[k]]) : nuevos.push({ ...base, talle, color, stock: m[k] });
  });
  const extra = sumar.length ? ` ${sumar.length} ya existían y se les suman los pares.` : "";
  if (!await confirmar(`¿Cargar ${total} pares?`, `${marca} ${modelo}: ${claves.length} combinaciones de talle y color.${extra}`, "Cargar")) return;

  if (nuevos.length && !await run(db.from("botines").insert(nuevos))) return;
  for (const [b, n] of sumar) if (!await run(db.from("botines").update({ stock: b.stock + n }).eq("id", b.id))) return;
  ["texto", "costo", "precio"].forEach(k => $("n-" + k).value = "");
  $("nuevo").open = false;
  aviso(`${total} pares cargados`); cargar();
};

/* ---------- Venta ---------- */
function pintarSelect() {
  const g = {};
  botines.filter(b => b.stock > 0).forEach(b => (g[b.marca + " " + b.modelo] ||= []).push(b));
  $("v-botin").innerHTML = Object.entries(g).map(([n, f]) =>
    `<optgroup label="${esc(n)}">${f.sort((a, b) => porTalle(a.talle, b.talle)).map(b =>
      `<option value="${b.id}">T${esc(b.talle)} · ${esc(b.color)} (${b.stock})</option>`).join("")}</optgroup>`).join("") || "<option value=''>Sin stock</option>";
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
  const d = await run(db.from("ventas").select("*, botines(marca,modelo,talle,color,costo,suela)").order("fecha", { ascending: false }).limit(100));
  if (!d) return;
  $("h-total").textContent = money(d.reduce((s, v) => s + v.cantidad * v.precio, 0));
  $("h-gan").textContent = money(d.reduce((s, v) => s + v.cantidad * (v.precio - (v.botines?.costo || 0)), 0));
  $("hist").innerHTML = d.length ? d.map(v => `
    <div class="item" data-suela="${esc(v.botines?.suela)}">
      <div>
        <b>${esc(v.botines?.marca)} ${esc(v.botines?.modelo)} <span class="talle">T${esc(v.botines?.talle)}</span> ${esc(v.botines?.color)}</b>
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
