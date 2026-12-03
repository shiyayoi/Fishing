// ==UserScript==
// @name         Xianyu Tracker Grabber (Left Edge Peek)
// @namespace    https://github.com/shiyayoi/Fishing
// @version      1.1
// @description  Bigger collapsible left-edge button on Xianyu to grab order data and send it back to Xianyu Tracker APK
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
    const cards = document.querySelectorAll('[class*="order"], [class*="item"], [class*="card"], li');
    cards.forEach((el) => {
      const txt = (el.innerText || '').trim();
      if (txt.length < 4 || txt.length > 400) return;
      const priceMatch = txt.match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
      if (!priceMatch) return;
      const lines = txt.split('\n').map((s) => s.trim()).filter(Boolean);
      const title = lines.find((l) => !/^[¥￥]/.test(l) && l.length > 3) || lines[0];
      const img = el.querySelector('img');
      const link = el.querySelector('a');
      if (title && !items.some((x) => x.title === title)) {
        items.push({
          title: title.slice(0, 80),
          price: Number(priceMatch[1]) || 0,
          seller: 'Xianyu',
          status: /已发货|待收货|已發貨|待收貨|Shipped/i.test(txt) ? 'Shipped' : 'Ordered',
          cover: img ? img.src : '',
          url: link ? link.href : location.href
        });
      }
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

    const json = JSON.stringify({ items: items.slice(0, 20) });
    const b64 = btoa(unescape(encodeURIComponent(json)));
    window.location.href = 'xianyutracker://import?data=' + encodeURIComponent(b64);
  }

  btn.addEventListener('click', () => {
    if (!expanded) {
      expanded = true;
      btn.textContent = '🐟 Grab Orders';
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
