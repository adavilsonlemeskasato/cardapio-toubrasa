const fmt = (n) =>
  Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const $ = (s) => document.querySelector(s);
let menu,
  cart = JSON.parse(localStorage.getItem("toubrasa-cart") || "{}"),
  active = "Todos",
  orders = JSON.parse(localStorage.getItem("toubrasa-orders") || "[]");
const steps = [
  "Novo",
  "Confirmado",
  "Em preparação",
  "Pronto",
  "Saiu para entrega",
  "Entregue",
];
async function init() {
  try {
    const r = await fetch("cardapio.json");
    menu = await r.json();
    renderCategories();
    renderMenu();
    renderCart();
    renderOrders();
  } catch (e) {
    $("#menu-list").innerHTML =
      '<p class="empty-result">Não foi possível carregar o cardápio. Atualize a página.</p>';
  }
}
function allItems() {
  return menu.categorias.flatMap((c) =>
    c.itens.map((i) => ({ ...i, category: c.nome })),
  );
}
function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function renderCategories() {
  const el = $("#categories");
  el.innerHTML = ["Todos", ...menu.categorias.map((c) => c.nome)]
    .map(
      (c) =>
        `<button class="category-btn ${active === c ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`,
    )
    .join("");
  el.onclick = (e) => {
    if (e.target.dataset.cat) {
      active = e.target.dataset.cat;
      renderCategories();
      renderMenu();
    }
  };
}
function renderMenu() {
  const query = $("#search").value.trim().toLocaleLowerCase("pt-BR"),
    cats = menu.categorias.filter(
      (c) => active === "Todos" || active === c.nome,
    );
  let html = "";
  for (const c of cats) {
    const items = c.itens.filter((i) =>
      `${i.nome} ${i.descricao}`.toLocaleLowerCase("pt-BR").includes(query),
    );
    if (!items.length) continue;
    html += `<section class="category"><h3>${esc(c.nome)} <small style="color:#947c69;font-size:11px">${items.length} opções</small></h3><div class="product-grid">${items.map((i) => `<article class="product"><div><h4>${esc(i.nome)}</h4>${i.descricao ? `<p>${esc(i.descricao)}</p>` : ""}<span class="price">${fmt(i.preco)}</span></div><button class="add" aria-label="Adicionar ${esc(i.nome)}" data-add="${esc(i.id)}">+</button></article>`).join("")}</div></section>`;
  }
  $("#menu-list").innerHTML =
    html || '<p class="empty-result">Nenhum item encontrado.</p>';
}
function saveCart() {
  localStorage.setItem("toubrasa-cart", JSON.stringify(cart));
  renderCart();
}
function subtotal() {
  return Object.entries(cart).reduce(
    (s, [id, q]) =>
      s + (allItems().find((i) => i.id === id)?.preco || 0) * Number(q),
    0,
  );
}
function renderCart() {
  const items = allItems(),
    list = Object.entries(cart)
      .filter(([id, q]) => q > 0)
      .map(([id, q]) => ({
        item: items.find((i) => i.id === id),
        q: Number(q),
      }))
      .filter((x) => x.item),
    count = list.reduce((s, x) => s + x.q, 0);
  $("#cart-count").textContent = count;
  $("#subtotal").textContent = fmt(subtotal());
  $("#checkout").disabled = !count;
  $("#cart-items").className = list.length ? "" : "cart-empty";
  $("#cart-items").innerHTML = list.length
    ? list
        .map(
          ({ item, q }) =>
            `<div class="cart-row"><strong>${esc(item.nome)}<br><span class="row-price">${fmt(item.preco * q)}</span></strong><div class="qty"><button data-qty="${esc(item.id)}" data-delta="-1" aria-label="Diminuir">−</button><span>${q}</span><button data-qty="${esc(item.id)}" data-delta="1" aria-label="Aumentar">+</button></div></div>`,
        )
        .join("")
    : "Seu carrinho está vazio.<br><span>Adicione itens do cardápio para começar.</span>";
  updateTotals();
}
function updateTotals() {
  const delivery = $("#order-type").value === "entrega",
    raw = $("#attendant-fee").value,
    fee =
      delivery && raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : 0,
    totalValue = subtotal() + fee;

  $("#dialog-subtotal").textContent = fmt(subtotal());
  $("#dialog-total").textContent = fmt(totalValue);
  $("#delivery-fee").textContent =
    delivery && raw !== "" ? fmt(fee) : "Aguardando atendente";

  // Cálculo automático do troco
  const isCash = $("#payment").value === "Dinheiro";
  const paidRaw = $("#change").value;
  const paid =
    paidRaw !== "" && Number.isFinite(Number(paidRaw)) ? Number(paidRaw) : 0;
  const showReturn = isCash && paidRaw !== "";

  $("#change-return-line").classList.toggle("hidden", !showReturn);
  if (showReturn) {
    const diff = paid - totalValue;
    $("#change-return").textContent =
      diff >= 0 ? fmt(diff) : `Faltam ${fmt(Math.abs(diff))}`;
  }
}
function persistOrders() {
  localStorage.setItem("toubrasa-orders", JSON.stringify(orders));
  renderOrders();
}
function renderOrders() {
  const activeOrders = orders.filter(
    (o) => !["Entregue", "Cancelado"].includes(o.status),
  );
  $("#orders-count").textContent = activeOrders.length;
  const target = $("#orders-list");
  if (!orders.length) {
    target.innerHTML =
      '<div class="orders-empty">Ainda não há pedidos registrados neste navegador.</div>';
    return;
  }
  target.innerHTML = [...orders]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((o) => {
      const idx = steps.indexOf(o.status),
        next = steps[idx + 1],
        itemsHtml = o.items
          .map((i) => `<li>${i.q}× ${esc(i.name)} — ${fmt(i.price * i.q)}</li>`)
          .join("");
      return `<article class="order-card ${o.status === "Cancelado" ? "is-cancelled" : ""}"><div class="order-top"><div><span class="eyebrow red">PEDIDO ${esc(o.number)}</span><h3>${esc(o.name)}</h3><small>${new Date(o.createdAt).toLocaleString("pt-BR")}${o.editedAt ? ` · Editado ${new Date(o.editedAt).toLocaleString("pt-BR")}` : ""}</small></div><span class="status-pill status-${slug(o.status)}">${esc(o.status)}</span></div><div class="order-info"><span><b>Tipo:</b> ${o.type === "entrega" ? "Entrega" : "Retirada"}</span>${o.type === "entrega" ? `<span><b>Endereço:</b> ${esc(o.address)}</span>${o.distance ? `<span><b>Distância informada:</b> ${esc(o.distance)} km</span>` : ""}` : ""}<span><b>Pagamento:</b> ${esc(o.payment)}</span></div><ul class="order-items">${itemsHtml}</ul>${o.notes ? `<p class="order-note"><b>Observação:</b> ${esc(o.notes)}</p>` : ""}<div class="order-sums"><span>Subtotal ${fmt(o.subtotal)}</span>${o.type === "entrega" ? `<span>Entrega ${fmt(o.fee)}</span>` : ""}<strong>Total ${fmt(o.total)}</strong></div><div class="order-actions"><button class="secondary" data-print="${esc(o.id)}">Imprimir pedido</button>${!["Entregue", "Cancelado"].includes(o.status) ? `<button class="secondary" data-edit="${esc(o.id)}">Editar pedido</button>` : ""}${next && o.status !== "Cancelado" ? `<button class="primary" data-advance="${esc(o.id)}">${next === "Entregue" ? "Marcar como entregue" : `Avançar: ${esc(next)}`}</button>` : ""}${!["Entregue", "Cancelado"].includes(o.status) ? `<button class="danger-btn" data-cancel="${esc(o.id)}">Cancelar</button>` : ""}${o.status === "Cancelado" ? `<button class="secondary" data-delete="${esc(o.id)}">Excluir registro</button>` : ""}</div></article>`;
    })
    .join("");
}
function slug(s) {
  return s
    .toLowerCase()
    .replaceAll(" ", "-")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
function openOrders() {
  $("#store-view").classList.add("hidden");
  $("#orders-view").classList.remove("hidden");
  renderOrders();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function openStore() {
  $("#orders-view").classList.add("hidden");
  $("#store-view").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function messageFor(o) {
  let m = `*PEDIDO ${o.number} — ${menu.restaurante}*\n*Cliente:* ${o.name}\n*Tipo:* ${o.type === "entrega" ? "Entrega" : "Retirada no balcão"}\n`;
  if (o.type === "entrega") {
    m += `*Endereço:* ${o.address}\n`;
    if (o.distance) m += `*Distância informada:* ${o.distance} km\n`;
  }
  m += "\n*ITENS:*\n";
  o.items.forEach(
    (i) => (m += `• ${i.q}x ${i.name} — ${fmt(i.price * i.q)}\n`),
  );
  m += `\n*Subtotal:* ${fmt(o.subtotal)}\n`;
  if (o.type === "entrega") m += `*Taxa de entrega:* ${fmt(o.fee)}\n`;
  m += `*TOTAL:* ${fmt(o.total)}\n*Pagamento:* ${o.payment}`;
  if (o.change) m += `\n*Troco para:* ${fmt(o.change)}`;
  if (o.notes) m += `\n*Observações:* ${o.notes}`;
  return m;
}
function printOrder(id) {
  const o = orders.find((x) => String(x.id) === String(id));
  if (!o) return;
  $("#print-area").innerHTML =
    `<div class="print-receipt"><h2>${esc(menu.restaurante)}</h2><p>Pedido ${esc(o.number)}<br>${new Date(o.createdAt).toLocaleString("pt-BR")}</p><hr><p><b>Cliente:</b> ${esc(o.name)}<br><b>Tipo:</b> ${o.type === "entrega" ? "Entrega" : "Retirada"}<br>${o.type === "entrega" ? `<b>Endereço:</b> ${esc(o.address)}<br>` : ""}<b>Pagamento:</b> ${esc(o.payment)}${o.payment === "Dinheiro" && o.change ? `<br><b>Troco para:</b> ${fmt(o.change)} (Levar ${fmt(Math.max(0, Number(o.change) - o.total))})` : ""}</p><hr><ul>${o.items.map((i) => `<li>${i.q}x ${esc(i.name)} — ${fmt(i.price * i.q)}</li>`).join("")}</ul>${o.notes ? `<p><b>Obs:</b> ${esc(o.notes)}</p>` : ""}<hr><p>Subtotal: ${fmt(o.subtotal)}<br>${o.type === "entrega" ? `Taxa entrega: ${fmt(o.fee)}<br>` : ""}<b>TOTAL: ${fmt(o.total)}</b></p><p>Status: ${esc(o.status)}</p></div>`;
  window.print();
}
let editingOrderId = null,
  editingItems = [];
function renderEditItems(items) {
  $("#edit-items").innerHTML = items
    .map(
      (i, n) =>
        `<div class="edit-item-row" data-edit-row data-item-id="${esc(i.id)}" data-name="${esc(i.name)}"><div class="edit-item-name">${esc(i.name)}</div><label>Qtd.<input data-edit-qty type="number" min="1" step="1" value="${Number(i.q) || 1}"></label><label>Preço unitário<input data-edit-price type="number" min="0" step="0.01" value="${Number(i.price) || 0}"></label><button type="button" class="danger-btn" data-remove-edit-item aria-label="Remover ${esc(i.name)}">Remover</button></div>`,
    )
    .join("");
  updateEditTotal();
}
function syncEditDraft() {
  editingItems = [...$("#edit-items").querySelectorAll("[data-edit-row]")]
    .map((r) => ({
      id: r.dataset.itemId,
      name: r.dataset.name,
      price: Number(r.querySelector("[data-edit-price]").value),
      q: Number(r.querySelector("[data-edit-qty]").value),
    }))
    .filter((i) => i.q > 0 && Number.isFinite(i.price) && i.price >= 0);
}
function updateEditTotal() {
  const rows = [...$("#edit-items").querySelectorAll("[data-edit-row]")];
  const sub = rows.reduce(
      (sum, row) =>
        sum +
        (Number(row.querySelector("[data-edit-qty]").value) || 0) *
          (Number(row.querySelector("[data-edit-price]").value) || 0),
      0,
    ),
    fee =
      $("#edit-type").value === "entrega"
        ? Number($("#edit-fee").value) || 0
        : 0;
  $("#edit-total").textContent = fmt(sub + fee);
}
function openEditOrder(id) {
  const o = orders.find((x) => String(x.id) === String(id));
  if (!o || ["Entregue", "Cancelado"].includes(o.status)) return;
  editingOrderId = o.id;
  editingItems = JSON.parse(JSON.stringify(o.items));
  $("#edit-order-number").textContent = `#${o.number}`;
  $("#edit-name").value = o.name;
  $("#edit-type").value = o.type;
  $("#edit-address").value = o.address || "";
  $("#edit-distance").value = o.distance || "";
  $("#edit-fee").value = Number(o.fee) || 0;
  $("#edit-payment").value = o.payment;
  $("#edit-notes").value = o.notes || "";
  $("#edit-delivery-fields").classList.toggle("hidden", o.type !== "entrega");
  $("#edit-address").required = o.type === "entrega";
  $("#edit-fee").required = o.type === "entrega";
  renderEditItems(editingItems);
  $("#edit-add-product").innerHTML = allItems()
    .map(
      (i) =>
        `<option value="${esc(i.id)}">${esc(i.category)} — ${esc(i.nome)} (${fmt(i.preco)})</option>`,
    )
    .join("");
  $("#edit-dialog").showModal();
}
$("#edit-type").addEventListener("change", () => {
  $("#edit-delivery-fields").classList.toggle(
    "hidden",
    $("#edit-type").value !== "entrega",
  );
  $("#edit-address").required = $("#edit-type").value === "entrega";
  $("#edit-fee").required = $("#edit-type").value === "entrega";
  updateEditTotal();
});
$("#edit-fee").addEventListener("input", updateEditTotal);
$("#edit-items").addEventListener("input", () => {
  syncEditDraft();
  updateEditTotal();
});
$("#edit-items").addEventListener("click", (e) => {
  if (e.target.closest("[data-remove-edit-item]")) {
    e.target.closest("[data-edit-row]").remove();
    syncEditDraft();
    updateEditTotal();
  }
});
$("#add-edit-product").addEventListener("click", () => {
  syncEditDraft();
  const product = allItems().find(
    (i) => String(i.id) === $("#edit-add-product").value,
  );
  if (!product) return;
  const row = editingItems.find((i) => String(i.id) === String(product.id));
  if (row) row.q++;
  else
    editingItems.push({
      id: product.id,
      name: product.nome,
      price: product.preco,
      q: 1,
    });
  renderEditItems(editingItems);
});
$("#close-edit").onclick = () => $("#edit-dialog").close();
$("#edit-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const o = orders.find((x) => String(x.id) === String(editingOrderId));
  if (!o) return;
  const rows = [...$("#edit-items").querySelectorAll("[data-edit-row]")],
    edited = rows
      .map((r) => ({
        id: r.dataset.itemId,
        name: r.dataset.name,
        price: Number(r.querySelector("[data-edit-price]").value),
        q: Number(r.querySelector("[data-edit-qty]").value),
      }))
      .filter(
        (i) => i.name && i.q > 0 && Number.isFinite(i.price) && i.price >= 0,
      );
  if (!edited.length) {
    alert("O pedido precisa ter pelo menos um item.");
    return;
  }
  const type = $("#edit-type").value,
    fee = type === "entrega" ? Number($("#edit-fee").value) : 0;
  if (
    type === "entrega" &&
    (!$("#edit-address").value.trim() || !Number.isFinite(fee) || fee < 0)
  ) {
    alert("Informe um endereço e uma taxa de entrega válida.");
    return;
  }
  o.name = $("#edit-name").value.trim();
  o.type = type;
  o.address = type === "entrega" ? $("#edit-address").value.trim() : "";
  o.distance = type === "entrega" ? $("#edit-distance").value : "";
  o.fee = fee;
  o.payment = $("#edit-payment").value;
  o.notes = $("#edit-notes").value.trim();
  o.items = edited;
  o.subtotal = edited.reduce((sum, i) => sum + i.q * i.price, 0);
  o.total = o.subtotal + fee;
  o.editedAt = Date.now();
  persistOrders();
  $("#edit-dialog").close();
});
$("#menu-list").addEventListener("click", (e) => {
  const b = e.target.closest("[data-add]");
  if (b) {
    cart[b.dataset.add] = (cart[b.dataset.add] || 0) + 1;
    saveCart();
  }
});
$("#cart-items").addEventListener("click", (e) => {
  const b = e.target.closest("[data-qty]");
  if (!b) return;
  const id = b.dataset.qty;
  cart[id] = (cart[id] || 0) + Number(b.dataset.delta);
  if (cart[id] <= 0) delete cart[id];
  saveCart();
});
$("#search").addEventListener("input", renderMenu);
$("#clear-cart").onclick = () => {
  cart = {};
  saveCart();
};
const dialog = $("#checkout-dialog");
$("#checkout").onclick = () => {
  dialog.showModal();
  updateTotals();
};
$("#order-type").onchange = () => {
  const delivery = $("#order-type").value === "entrega";
  $("#address-wrap").classList.toggle("hidden", !delivery);
  $("#delivery-line").classList.toggle("hidden", !delivery);
  $("#customer-address").required = delivery;
  $("#attendant-fee").required = delivery;
  if (!delivery) {
    $("#attendant-fee").value = "";
    $("#route-distance").value = "";
  }
  updateTotals();
};
$("#attendant-fee").addEventListener("input", updateTotals);
$("#payment").onchange = () => {
  const isCash = $("#payment").value === "Dinheiro";
  $("#change-wrap").classList.toggle("hidden", !isCash);
  if (!isCash) $("#change").value = "";
  updateTotals();
};
$("#change").addEventListener("input", updateTotals);
$("#order-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!$("#order-form").reportValidity()) return;
  const isDelivery = $("#order-type").value === "entrega";
  if (
    isDelivery &&
    ($("#attendant-fee").value === "" ||
      !Number.isFinite(Number($("#attendant-fee").value)) ||
      Number($("#attendant-fee").value) < 0)
  ) {
    alert("O atendente precisa informar uma taxa de entrega válida.");
    $("#attendant-fee").focus();
    return;
  }
  //if (!menu.whatsapp || !/^[0-9]{12,13}$/.test(menu.whatsapp)) {
  //  alert("Configure o WhatsApp oficial em cardapio.json.");
  //   return;
  // }
  const items = allItems(),
    parts = Object.entries(cart)
      .map(([id, q]) => {
        const i = items.find((x) => x.id === id);
        return i
          ? { id: i.id, name: i.nome, price: i.preco, q: Number(q) }
          : null;
      })
      .filter(Boolean);
  if (!parts.length) {
    alert("O carrinho está vazio.");
    return;
  }
  const subtotalValue = parts.reduce((s, i) => s + i.price * i.q, 0),
    fee = isDelivery ? Number($("#attendant-fee").value) : 0,
    now = Date.now(),
    o = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      number: String(now).slice(-6),
      createdAt: now,
      name: $("#customer-name").value.trim(),
      type: $("#order-type").value,
      address: $("#customer-address").value.trim(),
      distance: $("#route-distance").value,
      fee,
      subtotal: subtotalValue,
      total: subtotalValue + fee,
      payment: $("#payment").value,
      change: $("#payment").value === "Dinheiro" ? $("#change").value : "",
      notes: $("#notes").value.trim(),
      items: parts,
      status: "Novo",
    };
  orders.push(o);
  localStorage.setItem("toubrasa-orders", JSON.stringify(orders));
  //const url = `https://wa.me/${menu.whatsapp}?text=${encodeURIComponent(messageFor(o))}`;
  //window.open(url, "_blank", "noopener");
  cart = {};
  localStorage.removeItem("toubrasa-cart");
  saveCart();
  $("#order-form").reset();
  $("#address-wrap").classList.add("hidden");
  $("#delivery-line").classList.add("hidden");
  $("#change-wrap").classList.add("hidden");
  $("#customer-address").required = false;
  $("#attendant-fee").required = false;
  dialog.close();
  renderOrders();
  printOrder(o.id);
});
$("#open-orders").onclick = openOrders;
$("#back-store").onclick = openStore;
$("#clear-completed").onclick = () => {
  const done = orders.filter((o) => o.status === "Entregue").length;
  if (!done) {
    alert("Não há pedidos entregues para limpar.");
    return;
  }
  if (
    !confirm(
      `Remover ${done} pedido(s) já entregue(s) deste navegador? Pedidos em andamento e cancelados serão mantidos.`,
    )
  )
    return;
  orders = orders.filter((o) => o.status !== "Entregue");
  persistOrders();
};
$("#orders-list").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.edit) {
    openEditOrder(b.dataset.edit);
    return;
  }
  const id = b.dataset.advance || b.dataset.cancel || b.dataset.delete;
  if (b.dataset.print) {
    printOrder(b.dataset.print);
    return;
  }
  const order = orders.find((o) => String(o.id) === String(id));
  if (!order) return;
  if (b.dataset.advance) {
    const i = steps.indexOf(order.status);
    if (i >= 0 && i < steps.length - 1) order.status = steps[i + 1];
  }
  if (b.dataset.cancel) {
    if (!confirm(`Cancelar o pedido ${order.number}?`)) return;
    order.status = "Cancelado";
  }
  if (b.dataset.delete) {
    if (
      !confirm(`Excluir o registro do pedido ${order.number} deste navegador?`)
    )
      return;
    orders = orders.filter((o) => String(o.id) !== String(id));
  }
  persistOrders();
});
init();
