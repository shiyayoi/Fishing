// ==UserScript==
// @name         Goofish (Xianyu) -> Xianyu Tracker Grabber
// @namespace    https://github.com/
// @version      1.0
// @description  Left-edge peek button on goofish.com/bought to grab orders and send/copy to Xianyu Tracker (Honya Edition)
// @match        https://www.goofish.com/bought*
// @match        https://goofish.com/bought*
// @match        https://www.goofish.com/order*
// @grant        GM_setClipboard
// ==/UserScript==

(function () {
  "use strict";

  // Optional: set your deployed GitHub Pages URL here so 1 tap opens the tracker directly
  // e.g. const TRACKER_URL = "https://YOUR_USERNAME.github.io/xianyu-tracker/";
  const TRACKER_URL = "";

  function todayStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function extractOrders() {
    const results = [];
    const seen = new Set();

    // Find order cards on goofish.com/bought by locating price nodes (¥123.00) and walking up to the card container
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const priceNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      const t = (node.nodeValue || "").trim();
      if (/^[¥￥]\s*\d+(\.\d{1,2})?$/.test(t)) {
        priceNodes.push({ el: node.parentElement, price: parseFloat(t.replace(/[¥￥\s]/g, "")) });
      }
    }

    for (const p of priceNodes) {
      let card = p.el;
      for (let i = 0; i < 8 && card && card.parentElement; i++) {
        const img = card.querySelector("img");
        const txt = (card.innerText || "").trim();
        if (img && txt.length > 15 && txt.length < 800 && /(交易成功|等待买家收货|待发货|待付款|交易关闭|物流记录|联系卖家)/.test(txt)) {
          break;
        }
        card = card.parentElement;
      }
      if (!card) continue;

      const fullText = (card.innerText || "").replace(/\r/g, "");
      const lines = fullText.split("\n").map((s) => s.trim()).filter(Boolean);

      // Find best product image (skip tiny avatars)
      let image = "";
      const imgs = Array.from(card.querySelectorAll("img"));
      for (const im of imgs) {
        const w = im.naturalWidth || im.width || 0;
        const src = im.src || im.getAttribute("data-src") || "";
        if (src && !src.includes("avatar") && w >= 48) { image = src; break; }
      }
      if (!image && imgs[0]) image = imgs[0].src || "";

      // Detect status
      const statusLine = lines.find((l) => /(等待买家收货|待发货|交易成功|交易关闭|待付款|退款中)/.test(l)) || "";
      const isClosed = /交易关闭/.test(statusLine);
      if (isClosed) continue; // skip refunded/closed orders

      // Pick item title: longest line that isn't a button label, status, or price
      const ignoreRe = /^(更多|联系卖家|再次购买|确认收货|去评价|物流记录|查看退款|等待买家收货|待发货|交易成功|交易关闭|待付款|[¥￥]\d+(\.\d+)?)$/;
      const candidates = lines.filter((l) => !ignoreRe.test(l) && l.length >= 4 && !/^\d+(\.\d+)?$/.test(l));
      // Skip seller name (usually first short line) if there are multiple candidates
      const title = candidates.length > 1 ? candidates.slice(1).sort((a, b) => b.length - a.length)[0] : (candidates[0] || "Xianyu Order");

      // Check if tracking number is visible in text
      const trackMatch = fullText.match(/\b(SF|YT|ZTO|STO|YD|JD|EMS|JT|DPK)\d{9,16}\b/i) || fullText.match(/\b\d{12,18}\b/);
      const trackingNo = trackMatch ? trackMatch[0] : "";

      // Check date if visible
      const dateMatch = fullText.match(/20\d{2}-\d{2}-\d{2}/);
      const purchaseDate = dateMatch ? dateMatch[0] : todayStr();

      // Shipped if status is 等待买家收货 or 交易成功 or has tracking
      const shipped = /(等待买家收货|交易成功)/.test(statusLine) || Boolean(trackingNo);
      const key = `${title}|${p.price}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        name: title.slice(0, 90),
        image,
        price: Math.round(p.price * 100) / 100,
        trackingNo,
        purchaseDate,
        shippedDate: shipped ? purchaseDate : "",
        declared: /交易成功/.test(statusLine),
        pTab: "Xianyu",
        status: statusLine
      });
    }

    return results;
  }

  function encodePayload(items) {
    const json = JSON.stringify(items);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  // Left-edge peek floating button (matching Honya Firefox helper UX)
  const btn = document.createElement("button");
  btn.textContent = "Grab Xianyu";
  Object.assign(btn.style, {
    position: "fixed",
    left: "-78px",
    top: "44%",
    zIndex: "999999",
    padding: "10px 14px 10px 18px",
    borderRadius: "0 99px 99px 0",
    border: "0",
    background: "#38A39F",
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: "13px",
    fontFamily: "system-ui, -apple-system, sans-serif",
    boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
    cursor: "pointer",
    transition: "left 0.2s ease"
  });
  document.body.appendChild(btn);

  let expanded = false;
  let hideTimer = null;

  function toast(msg) {
    const el = document.createElement("div");
    el.textContent = msg;
    Object.assign(el.style, {
      position: "fixed", left: "50%", bottom: "24px", transform: "translateX(-50%)",
      zIndex: "999999", background: "#162423", color: "#fff", padding: "10px 16px",
      borderRadius: "99px", fontSize: "13px", fontWeight: "700", maxWidth: "88vw",
      textAlign: "center", boxShadow: "0 8px 22px rgba(0,0,0,0.32)"
    });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  btn.addEventListener("click", () => {
    if (!expanded) {
      expanded = true;
      btn.style.left = "0px";
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { expanded = false; btn.style.left = "-78px"; }, 5000);
      return;
    }

    const items = extractOrders();
    if (!items.length) {
      toast("No active orders found yet — scroll down a bit and tap Grab Xianyu again.");
      return;
    }

    const json = JSON.stringify(items, null, 2);
    if (typeof GM_setClipboard === "function") {
      GM_setClipboard(json, "text");
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(json).catch(() => {});
    }

    if (TRACKER_URL) {
      const url = TRACKER_URL.replace(/#.*$/, "") + "#import=" + encodePayload(items);
      window.open(url, "_blank");
    } else {
      toast(`Grabbed ${items.length} Xianyu order(s) & copied JSON! Open Xianyu Tracker → Import Xianyu.`);
    }
  });
})();
