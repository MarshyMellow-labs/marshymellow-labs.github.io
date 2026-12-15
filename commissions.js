const discordUsername = 'marshymellow';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger' });
const formatPrice = (amount) => currency.format(amount);
const byId = (id) => document.getElementById(id);

// Use local storage only. Briefs and private links must never enter cookies or page URLs.
function draftStore(name, version, reset) {
  const key = 'marshymellow.draft.' + name;
  const status = byId(name + '-draft-status');
  const unavailable = () => { status.textContent = 'Saving is unavailable. Keep this tab open.'; };
  function clear() {
    try { localStorage.removeItem(key); }
    catch { unavailable(); }
  }
  byId(name + '-clear').addEventListener('click', () => {
    if (!confirm('Clear this draft and start again?')) return;
    status.textContent = 'Draft cleared on this device.';
    clear();
    reset();
  });
  return {
    load() {
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (!draft) return null;
        if (draft.version !== version || !(draft.expires > Date.now())) { clear(); return null; }
        status.textContent = 'Draft restored from this device.';
        return draft.data;
      } catch { unavailable(); return null; }
    },
    save(data) {
      try {
        localStorage.setItem(key, JSON.stringify({version, data, expires: Date.now() + 7 * 86400000}));
        status.textContent = 'Draft saved here for 7 days.';
      } catch { unavailable(); }
    },
    clear,
  };
}

function isBoothListing(value) {
  try {
    const { protocol, hostname, pathname } = new URL(value);
    const isBooth = hostname === 'booth.pm' || hostname.endsWith('.booth.pm');
    return protocol === 'https:' && isBooth && /(?:^|\/)items\/\d+\/?$/.test(pathname);
  } catch {
    return false;
  }
}

(() => {
  const minimum = 40;
  const services = [
    { id: 'edit', name: 'Edits to an avatar', price: null },
    { id: 'optimise', name: 'Optimise your avatar', price: 50 },
    { id: 'gimmicks', name: 'Add gimmicks', price: 20, quantity: { label: 'Number of gimmicks', unit: 'each' } },
    { id: 'textures', name: 'Texture edits', price: 25, description: 'Contact me for more information.', quantity: { label: 'Number of outfits to edit', unit: 'per outfit' }, needsReference: true },
    { id: 'basic-sps', name: 'Add SPS', price: 25 },
    { id: 'sps', name: 'Add advanced SPS system', price: 50 },
    { id: 'fallback', name: 'Create a fallback avatar', price: 100 },
    { id: 'custom-item', name: 'Custom-modelled assets, props or clothing', price: null, needsReference: true, standalone: true },
  ];
  const form = byId('commission-form');
  const base = byId('base');
  const brief = byId('brief');
  const references = byId('references');
  const attach = byId('attach');
  const serviceError = byId('service-error');
  const minimumNote = byId('minimum-estimate');
  const summaryItems = byId('estimate-items');
  const handoff = byId('handoff');
  const message = byId('message');
  const maxQuantity = Math.floor(Number.MAX_SAFE_INTEGER / 100);

  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function renderOptions() {
    const options = byId('service-options');
    for (const service of services) {
      const row = make('label', '', 'option');
      const checkbox = make('input');
      checkbox.type = 'checkbox';
      checkbox.id = `service-${service.id}`;
      checkbox.name = 'service';
      checkbox.value = service.id;
      const description = make('span', '', 'option-text');
      description.append(make('strong', service.name));
      if (service.description) description.append(make('small', service.description));
      const prices = make('span', '', 'option-price');
      prices.append(make('strong', service.price === null ? 'Contact me' : formatPrice(service.price)));
      if (service.quantity) prices.append(make('small', service.quantity.unit));
      row.append(checkbox, description, prices);
      options.append(row);
      if (service.quantity) {
        const id = `${service.id}-quantity`;
        const field = make('div', '', 'indented-field');
        field.id = `${id}-field`;
        const label = make('label', service.quantity.label);
        label.htmlFor = id;
        const quantity = make('input');
        quantity.id = id;
        quantity.type = 'number';
        quantity.min = '1';
        quantity.max = String(maxQuantity);
        quantity.step = '1';
        quantity.value = '1';
        quantity.inputMode = 'numeric';
        field.append(label, quantity);
        options.append(field);
      }
    }
  }

  function selectedServices() {
    return services.filter(({ id }) => byId(`service-${id}`).checked);
  }

  function getEstimate(selection) {
    const lines = selection.map((service) => {
      const quantity = service.quantity && byId(`${service.id}-quantity`);
      const count = quantity ? quantity.validity.valid ? quantity.valueAsNumber : 0 : 1;
      return {
        name: service.quantity && count > 0 ? `${service.name} × ${count}` : service.name,
        price: service.price === null ? null : service.price * count,
        missingQuantity: count === 0,
      };
    });
    const subtotal = lines.reduce((sum, line) => sum + (line.price ?? 0), 0);
    const needsQuote = lines.some(({ price }) => price === null);
    const missingQuantity = lines.some((line) => line.missingQuantity);
    const minimumShortfall = lines.length && !needsQuote && !missingQuantity ? Math.max(minimum - subtotal, 0) : 0;
    return { lines, subtotal, needsQuote, missingQuantity, minimumShortfall };
  }

  function priceLabel({ price, missingQuantity }) {
    if (missingQuantity) return 'Enter quantity';
    return price === null ? 'Contact me' : formatPrice(price);
  }

  function renderEstimate({ lines, subtotal, needsQuote, missingQuantity, minimumShortfall }) {
    summaryItems.replaceChildren(...lines.map((line) => {
      const item = make('li');
      item.append(make('span', line.name), make('span', priceLabel(line)));
      return item;
    }));
    summaryItems.hidden = lines.length === 0;
    byId('empty-selection').hidden = !summaryItems.hidden;
    const quoteOnly = needsQuote && subtotal === 0 && !missingQuantity;
    const label = quoteOnly ? 'Estimate' : needsQuote ? 'Priced subtotal (USD)' : 'Estimated subtotal (USD)';
    const totalText = quoteOnly ? 'Contact me' : formatPrice(subtotal);
    byId('total-label').textContent = label;
    byId('total').textContent = totalText;
    byId('mobile-total-label').textContent = label;
    byId('mobile-total').textContent = totalText;
    byId('unpriced-services').hidden = !needsQuote;
    minimumNote.hidden = minimumShortfall === 0;
    minimumNote.textContent = minimumNote.hidden ? ''
      : `Add ${formatPrice(minimumShortfall)} more in services to reach the ${formatPrice(minimum)} minimum.`;
  }

  function update() {
    const selection = selectedServices();
    for (const { id, quantity } of services) {
      if (!quantity) continue;
      const selected = byId(`service-${id}`).checked;
      const input = byId(`${id}-quantity`);
      byId(`${id}-quantity-field`).hidden = !selected;
      input.disabled = !selected;
      input.required = selected;
    }
    base.required = selection.some(({ standalone }) => !standalone);
    byId('base-label').textContent = base.required ? 'Required' : 'Optional for standalone custom assets';
    const needsReference = selection.some((service) => service.needsReference);
    byId('reference-label').textContent = needsReference ? 'Link or pictures required' : 'Optional';
    byId('reference-tip').textContent = needsReference
      ? 'Paste a reference link or tick the box to attach your pictures in Discord.'
      : 'BOOTH links are ideal for avatar assets. Share pictures directly in Discord.';
    if (selection.length) serviceError.hidden = true;
    renderEstimate(getEstimate(selection));
  }

  function formatRequest({ lines, needsQuote, subtotal }) {
    const content = [
      '**Marshymellow commission request · Avatar services**',
      ...lines.map((line) => `• ${line.name} · ${priceLabel(line)}`),
    ];
    if (subtotal > 0) {
      const label = needsQuote ? 'Priced subtotal' : 'Estimated subtotal';
      content.push(`**${label} · ${formatPrice(subtotal)} USD**`);
    }
    if (needsQuote) content.push('Please quote the services marked “Contact me” separately.');
    if (base.value.trim()) content.push('', `**BOOTH base** · ${base.value.trim()}`);
    content.push('', '**Project brief**', brief.value.trim());
    const colours = byId('colours').value.trim();
    if (colours) content.push('', `**Colours** · ${colours}`);
    if (references.value.trim()) content.push('', '**References**', references.value.trim());
    if (attach.checked) content.push('', 'I’ll attach reference pictures in Discord.');
    content.push('', 'I’ve read the commission terms and understand that the final quote is confirmed after review.');
    return content.join('\n');
  }

  async function copyRequest(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      byId('message-details').open = true;
      message.focus();
      message.select();
      try { return document.execCommand('copy'); } catch { return false; }
    }
  }

  renderOptions();
  const fields = Array.from(form.querySelectorAll('input,textarea')).filter(el => el.id && !['agree','message'].includes(el.id));
  const serviceDraft = draftStore('services', 1, () => {
    form.reset();
    for (const field of fields) {
      if (field.type === 'number') field.value = '1';
      field.setCustomValidity('');
    }
    handoff.hidden = true;
    message.value = '';
    serviceError.hidden = true;
    update();
  });
  const restored = serviceDraft.load();
  for (const field of fields) {
    const value = restored?.[field.id];
    if (field.type === 'checkbox') field.checked = value === true;
    else if (typeof value === 'string') field.value = value;
  }
  byId('agree').checked = false;
  byId('minimum-service-note').textContent = `Requests must reach a ${formatPrice(minimum)} minimum to be accepted.`;
  byId('services-discord').textContent = discordUsername;
  byId('discord-contact').textContent = `Paste the request in a DM to ${discordUsername} and attach any reference pictures there.`;
  update();

  form.addEventListener('input', ({ target }) => {
    if (target.id !== 'agree') serviceDraft.save(Object.fromEntries(fields.map(field =>
      [field.id, field.type === 'checkbox' ? field.checked : field.value])));
    target.setCustomValidity('');
    if (target === attach) references.setCustomValidity('');
    handoff.hidden = true;
    if (target.name === 'service' || target.type === 'number') update();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const selection = selectedServices();
    if (selection.length === 0) {
      serviceError.hidden = false;
      serviceError.focus();
      return;
    }

    const estimate = getEstimate(selection);
    if (estimate.minimumShortfall > 0) {
      renderEstimate(estimate);
      minimumNote.focus();
      return;
    }
    const invalidBase = base.value && !isBoothListing(base.value.trim());
    base.setCustomValidity(invalidBase ? 'Enter a BOOTH product listing URL, such as https://shop.booth.pm/items/123456.' : '');
    brief.setCustomValidity(brief.value.trim() ? '' : 'Describe the work you’d like me to do.');
    references.setCustomValidity(selection.some((service) => service.needsReference) && !references.value.trim() && !attach.checked
      ? 'Add a reference link or tick the box to attach pictures in Discord.'
      : '');
    if (!form.reportValidity()) return;

    const text = formatRequest(estimate);
    message.value = text;
    handoff.hidden = false;
    byId('message-details').open = false;
    const didCopy = await copyRequest(text);
    if (handoff.hidden || message.value !== text) return;
    if (didCopy) {
      serviceDraft.clear();
      byId('services-draft-status').textContent = 'Copied. Local draft removed.';
      byId('message-details').open = false;
      byId('copy-status').textContent = 'Request copied. Paste it into Discord.';
      handoff.querySelector('.discord-button').focus({ preventScroll: true });
    } else {
      byId('copy-status').textContent = 'Your request is ready. Copy the selected text below.';
    }
    handoff.scrollIntoView({ block: 'nearest' });
  });
})();
