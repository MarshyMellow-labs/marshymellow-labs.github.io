(() => {
  const referenceVersion = 18;
  const discordCopyLimit = 1950;
  const referenceApi = document.querySelector('meta[name="commission-reference-api"]')?.content;
  const referenceKey = document.querySelector('meta[name="commission-reference-browser-key"]')?.content;
  const sharedReferences = Boolean(referenceApi && referenceKey);
  const referenceAlphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const sharedIdSource = `MM-[${referenceAlphabet}]{5}(?:-[${referenceAlphabet}]{5}){3}`;
  const refIdSource = `(?:${sharedIdSource}|MM-[0-9A-F]{10})`;
  const fullReferenceSource = `(${refIdSource})\\.([1-9]\\d*)\\.([A-Za-z0-9_-]{1,32768})`;
  const fullReferencePattern = new RegExp(`^${fullReferenceSource}$`, 'i');
  const version17Rates = {
    base: 40, fallback: 100,
    extraOutfit: 20,
    blender: { none: 30, few: 30, several: 50, many: 70 },
    blenderBase: 30, extraBlenderOutfit: 10,
    bodyPhysBones: 30, extraPhysBoneOutfit: 10,
    textures: 25, nsfwTextures: 10, gimmicks: 20, gestures: 10, faceTracking: 20, sps: 20, advancedSps: 40, optimise: 50,
    rush: 0.20, flexible: -0.05, promo: -10,
  };
  const rates = { ...version17Rates, base: 50, blenderBase: 40, bodyPhysBones: 40, sps: 25, advancedSps: 50 };
  const previousRates = { ...version17Rates, extraOutfit: 30, blenderBase: 40 };
  const originalRates = { ...previousRates, advancedSps: 60, rush: 0.25 };
  const reducedGimmickRates = { ...version17Rates, gimmicks: 15 };
  const previousOutfitPrices = { none: 0, few: 0, several: 40, many: 80 };
  const deadlineHints = {
    rush: 'Completed within 1 week of the upfront payment once the rush request is accepted.',
    standard: 'Completed within 3 weeks of the upfront payment.',
    flexible: 'May be queued behind other projects. Completed within 6 weeks of the upfront payment.',
  };
  const yesNo = { yes: 'Yes', no: 'No' };
  const previousSteps = [
    {
      title: 'Is the avatar a fallback or does it need to meet a specific performance rank?',
      fields: [{ key: 'performance', type: 'choice', options: yesNo }],
    },
    {
      title: 'Which requirement applies?',
      when: (answer) => answer.performance === 'yes',
      fields: [{ key: 'requirement', type: 'choice', options: { fallback: 'Fallback avatar', rank: 'Specific performance rank' } }],
    },
    {
      title: 'What performance rank do you need?',
      when: (answer) => answer.performance === 'yes' && answer.requirement === 'rank',
      hint: 'Marshy will review the avatar and confirm pricing for your target.',
      fields: [{ key: 'rank', type: 'text', label: 'Target rank and platform', placeholder: 'For example, Good on PC or Medium on Quest', max: 100, optional: true }],
    },
    {
      title: 'What BOOTH model do you want to use?',
      fields: [
        { key: 'model', type: 'text', label: 'Model name', max: 100, placeholder: 'Enter the name of the BOOTH model' },
        { key: 'listing', type: 'url', label: 'BOOTH listing link', max: 180, optional: true, placeholder: 'https://…booth.pm/items/…' },
      ],
    },
    {
      title: 'Do you want outfit toggles? If so, how many?',
      hint: 'A no-clothes option counts as one toggle.',
      fields: [{ key: 'outfits', type: 'choice', options: { none: 'No outfit toggles', few: '1–2 outfits', several: '3–4 outfits', many: '5 or more outfits' } }],
    },
    {
      title: 'Does your avatar need Blender work?',
      hint: `Blender work starts at $${rates.blenderBase}. Each outfit after the first adds $${rates.extraBlenderOutfit}. For example, adjusting the fit of clothing or editing a mesh.`,
      fields: [{ key: 'blender', type: 'choice', options: yesNo }],
    },
    {
      title: 'How many outfits need texture edits?',
      hint: `The first outfit’s texture edits are free. Each additional outfit costs $${rates.textures} to edit. Send references for what you want edited.`,
      details: [
        'Eyes and hair together count as 1 outfit.',
        'Face, body, fingernails, and other body parts together count as 1 outfit.',
        'The default outfit counts separately as 1 outfit.',
        'Each additional outfit you add counts as 1 outfit for texture edits.',
      ],
      fields: [{ key: 'textures', type: 'number', label: 'Number of outfits to edit' }],
    },
    {
      title: 'How many gimmicks or systems do you want?',
      hint: `$${rates.gimmicks} per gimmick. Examples include RKS, a grab system, friends-only toggles, collider jump, particle effects, a PhysBone tongue, hairpins, a heart rate monitor, or other asset gimmicks. Enter 0 for none.`,
      fields: [{ key: 'gimmicks', type: 'number', label: 'Number of gimmicks' }],
    },
    {
      title: 'Does your avatar need SPS?',
      fields: [{ key: 'sps', type: 'choice', options: yesNo }],
    },
    {
      title: 'Do you need advanced SPS features?',
      when: (answer) => answer.sps === 'yes',
      hint: 'For example, sounds, penetrators or bulge features.',
      fields: [{ key: 'advancedSps', type: 'choice', options: yesNo }],
    },
    {
      title: 'Do you need any custom-made assets?',
      hint: 'I’ll review custom assets separately and confirm pricing in Discord.',
      fields: [
        { key: 'custom', type: 'choice', options: yesNo },
        { key: 'customDetails', type: 'text', label: 'What would you like made?', max: 160, optional: true, when: (answer) => answer.custom === 'yes' },
      ],
    },
    {
      title: 'Do you want advanced optimisation?',
      hint: 'I’ll aim to improve how your avatar runs. A large avatar may still be large after optimisation.',
      fields: [{ key: 'optimise', type: 'choice', options: yesNo }],
    },
    {
      title: 'When do you need your avatar finished?',
      fields: [
        { key: 'deadline', type: 'choice', options: { rush: 'Rush · within 1 week', standard: 'Standard · up to 3 weeks', flexible: 'No rush · up to 6 weeks' } },
        { key: 'date', type: 'date', label: 'Requested date', optional: true, when: (answer) => ['rush', 'standard'].includes(answer.deadline) },
      ],
    },
    {
      title: 'May I use pictures of your avatar for promotion?',
      fields: [{ key: 'promo', type: 'choice', options: yesNo }],
    },
    {
      title: 'What else should I know about your avatar?',
      hint: 'Add a theme, colour palette, reference links, and any outfits or gimmicks you have in mind. Attach pictures in Discord.',
      fields: [{ key: 'notes', type: 'textarea', label: 'References and notes', max: 650, optional: true }],
    },
  ];
  const [performanceStep, requirementStep, optionalRankStep, modelStep, ...previousStandardSteps] = previousSteps;
  const rankStep = {
    ...optionalRankStep,
    fields: [{ ...optionalRankStep.fields[0], optional: false }],
  };
  const faceTrackingStep = {
    title: 'Do you need face tracking?',
    sinceVersion: 10,
    fields: [{ key: 'faceTracking', type: 'choice', options: yesNo }],
  };
  const optionalDetails = previousStandardSteps.flatMap(({ fields }) => fields[0].type === 'choice' ? fields.slice(1) : []);
  const standardSteps = previousStandardSteps.map((step) => {
    const [field] = step.fields;
    if (field.type === 'choice') return { ...step, fields: [field] };
    if (field.key === 'notes') return {
      ...step, fields: [
        ...optionalDetails,
        { key: 'theme', type: 'text', label: 'Theme', placeholder: 'For example, pastel, gothic, or cyberpunk', max: 120, optional: true, sinceVersion: 17 },
        { key: 'colourPalette', type: 'text', label: 'Colour palette', placeholder: 'For example, lavender, silver, and #F4EFFF', max: 160, optional: true, sinceVersion: 17 },
        { key: 'referenceLinks', type: 'textarea', label: 'Reference links', placeholder: 'Paste BOOTH or image links, one per line', rows: 3, max: 2000, optional: true, sinceVersion: 12 },
        { ...field, label: 'Notes' },
      ],
    };
    return step;
  });
  const currentStandardSteps = standardSteps.flatMap((step) => {
    if (step.fields.some((field) => field.key === 'notes')) {
      return [
        { ...step, throughVersion: 13 },
        { ...step, sinceVersion: 14, fields: step.fields.filter((field) => field.key !== 'customDetails') },
      ];
    }
    switch (step.fields[0].key) {
      case 'outfits': return [{
        title: 'How many outfits do you want to add to the avatar?',
        hint: `The first outfit is free. Each additional outfit costs $${rates.extraOutfit}. A no-clothes option counts as 1 outfit.`,
        fields: [{ key: 'outfits', type: 'number', label: 'Number of outfits to add' }],
      }, {
        title: 'Do you want thigh, butt, and stomach PhysBones (jiggle)?',
        hint: `Starts at $${rates.bodyPhysBones}. Each outfit after the first adds $${rates.extraPhysBoneOutfit}.`,
        sinceVersion: 11,
        fields: [{ key: 'bodyPhysBones', type: 'choice', options: yesNo }],
      }];
      case 'textures': return [step, {
        title: 'Do you want the NSFW textures and shape keys?',
        sinceVersion: 5,
        throughVersion: 12,
        fields: [{ key: 'nsfwTextures', type: 'choice', options: yesNo }],
      }];
      case 'sps': return [
        { ...step, throughVersion: 12 },
        { ...step, title: 'Do you want NSFW textures, shape keys, and basic SPS?', sinceVersion: 13 },
      ];
      case 'custom': return [step, {
        title: 'What custom asset would you like?',
        when: (answer) => answer.custom === 'yes',
        sinceVersion: 14,
        fields: [{
          key: 'customDetails', type: 'textarea', label: 'Describe the asset', max: 650, optional: true,
          placeholder: 'Tell me what you’d like made, how it should look, and what it should do.',
        }],
      }];
      case 'gimmicks': return [step, {
        title: 'How many custom gestures do you want?',
        hint: `Most models come with default gestures. If you want specific gestures added, they cost $${rates.gestures} each. Enter 0 if you don’t need any custom gestures.`,
        sinceVersion: 10,
        fields: [{ key: 'gestures', type: 'number', label: 'Number of custom gestures' }],
      }];
      default: return [step];
    }
  });

  const avatarForm = byId('avatar-form');
  const question = byId('avatar-question');
  const result = byId('avatar-result');
  const reader = byId('reference-reader');
  const maxItemCount = Math.floor(Number.MAX_SAFE_INTEGER / 10000);
  const inputs = [];
  const answers = {};
  let position = 0;
  let completion = null;
  let messageVersion = 0;
  let lookupVersion = 0;

  function activeSteps(data, version = referenceVersion) {
    const hasPerformanceRequirement = data.performance === 'yes';
    const steps = version === 1 ? previousSteps : [
      performanceStep, requirementStep, modelStep,
      ...(hasPerformanceRequirement ? [rankStep] : []),
      faceTrackingStep,
      ...(hasPerformanceRequirement ? [] : version < 4 ? standardSteps : currentStandardSteps),
    ];
    return steps.filter((step) => version >= (step.sinceVersion ?? 1)
      && version <= (step.throughVersion ?? referenceVersion) && (!step.when || step.when(data)));
  }
  const visibleFields = (step, data, version = referenceVersion) => step.fields.filter(
    (field) => version >= (field.sinceVersion ?? 1) && (!field.when || field.when(data)),
  );
  const quoteAmount = formatPrice;
  const costAfterFirst = (count, unitPrice) => Math.max(0, count - 1) * unitPrice;
  const physBoneCost = (count, prices) => prices.bodyPhysBones + costAfterFirst(count, prices.extraPhysBoneOutfit);
  const quantityPrices = {
    outfits: { label: 'outfits', unitPrice: rates.extraOutfit },
    textures: { label: 'texture edits', unitPrice: rates.textures },
  };
  const signedAmount = (amount) => `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${quoteAmount(Math.abs(amount))}`;
  const signedPercent = (rate) => `${rate > 0 ? '+' : '−'}${Math.round(Math.abs(rate) * 100)}%`;
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  function blenderCost(outfits, prices, version = referenceVersion) {
    const count = Number(outfits);
    if (version >= 6) return prices.blenderBase + Math.max(0, count - 1) * prices.extraBlenderOutfit;
    if (count >= 5) return prices.blender.many;
    if (count >= 3) return prices.blender.several;
    return prices.blender[outfits] ?? prices.blender.few;
  }

  function choicePrices(key, data, prices = rates) {
    const yesPrice = (amount) => ({ yes: signedAmount(amount), no: quoteAmount(0) });
    switch (key) {
      case 'performance': return { yes: `${quoteAmount(prices.fallback)} fallback or manual quote`, no: `${quoteAmount(prices.base)} base` };
      case 'requirement': return { fallback: quoteAmount(prices.fallback), rank: 'Manual quote' };
      case 'blender': return yesPrice(blenderCost(data.outfits, prices));
      case 'bodyPhysBones': return yesPrice(physBoneCost(Number(data.outfits), prices));
      case 'faceTracking':
      case 'nsfwTextures':
      case 'sps':
      case 'advancedSps':
      case 'optimise':
      case 'promo': return yesPrice(prices[key]);
      case 'custom': return { yes: 'Quoted separately', no: quoteAmount(0) };
      case 'deadline': return { rush: signedPercent(prices.rush), standard: quoteAmount(0), flexible: signedPercent(prices.flexible) };
      default: return {};
    }
  }

  function renderField(field, group) {
    if (field.type === 'choice') {
      const wrapper = make('div', '', 'interview-choices');
      const prices = choicePrices(field.key, answers);
      for (const [value, text] of Object.entries(field.options)) {
        const button = make('button', '', 'option');
        button.type = 'button';
        button.name = field.key;
        button.value = value;
        button.setAttribute('aria-pressed', String(answers[field.key] === value));
        const label = make('span', '', 'option-text');
        label.append(make('strong', text));
        if (field.key === 'deadline' && deadlineHints[value]) label.append(make('small', deadlineHints[value]));
        button.append(label, make('span', prices[value], 'choice-price'));
        button.addEventListener('click', () => {
          answers[field.key] = value;
          advanceQuestion();
        });
        wrapper.append(button);
      }
      group.append(wrapper);
      return;
    }

    const wrapper = make('div', '', 'interview-field');
    const id = `avatar-field-${field.key}`;
    const label = make('label', field.label);
    label.htmlFor = id;
    if (field.optional) label.append(make('span', 'Optional', 'field-note'));
    const input = make(field.type === 'textarea' ? 'textarea' : 'input');
    input.id = id;
    input.name = field.key;
    input.required = !field.optional;
    if (field.type === 'textarea') input.rows = field.rows ?? 5;
    else input.type = field.type;
    if (field.key === 'referenceLinks') input.spellcheck = false;
    if (field.placeholder) input.placeholder = field.placeholder;
    if (field.max) input.maxLength = field.max;
    if (field.type === 'number') {
      input.min = '0';
      input.max = String(maxItemCount);
      input.step = '1';
      input.inputMode = 'numeric';
    }
    if (field.type === 'date') input.max = '9999-12-31';
    input.value = answers[field.key] ?? '';
    wrapper.append(label, input);
    const price = quantityPrices[field.key];
    if (price) {
      const cost = make('output', '', 'choice-price');
      cost.setAttribute('for', id);
      const updateCost = () => {
        cost.hidden = !input.validity.valid;
        if (!cost.hidden) cost.textContent = `${quoteAmount(costAfterFirst(input.valueAsNumber, price.unitPrice))} for ${price.label}`;
      };
      input.addEventListener('input', updateCost);
      updateCost();
      wrapper.append(cost);
    }
    group.append(wrapper);
    inputs.push({ field, input });
  }

  const draft = draftStore('avatar', referenceVersion, () => {
    for (const key of Object.keys(answers)) delete answers[key];
    position = 0;
    completion = null;
    byId('avatar-agree').checked = false;
    showQuestion();
  });

  function refreshEstimate() {
    const data = collectAnswers(answers);
    const label = byId('running-estimate');
    if (!data.performance || (data.performance === 'yes' && !data.requirement)) {
      label.textContent = 'Choose a base to start your estimate.';
      return;
    }
    if (inputs.some(({input}) => input.type === 'number' && input.value && !input.validity.valid)) {
      label.textContent = 'Enter a valid quantity to update your estimate.';
      return;
    }
    const quote = estimate(data);
    label.textContent = quote.amount === null ? 'Custom quote on Discord' :
      'Estimate so far · ' + quoteAmount(quote.amount) + ' USD' + (data.custom === 'yes' ? ' + custom assets' : '');
  }

  function saveProgress() {
    draft.save({position, answers: collectAnswers(answers)});
    refreshEstimate();
  }

  function showQuestion(focusHeading = true) {
    const path = activeSteps(answers);
    const step = path[position];
    const group = make('fieldset');
    const legend = make('legend', step.title);
    legend.tabIndex = -1;
    group.append(legend);
    if (step.hint) group.append(make('p', step.hint, 'avatar-note'));
    if (step.details) {
      const details = make('ul', '', 'interview-guide');
      details.append(...step.details.map((detail) => make('li', detail)));
      group.append(details);
    }
    if (sharedReferences && position + 1 === path.length) {
      group.append(make('p', 'Your answers will be saved online. Anyone with the reference number can open them.', 'avatar-note'));
    }
    inputs.length = 0;
    for (const field of visibleFields(step, answers)) renderField(field, group);
    question.replaceChildren(group);
    byId('avatar-back').hidden = position === 0;
    byId('avatar-interview').hidden = false;
    result.hidden = true;
    byId('avatar-progress-label').textContent = `Question ${position + 1} of ${path.length}`;
    byId('avatar-progress').max = path.length;
    byId('avatar-progress').value = position + 1;
    byId('avatar-next').hidden = inputs.length === 0;
    byId('avatar-next').textContent = position + 1 === path.length ? 'See my estimate' : 'Continue';
    if (focusHeading && Object.keys(answers).length) saveProgress();
    else refreshEstimate();
    if (focusHeading) legend.focus();
  }

  function collectAnswers(data, version = referenceVersion) {
    return Object.fromEntries(activeSteps(data, version).flatMap((step) => visibleFields(step, data, version))
      .filter(({ key }) => data[key] !== undefined && data[key] !== '')
      .map(({ key }) => [key, data[key]]));
  }

  function estimate(data, version = referenceVersion) {
    let prices = rates;
    if (version < 3) prices = originalRates;
    else if (version < 7) prices = previousRates;
    else if (version < 9) prices = reducedGimmickRates;
    else if (version < 18) prices = version17Rates;
    const manual = data.requirement === 'rank';
    const lines = [];
    const item = (name, amount) => lines.push({ name, amount });
    if (!manual) item(data.requirement === 'fallback' ? 'Fallback avatar' : 'Avatar base work', data.requirement === 'fallback' ? prices.fallback : prices.base);
    else item('Specific performance rank', null);
    if (data.faceTracking === 'yes') item('Face tracking', prices.faceTracking);

    if (version < 4 && data.outfits && data.outfits !== 'none') item('Outfit toggles', previousOutfitPrices[data.outfits]);
    const outfitCount = Number(data.outfits);
    if (version >= 4 && outfitCount > 0) item(`Outfit toggles × ${outfitCount}`, costAfterFirst(outfitCount, prices.extraOutfit));
    if (data.bodyPhysBones === 'yes') item('Thigh, butt, and stomach PhysBones', physBoneCost(outfitCount, prices));
    if (data.blender === 'yes') item('Blender work', blenderCost(data.outfits, prices, version));
    const textureCount = Number(data.textures);
    if (textureCount > 0) {
      const textureRate = version < 15 ? 30 : version === 15 ? 20 : prices.textures;
      const textureCost = version < 8 ? textureCount * textureRate : costAfterFirst(textureCount, textureRate);
      item(`Outfit texture edits × ${textureCount}`, textureCost);
    }
    if (data.nsfwTextures === 'yes') item('NSFW textures and shape keys', prices.nsfwTextures);
    if (Number(data.gimmicks)) item(`Gimmicks × ${data.gimmicks}`, prices.gimmicks * Number(data.gimmicks));
    if (Number(data.gestures)) item(`Custom gestures × ${data.gestures}`, prices.gestures * Number(data.gestures));
    if (data.sps === 'yes') item(version >= 13 ? 'NSFW textures, shape keys, and basic SPS' : 'SPS', prices.sps);
    if (data.advancedSps === 'yes') item('Advanced SPS features', prices.advancedSps);
    if (data.custom === 'yes') item('Custom-made assets', null);
    if (data.optimise === 'yes') item('Advanced optimisation', prices.optimise);

    const subtotal = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
    const rushRate = data.deadline === 'rush' ? prices.rush : data.deadline === 'flexible' ? prices.flexible : 0;
    const timing = Math.round(subtotal * rushRate * 100) / 100;
    if (rushRate) item(`${rushRate > 0 ? 'Rush fee' : 'No-rush discount'} (${signedPercent(rushRate)})`, manual ? null : timing);
    const promo = data.promo === 'yes' ? prices.promo : 0;
    if (promo) item('Promotional picture permission', promo);
    return { amount: manual ? null : Math.round((subtotal + timing + promo) * 100) / 100, lines };
  }

  function referenceFor(data) {
    const digits = sharedReferences
      ? Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) => referenceAlphabet[byte & 31]).join('').match(/.{5}/g).join('-')
      : Array.from(crypto.getRandomValues(new Uint8Array(5)), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
    const id = `MM-${digits}`;
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    const payload = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    return { id, code: `${id}.${referenceVersion}.${payload}` };
  }

  function decodeReference(code) {
    const match = fullReferencePattern.exec(code);
    if (!match) throw new Error('Invalid reference');
    const version = Number(match[2]);
    if (version > referenceVersion) throw new Error('Unsupported reference version');
    const bytes = Uint8Array.from(atob(match[3].replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
    const raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid answers');
    const data = collectAnswers(raw, version);
    for (const step of activeSteps(data, version)) {
      for (const field of visibleFields(step, data, version)) {
        const value = data[field.key];
        if (value === undefined && field.optional) continue;
        if (typeof value !== 'string' || !value.trim()) throw new Error('Missing answer');
        if (field.type === 'choice' && !Object.hasOwn(field.options, value)) throw new Error('Invalid choice');
        if (field.type === 'number' && (!/^(0|[1-9]\d*)$/.test(value) || Number(value) > maxItemCount)) throw new Error('Invalid count');
        if (field.max && value.length > field.max) throw new Error('Invalid length');
        if (field.type === 'url' && !isBoothListing(value)) throw new Error('Invalid BOOTH listing');
        if (field.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid date');
      }
    }
    return { id: match[1].toUpperCase(), data, version };
  }

  function answerRows(data, version = referenceVersion) {
    return activeSteps(data, version).flatMap((step) => visibleFields(step, data, version).map((field) => {
      const value = data[field.key];
      if (value === undefined) return null;
      if (field.key === 'deadline' && version < 3 && value !== 'flexible') {
        return [step.title, value === 'rush' ? 'Under 2 weeks · +25%' : 'Fixed deadline, 2 weeks or longer'];
      }
      return [field.label || step.title, field.options ? field.options[value] : value, field.key === 'referenceLinks' || field.key === 'notes'];
    })).filter(Boolean);
  }

  function showAnswerRows(list, rows) {
    list.replaceChildren(...rows.flatMap(([label, answer, withLinks]) => {
      const description = make('dd');
      if (withLinks) {
        for (const part of answer.split(/(https?:\/\/[^\s<>"`]+)/gi)) {
          if (!/^https?:\/\//i.test(part)) {
            description.append(part);
            continue;
          }
          let url;
          try { url = new URL(part); } catch { description.append(part); continue; }
          const link = make('a', part);
          link.href = url.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          description.append(link);
        }
      } else {
        description.textContent = answer;
      }
      return [make('dt', label), description];
    }));
  }

  function showResult() {
    const data = collectAnswers(answers);
    if (!completion || JSON.stringify(data) !== JSON.stringify(completion.data)) completion = { data, ...referenceFor(data) };
    byId('avatar-agree').checked = false;
    const quote = estimate(data);
    const isManual = quote.amount === null;
    byId('avatar-amount').textContent = isManual ? 'Contact Marshy' : `${quoteAmount(quote.amount)} USD`;
    byId('avatar-estimate-note').textContent = isManual
      ? 'A specific performance rank needs a manual quote. I’ll confirm feasibility and pricing in Discord.'
      : data.custom === 'yes'
        ? 'Custom-made assets are excluded from this estimate. I’ll confirm those costs and the final quote in Discord.'
        : 'I’ll review your request and confirm the final quote in Discord.';
    byId('avatar-breakdown').replaceChildren(...quote.lines.map(({ name, amount }) => {
      const line = make('li');
      line.append(make('span', name), make('strong', amount === null ? 'Ask Marshy' : amount === 0 ? 'Included' : quoteAmount(amount)));
      return line;
    }));
    renderReference();
    showAnswerRows(byId('avatar-answer-review'), answerRows(data));
    byId('avatar-copy-status').textContent = '';
    byId('avatar-copy-error').hidden = true;
    byId('avatar-message').hidden = true;
    byId('avatar-interview').hidden = true;
    result.hidden = false;
    byId('avatar-result-title').focus();
    if (sharedReferences && !completion.saved && !completion.saving) saveReference(completion);
  }

  async function requestReference(action, reference, code) {
    const response = await fetch(referenceApi, {
      method: 'POST',
      headers: { Authorization: `Bearer ${referenceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, reference, code }),
      signal: AbortSignal.timeout(10000),
    });
    if (action === 'open' && response.status === 404) return null;
    if (!response.ok) throw new Error('Reference service unavailable');
    return response.json();
  }

  function renderReference() {
    const { id, saved, saving, failed } = completion;
    const status = byId('avatar-share-status');
    byId('avatar-reference').textContent = !sharedReferences || saved ? id : saving ? 'Saving…' : 'Pending';
    byId('avatar-copy-reference').hidden = !saved;
    byId('avatar-save-again').hidden = !failed || saving;
    status.hidden = !sharedReferences;
    status.textContent = saved ? 'This number opens the request on any device.'
      : failed && !saving ? 'Couldn’t save the shareable number. You can retry or send the full Discord request.'
        : 'Saving your shareable reference.';
    const copy = byId('avatar-copy');
    copy.disabled = Boolean(saving);
    copy.textContent = discordMessage().length > discordCopyLimit ? 'Download Discord request' : 'Copy Discord request';
  }

  async function saveReference(request) {
    request.saving = true;
    request.failed = false;
    renderReference();
    try {
      const saved = await requestReference('save', request.id, request.code);
      if (saved.reference !== request.id) throw new Error('Unexpected reference');
      request.saved = true;
    } catch {
      request.failed = true;
    } finally {
      request.saving = false;
      if (completion === request && !result.hidden) renderReference();
    }
  }

  function discordMessage() {
    const { data, id, code, saved } = completion;
    const { amount } = estimate(data);
    const lines = [
      `**New avatar commission · ${id}**`,
      `BOOTH model · ${data.model}`,
      ...(data.theme ? [`Theme · ${data.theme}`] : []),
      ...(data.colourPalette ? [`Colour palette · ${data.colourPalette}`] : []),
      amount === null ? 'Estimate · Contact Marshy' : `Estimate · ${quoteAmount(amount)} USD`,
      ...(data.custom === 'yes' ? ['Custom-made assets · Please quote separately'] : []),
      'I’ve read the commission terms.',
    ];
    const fullReference = saved ? [] : [`Full reference · \`${code}\``];
    if (data.referenceLinks) {
      const withLinks = [...lines, 'Reference links', data.referenceLinks, ...fullReference].join('\n');
      if (withLinks.length <= discordCopyLimit) return withLinks;
    }
    return [...lines, ...fullReference].join('\n');
  }

  function downloadRequest(text) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = make('a');
    link.href = url;
    link.download = `${completion.id}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function advanceQuestion() {
    if (position + 1 === activeSteps(answers).length) showResult();
    else {
      position += 1;
      showQuestion();
    }
  }

  avatarForm.addEventListener('input', ({ target }) => {
    const next = target.value.trim();
    answers[target.name] = target.type === 'number' && next && target.validity.valid ? String(target.valueAsNumber) : next;
    target.setCustomValidity('');
    saveProgress();
  });
  avatarForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!inputs.length) return;
    for (const { field, input } of inputs) {
      const value = input.value.trim();
      if (!value && !field.optional) input.setCustomValidity('Enter an answer to continue.');
      if (field.type === 'url' && value && !isBoothListing(value)) input.setCustomValidity('Enter a BOOTH product listing link.');
      if (!input.reportValidity()) return;
    }
    advanceQuestion();
  });
  byId('avatar-back').addEventListener('click', () => {
    position -= 1;
    showQuestion();
  });
  byId('avatar-edit-answers').addEventListener('click', () => {
    messageVersion += 1;
    position = 0;
    showQuestion();
  });
  byId('avatar-agree').addEventListener('input', () => { byId('avatar-copy-error').hidden = true; });
  byId('avatar-discord').textContent = discordUsername;
  byId('avatar-save-again').addEventListener('click', () => { if (completion && !completion.saving) saveReference(completion); });
  byId('avatar-copy-reference').addEventListener('click', async (event) => {
    const copied = await copyAvatarText(completion.id, event.currentTarget);
    if (copied === null) return;
    byId('avatar-copy-status').textContent = copied ? 'Reference number copied. Share it with anyone who needs to open the request.'
      : 'Copy the reference number from the box below.';
  });

  async function copyAvatarText(text, button) {
    const version = ++messageVersion;
    const fallback = byId('avatar-message');
    fallback.value = text;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      if (version !== messageVersion) return null;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      try { copied = document.execCommand('copy'); } catch { /* The selected text can be copied manually. */ }
    }
    if (version !== messageVersion) return null;
    if (copied) button.focus();
    fallback.hidden = copied;
    return copied;
  }

  byId('avatar-copy').addEventListener('click', async () => {
    if (!byId('avatar-agree').checked) {
      byId('avatar-copy-error').hidden = false;
      byId('avatar-agree').focus();
      return;
    }
    const text = discordMessage();
    const status = byId('avatar-copy-status');
    if (text.length > discordCopyLimit) {
      downloadRequest(text);
      draft.clear();
      byId('avatar-draft-status').textContent = 'Local draft removed.';
      status.textContent = `Attach ${completion.id}.txt in your DM to ${discordUsername}.`;
      return;
    }
    const copied = await copyAvatarText(text, byId('avatar-copy'));
    if (copied === null) return;
    if (copied) {
      draft.clear();
      byId('avatar-draft-status').textContent = 'Local draft removed.';
    }
    status.textContent = copied ? `Request copied. Paste it in a DM to ${discordUsername}.`
      : `Copy the message below, then paste it in a DM to ${discordUsername}.`;
  });

  byId('reference-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const lookup = ++lookupVersion;
    const input = byId('reference-input').value.trim();
    const status = byId('reference-status');
    const list = byId('reference-answers');
    const full = input.match(new RegExp(`\\b${fullReferenceSource}`, 'i'))?.[0];
    const sharedId = input.match(new RegExp(`\\b${sharedIdSource}\\b`, 'i'))?.[0].toUpperCase();
    const short = /^MM-[0-9A-F]{10}$/i.test(input) ? input.toUpperCase() : '';
    let code = full;
    if (!code && short) {
      try { code = localStorage.getItem(`marshymellow-avatar:${short}`); } catch { /* The full reference still works. */ }
    }
    list.hidden = true;
    list.replaceChildren();
    try {
      if (!code && sharedId) {
        if (!sharedReferences) {
          status.textContent = 'Open this reference number on the live MarshyMellow commissions page.';
          return;
        }
        status.textContent = 'Looking up this request…';
        const stored = await requestReference('open', sharedId);
        if (lookup !== lookupVersion) return;
        if (!stored) {
          status.textContent = 'Reference not found. Check the number and try again.';
          return;
        }
        if (stored.reference !== sharedId) throw new Error('Unexpected reference');
        code = stored.code;
      }
      const { id, data, version } = decodeReference(code || '');
      if (!sharedId) {
        try { localStorage.setItem(`marshymellow-avatar:${id}`, code); } catch { /* Storage is optional. */ }
      }
      const { amount } = estimate(data, version);
      status.textContent = `${id} · ${amount === null ? 'Contact Marshy' : `${quoteAmount(amount)} USD estimated`}`;
      showAnswerRows(list, answerRows(data, version));
      list.hidden = false;
    } catch {
      if (lookup !== lookupVersion) return;
      if (sharedId && !full) {
        status.textContent = 'The reference service is unavailable. Try again shortly.';
        return;
      }
      status.textContent = short ? 'Paste the full code for this older reference.'
        : 'Check the reference number and try again.';
    }
  });

  const requestTabs = new Map(Array.from(document.querySelectorAll('.request-nav a'), (link) => [link.hash, link]));

  function showRequestTab(activeHash) {
    for (const [hash, link] of requestTabs) {
      const active = hash === activeHash;
      byId(hash.slice(1)).hidden = !active;
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    byId('services-mobile-estimate').hidden = activeHash !== '#commission-form';
  }

  function followHash() {
    const hash = location.hash;
    if (requestTabs.has(hash)) showRequestTab(hash);
    else if (['#terms', '#review', '#services'].includes(hash)) showRequestTab('#commission-form');
    else if (['', '#avatar-terms'].includes(hash)) showRequestTab('#avatar-questionnaire');
    if (location.hash === '#avatar-terms') byId('avatar-terms').open = true;
    if (location.hash === '#reference-reader') reader.open = true;
  }
  const themeSwitch = byId('theme-switch');
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#eaf8ff' : '#111827';
    themeSwitch.textContent = theme === 'dark' ? '☀' : '☾';
    themeSwitch.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    themeSwitch.setAttribute('aria-label', themeSwitch.title);
  }
  if (themeSwitch) {
    let theme = 'dark';
    try { if (localStorage.getItem('marshymellow-theme') === 'light') theme = 'light'; } catch { /* The default theme still works. */ }
    applyTheme(theme);
    themeSwitch.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      try { localStorage.setItem('marshymellow-theme', theme); } catch { /* The theme still works without storage. */ }
    });
  }
  for (const [hash, link] of requestTabs) {
    link.addEventListener('click', () => showRequestTab(hash));
  }
  document.querySelector('a[href="#avatar-terms"]').addEventListener('click', () => { byId('avatar-terms').open = true; });
  document.querySelector('a[href="#reference-reader"]').addEventListener('click', () => { reader.open = true; });
  window.addEventListener('hashchange', followHash);
  const previous = draft.load();
  if (previous?.answers && Number.isInteger(previous.position)) {
    // Restore only recognised fields along the saved branch. Never auto-submit a reference.
    const data = collectAnswers(previous.answers);
    for (const step of activeSteps(data)) {
      for (const field of visibleFields(step, data)) {
        const value = data[field.key];
        if (typeof value !== 'string' || value.length > (field.max || 3000)) continue;
        if (field.options && !Object.hasOwn(field.options, value)) continue;
        answers[field.key] = value;
      }
    }
    const path = activeSteps(answers);
    position = Math.max(0, Math.min(previous.position, path.length - 1));
    for (let i = 0; i < position; i++) {
      if (visibleFields(path[i], answers).some(f => !f.optional && !answers[f.key])) position = i;
    }
  }
  showQuestion(false);
  followHash();
})();
