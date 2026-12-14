(() => {
  if (window.__naijaHomeLoaded) return;
  window.__naijaHomeLoaded = true;

  function initHeroSliders(scope) {
    (scope || document).querySelectorAll('[data-naija-hero]').forEach((hero) => {
      if (hero.dataset.naijaBound === 'true') return;
      hero.dataset.naijaBound = 'true';

      const track = hero.querySelector('[data-naija-hero-track]');
      const slides = Array.from(hero.querySelectorAll('[data-naija-hero-slide]'));
      if (!track || slides.length <= 1) return;

      const dots = Array.from(hero.querySelectorAll('[data-naija-hero-dot]'));
      const prevBtn = hero.querySelector('[data-naija-hero-prev]');
      const nextBtn = hero.querySelector('[data-naija-hero-next]');
      const autoRotate = hero.dataset.autoRotate === 'true';
      const intervalMs = Math.max(2500, Number(hero.dataset.speedMs) || 5000);

      let index = 0;
      let timer = null;

      const goTo = (nextIdx) => {
        index = ((nextIdx % slides.length) + slides.length) % slides.length;
        track.style.transform = `translate3d(-${index * 100}%, 0, 0)`;
        dots.forEach((dot, i) => {
          dot.classList.toggle('is-active', i === index);
          dot.setAttribute('aria-current', i === index ? 'true' : 'false');
        });
      };

      const stop = () => {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
      };

      const start = () => {
        stop();
        if (!autoRotate) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        timer = setInterval(() => {
          if (!document.hidden) goTo(index + 1);
        }, intervalMs);
      };

      if (prevBtn) prevBtn.addEventListener('click', () => { goTo(index - 1); start(); });
      if (nextBtn) nextBtn.addEventListener('click', () => { goTo(index + 1); start(); });
      dots.forEach((dot, i) => dot.addEventListener('click', () => { goTo(i); start(); }));

      let touchX = null;
      hero.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) {
          touchX = e.touches[0].clientX;
          stop();
        }
      }, { passive: true });
      hero.addEventListener('touchend', (e) => {
        if (touchX === null || !e.changedTouches || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) > 40) goTo(dx < 0 ? index + 1 : index - 1);
        start();
      }, { passive: true });

      hero.addEventListener('mouseenter', stop);
      hero.addEventListener('mouseleave', start);
      goTo(0);
      start();
    });
  }

  function initConcernTabs(scope) {
    (scope || document).querySelectorAll('[data-naija-concerns]').forEach((sec) => {
      if (sec.dataset.naijaBound === 'true') return;
      sec.dataset.naijaBound = 'true';

      const tabs = Array.from(sec.querySelectorAll('[data-naija-concern-tab]'));
      const panels = Array.from(sec.querySelectorAll('[data-naija-concern-panel]'));
      if (!tabs.length) return;

      const activate = (id) => {
        tabs.forEach((tab) => {
          const active = tab.dataset.naijaConcernTab === id;
          tab.classList.toggle('is-active', active);
          tab.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        panels.forEach((panel) => {
          const active = panel.dataset.naijaConcernPanel === id;
          panel.classList.toggle('is-active', active);
          panel.hidden = !active;
        });
      };

      tabs.forEach((tab) => {
        tab.addEventListener('click', () => activate(tab.dataset.naijaConcernTab));
      });
    });
  }

  function initComparisonSliders(scope) {
    (scope || document).querySelectorAll('[data-naija-compare]').forEach((box) => {
      if (box.dataset.naijaBound === 'true') return;
      box.dataset.naijaBound = 'true';

      const divider = box.querySelector('[data-naija-compare-divider]');
      const minPct = 10;
      const maxPct = 90;
      let pct = Math.min(maxPct, Math.max(minPct, Number(box.dataset.initial) || 50));
      let dragging = false;

      const render = (nextPct) => {
        pct = Math.min(maxPct, Math.max(minPct, nextPct));
        box.style.setProperty('--naija-split', `${pct}%`);
        if (divider) divider.setAttribute('aria-valuenow', String(Math.round(pct)));
      };

      const updateFromClientX = (clientX) => {
        const rect = box.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = ((clientX - rect.left) / rect.width) * 100;
        render(ratio);
      };

      box.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.naija-compare__product')) return;
        dragging = true;
        box.setPointerCapture && box.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      });

      box.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        updateFromClientX(e.clientX);
      });

      const stopDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        box.releasePointerCapture && e.pointerId != null && box.releasePointerCapture(e.pointerId);
      };

      box.addEventListener('pointerup', stopDrag);
      box.addEventListener('pointercancel', stopDrag);

      if (divider) {
        divider.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); render(pct - 5); }
          if (e.key === 'ArrowRight') { e.preventDefault(); render(pct + 5); }
        });
      }

      render(pct);
    });
  }

  function initShoppableVideos(scope) {
    (scope || document).querySelectorAll('[data-naija-reels]').forEach((sec) => {
      if (sec.dataset.naijaBound === 'true') return;
      sec.dataset.naijaBound = 'true';

      const reels = Array.from(sec.querySelectorAll('[data-naija-reel]'));

      reels.forEach((reel) => {
        const media = reel.querySelector('[data-naija-reel-media]');
        const video = reel.querySelector('video');
        const durationEl = reel.querySelector('[data-naija-reel-duration]');
        if (!media || !video) return;

        if (durationEl && !durationEl.textContent.trim()) {
          const formatDuration = () => {
            if (!Number.isFinite(video.duration) || video.duration <= 0) return;
            const total = Math.round(video.duration);
            const mins = Math.floor(total / 60);
            const secs = String(total % 60).padStart(2, '0');
            durationEl.textContent = `${mins}:${secs}`;
            durationEl.hidden = false;
          };
          if (video.readyState >= 1) formatDuration();
          video.addEventListener('loadedmetadata', formatDuration, { once: true });
        }

        const sync = () => reel.classList.toggle('is-playing', !video.paused);
        video.addEventListener('play', sync);
        video.addEventListener('pause', sync);

        media.addEventListener('click', () => {
          if (video.paused) {
            reels.forEach((other) => {
              if (other === reel) return;
              const ov = other.querySelector('video');
              if (ov && !ov.paused) ov.pause();
            });
            video.muted = false;
            const p = video.play();
            if (p && typeof p.catch === 'function') {
              p.catch(() => {
                video.muted = true;
                video.play().catch(() => {});
              });
            }
          } else {
            video.pause();
          }
        });
      });
    });
  }

  function initStoryTimelines(scope) {
    (scope || document).querySelectorAll('[data-naija-story]').forEach((sec) => {
      if (sec.dataset.naijaBound === 'true') return;
      sec.dataset.naijaBound = 'true';

      const steps = Array.from(sec.querySelectorAll('[data-naija-story-step]'));
      const stageImgs = Array.from(sec.querySelectorAll('[data-naija-story-img]'));
      const countEl = sec.querySelector('[data-naija-story-count]');
      const eyebrowEl = sec.querySelector('[data-naija-story-eyebrow]');
      const titleEl = sec.querySelector('[data-naija-story-title]');
      const capEl = sec.querySelector('[data-naija-story-cap]');
      const stageFill = sec.querySelector('[data-naija-story-bar-fill]');
      const railFill = sec.querySelector('[data-naija-story-rail-fill]');
      if (!steps.length) return;

      let activeIdx = 0;

      const setActive = (idx, railPct) => {
        const clamped = Math.max(0, Math.min(steps.length - 1, idx));
        activeIdx = clamped;

        steps.forEach((step, i) => {
          step.classList.toggle('is-active', i === clamped);
          step.classList.toggle('is-passed', i <= clamped);
        });

        stageImgs.forEach((img, i) => {
          img.classList.toggle('is-active', i === clamped);
        });

        const activeStep = steps[clamped];
        if (countEl) {
          const totalPad = String(steps.length).padStart(2, '0');
          const curPad = String(clamped + 1).padStart(2, '0');
          countEl.textContent = `${curPad} / ${totalPad}`;
        }
        if (eyebrowEl) eyebrowEl.textContent = activeStep.dataset.eyebrow || '';
        if (titleEl) titleEl.textContent = activeStep.dataset.title || '';
        if (capEl) capEl.textContent = activeStep.dataset.caption || '';

        const pct = ((clamped + 1) / steps.length) * 100;
        if (stageFill) stageFill.style.width = `${pct}%`;

        if (railFill) {
          const fallbackPct = steps.length > 1 ? (clamped / (steps.length - 1)) * 100 : 100;
          const heightPct = typeof railPct === 'number' ? railPct : fallbackPct;
          railFill.style.height = `${Math.max(0, Math.min(100, heightPct))}%`;
        }
      };

      steps.forEach((step, i) => {
        step.addEventListener('click', () => {
          setActive(i);
          step.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });

      const onScroll = () => {
        const focusY = window.innerHeight * 0.5;
        let bestIdx = 0;
        steps.forEach((step, i) => {
          const node = step.querySelector('.naija-story__node') || step;
          if (node.getBoundingClientRect().top <= focusY) {
            bestIdx = i;
          }
        });

        const atBottom =
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
        const secRect = sec.getBoundingClientRect();
        if (atBottom && secRect.top < window.innerHeight * 0.85) {
          bestIdx = steps.length - 1;
        }

        let railPct = steps.length > 1 ? (bestIdx / (steps.length - 1)) * 100 : 100;
        if (steps.length > 1) {
          const firstNode = steps[0].querySelector('.naija-story__node') || steps[0];
          const lastNode = steps[steps.length - 1].querySelector('.naija-story__node') || steps[steps.length - 1];
          const startY = firstNode.getBoundingClientRect().top;
          const endY = lastNode.getBoundingClientRect().top;
          const span = endY - startY;
          if (span > 0) {
            const raw = ((focusY - startY) / span) * 100;
            railPct = atBottom && secRect.top < window.innerHeight * 0.85 ? 100 : Math.max(0, Math.min(100, raw));
          }
        }

        setActive(bestIdx, railPct);
      };

      let ticking = false;
      const scheduleScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          onScroll();
          ticking = false;
        });
      };

      window.addEventListener('scroll', scheduleScroll, { passive: true });
      window.addEventListener('resize', scheduleScroll, { passive: true });

      onScroll();
    });
  }

  function initDragScroll(scope) {
    (scope || document)
      .querySelectorAll('.naija-mobile-carousel, .naija-concerns__tabs')
      .forEach((el) => {
        if (el.dataset.naijaDragBound === 'true') return;
        el.dataset.naijaDragBound = 'true';

        el.addEventListener('dragstart', (e) => e.preventDefault());

        let isDown = false;
        let startX = 0;
        let startScroll = 0;
        let moved = false;

        el.addEventListener('pointerdown', (e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          isDown = true;
          moved = false;
          startX = e.clientX;
          startScroll = el.scrollLeft;
        });

        window.addEventListener('pointermove', (e) => {
          if (!isDown) return;
          const dx = e.clientX - startX;
          if (!moved && Math.abs(dx) > 6) {
            moved = true;
            el.classList.add('is-dragging');
          }
          if (moved) {
            el.scrollLeft = startScroll - dx;
          }
        });

        const endDrag = () => {
          if (!isDown) return;
          isDown = false;
          el.classList.remove('is-dragging');
          if (moved) {
            const suppressClick = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
            };
            el.addEventListener('click', suppressClick, { capture: true, once: true });
            setTimeout(() => {
              el.removeEventListener('click', suppressClick, { capture: true });
            }, 60);
          }
        };

        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
      });
  }

  function syncCartDiscount(scope) {
    const root = scope || document;
    const saved = (sessionStorage.getItem('naija_cart_discount') || '').trim();
    root.querySelectorAll('[data-naija-cd-promo]').forEach((promo) => {
      const form = document.getElementById('CartDrawer-Form');
      const entryWrap = promo.querySelector('[data-naija-cd-promo-entry]');
      const appliedWrap = promo.querySelector('[data-naija-cd-promo-applied]');
      const codeEl = promo.querySelector('[data-naija-cd-promo-code]');
      if (!entryWrap || !appliedWrap || !codeEl) return;

      if (saved) {
        codeEl.textContent = saved;
        entryWrap.hidden = true;
        entryWrap.style.display = 'none';
        appliedWrap.hidden = false;
        appliedWrap.style.display = 'flex';
        if (form) {
          let hiddenInput = form.querySelector('input[name="discount"]');
          if (!hiddenInput) {
            hiddenInput = document.createElement('input');
            hiddenInput.type = 'hidden';
            hiddenInput.name = 'discount';
            form.appendChild(hiddenInput);
          }
          hiddenInput.value = saved;
        }
      } else {
        codeEl.textContent = '';
        entryWrap.hidden = false;
        entryWrap.style.display = 'flex';
        appliedWrap.hidden = true;
        appliedWrap.style.display = 'none';
        if (form) {
          const hiddenInput = form.querySelector('input[name="discount"]');
          if (hiddenInput) hiddenInput.remove();
        }
      }
    });
  }

  function applyPromoFromWrap(promo) {
    const input = promo && promo.querySelector('[data-naija-cd-promo-input]');
    const code = input ? input.value.trim().toUpperCase() : '';
    if (!code) return;
    sessionStorage.setItem('naija_cart_discount', code);
    fetch(`/discount/${encodeURIComponent(code)}`).catch(() => {});
    syncCartDiscount(document);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const input = e.target.closest('[data-naija-cd-promo-input]');
    if (!input) return;
    e.preventDefault();
    applyPromoFromWrap(input.closest('[data-naija-cd-promo]'));
  });

  document.addEventListener('click', (e) => {
    const applyBtn = e.target.closest('[data-naija-cd-promo-apply]');
    if (applyBtn) {
      applyPromoFromWrap(applyBtn.closest('[data-naija-cd-promo]'));
      return;
    }

    const removeBtn = e.target.closest('[data-naija-cd-promo-remove]');
    if (removeBtn) {
      const promo = removeBtn.closest('[data-naija-cd-promo]');
      const input = promo && promo.querySelector('[data-naija-cd-promo-input]');
      if (input) input.value = '';
      sessionStorage.removeItem('naija_cart_discount');
      fetch('/discount/CLEAR').catch(() => {});
      syncCartDiscount(document);
    }
  });

  function boot(scope) {
    initHeroSliders(scope);
    initConcernTabs(scope);
    initComparisonSliders(scope);
    initShoppableVideos(scope);
    initStoryTimelines(scope);
    initDragScroll(scope);
    syncCartDiscount(scope);
  }

  if (typeof subscribe === 'function' && window.PUB_SUB_EVENTS) {
    subscribe(PUB_SUB_EVENTS.cartUpdate, () => {
      setTimeout(() => syncCartDiscount(document), 50);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => boot(document));
  } else {
    boot(document);
  }

  document.addEventListener('shopify:section:load', (e) => boot(e.target));
})();
