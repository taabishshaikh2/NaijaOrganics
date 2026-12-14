/**
 * Naija ORGANICS — Self-Contained Shopify OS 2.0 PDP Controller
 * Coordinates:
 * - Gallery thumbnails, prev/next, touch swipe, zoom lightbox, and variant slide sync
 * - Pack size tile selection + URL ?variant= sync + single-SKU price rule
 * - Capsule quantity stepper + sticky mobile line-total sync
 * - Sense native <product-form> Add to Cart (triggers cart-notification / cart-drawer)
 * - Direct Checkout Buy It Now (/cart/{variantId}:{qty})
 * - Offer code copy-to-clipboard
 * - Ritual Details accordions
 * - Related Routine mobile carousel controls & AJAX Add to Cart
 */
(function () {
  'use strict';

  function formatMoney(paise, currencySymbol, currencyCodeEnabled, currencyIso) {
    const amount = Math.round((Number(paise) || 0) / 100);
    const formatted = (currencySymbol || '₹') + amount.toLocaleString('en-IN');
    return currencyCodeEnabled && currencyIso ? formatted + ' ' + currencyIso : formatted;
  }

  function initNaijaPdp(root) {
    if (!root || root.dataset.naijaInitialized === 'true') return;
    root.dataset.naijaInitialized = 'true';

    const isQuickAdd = Boolean(root.closest('quick-add-modal'));
    const dataScript = root.querySelector('[data-naija-product-json]');
    if (!dataScript) return;

    let payload;
    try {
      payload = JSON.parse(dataScript.textContent);
    } catch (e) {
      console.error('Naija PDP: invalid product JSON', e);
      return;
    }

    const variants = payload.variants || [];
    const currencySymbol = payload.currencySymbol || '₹';
    const currencyCodeEnabled = Boolean(payload.currencyCodeEnabled);
    const currencyIso = payload.currencyIso || '';
    let currentVariant =
      variants.find((v) => String(v.id) === String(payload.initialVariantId)) || variants[0];
    let qty = 1;
    let activeSlideIndex = 0;

    // Gallery elements
    const galleryRoot = root.querySelector('[data-naija-gallery]');
    const hideVariants = galleryRoot && galleryRoot.dataset.hideVariants === 'true';
    const imageZoomMode = (galleryRoot && galleryRoot.dataset.imageZoom) || 'lightbox';
    const slides = Array.from(root.querySelectorAll('[data-naija-slide]'));
    const thumbs = Array.from(root.querySelectorAll('[data-naija-thumb]'));
    const dots = Array.from(root.querySelectorAll('[data-naija-dot]'));
    const prevBtn = root.querySelector('[data-naija-gallery-prev]');
    const nextBtn = root.querySelector('[data-naija-gallery-next]');
    const viewport = root.querySelector('[data-naija-gallery-viewport]');
    const zoomBtn = root.querySelector('[data-naija-zoom-trigger]');
    const lightbox = root.querySelector('[data-naija-lightbox]');
    const lightboxImg = root.querySelector('[data-naija-lightbox-img]');
    const lightboxClose = root.querySelector('[data-naija-lightbox-close]');

    // Buy Box elements
    const packTiles = Array.from(root.querySelectorAll('[data-naija-pack-tile]'));
    const variantRadios = Array.from(root.querySelectorAll('[data-naija-variant-option]'));
    const variantSelects = Array.from(root.querySelectorAll('[data-naija-variant-select]'));
    const selectedLabelEl = root.querySelector('[data-naija-selected-label]');
    const priceEl = root.querySelector('[data-naija-price]');
    const compareEl = root.querySelector('[data-naija-compare]');
    const saveEl = root.querySelector('[data-naija-save]');
    const skuEl = root.querySelector('[data-naija-sku]');
    const variantInput = root.querySelector('product-form input[name="id"]');
    const qtyFormInput = root.querySelector('product-form input[name="quantity"]');
    const qtyValueEl = root.querySelector('[data-naija-qty-value]');
    const qtyMinusBtn = root.querySelector('[data-naija-qty-minus]');
    const qtyPlusBtn = root.querySelector('[data-naija-qty-plus]');
    const desktopAtcBtn = root.querySelector('[data-naija-desktop-atc]');
    const desktopBuyBtn = root.querySelector('[data-naija-buy-now]');

    // Sticky Mobile Dock (rendered inside root)
    const stickyPriceEl = root.querySelector('[data-naija-sticky-price]');
    const stickyAtcBtn = root.querySelector('[data-naija-sticky-atc]');
    const stickyBuyBtn = root.querySelector('[data-naija-sticky-buy]');

    function syncVariantMediaVisibility() {
      if (!hideVariants || !currentVariant) return;
      const activeMediaId = currentVariant.featuredMediaId ? String(currentVariant.featuredMediaId) : null;

      slides.forEach((slide, idx) => {
        const isVarMedia = slide.dataset.variantMedia === 'true';
        const mediaId = slide.dataset.mediaId ? String(slide.dataset.mediaId) : null;
        const shouldHide = isVarMedia && mediaId !== activeMediaId;
        slide.classList.toggle('is-variant-hidden', shouldHide);
        if (thumbs[idx]) thumbs[idx].classList.toggle('is-variant-hidden', shouldHide);
        if (dots[idx]) dots[idx].style.display = shouldHide ? 'none' : '';
      });
    }

    function setActiveSlide(index, direction = 1) {
      if (!slides.length) return;
      let target = ((index % slides.length) + slides.length) % slides.length;

      if (hideVariants) {
        let guard = 0;
        while (slides[target].classList.contains('is-variant-hidden') && guard < slides.length) {
          target = ((target + direction) % slides.length + slides.length) % slides.length;
          guard++;
        }
      }

      activeSlideIndex = target;

      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === activeSlideIndex);
        slide.classList.remove('is-hover-zoom');
      });
      thumbs.forEach((thumb, i) => {
        const isActive = i === activeSlideIndex;
        thumb.classList.toggle('is-active', isActive);
        thumb.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === activeSlideIndex);
      });

      if (zoomBtn) {
        const currentSlide = slides[activeSlideIndex];
        const isImageSlide = currentSlide && currentSlide.dataset.slideType === 'image';
        const hideOnDesktopHover = imageZoomMode === 'hover' && window.innerWidth >= 990;
        zoomBtn.hidden = imageZoomMode === 'none' || !isImageSlide || hideOnDesktopHover;
      }
    }

    function updatePricingAndActions() {
      if (!currentVariant) return;

      // Update variant input & quantity input on Sense's <product-form>
      if (variantInput) {
        variantInput.value = currentVariant.id;
        variantInput.disabled = !currentVariant.available;
      }
      if (qtyFormInput) {
        qtyFormInput.value = String(qty);
      }

      // Main price
      if (priceEl) {
        priceEl.textContent = formatMoney(
          currentVariant.price,
          currencySymbol,
          currencyCodeEnabled,
          currencyIso
        );
      }

      // Strictly show compare-at & savings ONLY for multi-pack variants
      const showSavings =
        Boolean(currentVariant.isMultiPack) &&
        currentVariant.compareAtPrice &&
        currentVariant.compareAtPrice > currentVariant.price;

      if (compareEl) {
        compareEl.hidden = !showSavings;
        if (showSavings) {
          compareEl.textContent = formatMoney(
            currentVariant.compareAtPrice,
            currencySymbol,
            currencyCodeEnabled,
            currencyIso
          );
        }
      }
      if (saveEl) {
        saveEl.hidden = !showSavings;
        if (showSavings) {
          const diff = currentVariant.compareAtPrice - currentVariant.price;
          saveEl.textContent =
            'Save ' + formatMoney(diff, currencySymbol, currencyCodeEnabled, currencyIso);
        }
      }

      if (selectedLabelEl) {
        selectedLabelEl.textContent = currentVariant.title;
      }

      if (skuEl) {
        skuEl.textContent = currentVariant.sku || '';
        skuEl.hidden = !currentVariant.sku;
      }

      // Update Sticky Mobile Price (live price × qty)
      if (stickyPriceEl) {
        stickyPriceEl.textContent = formatMoney(
          currentVariant.price * qty,
          currencySymbol,
          currencyCodeEnabled,
          currencyIso
        );
      }

      // Availability states
      const unavailable = !currentVariant.available;
      if (desktopAtcBtn) {
        desktopAtcBtn.disabled = unavailable;
        desktopAtcBtn.setAttribute('aria-disabled', unavailable ? 'true' : 'false');
        const label = desktopAtcBtn.querySelector('[data-naija-atc-text]');
        if (label) label.textContent = unavailable ? 'Sold Out' : 'Add to Cart';
      }
      if (stickyAtcBtn) {
        stickyAtcBtn.disabled = unavailable;
        stickyAtcBtn.textContent = unavailable ? 'Sold Out' : 'Add to Cart';
      }
      const liveBuyBtn = root.querySelector('[data-naija-buy-now]');
      const liveStickyBuyBtn = root.querySelector('[data-naija-sticky-buy]');
      if (liveBuyBtn) liveBuyBtn.disabled = unavailable;
      if (liveStickyBuyBtn) liveStickyBuyBtn.disabled = unavailable;

      // Pack tiles active state
      packTiles.forEach((tile) => {
        const active = String(tile.dataset.variantId) === String(currentVariant.id);
        tile.classList.toggle('is-active', active);
        tile.setAttribute('aria-checked', active ? 'true' : 'false');
      });
    }

    function selectVariant(variantId, syncUrl = true) {
      const next = variants.find((v) => String(v.id) === String(variantId));
      if (!next) return;
      currentVariant = next;
      updatePricingAndActions();
      syncVariantMediaVisibility();

      if (typeof next.slideIndex === 'number' && next.slideIndex >= 0) {
        setActiveSlide(next.slideIndex, 1);
      } else if (hideVariants) {
        setActiveSlide(activeSlideIndex, 1);
      }

      if (syncUrl && !isQuickAdd && window.history && window.history.replaceState) {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', next.id);
        window.history.replaceState({}, '', url.toString());
      }
    }

    function setQty(nextQty) {
      qty = Math.max(1, Number(nextQty) || 1);
      if (qtyValueEl) qtyValueEl.textContent = String(qty);
      if (qtyMinusBtn) qtyMinusBtn.disabled = qty <= 1;
      updatePricingAndActions();
    }

    function handleDirectCheckout() {
      if (!currentVariant || !currentVariant.available) return;
      const rootUrl = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
      window.location.href = `${rootUrl}cart/${currentVariant.id}:${qty}`;
    }

    // Bind gallery events
    thumbs.forEach((thumb, idx) => {
      thumb.addEventListener('click', () => setActiveSlide(idx, 1));
    });
    dots.forEach((dot, idx) => {
      dot.addEventListener('click', () => setActiveSlide(idx, 1));
    });
    if (prevBtn) prevBtn.addEventListener('click', () => setActiveSlide(activeSlideIndex - 1, -1));
    if (nextBtn) nextBtn.addEventListener('click', () => setActiveSlide(activeSlideIndex + 1, 1));

    // Desktop hover zoom
    if (imageZoomMode === 'hover') {
      slides.forEach((slide) => {
        if (slide.dataset.slideType !== 'image') return;
        const img = slide.querySelector('img');
        if (!img) return;
        slide.addEventListener('mousemove', (e) => {
          if (window.innerWidth < 990) return;
          const rect = slide.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 100;
          const y = ((e.clientY - rect.top) / rect.height) * 100;
          img.style.transformOrigin = `${x}% ${y}%`;
          slide.classList.add('is-hover-zoom');
        });
        slide.addEventListener('mouseleave', () => {
          slide.classList.remove('is-hover-zoom');
        });
      });
    }

    // Touch swipe on mobile gallery
    if (viewport) {
      let touchStartX = null;
      viewport.addEventListener(
        'touchstart',
        (e) => {
          touchStartX = e.touches[0].clientX;
        },
        { passive: true }
      );
      viewport.addEventListener(
        'touchend',
        (e) => {
          if (touchStartX === null) return;
          const diff = touchStartX - e.changedTouches[0].clientX;
          if (Math.abs(diff) > 36) {
            if (diff > 0) setActiveSlide(activeSlideIndex + 1, 1);
            else setActiveSlide(activeSlideIndex - 1, -1);
          }
          touchStartX = null;
        },
        { passive: true }
      );
    }

    // Lightbox (portal to document.body so sticky column stacking contexts never clip it)
    if (!isQuickAdd && zoomBtn && lightbox && lightboxImg && imageZoomMode !== 'none') {
      if (lightbox.id) {
        document.querySelectorAll('body > [data-naija-lightbox]').forEach((stale) => {
          if (stale !== lightbox && stale.id === lightbox.id) stale.remove();
        });
      }
      if (lightbox.parentNode !== document.body) {
        document.body.appendChild(lightbox);
      }

      zoomBtn.addEventListener('click', () => {
        const currentSlide = slides[activeSlideIndex];
        if (!currentSlide || currentSlide.dataset.slideType !== 'image') return;
        const img = currentSlide.querySelector('img');
        if (!img) return;
        lightboxImg.src = img.dataset.zoomSrc || img.currentSrc || img.src;
        lightboxImg.alt = img.alt || '';
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
      });

      const closeLightbox = () => {
        lightbox.hidden = true;
        document.body.style.overflow = '';
      };
      if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
      lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !lightbox.hidden) closeLightbox();
      });
    }

    // Pack tiles
    packTiles.forEach((tile) => {
      tile.addEventListener('click', () => selectVariant(tile.dataset.variantId, true));
    });

    // Sense-style button/dropdown variant pickers
    function matchVariantFromOptions() {
      const optionContainers = Array.from(root.querySelectorAll('[data-naija-option-index]'));
      if (!optionContainers.length) return;
      const chosen = optionContainers.map((el) => {
        if (el.tagName === 'SELECT') return el.value;
        const checked = el.querySelector('input[type="radio"]:checked');
        return checked ? checked.value : '';
      });
      const match = variants.find(
        (v) =>
          Array.isArray(v.options) &&
          v.options.length === chosen.length &&
          v.options.every((opt, idx) => opt === chosen[idx])
      );
      if (match) selectVariant(match.id, true);
    }

    variantRadios.forEach((radio) => {
      radio.addEventListener('change', matchVariantFromOptions);
    });
    variantSelects.forEach((sel) => {
      sel.addEventListener('change', matchVariantFromOptions);
    });

    // Quantity stepper
    if (qtyMinusBtn) qtyMinusBtn.addEventListener('click', () => setQty(qty - 1));
    if (qtyPlusBtn) qtyPlusBtn.addEventListener('click', () => setQty(qty + 1));

    // Direct Checkout Buy It Now
    if (desktopBuyBtn) desktopBuyBtn.addEventListener('click', handleDirectCheckout);
    if (stickyBuyBtn) stickyBuyBtn.addEventListener('click', handleDirectCheckout);

    // Sticky mobile Add to Cart triggers Sense's native <product-form> submit
    if (stickyAtcBtn && desktopAtcBtn) {
      stickyAtcBtn.addEventListener('click', () => {
        if (!desktopAtcBtn.disabled) {
          desktopAtcBtn.click();
        }
      });
    }

    // Offer code copy buttons
    root.querySelectorAll('[data-naija-copy-code]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.naijaCopyCode || '';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(code);
          } else {
            const ta = document.createElement('textarea');
            ta.value = code;
            ta.setAttribute('readonly', '');
            ta.style.position = 'absolute';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
        } catch (_) {
          // Ignore clipboard errors in non-HTTPS contexts
        }
        const label = btn.querySelector('[data-naija-copy-label]');
        btn.classList.add('is-copied');
        if (label) label.textContent = 'Copied';
        setTimeout(() => {
          btn.classList.remove('is-copied');
          if (label) label.textContent = 'Copy';
        }, 2200);
      });
    });

    // Hide mobile sticky bar whenever the inline buy buttons are visible on screen
    const stickyBar = root.querySelector('.naija-sticky-atc');
    const inlineCtas = root.querySelector('.naija-desktop-ctas');
    if (!isQuickAdd && stickyBar && inlineCtas) {
      const setStickyHidden = (hidden) => {
        stickyBar.classList.toggle('is-hidden', hidden);
        stickyBar.setAttribute('aria-hidden', hidden ? 'true' : 'false');
      };

      const checkInitialInlineVisibility = () => {
        const rect = inlineCtas.getBoundingClientRect();
        const visible = rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
        setStickyHidden(visible);
      };
      checkInitialInlineVisibility();

      if (typeof IntersectionObserver === 'function') {
        const stickyObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => setStickyHidden(entry.isIntersecting));
          },
          { threshold: 0.15 }
        );
        stickyObserver.observe(inlineCtas);
      } else {
        window.addEventListener('scroll', checkInitialInlineVisibility, { passive: true });
      }
    }

    // Initial state sync
    syncVariantMediaVisibility();
    if (currentVariant && typeof currentVariant.slideIndex === 'number' && currentVariant.slideIndex >= 0) {
      setActiveSlide(currentVariant.slideIndex, 1);
    } else {
      setActiveSlide(0, 1);
    }
    setQty(1);
  }

  function initAccordions(scope) {
    (scope || document).querySelectorAll('[data-naija-accordions]').forEach((group) => {
      if (group.dataset.naijaBound === 'true') return;
      group.dataset.naijaBound = 'true';

      const items = Array.from(group.querySelectorAll('[data-naija-accordion-item]'));
      items.forEach((item) => {
        const btn = item.querySelector('[data-naija-accordion-trigger]');
        if (!btn) return;
        btn.addEventListener('click', () => {
          const isCurrentlyOpen = item.classList.contains('is-open');
          items.forEach((other) => {
            other.classList.remove('is-open');
            const otherBtn = other.querySelector('[data-naija-accordion-trigger]');
            if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          });
          if (!isCurrentlyOpen) {
            item.classList.add('is-open');
            btn.setAttribute('aria-expanded', 'true');
          }
        });
      });
    });
  }

  function initRoutineSection(scope) {
    (scope || document).querySelectorAll('[data-naija-routine]').forEach((section) => {
      if (section.dataset.naijaBound === 'true') return;
      section.dataset.naijaBound = 'true';

      section.addEventListener('click', async (e) => {
        const prev = e.target.closest('[data-naija-routine-prev]');
        if (prev) {
          const track = section.querySelector('[data-naija-routine-track]');
          if (track) track.scrollBy({ left: -Math.round(track.clientWidth * 0.7), behavior: 'smooth' });
          return;
        }

        const next = e.target.closest('[data-naija-routine-next]');
        if (next) {
          const track = section.querySelector('[data-naija-routine-track]');
          if (track) track.scrollBy({ left: Math.round(track.clientWidth * 0.7), behavior: 'smooth' });
          return;
        }

        const btn = e.target.closest('[data-naija-routine-atc]');
        if (!btn || btn.disabled) return;

        const variantId = btn.dataset.variantId;
        if (!variantId) return;

        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Adding...';

        const cartEl =
          document.querySelector('cart-notification') || document.querySelector('cart-drawer');
        const body = { id: Number(variantId), quantity: 1 };
        if (cartEl && typeof cartEl.getSectionsToRender === 'function') {
          body.sections = cartEl.getSectionsToRender().map((s) => s.id);
          body.sections_url = window.location.pathname;
        }

        try {
          const addUrl =
            (window.routes && window.routes.cart_add_url) ||
            ((window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/') +
              'cart/add.js';

          const res = await fetch(addUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
            },
            body: JSON.stringify(body),
          });
          const data = await res.json();

          if (!res.ok || data.status) {
            btn.textContent = 'Unavailable';
            setTimeout(() => {
              btn.textContent = originalText;
              btn.disabled = false;
            }, 1600);
            return;
          }

          if (typeof publish === 'function' && window.PUB_SUB_EVENTS) {
            publish(PUB_SUB_EVENTS.cartUpdate, {
              source: 'naija-routine',
              productVariantId: variantId,
              cartData: data,
            });
          }

          if (cartEl && typeof cartEl.renderContents === 'function') {
            if (cartEl.classList.contains('is-empty')) cartEl.classList.remove('is-empty');
            cartEl.renderContents(data);
          } else {
            window.location.href = (window.routes && window.routes.cart_url) || '/cart';
          }

          btn.textContent = 'Added';
          setTimeout(() => {
            btn.textContent = originalText;
            btn.disabled = false;
          }, 1200);
        } catch (err) {
          console.error('Naija routine ATC error:', err);
          btn.textContent = originalText;
          btn.disabled = false;
        }
      });
    });
  }

  function enhanceJudgemeBadges(scope) {
    const rows = (scope || document).querySelectorAll('.naija-rating-row');
    rows.forEach((row) => {
      const renderScore = () => {
        row.querySelectorAll('.jdgm-prev-badge').forEach((badge) => {
          if (badge.querySelector('.naija-jdgm-avg')) return;
          const raw = parseFloat(badge.dataset.averageRating || badge.getAttribute('data-average-rating') || '');
          if (!Number.isFinite(raw) || raw <= 0) return;
          const stars = badge.querySelector('.jdgm-prev-badge__stars');
          const avgEl = document.createElement('span');
          avgEl.className = 'naija-jdgm-avg';
          avgEl.textContent = raw.toFixed(1);
          if (stars && stars.parentNode) {
            stars.insertAdjacentElement('afterend', avgEl);
          } else {
            badge.prepend(avgEl);
          }
        });
      };

      renderScore();
      if (row.dataset.naijaJdgmObserved !== 'true' && typeof MutationObserver === 'function') {
        row.dataset.naijaJdgmObserved = 'true';
        const observer = new MutationObserver(() => renderScore());
        observer.observe(row, { childList: true, subtree: true });
      }
    });
  }

  function initMadeCarousel(scope) {
    (scope || document).querySelectorAll('[data-naija-made-carousel]').forEach((section) => {
      if (section.dataset.naijaBound === 'true') return;
      section.dataset.naijaBound = 'true';

      const stage = section.querySelector('.naija-made-stage');
      const track = section.querySelector('[data-naija-made-track]');
      const realSlides = Array.from(section.querySelectorAll('[data-naija-made-slide]'));
      if (!stage || !track || !realSlides.length) return;

      const count = realSlides.length;
      if (count === 1) {
        track.classList.add('is-single');
        realSlides[0].classList.add('is-center');
        return;
      }

      // Eager-load carousel images so side slides never pop in mid-glide
      realSlides.forEach((slide) => {
        slide.querySelectorAll('img').forEach((img) => {
          img.loading = 'eager';
        });
      });

      const makeClone = (sourceSlide) => {
        const clone = sourceSlide.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.dataset.naijaClone = 'true';
        clone.querySelectorAll('img').forEach((img) => {
          img.loading = 'eager';
        });
        return clone;
      };

      const cloneCount = 2;
      const headClones = [];
      for (let i = count - cloneCount; i < count; i += 1) {
        headClones.push(makeClone(realSlides[((i % count) + count) % count]));
      }
      const tailClones = [];
      for (let i = 0; i < cloneCount; i += 1) {
        tailClones.push(makeClone(realSlides[i % count]));
      }

      headClones.reverse().forEach((clone) => track.insertBefore(clone, track.firstChild));
      tailClones.forEach((clone) => track.appendChild(clone));

      const allSlides = Array.from(track.children);
      const prevBtn = section.querySelector('[data-naija-made-prev]');
      const nextBtn = section.querySelector('[data-naija-made-next]');
      const intervalMs = Math.max(2000, Number(section.dataset.autoscrollMs) || 4000);

      let pos = cloneCount;
      let timerId = null;
      let settleTimer = null;

      const syncClasses = () => {
        allSlides.forEach((slide, idx) => {
          slide.classList.remove('is-prev', 'is-center', 'is-next');
          if (idx === pos) {
            slide.classList.add('is-center');
          } else if (idx === pos - 1) {
            slide.classList.add('is-prev');
          } else if (idx === pos + 1) {
            slide.classList.add('is-next');
          }
        });
      };

      const applyTransform = () => {
        const target = allSlides[pos];
        if (!target) return;
        const offsetX = stage.clientWidth / 2 - (target.offsetLeft + target.offsetWidth / 2);
        track.style.transform = `translate3d(${offsetX}px, 0, 0)`;
      };

      const jumpInstant = (nextPos) => {
        pos = nextPos;
        track.classList.add('is-jumping');
        syncClasses();
        applyTransform();
        void track.offsetWidth;
        track.classList.remove('is-jumping');
      };

      const normalizeIfClone = () => {
        if (pos < cloneCount) {
          jumpInstant(pos + count);
        } else if (pos >= cloneCount + count) {
          jumpInstant(pos - count);
        }
      };

      const goTo = (nextPos) => {
        clearTimeout(settleTimer);
        const delta = nextPos - pos;
        if (pos < cloneCount || pos >= cloneCount + count) {
          normalizeIfClone();
          nextPos = pos + delta;
        }
        pos = Math.max(0, Math.min(allSlides.length - 1, nextPos));
        syncClasses();
        applyTransform();

        if (pos < cloneCount || pos >= cloneCount + count) {
          settleTimer = setTimeout(normalizeIfClone, 760);
        }
      };

      track.addEventListener('transitionend', (e) => {
        if (e.target !== track || e.propertyName !== 'transform') return;
        clearTimeout(settleTimer);
        normalizeIfClone();
      });

      const stopTimer = () => {
        if (timerId) {
          clearInterval(timerId);
          timerId = null;
        }
      };

      const startTimer = () => {
        stopTimer();
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        timerId = setInterval(() => {
          if (document.hidden) return;
          goTo(pos + 1);
        }, intervalMs);
      };

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          goTo(pos - 1);
          startTimer();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          goTo(pos + 1);
          startTimer();
        });
      }

      allSlides.forEach((slide, domIdx) => {
        slide.addEventListener('click', () => {
          if (domIdx === pos) return;
          goTo(domIdx);
          startTimer();
        });
      });

      // Smooth touch swipe support
      let touchStartX = null;
      stage.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches && e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            stopTimer();
          }
        },
        { passive: true }
      );
      stage.addEventListener(
        'touchend',
        (e) => {
          if (touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          touchStartX = null;
          if (Math.abs(dx) > 36) {
            goTo(dx < 0 ? pos + 1 : pos - 1);
          }
          startTimer();
        },
        { passive: true }
      );

      section.addEventListener('mouseenter', stopTimer);
      section.addEventListener('mouseleave', startTimer);
      section.addEventListener('focusin', stopTimer);
      section.addEventListener('focusout', startTimer);

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => jumpInstant(pos));
        ro.observe(stage);
      } else {
        window.addEventListener('resize', () => jumpInstant(pos));
      }

      jumpInstant(cloneCount);
      startTimer();
    });
  }

  function initVideoPlayers(scope) {
    (scope || document).querySelectorAll('[data-naija-video-player]').forEach((wrap) => {
      if (wrap.dataset.naijaBound === 'true') return;
      wrap.dataset.naijaBound = 'true';

      const video = wrap.querySelector('video');
      if (!video) return;

      video.muted = true;
      video.playsInline = true;
      video.loop = true;

      const syncState = () => {
        wrap.classList.toggle('is-paused', video.paused);
      };

      const togglePlay = () => {
        if (video.paused) {
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => syncState());
          }
        } else {
          video.pause();
        }
      };

      video.addEventListener('play', syncState);
      video.addEventListener('pause', syncState);
      wrap.addEventListener('click', (e) => {
        e.preventDefault();
        togglePlay();
      });

      // Attempt autoplay cleanly if browser deferred it
      if (video.paused) {
        const p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => syncState());
        }
      }
      syncState();
    });
  }

  function boot(scope) {
    (scope || document).querySelectorAll('[data-naija-pdp-root]').forEach(initNaijaPdp);
    initAccordions(scope);
    initMadeCarousel(scope);
    initVideoPlayers(scope);
    initRoutineSection(scope);
    enhanceJudgemeBadges(scope);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => boot(document));
  } else {
    boot(document);
  }

  // Re-initialize in Shopify Theme Editor when sections reload
  document.addEventListener('shopify:section:load', (e) => {
    boot(e.target);
  });
})();
