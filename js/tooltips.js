window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.Tooltips = (() => {
  let popoverEl = null;
  let activeTrigger = null;
  let hideTimer = null;
  let pinnedByClick = false;

  function init() {
    popoverEl = document.getElementById('tooltip-popover');
    if (!popoverEl) return;

    // Event delegation for hover (desktop) and click/tap (mobile & desktop)
    document.addEventListener('mouseover', (e) => {
      const btn = e.target.closest('.pt-help-btn');
      if (btn) {
        clearTimeout(hideTimer);
        if (!pinnedByClick) {
          show(btn, btn.getAttribute('data-term'));
        }
      }
    });

    document.addEventListener('mouseout', (e) => {
      const btn = e.target.closest('.pt-help-btn');
      if (btn && !pinnedByClick) {
        scheduleHide();
      }
    });

    popoverEl.addEventListener('mouseenter', () => {
      clearTimeout(hideTimer);
    });

    popoverEl.addEventListener('mouseleave', () => {
      if (!pinnedByClick) scheduleHide();
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.pt-help-btn');
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        if (activeTrigger === btn && pinnedByClick && !popoverEl.classList.contains('hidden')) {
          hide();
        } else {
          pinnedByClick = true;
          show(btn, btn.getAttribute('data-term'));
        }
        return;
      }

      if (!e.target.closest('#tooltip-popover')) {
        hide();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hide();
    });

    window.addEventListener('scroll', () => {
      if (activeTrigger && !popoverEl.classList.contains('hidden')) {
        positionPopover(activeTrigger);
      }
    }, true);
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!pinnedByClick) hide();
    }, 180);
  }

  function hide() {
    if (!popoverEl) return;
    popoverEl.classList.add('hidden');
    activeTrigger = null;
    pinnedByClick = false;
  }

  function show(triggerEl, termKey) {
    const glossary = window.OrganizaPT.Data.GLOSSARY;
    const entry = glossary[termKey];
    if (!entry || !popoverEl) return;

    activeTrigger = triggerEl;
    popoverEl.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-1.5">
        <div class="font-bold text-teal-300 text-xs leading-snug">${escapeHtml(entry.pt)}</div>
        <button type="button" onclick="OrganizaPT.Tooltips.hide()" class="text-slate-400 hover:text-white text-xs leading-none p-0.5" aria-label="Fechar">✕</button>
      </div>
      <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-semibold text-[11px] mb-2">
        <span>🇧🇷</span>
        <span>${escapeHtml(entry.br)}</span>
      </div>
      <p class="text-slate-200 text-xs leading-relaxed">${escapeHtml(entry.desc)}</p>
      ${
        entry.url
          ? `<a href="${entry.url}" target="_blank" rel="noopener noreferrer" class="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200 underline">
              Abrir site oficial ↗
            </a>`
          : ''
      }
    `;

    popoverEl.classList.remove('hidden');
    positionPopover(triggerEl);
  }

  function positionPopover(triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    const popRect = popoverEl.getBoundingClientRect();
    const pad = 12;

    let top = rect.bottom + 8;
    if (top + popRect.height > window.innerHeight - pad) {
      top = rect.top - popRect.height - 8;
    }
    if (top < pad) top = pad;

    let left = rect.left + rect.width / 2 - popRect.width / 2;
    if (left + popRect.width > window.innerWidth - pad) {
      left = window.innerWidth - popRect.width - pad;
    }
    if (left < pad) left = pad;

    popoverEl.style.top = `${Math.round(top)}px`;
    popoverEl.style.left = `${Math.round(left)}px`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Renders a term with an interactive "?" help button beside it.
   */
  function term(termKey, displayLabel) {
    const label = displayLabel || termKey;
    return `<span class="pt-term-badge"><span>${escapeHtml(label)}</span><button type="button" class="pt-help-btn" data-term="${escapeHtml(termKey)}" aria-label="Ajuda sobre ${escapeHtml(termKey)}" title="Clique ou passe o mouse para ver o equivalente no Brasil">?</button></span>`;
  }

  /**
   * Renders just the "?" help button for a term.
   */
  function icon(termKey) {
    return `<button type="button" class="pt-help-btn ml-1" data-term="${escapeHtml(termKey)}" aria-label="Ajuda sobre ${escapeHtml(termKey)}" title="Ver explicação de ${escapeHtml(termKey)}">?</button>`;
  }

  return {
    init,
    term,
    icon,
    show,
    hide,
    escapeHtml
  };
})();
