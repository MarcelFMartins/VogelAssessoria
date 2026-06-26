/* ===================================================
   VOGEL ASSESSORIA CONTÁBIL E CONSULTORIA
   Main JavaScript v4.0
   =================================================== */

document.addEventListener('DOMContentLoaded', () => {

  /* ─── NAVBAR SCROLL ─────────────────────────────── */
  const navbar  = document.getElementById('navbar');
  const backTop = document.querySelector('.back-top');

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
    backTop?.classList.toggle('show', window.scrollY > 400);
  }, { passive: true });

  backTop?.addEventListener('click', () =>
    window.scrollTo({ top: 0, behavior: 'smooth' })
  );

  /* ─── HAMBURGER / MOBILE MENU ───────────────────── */
  const hamburger  = document.querySelector('.hamburger');
  const mobileMenu = document.querySelector('.mobile-menu');

  function openMenu() {
    mobileMenu.classList.add('open');
    navbar.classList.add('menu-open');
    hamburger.classList.add('active');
    hamburger.setAttribute('aria-expanded', 'true');
    hamburger.setAttribute('aria-label', 'Fechar menu');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    mobileMenu.classList.remove('open');
    navbar.classList.remove('menu-open');
    hamburger.classList.remove('active');
    hamburger.setAttribute('aria-expanded', 'false');
    hamburger.setAttribute('aria-label', 'Abrir menu');
    document.body.style.overflow = '';
  }

  hamburger?.addEventListener('click', () =>
    mobileMenu.classList.contains('open') ? closeMenu() : openMenu()
  );

  // Fecha ao clicar em qualquer link
  mobileMenu?.querySelectorAll('a').forEach(a =>
    a.addEventListener('click', closeMenu)
  );

  // Fecha com ESC
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
  });

  /* ─── SCROLL REVEAL ─────────────────────────────── */
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        revealObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal, .reveal-left, .reveal-right')
    .forEach(el => revealObserver.observe(el));

  /* ─── COUNTER ANIMATION ─────────────────────────── */
  function animateCounter(el) {
    const target   = parseInt(el.dataset.target, 10);
    const suffix   = el.dataset.suffix || '';
    const duration = 2000;
    const start    = performance.now();

    function tick(now) {
      const p = Math.min((now - start) / duration, 1);
      const v = Math.floor((1 - Math.pow(1 - p, 3)) * target);
      el.textContent = v.toLocaleString('pt-BR') + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        animateCounter(e.target);
        counterObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('[data-target]')
    .forEach(el => counterObserver.observe(el));

  /* ─── SMOOTH ANCHOR SCROLL ──────────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 78;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  /* ─── FORM SUBMIT ───────────────────────────────── */
  const form = document.querySelector('.contato-form form');
  form?.addEventListener('submit', e => {
    e.preventDefault();
    const btn = form.querySelector('.form-submit');
    const orig = btn.innerHTML;
    btn.innerHTML = `<svg viewBox="0 0 24 24" style="width:18px;height:18px;stroke:white;fill:none;stroke-width:2.5"><polyline points="20 6 9 17 4 12"/></svg> Mensagem enviada!`;
    btn.style.background = '#27ae60';
    btn.disabled = true;
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.style.background = '';
      btn.disabled = false;
      form.reset();
    }, 3500);
  });

  /* ─── PARALLAX WATERMARK ─────────────────────────── */
  const watermark = document.querySelector('.hero-logo-watermark');
  if (watermark && window.matchMedia('(min-width: 769px)').matches) {
    window.addEventListener('scroll', () => {
      watermark.style.transform =
        `translateY(calc(-50% + ${window.scrollY * 0.1}px))`;
    }, { passive: true });
  }

  /* ─── HERO PARTICLES ────────────────────────────── */
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let rafId = null;

  const resize = () => {
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  class Particle {
    constructor() { this.reset(true); }
    reset(init = false) {
      this.x       = Math.random() * canvas.width;
      this.y       = init ? Math.random() * canvas.height : canvas.height + 5;
      this.vx      = (Math.random() - 0.5) * 0.25;
      this.vy      = -(Math.random() * 0.4 + 0.15);
      this.r       = Math.random() * 1.6 + 0.4;
      this.maxLife = Math.random() * 220 + 80;
      this.life    = init ? Math.floor(Math.random() * this.maxLife) : 0;
    }
    get alpha() {
      if (this.life < 40) return (this.life / 40) * 0.3;
      if (this.life > this.maxLife - 40)
        return ((this.maxLife - this.life) / 40) * 0.3;
      return 0.3;
    }
    tick() {
      this.life++; this.x += this.vx; this.y += this.vy;
      if (this.life >= this.maxLife) this.reset();
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${this.alpha})`;
      ctx.fill();
    }
  }

  const particles = Array.from({ length: 55 }, () => new Particle());

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.tick(); p.draw(); });
    rafId = requestAnimationFrame(animate);
  }

  // Só roda quando visível
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { if (!rafId) animate(); }
    else { cancelAnimationFrame(rafId); rafId = null; }
  }).observe(canvas.closest('section') || canvas);

});
