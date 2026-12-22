/* Load split JSON from the same-origin manifest, preferring CDN for stable content. */
(() => {
  const siteRoot = new URL('../', document.currentScript.src);
  const localDevelopment = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const requests = new Map();
  let manifestRequest;

  async function fetchText(url, timeout = 8000, cache = 'default') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { signal: controller.signal, cache });
      if (!response.ok) throw new Error('HTTP ' + response.status + ': ' + url);
      return await response.text();
    } finally {
      clearTimeout(timer);
    }
  }

  function manifest() {
    if (!manifestRequest) {
      manifestRequest = fetchText(new URL('data/manifest.json', siteRoot), 8000, 'no-cache')
        .then(JSON.parse)
        .then(value => {
          if (value.schemaVersion !== 1 || !value.files) throw new Error('Unsupported data manifest');
          return value;
        })
        .catch(error => {
          manifestRequest = null;
          throw error;
        });
    }
    return manifestRequest;
  }

  async function parseDataset(url, expectedHash, timeout) {
    const body = await fetchText(url, timeout);
    if (window.crypto && crypto.subtle) {
      const bytes = new TextEncoder().encode(body);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const actualHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      if (actualHash !== expectedHash) throw new Error('Dataset hash mismatch: ' + url);
    }
    return JSON.parse(body);
  }

  async function fetchDataset(key) {
    const index = await manifest();
    const file = index.files[key];
    if (!file) throw new Error('Unknown dataset: ' + key);
    if (file.cdn && !localDevelopment) {
      try {
        return await parseDataset(new URL(file.path, index.cdnBase), file.sha256, 4000);
      } catch (error) {
        console.warn('CDN 載入失敗，改用本站資料：' + key, error);
      }
    }
    return parseDataset(new URL(file.path, siteRoot), file.sha256);
  }

  function load(key) {
    if (!requests.has(key)) {
      requests.set(key, fetchDataset(key).catch(error => {
        requests.delete(key);
        throw error;
      }));
    }
    return requests.get(key);
  }

  function field(data, key) {
    return key ? key.split('.').reduce((value, part) => value?.[part], data) : data;
  }

  function decodeName(value) {
    if (!value) return '';
    try {
      return new TextDecoder('utf-8').decode(Uint8Array.from(atob(value), char => char.charCodeAt(0)));
    } catch {
      return '';
    }
  }

  function assetUrl(value) {
    const url = new URL(value, siteRoot);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  }

  // Only inline formatting from the existing copy is supported. Never insert
  // executable HTML or arbitrary attributes from a JSON response.
  function richText(element, value) {
    const input = document.createElement('template');
    input.innerHTML = value ?? '';
    const allowed = new Set(['BR', 'B', 'STRONG', 'EM', 'I', 'CODE', 'SPAN', 'U', 'SUB', 'SUP']);
    function copy(node) {
      if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent);
      if (node.nodeType !== Node.ELEMENT_NODE || !allowed.has(node.tagName)) return document.createTextNode(node.textContent);
      const output = document.createElement(node.localName);
      if (node.matches('span.enc[data-n]')) {
        output.className = 'enc';
        output.textContent = decodeName(node.dataset.n);
      } else {
        for (const child of node.childNodes) output.append(copy(child));
      }
      return output;
    }
    element.replaceChildren(...Array.from(input.content.childNodes, copy));
  }

  function present(value) {
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  }

  function renderElement(element, initialData, index = 0, parentData = null) {
    const options = element.dataset;
    if (options.if && !present(field(initialData, options.if))) {
      element.remove();
      return;
    }
    if (options.unless && present(field(initialData, options.unless))) {
      element.remove();
      return;
    }
    const data = field(initialData, options.context);
    if (element instanceof HTMLTemplateElement && options.repeat) {
      const items = field(data, options.repeat);
      if (!Array.isArray(items)) throw new Error('Expected array: ' + options.repeat);
      const output = document.createDocumentFragment();
      items.forEach((item, position) => {
        const copy = element.content.cloneNode(true);
        for (const child of Array.from(copy.children)) renderElement(child, item, position, data);
        output.append(copy);
      });
      element.replaceWith(output);
      return;
    }

    if (options.text) element.textContent = field(data, options.text) ?? '';
    if (options.name) element.textContent = decodeName(field(data, options.name));
    if (options.list) element.textContent = (field(data, options.list) || []).join(', ');
    if (options.rich) richText(element, field(data, options.rich));
    for (const attribute of Array.from(element.attributes)) {
      if (!attribute.name.startsWith('data-attr-')) continue;
      const name = attribute.name.slice('data-attr-'.length);
      let value = field(data, attribute.value);
      if (value != null && (name === 'src' || name === 'href')) {
        // Local links keep their original anchor form for scrollIt.
        value = value === '#' ? '#' : assetUrl(value);
      }
      if (value != null) element.setAttribute(name, value);
      else element.removeAttribute(name);
    }
    if (options.firstClass && index === 0) element.classList.add(options.firstClass);
    if (options.displayWhen && !present(field(data, options.displayWhen))) element.style.display = 'none';
    if (options.indexAttr) element.setAttribute(options.indexAttr, String(index));
    if (options.targetId) element.setAttribute('data-bs-target', '#' + field(data, options.targetId));
    if (options.parentTarget) element.setAttribute('data-bs-target', '#' + field(parentData, options.parentTarget));
    if (options.targetBlank && field(data, options.targetBlank)) {
      element.target = '_blank';
      element.rel = 'noopener';
    }
    for (const child of Array.from(element.children)) renderElement(child, data, index, parentData);
  }

  const renders = new WeakMap();
  function afterRender(element) {
    // WOW initialized before JSON arrives; register new nodes and initialize
    // programmatically inserted Bootstrap carousels.
    if (typeof window.wow?.sync === 'function') window.wow.sync();
    if (typeof window.bootstrap?.Carousel?.getOrCreateInstance === 'function') {
      element.querySelectorAll('.carousel[data-bs-ride="carousel"]').forEach(carousel => {
        bootstrap.Carousel.getOrCreateInstance(carousel);
      });
    }
    if (typeof window.jQuery?.fn?.carousel === 'function') {
      element.querySelectorAll('.carousel[data-ride="carousel"]').forEach(carousel => {
        window.jQuery(carousel).carousel();
      });
    }
  }

  function displayError(element, error) {
    console.error('資料載入失敗：' + element.dataset.source, error);
    if (element.querySelector(':scope > .data-load-error')) return;
    const message = document.createElement('div');
    message.className = 'data-load-error alert alert-warning text-center';
    message.setAttribute('role', 'alert');
    const button = document.createElement('button');
    button.className = 'btn btn-sm btn-outline-secondary ms-2';
    button.type = 'button';
    button.textContent = '重新載入';
    button.addEventListener('click', () => {
      message.remove();
      hydrate(element);
    });
    message.append('資料暫時無法載入。', button);
    element.prepend(message);
  }

  function hydrate(element, { reportError = true } = {}) {
    if (!element) return Promise.resolve();
    if (renders.has(element)) return renders.get(element);
    element.setAttribute('aria-busy', 'true');
    const promise = load(element.dataset.source)
      .then(dataset => {
        const data = field(dataset, element.dataset.scope);
        if (element.dataset.visible) element.hidden = !present(field(data, element.dataset.visible));
        if (!element.hidden) {
          const copy = element.cloneNode(true);
          renderElement(copy, data);
          element.replaceChildren(...copy.childNodes);
        }
        element.dataset.loaded = 'true';
        element.removeAttribute('aria-busy');
        afterRender(element);
        return element;
      })
      .catch(error => {
        renders.delete(element);
        element.removeAttribute('aria-busy');
        if (reportError) displayError(element, error);
        else throw error;
      });
    renders.set(element, promise);
    return promise;
  }

  // Integrate content injection with the original lazy semester/year controls.
  async function showGroup(selector, targetId, display) {
    const roots = Array.from(document.querySelectorAll(selector));
    const target = roots.find(root => root.id === targetId);
    if (!target) return;
    roots.forEach(root => { root.style.display = root === target ? display : 'none'; });
    await hydrate(target);
    if (target.style.display !== 'none') {
      target.querySelectorAll('.wow').forEach(node => {
        if (node.style.visibility === 'hidden') node.style.visibility = 'visible';
      });
    }
  }

  async function initialize() {
    const roots = Array.from(document.querySelectorAll('[data-source]:not([data-lazy])'));
    await Promise.all(roots.map(root => hydrate(root)));
    // Position after content is rendered, because async sections change heights.
    const parameters = new URLSearchParams(location.search);
    const targetIndex = parameters.get('class') ?? parameters.get('data-scroll-index') ??
      (location.hash ? location.hash.slice(1) : null);
    if (targetIndex !== null && /^\d+$/.test(targetIndex)) {
      const target = document.querySelector('[data-scroll-index="' + targetIndex + '"]') || document.getElementById(targetIndex);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  window.SiteData = { load, hydrate, showGroup, assetUrl };
  document.addEventListener('DOMContentLoaded', initialize);
})();
