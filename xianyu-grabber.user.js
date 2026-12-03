// ==UserScript==
// @name         Xianyu Tracker Grabber (Left Edge Peek)
// @namespace    https://github.com/shiyayoi/Fishing
// @version      1.2
// @description  Grab all visible Xianyu orders in the purchase list and send them to Xianyu Tracker APK
// @match        *://*.goofish.com/*
// @match        *://goofish.com/*
// @match        *://*.taobao.com/*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  if (document.getElementById('xy-honya-peek-btn')) return;

  let expanded = false;
  let timer = null;

  const btn = document.createElement('button');
  btn.id = 'xy-honya-peek-btn';
  btn.type = 'button';
  btn.textContent = '🐟';
  Object.assign(btn.style, {
    position: 'fixed',
    left: '0px',
    top: '42%',
    zIndex: '2147483647',
    background: '#38A39F',
    color: '#FFFFFF',
    border: '2px solid rgba(255,255,255,0.85)',
    borderLeft: '0',
    borderRadius: '0 999px 999px 0',
    padding: '16px 20px 16px 14px',
    fontSize: '22px',
    lineHeight: '1',
    fontWeight: '800',
    fontFamily: 'system-ui, sans-serif',
    boxShadow: '0 6px 20px rgba(0,0,0,0.32)',
    transform: 'translateX(-8px)',
    transition: 'transform 0.2s ease, padding 0.2s ease, font-size 0.2s ease',
    cursor: 'pointer'
  });

  function collapse() {
    expanded = false;
    btn.textContent = '🐟';
    btn.style.fontSize = '22px';
    btn.style.transform = 'translateX(-8px)';
    btn.style.padding = '16px 20px 16px 14px';
  }

  function grabAndSend() {
    const items = [];
    const seen = new Set();
    const skipLine = /^(¥|￥|\d+(\.\d+)?$|联系卖家|查看物流|确认收货|申请售后|删除订单|评价|再买一单|实付款|合计|交易成功|已发货|待发货|待收货|待付款|订单号)/;

    // Find every product image in the purchase list and walk up to its individual order row
    const imgs = Array.from(document.querySelectorAll('img')).filter((img) => {
      const r = img.getBoundingClientRect();
      return r.width >= 36 && r.height >= 36 && img.src && !/avatar|icon|logo/i.test(img.src);
    });

    imgs.forEach((img) => {
      let row = img.parentElement;
      for (let depth = 0; depth < 6 && row; depth++) {
        const t = (row.innerText || '').trim();
        const imgCount = row.querySelectorAll('img').length;
        if (/[¥￥]\s*\d+/.test(t) && imgCount <= 4 && t.length <= 700) break;
        row = row.parentElement;
      }
      if (!row) return;
      const txt = (row.innerText || '').trim();
      const priceMatch = txt.match(/(?:实付款|實付款)?\s*[¥￥]\s*(\d+(?:\.\d+)?)/);
      if (!priceMatch) return;

      const lines = txt.split('\n').map((s) => s.trim()).filter((s) => s.length >= 2);
      const candidates = lines.filter((l) => !skipLine.test(l) && l.length >= 3);
      const title = (candidates.sort((a, b) => b.length - a.length)[0] || lines[0] || '').slice(0, 90);
      if (!title) return;

      const key = title + '|' + priceMatch[1] + '|' + img.src;
      if (seen.has(key)) return;
      seen.add(key);

      const link = row.querySelector('a[href]');
      let status = 'Ordered';
      if (/交易成功|已完成|已签收|已簽收/i.test(txt)) status = 'In Warehouse';
      else if (/已发货|待收货|已發貨|待收貨|运输中|運輸中/i.test(txt)) status = 'Shipped';

      items.push({
        title,
        price: Number(priceMatch[1]) || 0,
        seller: 'Xianyu',
        status,
        cover: img.src,
        url: link ? link.href : location.href
      });
    });

    if (!items.length) {
      const fallbackTitle = (document.title || 'Xianyu Order').replace(/\s*[-|].*$/, '').trim();
      const priceMatch = (document.body.innerText || '').match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
      items.push({
        title: fallbackTitle,
        price: priceMatch ? Number(priceMatch[1]) : 0,
        seller: 'Xianyu',
        status: 'Ordered',
        url: location.href
      });
    }

    const json = JSON.stringify({ items: items.slice(0, 80) });
    const b64 = btoa(unescape(encodeURIComponent(json)));
    window.location.href = 'xianyutracker://import?data=' + encodeURIComponent(b64);
  }

  btn.addEventListener('click', () => {
    if (!expanded) {
      expanded = true;
      btn.textContent = '🐟 Grab All';
      btn.style.fontSize = '16px';
      btn.style.transform = 'translateX(0px)';
      btn.style.padding = '16px 22px 16px 16px';
      clearTimeout(timer);
      timer = setTimeout(collapse, 5000);
    } else {
      clearTimeout(timer);
      grabAndSend();
      collapse();
    }
  });

  document.body.appendChild(btn);
})();
