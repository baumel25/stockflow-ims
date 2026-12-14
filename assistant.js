/* StockFlow built-in customer-care assistant (runs fully in the browser, uses live store data) */

const ASSISTANT_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'yours', 'have', 'has', 'had', 'what', 'which',
  'price', 'prices', 'cost', 'much', 'many', 'stock', 'stocks', 'available', 'availability',
  'buy', 'buying', 'order', 'orders', 'product', 'products', 'item', 'items', 'about', 'need',
  'needs', 'want', 'wants', 'looking', 'show', 'list', 'please', 'can', 'could', 'does', 'did',
  'is', 'are', 'was', 'were', 'of', 'in', 'on', 'a', 'an', 'to', 'my', 'me', 'i', 'it', 'its',
  'this', 'that', 'these', 'those', 'there', 'any', 'some', 'from', 'get', 'tell', 'info',
  'information', 'more', 'cheapest', 'cheap', 'cheaper', 'expensive', 'most', 'under', 'below',
  'over', 'above', 'less', 'than', 'maximum', 'minimum', 'budget', 'dollars', 'dollar', 'usd',
  'eur', 'gbp', 'us', 'we', 'our', 'sell', 'selling', 'carry', 'carrying', 'carried', 'find',
  'search', 'searching', 'would', 'like', 'hi', 'hello', 'hey', 'thanks', 'thank', 'yes', 'no',
  'ok', 'okay', 'still', 'currently', 'right', 'now', 'help', 'assistance', 'assist', 'support'
]);

const assistantState = { greetedFor: null, lastItems: [], typing: null };

function assistantNormalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function assistantShopName() {
  const settings = typeof getSettings === 'function' ? getSettings() : {};
  return settings.shopName || 'T²J² TECHNOLOGIES';
}

function assistantPhone() {
  const el = document.querySelector('.settings-footer span');
  const value = el ? el.textContent.trim() : '';
  return value || '651947627';
}

function assistantPrice(value) {
  return typeof money === 'function' ? money(value) : `$${Number(value || 0).toFixed(2)}`;
}

function assistantCategories() {
  return [...new Set(items.map(item => item.category).filter(Boolean))];
}

function assistantStatusText(item) {
  if (item.stock === 0) return 'out of stock right now';
  if (item.stock <= 10) return `low stock — only ${item.stock} left`;
  return `in stock — ${item.stock} units available`;
}

function assistantItemLine(item) {
  return `• ${item.name} — ${assistantPrice(item.price)} (${assistantStatusText(item)})`;
}

function assistantMatchItems(rawText) {
  const norm = assistantNormalize(rawText);
  if (!norm) return [];
  const queryWords = norm.split(' ');
  const matched = [];
  items.forEach(item => {
    const name = assistantNormalize(item.name);
    const sku = assistantNormalize(item.sku);
    let score = 0;
    if (name && norm.includes(name)) score += 12;
    if (sku && norm.includes(sku)) score += 12;
    const nameWords = name.split(' ').filter(word => word.length >= 3 && !ASSISTANT_STOPWORDS.has(word));
    const hits = nameWords.filter(word => queryWords.includes(word));
    score += hits.length * 4;
    if (nameWords.length && hits.length === nameWords.length) score += 2;
    if (score > 0) matched.push({ item, score });
  });
  matched.sort((a, b) => b.score - a.score);
  return matched.map(entry => entry.item);
}

function assistantFindCategories(rawText) {
  const norm = assistantNormalize(rawText);
  const words = norm.split(' ');
  return assistantCategories().filter(category => {
    const normalized = assistantNormalize(category);
    if (!normalized) return false;
    if (norm.includes(normalized)) return true;
    return normalized.split(' ').some(word => word.length >= 4 && words.includes(word));
  });
}

function assistantParseFilters(rawText) {
  const text = String(rawText || '').toLowerCase();
  const filters = { min: null, max: null, sort: null };
  let match = text.match(/between\s*[$€£]?\s*(\d+(?:\.\d+)?)\s*(?:and|to|-)\s*[$€£]?\s*(\d+(?:\.\d+)?)/);
  if (match) {
    filters.min = Number(match[1]);
    filters.max = Number(match[2]);
  }
  if (filters.max == null) {
    match = text.match(/(?:under|below|less than|cheaper than|up to|max(?:imum)?(?: of)?|within|budget(?: of| is|:)?)\s*[$€£]?\s*(\d+(?:\.\d+)?)/);
    if (match) filters.max = Number(match[1]);
  }
  if (filters.min == null) {
    match = text.match(/(?:over|above|more than|at least|min(?:imum)?(?: of)?|starting at)\s*[$€£]?\s*(\d+(?:\.\d+)?)/);
    if (match) filters.min = Number(match[1]);
  }
  if (/(cheapest|lowest price|least expensive|affordable|economical)/.test(text)) filters.sort = 'asc';
  else if (/(most expensive|highest price|priciest|premium)/.test(text)) filters.sort = 'desc';
  return filters;
}

function assistantReply(rawText) {
  const original = String(rawText || '').trim();
  const text = original.toLowerCase();
  const norm = assistantNormalize(original);
  const userName = String((typeof currentUser !== 'undefined' && currentUser?.name) || '').trim().split(/\s+/)[0] || 'there';
  const shop = assistantShopName();
  const phone = assistantPhone();
  const categories = assistantCategories();
  const categoryChips = categories.slice(0, 4).map(category => ({ label: category, send: `Show ${category}` }));

  if (!original) {
    return { text: 'Please type a question so I can help.', chips: [{ label: 'Browse products', send: 'Browse products' }] };
  }

  if (/^(thanks|thank you|thx|cheers|great|awesome|perfect|nice|cool)\b/.test(norm)) {
    return {
      text: `You're welcome, ${userName}! Let me know if there's anything else I can help you with.`,
      chips: [{ label: 'Browse products', send: 'Browse products' }, { label: 'Talk to a human', send: 'Talk to a human' }]
    };
  }

  if (/^(bye|goodbye|see you|see ya|later)\b/.test(norm)) {
    return { text: `Goodbye, ${userName}! Thanks for visiting ${shop}. I'm here whenever you need help.` };
  }

  if (/^(hi|hello|hey|hiya|yo|good morning|good afternoon|good evening)\b/.test(norm) && norm.split(' ').length <= 5) {
    return {
      text: `Hi ${userName}! 👋 I'm the StockFlow customer-care assistant for ${shop}.\n\nI can check product prices and stock, find items by category or budget, review your orders, explain ordering and delivery, or pass a message to the administrator. What can I do for you?`,
      chips: [{ label: 'Browse products', send: 'Browse products' }, { label: 'Cheapest items', send: 'Cheapest items' }, { label: 'My orders', send: 'My orders' }, { label: 'Talk to a human', send: 'Talk to a human' }]
    };
  }

  const humanIntent = /(talk|speak|chat)\s+(to|with)\s+(a\s+|the\s+|an\s+)?(human|person|agent|someone|representative|admin|administrator|manager|support)/.test(text)
    || /(real person|live agent|customer (service|support|care)|human (being|agent|support)|complain|complaint|escalate|message (the )?admin|contact (the )?(admin|administrator|store|seller)|speak to (the )?admin|call (the )?admin)/.test(text)
    || /\b(phone number|contact number|your number|contact details)\b/.test(text);
  if (humanIntent) {
    return {
      text: `I can connect you with the ${shop} team. Call them on ${phone}, or send a message to the administrator right now — it goes straight to their inbox and they'll get back to you.`,
      actions: [{ label: 'Message administrator', type: 'message-admin' }]
    };
  }

  if (/^(help|menu|options)$/.test(norm) || /what can (you|u) (do|help)|how can (you|u) help|what do you (offer|do)/.test(text)) {
    return {
      text: `Here's what I can help you with:\n• Product prices, stock and availability\n• Finding items by category or budget\n• Your order history\n• How to purchase, payment, delivery and returns\n• Sending a message to the administrator`,
      chips: [{ label: 'Browse products', send: 'Browse products' }, { label: 'My orders', send: 'My orders' }, { label: 'Talk to a human', send: 'Talk to a human' }]
    };
  }

  if (/(my|recent|previous|past|last|latest)\s+(orders?|purchases?)|order history|purchase history|what did i (buy|order|purchase)|(track|where('s| is)?)\s*(my|the)?\s*orders?|my order status|^(orders|purchases)$/.test(text)) {
    const purchaseList = JSON.parse(localStorage.getItem('stockflow-purchases') || '[]');
    const myPurchases = purchaseList.filter(purchase => String(purchase.client || '').toLowerCase() === String(currentUser?.name || '').toLowerCase());
    if (!myPurchases.length) {
      return {
        text: `You don't have any orders yet, ${userName}. Open the Client shop to browse products — anything you purchase will show up here.`,
        actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }],
        chips: [{ label: 'Browse products', send: 'Browse products' }]
      };
    }
    const lines = myPurchases.slice(0, 5).map(purchase => `• ${purchase.quantity} × ${purchase.item} — ${assistantPrice(purchase.total)}\n   ${purchase.date}`);
    const total = myPurchases.reduce((sum, purchase) => sum + Number(purchase.total || 0), 0);
    return {
      text: `Here are your most recent orders, ${userName}:\n${lines.join('\n')}\n\nTotal spent: ${assistantPrice(total)} across ${myPurchases.length} order${myPurchases.length === 1 ? '' : 's'}.\nThe store team will contact you to arrange payment and delivery.`,
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }, { label: 'Message administrator', type: 'message-admin' }]
    };
  }

  if (/(how (do|can|to) (i |we )?(buy|order|purchase|pay)|how (does )?(buying|ordering|payment) work|checkout|payment|how.*\bpay\b|place (an|my) order|make a purchase|buy something)/.test(text)) {
    const focus = assistantMatchItems(original)[0];
    if (focus) assistantState.lastItems = [focus];
    return {
      text: `${focus ? `To buy the ${focus.name} (${assistantPrice(focus.price)}):` : 'Ordering from the Client shop is easy:'}\n1. Open the Client shop from the side menu.\n2. Choose the product and enter the quantity.\n3. Click Purchase — stock updates immediately and your order is saved to your account.\n\nPayment and delivery or pickup are arranged with the store team after you order.`,
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }, { label: 'Message administrator', type: 'message-admin' }]
    };
  }

  if (/\b(delivery|deliver|delivered|shipping|ship|pickup|pick up|collect|collection)\b/.test(text)) {
    return {
      text: `Delivery, pickup and timing are arranged by the ${shop} team once you place an order — they'll confirm the details with you after you purchase.\n\nFor a specific delivery question, message the administrator or call ${phone}.`,
      actions: [{ label: 'Message administrator', type: 'message-admin' }]
    };
  }

  if (/\b(returns?|refunds?|warranty|damaged|broken|faulty|defective|exchange|replace|replacement)\b/.test(text)) {
    const isProblem = /\b(damaged|broken|faulty|defective|wrong|problem|issue)\b/.test(text);
    return {
      text: `${isProblem ? "I'm sorry to hear that. " : ''}For returns, refunds, exchanges or warranty questions, please send the administrator a message with your order details (item and date) so the ${shop} team can arrange a replacement or refund.`,
      actions: [{ label: 'Message administrator', type: 'message-admin' }]
    };
  }

  if (/\b(shop name|store name|about (the )?(shop|store)|opening hours|opening times|location|address|where are you|where is your (shop|store)|where (is|are) (the|your) (shop|store))\b/.test(text)) {
    return {
      text: `You're shopping with ${shop}. For location, opening hours or directions, please message the administrator or call ${phone}.`,
      actions: [{ label: 'Message administrator', type: 'message-admin' }]
    };
  }

  if (/^(buy|order|purchase)( it| this| that| one)?$/.test(norm) && assistantState.lastItems.length) {
    const item = assistantState.lastItems[0];
    return {
      text: `To buy the ${item.name} (${assistantPrice(item.price)}), open the Client shop, set the quantity and click Purchase. Stock updates immediately and your order is saved to your account.`,
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }]
    };
  }

  const matchedItems = assistantMatchItems(original);
  if (matchedItems.length === 1) {
    const item = matchedItems[0];
    assistantState.lastItems = [item];
    const availability = item.stock === 0
      ? '❌ Out of stock right now'
      : item.stock <= 10
        ? `⚠️ Low stock — only ${item.stock} left`
        : `✅ In stock — ${item.stock} available`;
    let replyText = `${item.name}\nCategory: ${item.category}\nSKU: ${item.sku}\nPrice: ${assistantPrice(item.price)}\nAvailability: ${availability}`;
    const actions = [{ label: 'Open shop', type: 'navigate', section: 'shop' }];
    if (item.stock === 0) {
      replyText += `\n\nThis item is currently unavailable. I can pass a message to the administrator so the team can let you know when it's back.`;
      actions.push({ label: 'Message administrator', type: 'message-admin' });
    } else if (item.stock <= 10) {
      replyText += `\n\nStock is limited — you may want to order soon.`;
    }
    return {
      text: replyText,
      actions,
      chips: item.stock > 0
        ? [{ label: 'How do I buy?', send: 'How do I buy?' }]
        : [{ label: 'Talk to a human', send: 'Talk to a human' }]
    };
  }

  if (matchedItems.length > 1) {
    assistantState.lastItems = matchedItems;
    return {
      text: `I found ${matchedItems.length} matching products:\n${matchedItems.slice(0, 6).map(assistantItemLine).join('\n')}`,
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }],
      chips: categoryChips
    };
  }

  const asksOutOfStock = /\b(out of stock|sold out|unavailable|not available)\b/.test(text);
  const asksLowStock = /\b(low stock|low on stock|running low|almost out|needs? restocking)\b/.test(text);
  if (asksOutOfStock || asksLowStock) {
    const lowItems = items.filter(item => item.stock > 0 && item.stock <= 10);
    const outItems = items.filter(item => item.stock === 0);
    const sections = [];
    if (asksLowStock) sections.push(lowItems.length ? `Low stock:\n${lowItems.map(assistantItemLine).join('\n')}` : 'Nothing is running low on stock right now.');
    if (asksOutOfStock) sections.push(outItems.length ? `Out of stock:\n${outItems.map(assistantItemLine).join('\n')}` : 'Everything is currently in stock.');
    return {
      text: sections.join('\n\n'),
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }],
      chips: [{ label: 'Browse products', send: 'Browse products' }]
    };
  }

  const matchedCategories = assistantFindCategories(original);
  const filters = assistantParseFilters(original);
  const asksInStock = /\b(in stock|available|available now|in-stock)\b/.test(text);
  const asksBrowse = /\b(browse|catalog|catalogue|products?|items?|inventory|shop|list|show|what do you (sell|have|carry))\b/.test(text);
  const productIntent = matchedCategories.length > 0 || filters.min != null || filters.max != null || filters.sort || asksInStock || asksBrowse;

  if (productIntent) {
    let candidates = [...items];
    if (matchedCategories.length) {
      const lowered = matchedCategories.map(category => category.toLowerCase());
      candidates = candidates.filter(item => lowered.includes(String(item.category || '').toLowerCase()));
    }
    if (filters.min != null) candidates = candidates.filter(item => item.price >= filters.min);
    if (filters.max != null) candidates = candidates.filter(item => item.price <= filters.max);
    const beforeStockFilter = candidates.length;
    candidates = candidates.filter(item => item.stock > 0);
    if (filters.sort === 'asc') candidates.sort((a, b) => a.price - b.price);
    else if (filters.sort === 'desc') candidates.sort((a, b) => b.price - a.price);

    if (!candidates.length) {
      return {
        text: `I couldn't find any available products matching that. Try another category or budget — here are the categories we stock: ${categories.join(', ')}.`,
        chips: categoryChips
      };
    }

    assistantState.lastItems = candidates.slice(0, 6);
    let intro = 'Here are some of our products:';
    if (matchedCategories.length) intro = `Here's what we have in ${matchedCategories.join(' & ')}:`;
    else if (filters.max != null && filters.min == null) intro = `Here are our items up to ${assistantPrice(filters.max)}:`;
    else if (filters.min != null && filters.max == null) intro = `Here are our items from ${assistantPrice(filters.min)}:`;
    else if (filters.min != null && filters.max != null) intro = `Here are our items between ${assistantPrice(filters.min)} and ${assistantPrice(filters.max)}:`;
    else if (filters.sort === 'asc') intro = 'Our most affordable items:';
    else if (filters.sort === 'desc') intro = 'Our premium items:';
    else if (asksInStock) intro = `Here's what's in stock right now:`;

    const shown = candidates.slice(0, 6);
    let replyText = `${intro}\n${shown.map(assistantItemLine).join('\n')}`;
    if (candidates.length > shown.length) replyText += `\n…and ${candidates.length - shown.length} more in the Client shop.`;
    if (beforeStockFilter > candidates.length) {
      const hidden = beforeStockFilter - candidates.length;
      replyText += `\n\nNote: ${hidden} matching item${hidden === 1 ? ' is' : 's are'} currently out of stock.`;
    }
    return {
      text: replyText,
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }],
      chips: matchedCategories.length
        ? [{ label: 'Browse all products', send: 'Browse products' }, { label: 'Cheapest items', send: 'Cheapest items' }]
        : categoryChips
    };
  }

  const queryMatch = text.match(/(?:do you (?:have|sell|carry)|is there|looking for|i need|i want(?: to buy)?|price (?:of|for)|cost (?:of|for)|how much (?:is|for)|stock (?:of|for)|availability (?:of|for))\s+(.+)/);
  if (queryMatch) {
    let term = queryMatch[1]
      .replace(/[?!!.]+/g, ' ')
      .replace(/\b(in stock|available|please|right now|now|today)\b/g, ' ')
      .replace(/^(a|an|the)\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (term.length > 60) term = term.slice(0, 60).trim() + '…';
    return {
      text: `I couldn't find "${term}" in our catalog. We currently stock: ${categories.join(', ')}.\n\nTry browsing the Client shop or ask me about a category or budget.`,
      actions: [{ label: 'Open shop', type: 'navigate', section: 'shop' }],
      chips: categoryChips
    };
  }

  return {
    text: `Sorry, I didn't quite catch that. I can help with:\n• Product prices, stock and availability\n• Finding items by category or budget\n• Your order history\n• How to purchase, delivery and returns\n• Contacting the administrator`,
    chips: [{ label: 'Browse products', send: 'Browse products' }, { label: 'My orders', send: 'My orders' }, { label: 'Talk to a human', send: 'Talk to a human' }]
  };
}

/* ---------- Chat UI ---------- */

const ASSISTANT_BOT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a2 2 0 0 1 2 2v1h3a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-1.2l-2.3 2.3a1 1 0 0 1-1.7-.7V18H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h3V4a2 2 0 0 1 2-2ZM9 10a1.25 1.25 0 1 0 0 2.5A1.25 1.25 0 0 0 9 10Zm6 0a1.25 1.25 0 1 0 0 2.5A1.25 1.25 0 0 0 15 10Z"/></svg>';

function appendAssistantMessage(role, text, options = {}) {
  const container = document.getElementById('assistantMessages');
  if (!container) return;
  const row = document.createElement('div');
  row.className = `assistant-msg ${role}`;

  if (role === 'bot') {
    const avatar = document.createElement('span');
    avatar.className = 'assistant-mini-avatar';
    avatar.innerHTML = ASSISTANT_BOT_ICON;
    row.appendChild(avatar);
  }

  const bubble = document.createElement('div');
  bubble.className = 'assistant-bubble';
  bubble.textContent = text;

  if (options.actions && options.actions.length) {
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'assistant-actions';
    options.actions.forEach(action => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'assistant-action';
      button.textContent = action.label;
      button.addEventListener('click', () => runAssistantAction(action));
      actionsWrap.appendChild(button);
    });
    bubble.appendChild(actionsWrap);
  }

  row.appendChild(bubble);
  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
}

function showAssistantTyping() {
  const container = document.getElementById('assistantMessages');
  if (!container) return;
  hideAssistantTyping();
  const row = document.createElement('div');
  row.className = 'assistant-msg bot';
  row.id = 'assistantTypingRow';
  row.innerHTML = `<span class="assistant-mini-avatar">${ASSISTANT_BOT_ICON}</span><div class="assistant-bubble"><span class="assistant-typing"><i></i><i></i><i></i></span></div>`;
  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
}

function hideAssistantTyping() {
  const row = document.getElementById('assistantTypingRow');
  if (row) row.remove();
}

function setAssistantChips(chips) {
  const bar = document.getElementById('assistantQuick');
  if (!bar) return;
  bar.innerHTML = '';
  (chips || []).slice(0, 5).forEach(chip => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'assistant-chip';
    button.textContent = chip.label;
    button.addEventListener('click', () => assistantSend(chip.send || chip.label));
    bar.appendChild(button);
  });
}

function openAssistantAdminMessage() {
  if (typeof openIssueModal !== 'function') return;
  openIssueModal();
  const subject = document.getElementById('issueSubject');
  const message = document.getElementById('issueMessage');
  if (subject && !subject.value) subject.value = 'Customer service request';
  setTimeout(() => (message || subject)?.focus(), 150);
}

function runAssistantAction(action) {
  if (!action) return;
  if (action.type === 'navigate') {
    closeAssistant();
    if (typeof showSection === 'function') showSection(action.section || 'shop');
  } else if (action.type === 'message-admin') {
    openAssistantAdminMessage();
  } else if (action.type === 'send') {
    assistantSend(action.text || action.label);
  }
}

function assistantSend(text) {
  const value = String(text || '').trim();
  if (!value) return;
  const form = document.getElementById('assistantForm');
  const input = document.getElementById('assistantInput');
  const sendButton = form ? form.querySelector('button[type="submit"]') : null;
  if (form && form.classList.contains('busy')) return;

  appendAssistantMessage('user', value);
  setAssistantChips([]);
  if (input) input.value = '';
  if (form) form.classList.add('busy');
  if (input) input.disabled = true;
  if (sendButton) sendButton.disabled = true;
  showAssistantTyping();

  const delay = 420 + Math.min(value.length * 8, 320);
  clearTimeout(assistantState.typing);
  assistantState.typing = setTimeout(() => {
    const reply = assistantReply(value);
    hideAssistantTyping();
    appendAssistantMessage('bot', reply.text, { actions: reply.actions });
    setAssistantChips(reply.chips || []);
    if (form) form.classList.remove('busy');
    if (input) {
      input.disabled = false;
      input.focus();
    }
    if (sendButton) sendButton.disabled = false;
  }, delay);
}

function resetAssistantChat() {
  const container = document.getElementById('assistantMessages');
  if (container) container.innerHTML = '';
  setAssistantChips([]);
  hideAssistantTyping();
  clearTimeout(assistantState.typing);
  assistantState.typing = null;
  assistantState.greetedFor = null;
  assistantState.lastItems = [];
  const form = document.getElementById('assistantForm');
  if (form) {
    form.reset();
    form.classList.remove('busy');
  }
  const input = document.getElementById('assistantInput');
  if (input) {
    input.disabled = false;
    input.value = '';
  }
  const sendButton = form ? form.querySelector('button[type="submit"]') : null;
  if (sendButton) sendButton.disabled = false;
}

function openAssistant() {
  const panel = document.getElementById('assistantPanel');
  const launcher = document.getElementById('assistantLauncher');
  if (!panel) return;
  panel.hidden = false;
  if (launcher) launcher.classList.add('open');

  const userKey = (typeof currentUser !== 'undefined' && currentUser?.name) || '__';
  if (assistantState.greetedFor !== userKey) {
    resetAssistantChat();
    assistantState.greetedFor = userKey;
    const firstName = String(currentUser?.name || '').trim().split(/\s+/)[0] || 'there';
    const shop = assistantShopName();
    appendAssistantMessage('bot', `Hi ${firstName}! 👋 I'm the StockFlow customer-care assistant for ${shop}.\n\nI can help you check product prices and stock, find items by category or budget, review your orders, explain ordering, delivery and returns, or pass a message to the administrator. What can I do for you?`);
    setAssistantChips([
      { label: 'Browse products', send: 'Browse products' },
      { label: 'Cheapest items', send: 'Cheapest items' },
      { label: 'My orders', send: 'My orders' },
      { label: 'Talk to a human', send: 'Talk to a human' }
    ]);
  }
  setTimeout(() => document.getElementById('assistantInput')?.focus(), 120);
}

function closeAssistant() {
  const panel = document.getElementById('assistantPanel');
  if (panel) panel.hidden = true;
  const launcher = document.getElementById('assistantLauncher');
  if (launcher) launcher.classList.remove('open');
}

function updateAssistantVisibility() {
  const launcher = document.getElementById('assistantLauncher');
  const panel = document.getElementById('assistantPanel');
  if (!launcher || !panel) return;
  const isClient = typeof currentRole !== 'undefined' && currentRole === 'client' && typeof currentUser !== 'undefined' && currentUser;
  launcher.hidden = !isClient;
  if (!isClient) {
    closeAssistant();
    resetAssistantChat();
  }
}

document.getElementById('assistantLauncher')?.addEventListener('click', () => {
  const panel = document.getElementById('assistantPanel');
  if (panel && !panel.hidden) closeAssistant();
  else openAssistant();
});
document.getElementById('assistantClose')?.addEventListener('click', closeAssistant);
document.getElementById('assistantForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('assistantInput');
  assistantSend(input ? input.value : '');
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const panel = document.getElementById('assistantPanel');
  if (!panel || panel.hidden) return;
  if (document.querySelector('.modal-backdrop.open')) return;
  closeAssistant();
}, true);

updateAssistantVisibility();
