/* RAMZ: interactions and scroll animations (GSAP + ScrollTrigger + Lenis) */
(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const scene = window.RAMZ || {};

  // If the animation libraries did not load, fall back to a normal, fully visible page.
  if (!window.gsap || !window.ScrollTrigger) root.classList.remove('anim');
  const ANIM = root.classList.contains('anim');

  $('#year').textContent = new Date().getFullYear();

  /* ---------- Navigation ---------- */
  const header = $('.site-header');
  const nav = $('#nav');
  const toggle = $('.nav-toggle');
  let lenis = null;
  const setMenu = (open) => {
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    $('.nav-toggle-label').textContent = open ? 'Close' : 'Menu';
    if (open) lenis?.stop(); else lenis?.start();
  };
  toggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

  /* ---------- What is behind the header, and what the gradient should do ---------- */
  const hero = $('.hero');
  const contact = $('.contact');
  const toned = $$('[data-tone]');
  let lastY = 0;
  function onScroll() {
    const vh = innerHeight;
    const run = hero.offsetHeight - vh;
    const zoom = ANIM && scene.ready && run > 0 ? Math.min(1, Math.max(0, scrollY / run)) : 0;
    const atEnd = contact.getBoundingClientRect().top < vh * 1.15;
    scene.zoom = atEnd ? 0 : zoom;
    scene.end = atEnd ? 1 : 0;
    scene.covered = !atEnd && hero.getBoundingClientRect().bottom < -vh * 0.2;
    if (!ANIM) scene.draw?.();
    let tone = 'dark';
    toned.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top <= 48 && r.bottom > 48) tone = el.dataset.tone;
    });
    header.classList.toggle('on-light', tone === 'light');
    header.classList.toggle('is-solid', scrollY > run + 80);
    // step aside while reading down, come back on the way up
    if (Math.abs(scrollY - lastY) > 4) {
      header.classList.toggle('is-away', scrollY > lastY && scrollY > run + 80 && !root.classList.contains('menu-open'));
      lastY = scrollY;
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Services: the device takes the shape of the service being read ---------- */
  const device = $('.device');
  const services = $$('.svc');
  const seen = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    device.dataset.state = en.target.dataset.i;
    services.forEach((s) => s.classList.toggle('is-active', s === en.target));
  }), { rootMargin: innerWidth < 900 ? '-70% 0px -29% 0px' : '-50% 0px -49% 0px' });
  services.forEach((s) => seen.observe(s));

  // Small drawings only move while they are on screen
  const live = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-live', en.isIntersecting)));
  $$('.feat, .tech-row').forEach((el) => live.observe(el));

  /* ---------- Contact form ---------- */
  // Requests go straight to RAMZ's Gmail through Web3Forms.
  // The access key only lets someone send messages to RAMZ's inbox, so it is safe in public code.
  const FORM_ENDPOINT = 'https://api.web3forms.com/submit';
  const WEB3FORMS_KEY = 'cd57a4ce-d76e-4da2-9b2f-a33cd4508df8';
  // Every request is also saved to RAMZ's Google Form, which fills the shared Google Sheet.
  // If a question is deleted and added again in the Google Form, its entry number here must be updated.
  const GOOGLE_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLScQmoM0_-DQbhqabzNDzSgIQbTXbIRWdVIgN9nBw_0ZQkGkgQ/formResponse';
  const GOOGLE_FIELDS = {
    type: 'entry.1882442751',
    name: 'entry.219790216',
    email: 'entry.1407142976',
    company: 'entry.1999292319',
    message: 'entry.912592503',
  };
  const saveToSheet = (d) => {
    const body = new URLSearchParams();
    Object.entries(GOOGLE_FIELDS).forEach(([field, entry]) => body.set(entry, String(d.get(field) || '').trim()));
    // Google does not let a website read its answer, so the visitor's message depends on the email only
    fetch(GOOGLE_FORM, { method: 'POST', mode: 'no-cors', keepalive: true, body }).catch(() => {});
  };
  const form = $('#contact-form');
  const status = $('.form-status', form);
  const submitBtn = $('button[type="submit"]', form);
  const submitLabel = $('span', submitBtn);
  const setStatus = (text, isError = false) => {
    status.classList.toggle('is-error', isError);
    status.classList.toggle('is-success', !isError && !!text);
    status.textContent = text;
  };
  form.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true' && e.target.value.trim()) e.target.setAttribute('aria-invalid', 'false');
  });
  // The bolt fills as the required fields are completed
  const charge = () => {
    const need = $$('[required]', form);
    const done = need.filter((f) => f.value.trim() && f.checkValidity()).length;
    form.style.setProperty('--charge', (0.1 + 0.9 * done / need.length).toFixed(2));
  };
  form.addEventListener('input', charge);
  form.addEventListener('reset', () => setTimeout(charge));
  charge();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.classList.contains('is-sending')) return;
    let firstInvalid = null;
    $$('[required]', form).forEach((field) => {
      const ok = field.checkValidity() && field.value.trim() !== '';
      field.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (!ok && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) {
      setStatus('Add your name, a valid work email and a few words about your project, then send again.', true);
      firstInvalid.focus();
      return;
    }
    const d = new FormData(form);
    if (d.get('_honey')) return; // filled in by a spam bot
    const company = String(d.get('company') || '').trim();
    const payload = {
      access_key: WEB3FORMS_KEY,
      subject: `New ${d.get('type')} project from ${d.get('name')}${company ? ` (${company})` : ''}`,
      from_name: 'RAMZ website',
      replyto: d.get('email'),
      'Project type': d.get('type'),
      name: d.get('name'),
      email: d.get('email'),
      company: company || '-',
      message: d.get('message'),
    };
    form.classList.add('is-sending');
    submitBtn.disabled = true;
    submitLabel.textContent = 'Sending...';
    setStatus('');
    saveToSheet(d);
    const timer = new AbortController();
    const timeout = setTimeout(() => timer.abort(), 25000); // never leave a visitor waiting
    try {
      const res = await fetch(FORM_ENDPOINT, {
        signal: timer.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || String(out.success) !== 'true') throw new Error(out.message || 'Request failed');
      const first = String(d.get('name')).trim().split(/\s+/)[0];
      form.reset();
      $$('[aria-invalid]', form).forEach((f) => f.removeAttribute('aria-invalid'));
      setStatus(`Thanks, ${first}. Your project details are with us, and we will reply to your email within two working days.`);
    } catch (err) {
      setStatus('Your message could not be sent right now. Please email or call us using the details here, or try again in a few minutes.', true);
    } finally {
      clearTimeout(timeout);
      form.classList.remove('is-sending');
      submitBtn.disabled = false;
      submitLabel.textContent = 'Send project details';
    }
  });

  if (!ANIM) { $('.loader')?.remove(); return; }

  /* ================= Animated experience ================= */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  gsap.registerPlugin(ScrollTrigger);

  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  $$('a[href^="#"]:not(.skip)').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target === null || !lenis) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.4 });
    history.pushState(null, '', id === '#top' ? location.pathname : id);
  }));

  /* ---------- Intro: letters rise, the bolt strikes, the logo flies to its place ---------- */
  const loader = $('.loader');
  const heroLines = $$('.hero .ln > span');
  gsap.set(heroLines, { yPercent: 115 });
  gsap.set('.hero-foot > *', { y: 30, opacity: 0 });
  gsap.set('.nav, .nav-toggle', { opacity: 0 });

  const heroIn = () => gsap.timeline()
    .to(scene, { intro: 1, duration: 0.55, ease: 'power4.in' }, 0)
    .to(scene, { flash: 1, duration: 0.08 }, 0.5)
    .to(scene, { flash: 0, duration: 1.1, ease: 'power2.out' }, 0.6)
    .to(heroLines, { yPercent: 0, duration: 1.1, stagger: 0.09, ease: 'expo.out' }, 0.4)
    .to('.hero-foot > *', { y: 0, opacity: 1, duration: 0.9, stagger: 0.1, ease: 'expo.out' }, 0.75)
    .to('.nav, .nav-toggle', { opacity: 1, duration: 0.6, clearProps: 'opacity' }, 0.75);

  if (location.hash) { loader.remove(); heroIn(); } // came for one section: do not make them wait
  else {
    loader.style.animation = 'none';
    lenis?.stop();
    const big = $('.loader-logo');
    const letters = $$('use', big);
    const small = $('.brand-logo');
    gsap.set(small, { opacity: 0 });
    gsap.timeline()
      .fromTo(letters.slice(0, 3), { y: 345 }, { y: 0, duration: 0.8, stagger: 0.07, ease: 'expo.out' }, 0.1)
      .fromTo(letters[3], { y: -345 }, { y: 0, duration: 0.4, ease: 'power4.in' }, 0.35)
      .to(loader, { backgroundColor: '#A73147', duration: 0.06 }, 0.75)
      .to(loader, { backgroundColor: 'rgba(72,18,76,0)', duration: 0.9, ease: 'power2.out' }, 1.05)
      .add(() => {
        const a = big.getBoundingClientRect(), b = small.getBoundingClientRect();
        gsap.to(big, {
          x: b.left - a.left, y: b.top - a.top, scale: b.width / a.width, transformOrigin: '0 0',
          duration: 0.95, ease: 'expo.inOut',
          onComplete: () => { gsap.set(small, { clearProps: 'opacity' }); loader.remove(); lenis?.start(); },
        });
      }, 1.0)
      .add(heroIn, 1.25);
  }

  /* ---------- Hero copy leaves as the bolt opens ---------- */
  gsap.to('.hero-copy', {
    yPercent: -18, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: '45% bottom', scrub: true },
  });

  /* ---------- Section titles ---------- */
  $$('.rise').forEach((el) => gsap.from($$('.ln > span', el), {
    yPercent: 115, duration: 1.1, stagger: 0.09, ease: 'expo.out',
    scrollTrigger: { trigger: el, start: 'top 85%' },
  }));

  /* ---------- Statement: words light up ---------- */
  const st = $('.statement');
  const text = st.textContent.trim();
  st.innerHTML = `<span class="sr">${text}</span><span aria-hidden="true">${text.split(/\s+/).map((w) => `<i>${w}</i>`).join(' ')}</span>`;
  gsap.fromTo($$('i', st), { opacity: 0.16 }, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: st, start: 'top 78%', end: 'bottom 45%', scrub: true },
  });

  gsap.from('.feat', {
    y: 50, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out',
    scrollTrigger: { trigger: '.feats', start: 'top 82%' },
  });

  /* ---------- Process: bars grow with the scroll ---------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.steps', start: 'top 70%', end: 'bottom 95%', scrub: 0.6 } });
    $$('.step').forEach((step, i) => {
      tl.from($('.bar', step), { scaleY: 0, duration: 1, ease: 'power2.out' }, i * 0.6)
        .from($('.step-text', step), { y: 60, opacity: 0, duration: 0.7, ease: 'power2.out' }, i * 0.6 + 0.3);
    });
  });
  mm.add('(max-width: 899px)', () => {
    $$('.step').forEach((step) => gsap.from($('.bar', step), {
      scaleX: 0, ease: 'none', scrollTrigger: { trigger: step, start: 'top 90%', end: 'top 50%', scrub: 0.5 },
    }));
  });

  /* ---------- Work: pictures open out of the bolt ---------- */
  const BOLT = 'polygon(56.7% 20%, 66.3% 20%, 54.8% 48.3%, 58.5% 48.3%, 43.1% 80%, 33.7% 80%, 44.9% 51.7%, 41.2% 51.7%)';
  const FRAME = 'polygon(0% 0%, 94% 0%, 91.5% 46%, 100% 46%, 100% 100%, 6% 100%, 8.5% 54%, 0% 54%)';
  $$('.project').forEach((p) => {
    const art = $('.project-art', p);
    gsap.fromTo(art, { clipPath: BOLT }, {
      clipPath: FRAME, ease: 'power2.inOut',
      scrollTrigger: { trigger: art, start: 'top 80%', end: 'top 22%', scrub: 0.5 },
    });
    gsap.fromTo($('.project-slab', p), { clipPath: BOLT }, {
      clipPath: FRAME, ease: 'power2.inOut',
      scrollTrigger: { trigger: art, start: 'top 70%', end: 'top 14%', scrub: 0.5 },
    });
    gsap.fromTo($('img', art), { scale: 1.35 }, {
      scale: 1, ease: 'none', scrollTrigger: { trigger: art, start: 'top 80%', end: 'bottom 60%', scrub: 0.5 },
    });
    gsap.from($('.project-body', p).children, {
      y: 40, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out',
      scrollTrigger: { trigger: $('.project-body', p), start: 'top 80%' },
    });
  });

  /* ---------- Technology strips lean with the scroll speed ---------- */
  const lean = gsap.quickTo('.stack', 'skewX', { duration: 0.5, ease: 'power3' });
  ScrollTrigger.create({ trigger: '.stack', onUpdate: (s) => lean(gsap.utils.clamp(-10, 10, s.getVelocity() / -300)), onLeave: () => lean(0), onLeaveBack: () => lean(0) });
  ScrollTrigger.addEventListener('scrollEnd', () => lean(0));

  /* ---------- FAQ: animated open / close ---------- */
  $$('.faq details').forEach((d) => {
    const body = $('.faq-a', d);
    $('summary', d).addEventListener('click', (e) => {
      e.preventDefault();
      gsap.killTweensOf(body);
      const opening = !d.open || d.classList.contains('is-closing');
      d.classList.toggle('is-closing', !opening);
      if (opening) {
        const from = d.open ? body.offsetHeight : 0;
        d.open = true;
        gsap.fromTo(body, { height: from }, { height: 'auto', duration: 0.5, ease: 'expo.out', onComplete: () => ScrollTrigger.refresh() });
      } else {
        gsap.to(body, { height: 0, duration: 0.35, ease: 'power3.inOut', onComplete: () => {
          d.open = false; d.classList.remove('is-closing'); gsap.set(body, { clearProps: 'height' }); ScrollTrigger.refresh();
        } });
      }
    });
  });

  /* ---------- Contact + footer ---------- */
  gsap.from('.contact-form', {
    y: 90, opacity: 0, duration: 1.1, ease: 'expo.out',
    scrollTrigger: { trigger: '.contact-form', start: 'top 88%' },
  });
  const foot = $$('.footer-logo use');
  gsap.timeline({ scrollTrigger: { trigger: '.footer-logo', start: 'top 92%' } })
    .from(foot.slice(0, 3), { y: 345, duration: 1, stagger: 0.08, ease: 'expo.out' })
    .from(foot[3], { y: -345, duration: 0.45, ease: 'power4.in' }, 0.3);

  const refresh = () => { ScrollTrigger.refresh(); onScroll(); };
  document.fonts?.ready.then(refresh);
  addEventListener('load', refresh);
})();
