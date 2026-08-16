const state = {
  products: [],
  cart: JSON.parse(sessionStorage.getItem("thriftCart") || "[]"),
  visitor: Number(localStorage.getItem("thriftVisitor") || 0) + 1,
  firstName: sessionStorage.getItem("thriftFirstName") || "",
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const money = (n) => `Rs. ${Number(n).toLocaleString("en-PK")}`;

function saveCart() {
  sessionStorage.setItem("thriftCart", JSON.stringify(state.cart));
  renderCart();
  updateBadges();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function productCard(p) {
  const discount = p.discount
    ? `<span class="old-price">${money(p.price)}</span>`
    : "";
  const finalPrice = Math.round(p.price * (1 - (p.discount || 0) / 100));
  return `
    <article class="product-card reveal visible">
      <div class="product-image">
        ${p.discount ? `<span class="badge">${p.discount}% off</span>` : `<span class="badge">${p.condition}</span>`}
        <img src="${p.image}" alt="${p.name}" loading="lazy">
      </div>
      <div class="product-info">
        <h3>${p.name}</h3>
        <div class="product-meta"><span>${p.category} · ${p.size}</span><span class="${p.stock <= 2 ? "stock-low" : ""}">${p.stock} in stock</span></div>
        <div class="product-meta"><span>${p.condition}</span><span>${p.description}</span></div>
        <div class="price-row">
          <span class="price">${money(finalPrice)}${discount}</span>
          <button class="add-btn" data-add="${p.id}" type="button">Add to bag</button>
        </div>
        <button class="quick-buy" data-buy="${p.id}" type="button">Buy now</button>
      </div>
    </article>`;
}

function renderProducts(list, target) {
  const el = $(target);
  el.innerHTML = list.length
    ? list.map(productCard).join("")
    : `<div class="cart-empty" style="grid-column:1/-1">No products match your search. Try another keyword.</div>`;
  $$(target + " [data-add]").forEach((btn) =>
    btn.addEventListener("click", () => addToCart(btn.dataset.add)),
  );
  $$(target + " [data-buy]").forEach((btn) =>
    btn.addEventListener("click", () => buyNow(btn.dataset.buy)),
  );
}

function addToCart(id) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  const existing = state.cart.find((x) => x.id === id);
  if (existing) {
    if (existing.qty < p.stock) existing.qty++;
    else return showToast("That item has reached its available stock.");
  } else state.cart.push({ id, qty: 1 });
  saveCart();
  showToast(`${p.name} added to your bag.`);
}

function updateBadges() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  $("#cartBadge").textContent = count;
  $("#mobileCartBadge").textContent = count;
}

function renderCart() {
  const list = $("#cartList");
  if (!state.cart.length) {
    list.innerHTML = `<div class="cart-empty"><strong>Your bag is waiting.</strong><br>Add a few finds from the collection.</div>`;
    $("#billItems").textContent = "0";
    $("#billSubtotal").textContent = money(0);
    $("#billDiscount").textContent = money(0);
    $("#billTotal").textContent = money(0);
    return;
  }

  let subtotal = 0,
    discountTotal = 0,
    count = 0;
  list.innerHTML = state.cart
    .map((item) => {
      const p = state.products.find((x) => x.id === item.id);
      if (!p) return "";
      const final = Math.round(p.price * (1 - (p.discount || 0) / 100));
      subtotal += p.price * item.qty;
      discountTotal += (p.price - final) * item.qty;
      count += item.qty;
      return `
      <article class="cart-item">
        <div class="cart-thumb"><img src="${p.image}" alt="${p.name}"></div>
        <div>
          <h3>${p.name}</h3>
          <p>${p.category} · ${p.size} · ${money(final)} each</p>
          <div class="qty-controls">
            <button data-minus="${p.id}" type="button" aria-label="Decrease quantity">−</button>
            <strong>${item.qty}</strong>
            <button data-plus="${p.id}" type="button" aria-label="Increase quantity">+</button>
            <button class="remove-btn" data-remove="${p.id}" type="button">Remove</button>
          </div>
        </div>
        <strong>${money(final * item.qty)}</strong>
      </article>`;
    })
    .join("");

  $("#billItems").textContent = count;
  $("#billSubtotal").textContent = money(subtotal);
  $("#billDiscount").textContent = `− ${money(discountTotal)}`;
  $("#billTotal").textContent = money(subtotal - discountTotal);

  $$("#cartList [data-minus]").forEach(
    (b) => (b.onclick = () => changeQty(b.dataset.minus, -1)),
  );
  $$("#cartList [data-plus]").forEach(
    (b) => (b.onclick = () => changeQty(b.dataset.plus, 1)),
  );
  $$("#cartList [data-remove]").forEach(
    (b) =>
      (b.onclick = () => {
        state.cart = state.cart.filter((x) => x.id !== b.dataset.remove);
        saveCart();
        showToast("Item removed.");
      }),
  );
}

function changeQty(id, delta) {
  const item = state.cart.find((x) => x.id === id);
  const p = state.products.find((x) => x.id === id);
  if (!item || !p) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart = state.cart.filter((x) => x.id !== id);
  if (item.qty > p.stock) item.qty = p.stock;
  saveCart();
}

function updateTicker() {
  const now = new Date();
  const date = now.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const time = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const location = window._geo || "Location: permission not granted";
  const text = `Current date: ${date} • Current time: ${time} • ${location}`;
  $("#tickerTrack").innerHTML =
    `<span class="ticker-item">${text}</span><span class="ticker-item">${text}</span>`;
}

function setupGeo() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      window._geo = `Location: ${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°`;
      updateTicker();
    },
    () => updateTicker(),
    { enableHighAccuracy: false, timeout: 5000 },
  );
}



function setupNavigation() {
  const toggle = $("#menuToggle");
  const mobile = $("#mobileNav");
  toggle.addEventListener("click", () => {
    const open = mobile.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  $$("#mobileNav a").forEach((a) =>
    a.addEventListener("click", () => {
      mobile.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }),
  );

  const links = $$(".nav-link");
  const sections = [
    "home",
    "products",
    "about",
    "contact",
    "feedback",
    "checkout",
  ].map((id) => document.getElementById(id));
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          links.forEach((l) =>
            l.classList.toggle(
              "active",
              l.getAttribute("href") === "#" + entry.target.id,
            ),
          );
        }
      }),
    { rootMargin: "-35% 0px -55% 0px" },
  );
  sections.forEach((s) => s && observer.observe(s));
}

function setupReveal() {
  const obs = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          obs.unobserve(e.target);
        }
      }),
    { threshold: 0.08 },
  );
  $$(".reveal").forEach((el) => obs.observe(el));
}

async function init() {
  $("#visitorCount").textContent = state.visitor;
  localStorage.setItem("thriftVisitor", String(state.visitor));
  $("#year").textContent = new Date().getFullYear();

  try {
    const response = await fetch("products.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load products.json");
    state.products = await response.json();
  } catch (err) {
    console.error(err);
    $("#featuredProducts").innerHTML =
      `<div class="cart-empty" style="grid-column:1/-1">Products could not be loaded. Run the folder from a local web server (for example VS Code Live Server).</div>`;
    return;
  }

  renderProducts(state.products.slice(0, 4), "#featuredProducts");
  renderProducts(state.products, "#searchResults");
  renderCart();
  updateBadges();

  if (state.firstName) {
    $("#firstName").value = state.firstName;
    $("#welcomeMessage").textContent =
      `Welcome , ${state.firstName}! Enjoy browsing.`;
  }

  $("#welcomeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#firstName").value.trim();
    if (!name) return;
    state.firstName = name;
    sessionStorage.setItem("thriftFirstName", name);
    $("#welcomeMessage").textContent =
      `Welcome, ${name}! We hope you find something you love.`;
    showToast(`Welcome, ${name}!`);
  });

  $("#productSearch").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    const filtered = state.products.filter((p) =>
      [p.name, p.category, p.size, p.condition, p.description]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
    renderProducts(filtered, "#searchResults");
  });

  $("#clearCart").addEventListener("click", () => {
    if (!state.cart.length) return showToast("Your bag is already empty.");
    state.cart = [];
    saveCart();
    showToast("Bag cleared.");
  });

  $("#feedbackForm").addEventListener("submit", (e) => {
    e.preventDefault();
    $("#feedbackStatus").textContent = "Thank you For Your feedback — ";
    e.target.reset();
  });

  setupNavigation();
  setupReveal();
  setupGeo();
  updateTicker();
  setInterval(updateTicker, 1000);
}

init();

function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }
}
function closeModal(m) {
  if (typeof m === "string") m = document.getElementById(m);
  if (m) {
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal.open"))
      document.body.classList.remove("modal-open");
  }
}
function updateWelcomeUI(name) {
  const el = document.getElementById("userWelcome");
  if (name) {
    el.textContent = "Welcome, " + name;
    el.classList.add("show");
  }
}
function buyNow(id) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  state.cart = [{ id: p.id, qty: 1 }];
  saveCart();
  document.getElementById("checkout").scrollIntoView({ behavior: "smooth" });
  showToast("Item added — review your order below.");
}
function confirmOrder() {
  if (!state.cart.length) {
    showToast("Your bag is empty. Add a product first.");
    return;
  }

  const n = state.cart.reduce((s, x) => s + x.qty, 0);
  const total = document.getElementById("billTotal").textContent;
  document.getElementById("orderSummary").textContent =
    `${n} item${n === 1 ? "" : "s"} confirmed. Total: ${total}. Payment is not processed in this demo.`;
  document.getElementById("orderNumber").textContent =
    "TF-" + Math.floor(100000 + Math.random() * 900000);

  // Finalize the demo order and empty the bag immediately.
  state.cart = [];
  saveCart();
  showToast("Order confirmed — your bag is now empty.");

  openModal("orderModal");
}
document.addEventListener("DOMContentLoaded", () => {
  const stored = sessionStorage.getItem("thriftFirstName");
  if (stored) updateWelcomeUI(stored);
  document
    .querySelectorAll("[data-close-modal]")
    .forEach((x) =>
      x.addEventListener("click", () => closeModal(x.closest(".modal"))),
    );
  document
    .getElementById("welcomeContinue")
    ?.addEventListener("click", () => closeModal("welcomeModal"));
  document
    .getElementById("confirmOrder")
    ?.addEventListener("click", confirmOrder);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape")
      document.querySelectorAll(".modal.open").forEach(closeModal);
  });
  document.getElementById("welcomeForm")?.addEventListener("submit", () =>
    setTimeout(() => {
      const n = document.getElementById("firstName").value.trim();
      if (n) {
        updateWelcomeUI(n);
        document.getElementById("welcomeModalName").textContent = n;
        openModal("welcomeModal");
      }
    }, 50),
  );
});


