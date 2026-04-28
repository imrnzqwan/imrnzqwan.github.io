/* =========================================
   app.js — Cybersecurity Portfolio Scripts
   ========================================= */

// ---- Navbar scroll effect ----
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 50);
  highlightActiveNav();
});

// ---- Mobile hamburger ----
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('nav-links');
hamburger?.addEventListener('click', () => navLinks.classList.toggle('open'));
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', () => navLinks.classList.remove('open'));
});

// ---- Active nav link ----
function highlightActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const scrollPos = window.scrollY + 120;
  sections.forEach(s => {
    const top = s.offsetTop, bottom = top + s.offsetHeight;
    const id = s.getAttribute('id');
    const link = document.querySelector(`.nav-link[href="#${id}"]`);
    if (link) link.classList.toggle('active', scrollPos >= top && scrollPos < bottom);
  });
}

// ---- Particle Canvas Background ----
(function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let W = canvas.width  = window.innerWidth;
  let H = canvas.height = window.innerHeight;
  window.addEventListener('resize', () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; });

  const PARTICLE_COUNT = 70;
  const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.5 + 0.5,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    alpha: Math.random() * 0.5 + 0.2
  }));

  let mouseX = W / 2, mouseY = H / 2;
  window.addEventListener('mousemove', e => { mouseX = e.clientX; mouseY = e.clientY; });

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // Draw connections
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 130) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(0, 255, 136, ${0.12 * (1 - dist / 130)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
    // Draw particles
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 255, 136, ${p.alpha})`;
      ctx.fill();
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
    });
    requestAnimationFrame(draw);
  }
  draw();
})();

// ---- Matrix Rain ----
(function matrixRain() {
  const container = document.getElementById('matrixRain');
  if (!container) return;

  const chars = '01アイウエオカキクケコサシスセソタチツテトナニヌネノABCDEFGHIJKLMNOP';
  const columnCount = Math.floor(window.innerWidth / 22);

  for (let i = 0; i < columnCount; i++) {
    const col = document.createElement('div');
    col.style.cssText = `
      position: absolute;
      top: 0;
      left: ${i * 22}px;
      width: 22px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      color: rgba(0, 255, 136, 0.15);
      white-space: nowrap;
      animation: matrixFall ${Math.random() * 8 + 4}s linear ${Math.random() * -10}s infinite;
      pointer-events: none;
    `;
    let text = '';
    const len = Math.floor(Math.random() * 20 + 10);
    for (let j = 0; j < len; j++) text += chars[Math.floor(Math.random() * chars.length)] + '\n';
    col.textContent = text;
    container.appendChild(col);
  }

  // Add keyframes dynamically
  const style = document.createElement('style');
  const maxH = window.innerHeight + 400;
  style.textContent = `
    @keyframes matrixFall {
      from { transform: translateY(-400px); opacity: 0; }
      10%  { opacity: 1; }
      90%  { opacity: 0.6; }
      to   { transform: translateY(${maxH}px); opacity: 0; }
    }
  `;
  document.head.appendChild(style);
})();

// ---- Typed name animation ----
(function typeName() {
  const el = document.getElementById('typedName');
  if (!el) return;
  const name = 'Your Name';
  let i = 0;
  const interval = setInterval(() => {
    el.textContent += name[i++];
    if (i >= name.length) clearInterval(interval);
  }, 80);
})();

// ---- Terminal animation ----
(function terminalAnimation() {
  const cmdEl    = document.getElementById('typedCmd');
  const outputEl = document.getElementById('terminalOutput');
  if (!cmdEl || !outputEl) return;

  const sequences = [
    {
      cmd: 'whoami',
      output: ['cybersec-student', '→ Ethical Hacker | CTF Player | Security Researcher']
    },
    {
      cmd: 'cat skills.txt',
      output: ['[+] Penetration Testing', '[+] Web Application Security', '[+] Network Forensics', '[+] Cryptography & Reverse Engineering']
    },
    {
      cmd: 'nmap -sV --script vuln target.htb',
      output: ['Starting Nmap 7.94...', 'PORT   STATE SERVICE VERSION', '80/tcp open  http    Apache 2.4.49', '[!] CVE-2021-41773 Path Traversal — VULNERABLE']
    }
  ];

  let seqIdx = 0;
  function runSequence() {
    const seq = sequences[seqIdx % sequences.length];
    seqIdx++;
    cmdEl.textContent = '';
    outputEl.innerHTML = '';

    // Type command
    let ci = 0;
    const typeCmd = setInterval(() => {
      cmdEl.textContent += seq.cmd[ci++];
      if (ci >= seq.cmd.length) {
        clearInterval(typeCmd);
        // Show output line by line
        let li = 0;
        const showLine = setInterval(() => {
          if (li >= seq.output.length) {
            clearInterval(showLine);
            setTimeout(runSequence, 3000);
            return;
          }
          const line = document.createElement('div');
          line.textContent = seq.output[li++];
          line.style.opacity = '0';
          line.style.transition = 'opacity 0.3s ease';
          outputEl.appendChild(line);
          requestAnimationFrame(() => line.style.opacity = '1');
        }, 350);
      }
    }, 60);
  }
  setTimeout(runSequence, 1000);
})();

// ---- Intersection Observer for reveal animations ----
const observerOptions = { threshold: 0.15, rootMargin: '0px 0px -50px 0px' };

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, observerOptions);

// Add reveal class FIRST, then observe (order matters!)
document.querySelectorAll('.about-grid, .projects-grid, .ctf-layout, .contact-layout, .cert-cards, .tech-badges').forEach(el => {
  el.classList.add('reveal');
});

document.querySelectorAll('.reveal, .skill-category, .timeline-item').forEach(el => {
  revealObserver.observe(el);
});

// ---- Animate skill bars on scroll ----
const skillBarObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.skill-fill').forEach(bar => {
        const w = bar.getAttribute('data-width');
        bar.style.width = w + '%';
      });
      entry.target.querySelectorAll('.cert-progress').forEach(bar => {
        const w = bar.getAttribute('data-width');
        bar.style.width = w + '%';
      });
      skillBarObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('#skills, #ctf').forEach(sec => skillBarObserver.observe(sec));

// ---- Animate stat counters ----
function animateCounter(el) {
  const target = parseInt(el.getAttribute('data-target'));
  const duration = 1500;
  const step = target / (duration / 16);
  let current = 0;
  const update = () => {
    current = Math.min(current + step, target);
    el.textContent = Math.floor(current) + (target >= 100 ? '' : '+');
    if (current < target) requestAnimationFrame(update);
    else el.textContent = target + '+';
  };
  update();
}

const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.stat-value[data-target]').forEach(animateCounter);
      counterObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });

const aboutSection = document.getElementById('about');
if (aboutSection) counterObserver.observe(aboutSection);

// ---- Skill category staggered reveal ----
const skillCatObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const delay = parseInt(entry.target.getAttribute('data-delay') || '0');
      setTimeout(() => {
        entry.target.classList.add('visible');
        entry.target.style.transition = `opacity 0.6s ${delay}ms ease, transform 0.6s ${delay}ms ease`;
      }, delay);
      skillCatObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });

document.querySelectorAll('.skill-category').forEach(el => skillCatObserver.observe(el));

// ---- Timeline stagger ----
const tlObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const delay = parseInt(entry.target.getAttribute('data-delay') || '0');
      setTimeout(() => entry.target.classList.add('visible'), delay);
      tlObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.2 });

document.querySelectorAll('.timeline-item').forEach(el => tlObserver.observe(el));

// ---- Contact form ----
const contactForm = document.getElementById('contact-form');
contactForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = contactForm.querySelector('button[type="submit"] span');
  btn.textContent = 'Sending...';
  setTimeout(() => {
    btn.textContent = '✓ Message Sent!';
    contactForm.reset();
    setTimeout(() => btn.textContent = 'Send Message', 3000);
  }, 1500);
});

// ---- Magnetic button effect ----
document.querySelectorAll('.btn-primary, .btn-secondary').forEach(btn => {
  btn.addEventListener('mousemove', (e) => {
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top  - rect.height / 2;
    btn.style.transform = `translate(${x * 0.12}px, ${y * 0.12}px) translateY(-2px)`;
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.transform = '';
  });
});

// ---- Glitch effect on hero title hover ----
const nameEl = document.querySelector('.name-display');
nameEl?.addEventListener('mouseenter', () => {
  nameEl.style.animation = 'none';
  nameEl.style.filter = 'blur(1px)';
  setTimeout(() => { nameEl.style.filter = ''; }, 120);
});
