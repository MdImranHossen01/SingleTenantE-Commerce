(() => {
  const ORDER_STATUSES = [
    "Order Placed",
    "Confirmed",
    "Paid",
    "Ready for Delivery",
    "Released for Delivery",
    "Delivered",
    "Cancelled",
  ];

  let storeConfig = { storeUrl: "" };
  let lastPhone = "";
  let activeData = null;

  function extractPhoneFromText(text) {
    if (!text) return "";
    const match = String(text).match(
      /(?:\+?880[\s\-]?1[3-9]\d{2}[\s\-]?\d{6}|01[3-9]\d{2}[\s\-]?\d{6}|\+\d{1,3}[\s\-]?\d{3,5}[\s\-]?\d{4,6})/
    );
    return match ? match[0].trim() : "";
  }

  function getActiveChatPhone() {
    const header = document.querySelector("#main header");
    if (header) {
      const titled = header.querySelectorAll("[title]");
      for (const el of titled) {
        const found = extractPhoneFromText(el.getAttribute("title"));
        if (found) return found;
      }
      const direct = extractPhoneFromText(header.innerText || "");
      if (direct) return direct;
    }

    const selectedRow =
      document.querySelector('#pane-side [aria-selected="true"]') ||
      document.querySelector('#pane-side [data-active="true"]');
    if (selectedRow) {
      const found = extractPhoneFromText(selectedRow.innerText || "");
      if (found) return found;
    }
    return "";
  }

  function insertIntoComposer(text) {
    const composer =
      document.querySelector('#main footer [contenteditable="true"][role="textbox"]') ||
      document.querySelector('#main footer [contenteditable="true"]') ||
      document.querySelector('footer [contenteditable="true"]');

    if (!composer) {
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast("Copied to clipboard — paste in chat (Ctrl+V)");
      return;
    }

    composer.focus();
    const dt = new DataTransfer();
    dt.setData("text/plain", text);
    composer.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })
    );
  }

  function showToast(msg, isError = false) {
    document.getElementById("st-wa-toast")?.remove();
    const el = document.createElement("div");
    el.id = "st-wa-toast";
    el.textContent = msg;
    Object.assign(el.style, {
      position: "fixed",
      bottom: "20px",
      left: "20px",
      zIndex: "999999",
      background: isError ? "#dc2626" : "#059669",
      color: "#fff",
      padding: "10px 14px",
      borderRadius: "10px",
      fontSize: "12px",
      fontWeight: "600",
      fontFamily: "system-ui, -apple-system, sans-serif",
      boxShadow: "0 10px 25px rgba(0,0,0,0.3)",
    });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function ensureBar() {
    let bar = document.getElementById("st-wa-order-bar");
    if (bar) return bar;

    bar = document.createElement("div");
    bar.id = "st-wa-order-bar";
    Object.assign(bar.style, {
      position: "fixed",
      top: "66px",
      right: "18px",
      zIndex: "99998",
      background: "#111b21",
      color: "#e9edef",
      border: "1px solid #2a3942",
      borderRadius: "12px",
      padding: "7px 11px",
      display: "flex",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "6px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "12px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
      maxWidth: "620px",
    });

    bar.innerHTML = `
      <span style="font-weight:700;color:#38bdf8;white-space:nowrap;">🛒 Orders</span>
      <span id="st-wa-summary" style="color:#aebac1;white-space:nowrap;">Select customer chat</span>
      <span id="st-wa-risk-badge" style="display:none;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;"></span>
      <select id="st-wa-status-select" style="display:none;background:#202c33;color:#e9edef;border:1px solid #3b4a54;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:600;cursor:pointer;">
        ${ORDER_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join("")}
      </select>
      <button id="st-wa-confirm-btn" style="display:none;background:#16a34a;color:#fff;border:none;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">
        ✓ Confirm
      </button>
      <button id="st-wa-tracking-btn" style="display:none;background:#2563eb;color:#fff;border:none;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">
        🚚 Send Tracking
      </button>
      <button id="st-wa-details-btn" style="display:none;background:#202c33;color:#e9edef;border:1px solid #3b4a54;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;">
        Details
      </button>
    `;

    document.body.appendChild(bar);

    const statusSelect = bar.querySelector("#st-wa-status-select");
    statusSelect.addEventListener("change", async (e) => {
      if (!activeData?.latestOrder?._id) return;
      await updateOrderStatus(activeData.latestOrder._id, e.target.value);
    });

    bar.querySelector("#st-wa-confirm-btn").addEventListener("click", async () => {
      if (!activeData?.latestOrder?._id) return;
      await updateOrderStatus(activeData.latestOrder._id, "Confirmed");
    });

    bar.querySelector("#st-wa-tracking-btn").addEventListener("click", () => {
      const order = activeData?.latestOrder;
      if (!order) return;
      const storeUrl = (storeConfig.storeUrl || "").replace(/\/+$/, "");
      const orderRef = order.shortId || String(order._id).slice(-6).toUpperCase();
      const courier = order.shippingDetails?.courierName || "";
      const tracking = order.shippingDetails?.trackingCode || order.shippingDetails?.consignmentId || "";
      const trackLink = storeUrl ? `${storeUrl}/track-order` : "";

      const lines = [
        `আসসালামু আলাইকুম ${order.shippingAddress?.fullName || ""}!`,
        `আপনার অর্ডার #${orderRef} (৳${order.totalAmount}) এর বর্তমান স্ট্যাটাস: *${order.status}*।`,
      ];
      if (courier || tracking) {
        lines.push(`কুরিয়ার: ${courier || "Courier"}${tracking ? ` | Tracking/Consignment: ${tracking}` : ""}`);
      }
      if (trackLink) {
        lines.push(`অর্ডার ট্র্যাক করুন: ${trackLink}`);
      }
      lines.push(`ধন্যবাদ — ${activeData.storeName || "Store"}`);

      insertIntoComposer(lines.join("\n"));
      showToast("✓ Tracking message pasted — press Enter to send!");
    });

    bar.querySelector("#st-wa-details-btn").addEventListener("click", () => {
      toggleOrderDetailsDrawer();
    });

    return bar;
  }

  async function updateOrderStatus(orderId, newStatus) {
    const res = await chrome.runtime.sendMessage({
      type: "UPDATE_ORDER_STATUS",
      orderId,
      status: newStatus,
    });
    if (res?.ok && res.data?.ok) {
      if (activeData?.latestOrder) {
        activeData.latestOrder.status = newStatus;
      }
      renderBarState();
      showToast(
        res.data.purchaseCapiSent
          ? `✓ Order Confirmed & FB Purchase Sent!`
          : `✓ Order status updated to ${newStatus}`
      );
    } else {
      showToast(res?.data?.message || "Failed to update order", true);
    }
  }

  function renderBarState() {
    const bar = ensureBar();
    const summaryEl = bar.querySelector("#st-wa-summary");
    const riskBadge = bar.querySelector("#st-wa-risk-badge");
    const statusSelect = bar.querySelector("#st-wa-status-select");
    const confirmBtn = bar.querySelector("#st-wa-confirm-btn");
    const trackingBtn = bar.querySelector("#st-wa-tracking-btn");
    const detailsBtn = bar.querySelector("#st-wa-details-btn");

    if (!activeData || !activeData.matched || !activeData.latestOrder) {
      summaryEl.textContent = lastPhone ? "No orders found" : "Select customer chat";
      riskBadge.style.display = "none";
      statusSelect.style.display = "none";
      confirmBtn.style.display = "none";
      trackingBtn.style.display = "none";
      detailsBtn.style.display = "none";
      return;
    }

    const order = activeData.latestOrder;
    const stats = activeData.stats;
    const orderRef = order.shortId || String(order._id).slice(-6).toUpperCase();

    summaryEl.textContent = `#${orderRef} • ৳${order.totalAmount}`;
    statusSelect.value = order.status;
    statusSelect.style.display = "inline-block";
    trackingBtn.style.display = "inline-block";
    detailsBtn.style.display = "inline-block";
    confirmBtn.style.display = order.status === "Order Placed" ? "inline-block" : "none";

    if (stats) {
      riskBadge.style.display = "inline-block";
      if (stats.cancelledCount > 0) {
        riskBadge.style.background = "#991b1b";
        riskBadge.style.color = "#fecaca";
        riskBadge.textContent = `⚠️ ${stats.totalOrders} Orders (${stats.cancelledCount} Cancelled)`;
      } else {
        riskBadge.style.background = "#065f46";
        riskBadge.style.color = "#a7f3d0";
        riskBadge.textContent = `✓ ${stats.totalOrders} Orders (${stats.deliveredCount} Delivered)`;
      }
    }
  }

  function toggleOrderDetailsDrawer() {
    const existing = document.getElementById("st-wa-details-drawer");
    if (existing) {
      existing.remove();
      return;
    }
    if (!activeData?.latestOrder) return;

    const order = activeData.latestOrder;
    const stats = activeData.stats;
    const itemsHtml = (order.items || [])
      .map(
        (it) =>
          `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid #1e293b;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.quantity}× ${it.name}</span>
            <span style="color:#4ade80;white-space:nowrap;">৳${it.price * it.quantity}</span>
          </div>`
      )
      .join("");

    const drawer = document.createElement("div");
    drawer.id = "st-wa-details-drawer";
    Object.assign(drawer.style, {
      position: "fixed",
      top: "112px",
      right: "18px",
      zIndex: "99998",
      width: "320px",
      maxHeight: "380px",
      overflowY: "auto",
      background: "#111b21",
      color: "#e9edef",
      border: "1px solid #2a3942",
      borderRadius: "12px",
      padding: "12px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "12px",
      boxShadow: "0 12px 32px rgba(0,0,0,0.45)",
    });

    drawer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid #2a3942;padding-bottom:6px;">
        <strong style="color:#38bdf8;">Order #${order.shortId || String(order._id).slice(-6).toUpperCase()}</strong>
        <button id="st-close-drawer" style="background:transparent;border:none;color:#8696a0;cursor:pointer;font-size:14px;">✕</button>
      </div>
      <div style="font-size:11px;color:#cbd5e1;margin-bottom:8px;line-height:1.5;">
        <div><strong>Customer:</strong> ${order.shippingAddress?.fullName || "N/A"}</div>
        <div><strong>Address:</strong> ${order.shippingAddress?.street || ""}, ${order.shippingAddress?.city || ""}</div>
        <div><strong>Courier:</strong> ${order.shippingDetails?.courierName || "Not booked"}${order.shippingDetails?.trackingCode ? ` (${order.shippingDetails.trackingCode})` : ""}</div>
        ${stats ? `<div><strong>History:</strong> ${stats.totalOrders} orders • Total Spent: ৳${stats.totalSpent}</div>` : ""}
      </div>
      <div style="background:#0f172a;border-radius:8px;padding:8px;font-size:11px;">
        <div style="font-weight:700;margin-bottom:4px;color:#94a3b8;">Items (Total: ৳${order.totalAmount})</div>
        ${itemsHtml || "<div>No items</div>"}
      </div>
    `;

    document.body.appendChild(drawer);
    drawer.querySelector("#st-close-drawer")?.addEventListener("click", () => drawer.remove());
  }

  async function refreshActiveCustomer() {
    ensureBar();
    const phone = getActiveChatPhone();
    if (!phone) {
      if (lastPhone) {
        lastPhone = "";
        activeData = null;
        document.getElementById("st-wa-details-drawer")?.remove();
        renderBarState();
      }
      return;
    }

    if (phone === lastPhone) return;
    lastPhone = phone;
    document.getElementById("st-wa-details-drawer")?.remove();

    const bar = ensureBar();
    bar.querySelector("#st-wa-summary").textContent = `Checking ${phone}...`;

    const res = await chrome.runtime.sendMessage({
      type: "FETCH_CUSTOMER_ORDERS",
      phone,
    });

    if (res?.ok && res.data?.ok) {
      activeData = res.data;
      renderBarState();
    } else if (res?.status === 401) {
      activeData = null;
      renderBarState();
      bar.querySelector("#st-wa-summary").textContent = "Login as Store Admin";
    } else {
      activeData = null;
      renderBarState();
    }
  }

  async function init() {
    const res = await chrome.runtime.sendMessage({ type: "GET_STORE_CONFIG" });
    if (res?.ok && res.config) {
      storeConfig = res.config;
    }
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.storeConfig?.newValue) {
        storeConfig = changes.storeConfig.newValue;
      }
    });
    ensureBar();
    setInterval(refreshActiveCustomer, 2500);

    // Auto-mark order as contacted (max 1 call per order per day) when admin sends a WhatsApp message
    const markedContactedToday = new Set();
    async function markActiveOrderContacted() {
      const orderId = activeData?.latestOrder?._id;
      if (!orderId) return;
      const key = `${new Date().toISOString().slice(0, 10)}:${orderId}`;
      if (markedContactedToday.has(key)) return;
      markedContactedToday.add(key);
      const res = await chrome.runtime.sendMessage({
        type: "UPDATE_ORDER_STATUS",
        orderId,
        markContacted: true,
      });
      if (res?.ok && res.data?.ok) {
        showToast("✓ Marked customer contacted today");
      }
    }

    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          const target = e.target;
          if (target && target.closest?.("#main footer") && (target.textContent || "").trim().length > 0) {
            markActiveOrderContacted();
          }
        }
      },
      true
    );

    document.addEventListener(
      "click",
      (e) => {
        const target = e.target;
        if (
          target &&
          target.closest?.('#main footer button[aria-label*="Send"], #main footer [data-icon="send"], #main footer [data-icon="wds-ic-send-filled"]')
        ) {
          markActiveOrderContacted();
        }
      },
      true
    );
  }

  const boot = setInterval(() => {
    if (document.querySelector("#pane-side") || document.querySelector("#app")) {
      clearInterval(boot);
      init();
    }
  }, 1500);
})();
