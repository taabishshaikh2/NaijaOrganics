(function () {
  'use strict';

  function initMobileDrawer(scope) {
    const root = scope || document;

    root.querySelectorAll('header-drawer').forEach((drawer) => {
      if (drawer.dataset.naijaMnavBound === 'true') return;
      drawer.dataset.naijaMnavBound = 'true';

      const mainDetails = drawer.querySelector('#Details-menu-drawer-container');
      const mainSummary = mainDetails ? mainDetails.querySelector(':scope > summary') : null;
      const closeBtn = drawer.querySelector('[data-naija-mnav-close]');
      const accordions = Array.from(drawer.querySelectorAll('[data-naija-mnav-acc]'));

      if (closeBtn && mainSummary) {
        const triggerClose = (e) => {
          e.preventDefault();
          mainSummary.click();
        };
        closeBtn.addEventListener('click', triggerClose);
        closeBtn.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') triggerClose(e);
        });
      }

      const setOpenState = (acc, isOpen) => {
        const trigger = acc.querySelector('[data-naija-mnav-trigger]');
        const panel = acc.querySelector('[data-naija-mnav-panel]');
        acc.classList.toggle('is-open', isOpen);
        if (trigger) trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        if (panel) panel.hidden = !isOpen;
      };

      accordions.forEach((acc) => {
        const trigger = acc.querySelector('[data-naija-mnav-trigger]');
        if (!trigger) return;

        const toggle = () => {
          const willOpen = !acc.classList.contains('is-open');
          accordions.forEach((other) => {
            if (other !== acc) setOpenState(other, false);
          });
          setOpenState(acc, willOpen);
        };

        trigger.addEventListener('click', toggle);
        trigger.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initMobileDrawer(document));
  } else {
    initMobileDrawer(document);
  }

  document.addEventListener('shopify:section:load', (e) => {
    initMobileDrawer(e.target);
  });
})();
