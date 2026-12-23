(() => {
  const form = document.getElementById('listing-demo');
  const titleInput = document.getElementById('demo-title');
  const descriptionInput = document.getElementById('demo-description');
  const feedback = document.getElementById('listing-feedback');
  if (!form || !titleInput || !descriptionInput || !feedback) return;

  const patch = /\bpatch(?:es)?\b/i;
  const backingName = /\b(?:(?:iron(?:ed)?|sewn?)[ -]?on|hook[ -]+(?:back(?:ed|ing)|(?:and|&)[ -]+loop)|velcro|heat[ -]?seal(?:ed)?|(?:self[ -]?)?adhesive|peel[ -]+(?:and|&)[ -]+stick)\b/;
  // An exclusion can apply to the whole phrase, e.g. "no adhesive or iron-on".
  const join = /\s+(?:backing\s+)?(?:and|or|nor)\s+/;
  const backing = new RegExp(backingName.source + '(?:' + join.source + backingName.source + ')*', 'gi');

  function hasBacking(text) {
    for (const match of text.matchAll(backing)) {
      const before = text.slice(0, match.index);
      // Care warnings are not a description of the backing on offer.
      if (/\b(?:not|no|neither|never|don['’]t|cannot|can['’]t|without|avoid)(?:\s+(?:an?|the|be|use|to|for|suitable|available|ever|directly))*\s*$/i.test(before)) continue;
      const after = text.slice(match.index + match[0].length);
      if (/^\s+(?:backings?\s+)?(?:(?:is|are)\s+)?(?:unavailable|not\s+(?:included|available|offered|supported))/i.test(after)) continue;
      return true;
    }
    return false;
  }

  function hasMeasurement(description) {
    // Normalize fraction glyphs and inch marks without changing the seller's text.
    const text = description.normalize('NFKC')
      .replaceAll('⁄', '/').replaceAll('′′', '"')
      .replace(/(\d)-(?=\d+\/\d+)/g, '$1 ');
    const measurements = /(?:^|[^\d./-])(\d+(?:\/\d+)?|\d*\.\d+)\s*-?\s*(?:["”]|(?:mm|cm|(?:milli|centi)met(?:er|re)s?|inch(?:es)?|in)\b)/gi;
    for (const match of text.matchAll(measurements)) {
      const [amount, divisor = 1] = match[1].split('/').map(Number);
      if (!(amount > 0 && divisor > 0)) continue;
      // "In" can be a preposition, as in "only 2 in stock".
      if (/\s+in$/i.test(match[0])) {
        const rest = text.slice(match.index + match[0].length);
        if (/^\s*,/.test(rest)) {
          const prefix = text.slice(0, match.index + match[0].indexOf(match[1]));
          if (!/(?:\b(?:size|width|height|length|diameter|measures?)\s*[:=]?|\d\s*(?:x|×|by))\s*$/i.test(prefix)) continue;
        }
        const nextWord = rest.match(/^\s+([a-z]+)/i)?.[1];
        if (nextWord && !/^(wide|long|tall|high|across|diameter|square|round|size|patch|x|by)$/i.test(nextWord)) continue;
      }
      return true;
    }
    return false;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim().replace(/\s+/g, ' ').replace(/[‐‑–]/g, '-');
    const notes = [];

    if (description.length < 75) {
      notes.push('Add enough detail for a buyer to identify the design and its intended use.');
    }
    if (patch.test(`${title} ${description}`) && !hasBacking(description)) {
      notes.push('Specify the actual backing in the description, such as sew-on or iron-on.');
    }
    if (!hasMeasurement(description)) {
      notes.push('Include the verified dimensions with units in the description.');
    }

    const summary = document.createElement('p');
    summary.textContent = notes.length
      ? `${notes.length} ${notes.length === 1 ? 'detail' : 'details'} to review`
      : 'This example passed the three demo checks.';
    feedback.replaceChildren(summary);

    if (notes.length) {
      const list = document.createElement('ul');
      for (const note of notes) {
        const item = document.createElement('li');
        item.textContent = note;
        list.append(item);
      }
      feedback.append(list);
    }
  });
})();
