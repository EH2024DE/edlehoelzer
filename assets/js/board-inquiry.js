(() => {
  const form = document.querySelector('[data-board-inquiry]');
  if (!form) return;
  const isEnglish = document.documentElement.lang.toLowerCase().startsWith('en');
  const status = form.querySelector('[role="status"]');
  const submit = form.querySelector('[type="submit"]');
  let started = false;
  let pending = false;
  const track = name => window.EdleAnalytics?.track(name, {source: location.pathname, form_id: 'board_inquiry'});
  // Only catalog-backed, unavailable boards or explicitly unavailable variants can enter the remake flow.
  const remakeParams = new URLSearchParams(location.search);
  const remakeId = remakeParams.get('nachfertigung');
  const remakeVariantId = remakeParams.get('variante');
  const referenceNote = form.querySelector('[data-reference-note]');
  let remake = null;
  let externalReferenceChosen = false;
  const choose = (de, en) => isEnglish ? en : de;

  function remakeFields(product) {
    return `
      <fieldset class="boardInquiry__remake" data-remake-options>
        <legend>${choose('Wünsche für die Nachfertigung', 'Preferences for your remake')}</legend>
        <p data-remake-reference></p>
        <p>${choose(
          'Anfrage statt Bestellung: Wenn dieselbe Ausführung mit passendem Holz erneut machbar ist, können wir sie zum bisherigen Preis anbieten. Maserung und Farbe fallen bei jedem Stück etwas anders aus. Ohne Priorisierung rechnen wir mit 3–4 Wochen Fertigungszeit. Einen früheren Termin prüfen wir nur mit deiner Zustimmung zu einem möglichen Aufpreis. Änderungen und einen eventuellen Aufpreis nennen wir separat im Angebot. Ein Wunschtermin ist keine Zusage.',
          'This enquiry does not place an order. If we can make the same design again with suitable timber, we can offer it at the previous price. Grain and colour will vary between pieces. Allow 3–4 weeks for standard production. We only check an earlier date if you agree to a possible surcharge. We quote changes and any surcharge separately. A preferred date is not a guarantee.'
        )}</p>
        <div class="boardInquiry__fields">
          <label>${choose('Ausführung', 'Design')}<select name="remake_match">
            <option value="same">${choose('Wie die Vorlage, wenn möglich', 'Match the reference, if possible')}</option>
            <option value="similar">${choose('Ähnlich, mit meinen Änderungen', 'Similar, with my changes')}</option>
          </select></label>
          ${product.variants?.length ? `<label>${choose('Variante der Vorlage', 'Reference version')}<select name="remake_variant"><option value="">${choose('Noch offen', 'Not sure yet')}</option></select></label>` : ''}
          <label>${choose('Saftrille', 'Juice groove')}<select name="remake_groove">
            <option value="">${choose('Wie bei der Vorlage / noch offen', 'As in the reference / not sure yet')}</option>
            <option value="no">${choose('Nein', 'No')}</option><option value="yes">${choose('Ja', 'Yes')}</option>
          </select></label>
          <label data-remake-reservoir hidden>${choose('Auffangbecken (von vorn gesehen)', 'Juice well (viewed from the front)')}<select name="remake_reservoir" disabled>
            <option value="">${choose('Noch offen', 'Not sure yet')}</option><option value="none">${choose('Keins', 'None')}</option>
            <option value="front-left">${choose('Vorne links', 'Front left')}</option><option value="front-right">${choose('Vorne rechts', 'Front right')}</option>
          </select></label>
          <label>${choose('Gravur', 'Engraving')}<select name="remake_engraving">
            <option value="">${choose('Wie bei der Vorlage / noch offen', 'As in the reference / not sure yet')}</option>
            <option value="no">${choose('Nein', 'No')}</option><option value="yes">${choose('Ja', 'Yes')}</option>
          </select></label>
          <label data-remake-engraving-text hidden>${choose('Gravurtext (optional)', 'Engraving text (optional)')}<input name="remake_engraving_text" maxlength="160" disabled></label>
          <label>${choose('Gummifüße', 'Rubber feet')}<select name="remake_feet">
            <option value="">${choose('Wie bei der Vorlage / noch offen', 'As in the reference / not sure yet')}</option>
            <option value="no">${choose('Nein', 'No')}</option><option value="yes">${choose('Ja', 'Yes')}</option>
          </select></label>
          <label>${choose('Stückzahl', 'Quantity')}<input name="remake_quantity" type="number" min="1" step="1" value="1"></label>
          <label>${choose('Lieferland und Postleitzahl (optional)', 'Delivery country and postcode (optional)')}<input name="remake_shipping_area" maxlength="100" placeholder="${choose('Zum Beispiel: Deutschland, 35460', 'For example: Germany, 35460')}"></label>
          <label>${choose('Benötigt bis (optional)', 'Needed by (optional)')}<input name="remake_deadline" type="date"></label>
          <label>${choose('Wunschzeitraum', 'Preferred lead time')}<select name="remake_lead_time">
            <option value="">${choose('Flexibel / kein fester Termin', 'Flexible / no firm deadline')}</option>
            <option value="3-4-weeks">${choose('In drei bis vier Wochen (regulär)', 'In three to four weeks (standard)')}</option>
            <option value="under-3-weeks">${choose('In weniger als drei Wochen (mit Priorisierung)', 'In less than three weeks (priority)')}</option>
          </select></label>
        </div>
        <label class="boardInquiry__check"><input name="remake_rush" type="checkbox" value="check-priority" aria-describedby="remake-priority-note"> ${choose('Bitte prüft eine frühere Fertigung. Ein möglicher Aufpreis darf im Angebot stehen.', 'Please check whether earlier production is possible. You may include a surcharge in the quote.')}</label>
        <p id="remake-priority-note" data-remake-priority-note aria-live="polite" hidden>${choose('Für einen Termin in weniger als drei Wochen musst du die Priorisierung bestätigen oder einen späteren Termin wählen.', 'For a date in less than three weeks, confirm priority or choose a later date.')}</p>
        <label>${choose('Weitere Sonderwünsche (optional)', 'Other requests (optional)')}<textarea name="remake_notes" rows="3" maxlength="3000"></textarea></label>
      </fieldset>`;
  }

  function installRemake(product) {
    // All catalog values enter the DOM via value/textContent, never as markup.
    const name = isEnglish
      ? (product.displayNameEn || product.nameEn || product.displayName || product.name)
      : (product.displayName || product.name);
    const origin = 'https://edlehoelzer.de';
    const localPath = `${isEnglish ? '/en' : ''}${product.productPath}`;
    const details = [product.sizeLabel, product.thicknessLabel,
      isEnglish ? (product.materialEn || product.material) : product.material].filter(Boolean).join(' · ');
    const model = [name, product.listingId || product.id, origin + localPath, details].filter(Boolean).join(' · ');
    form.elements.message.closest('label').insertAdjacentHTML('afterend', remakeFields(product));
    const box = form.querySelector('[data-remake-options]');
    const summary = box.querySelector('[data-remake-reference]');
    const variants = form.elements.remake_variant;
    if (variants) {
      const entireBoardUnavailable = ['sold', 'unavailable'].includes(product.availabilityStatus);
      for (const v of product.variants.filter(v => entireBoardUnavailable || ['sold', 'unavailable'].includes(v.availabilityStatus))) {
        const label = isEnglish ? (v.nameEn || v.name) : (v.name || v.nameEn);
        if (!label) continue;
        const option = document.createElement('option');
        option.value = option.textContent = label;
        option.dataset.variantId = v.id;
        option.defaultSelected = option.selected = v.id === remakeVariantId;
        variants.append(option);
      }
      if (!Array.from(variants.options).some(option => option.defaultSelected)) variants.value = '';
    }
    const reference = form.elements.reference;
    reference.defaultValue = reference.value = model;
    const message = form.elements.message;
    const messageBefore = message.value;
    const originalPlaceholder = message.placeholder;
    const originalLabel = message.parentElement.firstChild;
    const originalLabelText = originalLabel.textContent;
    originalLabel.textContent = choose('Deine Anfrage (Pflichtfeld)', 'Your enquiry (required)');
    const initialMessage = choose('Könnt ihr mir dieses Brett nachfertigen?', 'Could you make this board again?');
    if (!messageBefore.trim()) message.value = initialMessage;
    message.defaultValue = initialMessage;
    const subject = form.elements.namedItem('_subject');
    const originalSubject = subject.value;
    subject.value = choose('Nachfertigungsanfrage über edlehoelzer.de', 'Board remake enquiry via edlehoelzer.de');
    const originalSubmit = submit.textContent;
    submit.textContent = choose('Nachfertigung unverbindlich anfragen', 'Send a no-obligation remake enquiry');
    const toggleOption = (field, trigger, selector) => {
      const match = trigger.value === 'yes';
      box.querySelector(selector).hidden = !match;
      field.disabled = !match;
      if (!match) field.value = '';
    };
    const variantSummary = () => {
      summary.textContent = [`${choose('Vorlage', 'Reference')}: ${name}`, details, variants?.value].filter(Boolean).join(' · ');
    };
    const setKnownGroove = (isDefault = false) => {
      const known = variants?.selectedOptions[0]?.dataset.variantId;
      if (known !== 'plain' && known !== 'groove') return;
      const value = known === 'groove' ? 'yes' : 'no';
      form.elements.remake_groove.value = value;
      if (isDefault) {
        for (const option of form.elements.remake_groove.options) option.defaultSelected = option.value === value;
      }
    };
    const priority = form.elements.remake_rush;
    const priorityNote = box.querySelector('[data-remake-priority-note]');
    const syncTiming = () => {
      const now = new Date();
      const earliestStandard = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 21);
      const deadline = form.elements.remake_deadline.valueAsNumber;
      const earlier = form.elements.remake_lead_time.value === 'under-3-weeks'
        || (Number.isFinite(deadline) && deadline < earliestStandard);
      priority.required = earlier;
      priorityNote.hidden = !earlier || priority.checked;
      priority.setCustomValidity(priorityNote.hidden ? '' : priorityNote.textContent.trim());
    };
    const sync = () => {
      variantSummary();
      syncTiming();
      toggleOption(form.elements.remake_reservoir, form.elements.remake_groove, '[data-remake-reservoir]');
      toggleOption(form.elements.remake_engraving_text, form.elements.remake_engraving, '[data-remake-engraving-text]');
    };
    variants?.addEventListener('change', () => setKnownGroove());
    setKnownGroove(true);
    sync();
    box.addEventListener('change', sync);
    box.addEventListener('input', syncTiming);
    remake = {
      sync,
      clear() {
        box.remove();
        reference.defaultValue = reference.value = '';
        message.defaultValue = '';
        if (message.value === initialMessage) message.value = messageBefore;
        originalLabel.textContent = originalLabelText;
        message.placeholder = originalPlaceholder;
        subject.value = originalSubject;
        submit.textContent = originalSubmit;
        remake = null;
      }
    };
  }

  if (remakeId && /^[a-z0-9][a-z0-9_-]{0,100}$/i.test(remakeId)) {
    fetch('/products.json')
      .then(response => response.ok ? response.json() : null)
      .then(catalog => {
        if (externalReferenceChosen) return;
        const product = catalog?.products?.find(p => p.id === remakeId && p.category === 'board'
          && (['sold', 'unavailable'].includes(p.availabilityStatus)
            || p.variants?.some(v => v.id === remakeVariantId && ['sold', 'unavailable'].includes(v.availabilityStatus)))
          && typeof p.productPath === 'string' && /^\/produkte\/[a-z0-9-]+\/$/.test(p.productPath)
          && (p.displayName || p.name));
        if (product) installRemake(product);
        else if (referenceNote) referenceNote.textContent = choose(
          'Die Vorlage konnte nicht geladen werden. Nenne das gewünschte Brett bitte in deiner Nachricht.',
          'The reference could not be loaded. Please name the board in your message.');
      })
      .catch(() => {
        if (!externalReferenceChosen && referenceNote) referenceNote.textContent = choose(
          'Die Vorlage konnte nicht geladen werden. Nenne das gewünschte Brett bitte in deiner Nachricht.',
          'The reference could not be loaded. Please name the board in your message.');
      });
  }

  form.addEventListener('input', () => {
    if (!started) { started = true; track('inquiry_form_start'); }
  });
  document.querySelectorAll('[data-inquiry-example]').forEach(link => link.addEventListener('click', () => {
    track('inquiry_reference_select');
    externalReferenceChosen = true;
    remake?.clear();
    form.elements.reference.value = link.dataset.inquiryExample;
    if (referenceNote) referenceNote.textContent = `${isEnglish ? 'Your reference' : 'Deine Referenz'}: ${link.dataset.inquiryExample}`;
  }));
  document.querySelectorAll('.customProjects__gallery').forEach(gallery => {
    const nav = document.createElement('div');
    nav.className = 'customProjects__navigation';
    const previous = document.createElement('button');
    const next = document.createElement('button');
    const position = document.createElement('span');
    previous.type = next.type = 'button';
    previous.textContent = '←';
    next.textContent = '→';
    previous.setAttribute('aria-label', isEnglish ? 'Previous project photo' : 'Vorheriges Projektfoto');
    next.setAttribute('aria-label', isEnglish ? 'Next project photo' : 'Nächstes Projektfoto');
    position.setAttribute('aria-live', 'polite');
    const images = [...gallery.querySelectorAll('img')];
    const index = () => Math.round(gallery.scrollLeft / (gallery.clientWidth + 12));
    const update = () => {
      const current = index();
      previous.disabled = current === 0;
      next.disabled = current >= images.length - 1;
      position.textContent = `${current + 1} / ${images.length}`;
    };
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    previous.onclick = () => gallery.scrollBy({left: -(gallery.clientWidth + 12), behavior});
    next.onclick = () => gallery.scrollBy({left: gallery.clientWidth + 12, behavior});
    gallery.addEventListener('scroll', update, {passive: true});
    nav.append(previous, position, next);
    gallery.after(nav);
    update();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    remake?.sync();
    if (pending || !form.reportValidity()) return;
    pending = true;
    track('inquiry_form_submit');
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = isEnglish ? 'Sending your enquiry...' : 'Deine Anfrage wird übermittelt …';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action, {method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'}, signal: controller.signal});
      if (!response.ok) throw new Error('submission');
      // Provider acceptance confirms submission, not delivery into an inbox.
      track('inquiry_form_success');
      form.reset();
      remake?.sync();
      if (referenceNote) referenceNote.textContent = '';
      status.textContent = isEnglish ? 'Thank you! Your enquiry has been submitted. We will email you about feasibility, budget and production time.' : 'Danke! Deine Anfrage wurde übermittelt. Wir melden uns per E-Mail zu Machbarkeit, Preisrahmen und Fertigungszeit.';
      started = false;
    } catch {
      track('inquiry_form_error');
      status.textContent = isEnglish ? 'Submission could not be confirmed. Your entries have been kept. Please try again or email us.' : 'Die Übermittlung konnte nicht bestätigt werden. Deine Eingaben bleiben erhalten. Bitte versuche es erneut oder schreibe uns per E-Mail.';
    } finally {
      clearTimeout(timeout);
      pending = false;
      submit.disabled = false;
      form.removeAttribute('aria-busy');
      status.focus();
    }
  });
})();
