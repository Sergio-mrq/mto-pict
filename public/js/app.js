/* MTO PICT — fonctionnement du site (pas besoin de modifier ce fichier) */
(async () => {
  const app = document.getElementById('app');
  /* ----- Chargement du contenu (géré depuis /admin) ----- */
  let DATA = null;
  for (const u of ['/api/projets', 'data/projets.json']) {
    try { const r = await fetch(u, {cache: 'no-store'}); if (r.ok) { DATA = await r.json(); break; } } catch (e) {}
  }
  if (!DATA) { app.innerHTML = '<p style="padding:60px 20px;text-align:center;color:#8a8a8a">Impossible de charger les projets. Rechargez la page.</p>'; return; }
  const SITE = DATA.site, PROJETS = (DATA.projets || []).filter(p => p.cover && p.photos && p.photos.length);
  const COLLABS = (DATA.collabs || []).filter(c => c.nom && c.photo);
  document.querySelectorAll('[data-link="collab"]').forEach(l => { l.hidden = !COLLABS.length; });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const igUrl = 'https://instagram.com/' + encodeURIComponent(SITE.instagram);

  /* ----- Pied de page & menu ----- */
  document.getElementById('footLine').innerHTML =
    `© ${new Date().getFullYear()} ${esc(SITE.nom)} · <a href="${igUrl}" target="_blank" rel="noopener">Instagram @${esc(SITE.instagram)}</a>`;
  document.getElementById('menuIg').innerHTML =
    `<a href="${igUrl}" target="_blank" rel="noopener" style="font:15px var(--sans);text-transform:none">@${esc(SITE.instagram)}</a>`;
  document.getElementById('toTop').addEventListener('click', e => { e.preventDefault(); window.scrollTo({top: 0}); });

  /* ----- Vues ----- */
  const ph = x => typeof x === 'string' ? {src: x, legende: ''} : x;
  const yr = p => p.annee ? `<i>${esc(p.annee)}</i>` : '';
  const card = p => `
    <a class="card-wrap rv" href="#${esc(p.slug)}">
      <span class="card">
        <img src="${esc(p.cover)}" alt="${esc(p.titre)}" loading="lazy" style="object-position:${esc(p.cadrage || '50% 50%')}">
        <span class="card-t"><b>${esc(p.titre)}</b>${yr(p)}</span>
      </span>
      <span class="card-cap"><b>${esc(p.titre)}</b>${yr(p)}</span>
    </a>`;

  const viewWork = () => `<section class="wrap"><h1 class="sr" style="position:absolute;left:-9999px">Travail</h1>
    <div class="grid">${PROJETS.map(card).join('')}</div></section>`;

  const viewProject = p => {
    const i = PROJETS.indexOf(p);
    const others = [PROJETS[(i + 1) % PROJETS.length], PROJETS[(i + 2) % PROJETS.length]].filter(o => o !== p);
    return `<section class="wrap">
      <header class="p-head rv">
        <h1>${esc(p.titre)}</h1><span class="yr">${[p.annee, p.photos.length + ' photo' + (p.photos.length > 1 ? 's' : '')].filter(Boolean).map(esc).join(' · ')}</span>
        ${p.texte ? `<p>${esc(p.texte)}</p>` : ''}
      </header>
      <div class="gal" id="gal">${p.photos.map(ph).map((f, k) =>
        `<figure data-k="${k}"><img src="${esc(f.src)}" alt="${esc(f.legende || p.titre + ' — photo ' + (k + 1))}" ${k > 1 ? 'loading="lazy"' : ''}>${f.legende ? `<figcaption>${esc(f.legende)}</figcaption>` : ''}</figure>`).join('')}
      </div>
      <a class="back" href="#travail">← Tous les artistes</a>
      ${others.length ? `<div class="next"><h2>Autres artistes</h2><div class="grid">${others.map(card).join('')}</div></div>` : ''}
    </section>`;
  };

  const igOf = h => 'https://instagram.com/' + encodeURIComponent(String(h || '').replace(/^@/, ''));
  const collabCard = c => {
    const href = c.instagram ? igOf(c.instagram) : (c.lien || '');
    const inner = `
      <span class="cb-im"><img src="${esc(c.photo)}" alt="${esc(c.nom)}" loading="lazy" style="object-position:${esc(c.cadrage || '50% 50%')}"></span>
      <span class="cb-tx"><b>${esc(c.nom)}</b>${c.role ? `<i>${esc(c.role)}</i>` : ''}${c.instagram ? `<u>@${esc(String(c.instagram).replace(/^@/, ''))}</u>` : ''}</span>`;
    return /^https?:\/\//.test(href)
      ? `<a class="cb rv" href="${esc(href)}" target="_blank" rel="noopener">${inner}</a>`
      : `<div class="cb rv">${inner}</div>`;
  };
  const viewCollab = () => `<section class="wrap">
    <header class="p-head rv"><h1>Collab</h1>
      <p>${esc(SITE.collabIntro || 'Les artistes, créatifs et équipes avec qui MTO PICT travaille.')}</p></header>
    <div class="collabs">${COLLABS.map(collabCard).join('')}</div>
  </section>`;

  const waUrl = n => { let d = String(n).replace(/\D/g, ''); if (d.length === 10 && d[0] === '0') d = '33' + d.slice(1); return 'https://wa.me/' + d; };
  const viewContact = () => `<section class="wrap">
    <div class="contact">
      <div class="rv">
        <h1>Contact</h1>
        <p class="lead">Concerts, showcases, shootings, covers&nbsp;: racontez-moi votre projet et je vous réponds rapidement.</p>
        <ul class="info">
          <li><span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>E-mail</span><a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a></li>
          <li><span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" class="fill"/></svg>Instagram</span><a href="${igUrl}" target="_blank" rel="noopener">@${esc(SITE.instagram)}</a></li>
          ${SITE.whatsapp ? `<li><span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 20.4l1.3-4.2A8.6 8.6 0 1 1 8 19.3z"/><path class="fill" d="M9.1 7.6c.3-.1.6 0 .7.3l.8 1.8c.1.3 0 .5-.1.7l-.6.7c.6 1.2 1.6 2.2 2.8 2.8l.7-.6c.2-.2.5-.2.7-.1l1.8.8c.3.1.4.4.3.7-.3 1-1.2 1.7-2.2 1.6-3.3-.4-6.3-3.4-6.7-6.7-.1-1 .6-1.9 1.6-2.2z"/></svg>WhatsApp</span><a href="${esc(waUrl(SITE.whatsapp))}" target="_blank" rel="noopener">${esc(SITE.whatsapp)}</a></li>` : ''}
          <li><span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/></svg>Zone</span>${esc(SITE.ville)}</li>
        </ul>
      </div>
      <form id="cform" class="rv" novalidate>
        <div class="row">
          <label>Nom<input id="f-nom" name="nom" autocomplete="name" required></label>
          <label>E-mail <small>(pour recevoir la réponse)</small><input id="f-mail" name="email" type="email" autocomplete="email" inputmode="email" required></label>
        </div>
        <label>Type de demande
          <select id="f-type" name="type">
            <option>Soirée / club</option><option>Artiste / promo</option>
            <option>Shooting privé</option><option>Événement</option><option>Cover</option><option>Autre</option>
          </select>
        </label>
        <label>Date souhaitée (facultatif)<input id="f-date" name="date" type="date"></label>
        <label>Message<textarea id="f-msg" name="message" required placeholder="Le projet, le lieu, l'ambiance, vos envies…"></textarea></label>
        <label class="hp" aria-hidden="true">Site web<input name="website" tabindex="-1" autocomplete="off"></label>
        <button class="btn" type="submit" id="fsend"><span>Envoyer</span></button>
        <p class="note" id="fnote" aria-live="polite"></p>
        <p class="note legal">Vos informations servent uniquement à répondre à votre demande.</p>
      </form>
    </div></section>`;

  /* ----- Galerie : photos verticales par deux ----- */
  const layoutGallery = async () => {
    const figs = [...document.querySelectorAll('#gal figure')];
    await Promise.all(figs.map(f => { const im = f.firstElementChild;
      return im.complete && im.naturalWidth ? 0 : new Promise(r => { im.onload = im.onerror = r; }); }));
    let run = [];
    const flush = () => { run.forEach(f => f.classList.add('tall'));
      if (run.length % 2) { const last = run[run.length - 1]; last.classList.remove('tall'); last.classList.add('solo'); } run = []; };
    figs.forEach(f => { const im = f.firstElementChild;
      if (im.naturalHeight > im.naturalWidth * 1.05) run.push(f); else flush(); });
    flush();
  };

  /* ----- Apparition au défilement ----- */
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'})
    : null;
  const reveal = () => document.querySelectorAll('.rv').forEach(el => io ? io.observe(el) : el.classList.add('in'));

  /* ----- Mesure d'audience (sans cookie) ----- */
  let firstHit = true;
  const sendHit = p => {
    const body = JSON.stringify({p, r: firstHit ? document.referrer : ''}); firstHit = false;
    try { if (!(navigator.sendBeacon && navigator.sendBeacon('/api/hit', body))) fetch('/api/hit', {method: 'POST', body, keepalive: true}).catch(() => {}); } catch (e) {}
  };

  /* ----- Routeur ----- */
  const route = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    const proj = PROJETS.find(p => p.slug === h);
    let page = 'travail';
    if (proj) { app.innerHTML = viewProject(proj); page = proj.slug; layoutGallery(); bindGallery(proj); document.title = proj.titre + ' — ' + SITE.nom; }
    else if (h === 'collab' && COLLABS.length) { app.innerHTML = viewCollab(); page = 'collab'; document.title = 'Collab — ' + SITE.nom; }
    else if (h === 'contact') { app.innerHTML = viewContact(); page = 'contact'; bindForm(); document.title = 'Contact — ' + SITE.nom; }
    else { app.innerHTML = viewWork(); document.title = SITE.nom + ' — Photographe'; }
    document.querySelectorAll('[data-link]').forEach(a => a.classList.toggle('on', a.dataset.link === (proj ? 'travail' : page)));
    sendHit(page);
    closeMenu();
    window.scrollTo({top: 0, behavior: 'instant'});
    reveal();
  };

  /* ----- Menu mobile ----- */
  const burger = document.getElementById('burger'), menu = document.getElementById('menu');
  const closeMenu = () => { menu.hidden = true; burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  burger.addEventListener('click', () => {
    const open = menu.hidden; menu.hidden = !open;
    burger.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : '';
  });
  menu.addEventListener('click', e => { if (e.target.closest('a[data-link]')) closeMenu(); });

  /* ----- Visionneuse ----- */
  const lb = document.getElementById('lb'), lbImg = document.getElementById('lbImg'), lbCount = document.getElementById('lbCount');
  let list = [], idx = 0, lastFocus = null;
  const show = i => { idx = (i + list.length) % list.length; const f = list[idx]; lbImg.src = f.src; lbImg.alt = f.legende || '';
    lbCount.textContent = (f.legende ? f.legende + ' · ' : '') + (idx + 1) + ' / ' + list.length; };
  const openLb = (photos, i) => { list = photos; lastFocus = document.activeElement; show(i); lb.hidden = false; document.body.style.overflow = 'hidden'; document.getElementById('lbClose').focus(); };
  const closeLb = () => { lb.hidden = true; document.body.style.overflow = ''; lastFocus && lastFocus.focus && lastFocus.focus(); };
  const bindGallery = p => document.getElementById('gal').addEventListener('click', e => {
    const f = e.target.closest('figure'); if (f) openLb(p.photos.map(ph), +f.dataset.k); });
  document.getElementById('lbClose').addEventListener('click', closeLb);
  document.getElementById('lbPrev').addEventListener('click', () => show(idx - 1));
  document.getElementById('lbNext').addEventListener('click', () => show(idx + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-fig')) closeLb(); });
  document.addEventListener('keydown', e => {
    if (!lb.hidden) { if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); }
    else if (e.key === 'Escape' && !menu.hidden) closeMenu();
  });
  let sx = null;
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, {passive: true});
  lb.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 45) show(idx + (dx < 0 ? 1 : -1)); sx = null; });

  /* ----- Formulaire de contact : envoyé directement dans l'admin de MTO ----- */
  const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
  const bindForm = () => {
    const f = document.getElementById('cform'), note = document.getElementById('fnote'), btn = document.getElementById('fsend');
    const t0 = Date.now();
    f.addEventListener('input', e => e.target.classList.remove('err'));
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const d = {nom: f.nom.value.trim(), email: f.email.value.trim(), type: f.type.value, date: f.date.value,
        message: f.message.value.trim(), website: f.website.value, t: Date.now() - t0};
      const bad = [[f.nom, !!d.nom], [f.email, EMAIL_RE.test(d.email)], [f.message, d.message.length >= 10]].filter(([, ok]) => !ok);
      bad.forEach(([el]) => el.classList.add('err'));
      if (bad.length) {
        note.textContent = !EMAIL_RE.test(d.email) ? 'Indiquez une adresse e-mail valide : c’est là que vous recevrez la réponse.'
          : 'Merci de remplir votre nom et de décrire votre demande en quelques mots.';
        bad[0][0].focus(); return;
      }
      btn.disabled = true; btn.classList.add('busy'); note.textContent = '';
      try {
        const r = await fetch('/api/contact', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(d)});
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          if (j.champ && f[j.champ]) { f[j.champ].classList.add('err'); f[j.champ].focus(); }
          throw new Error(j.error || 'Envoi impossible pour le moment.');
        }
        playSent(d);
        f.reset();
      } catch (err) {
        note.textContent = err.message + (SITE.whatsapp ? ` Vous pouvez aussi écrire sur WhatsApp au ${SITE.whatsapp}.` : '');
      } finally { btn.disabled = false; btn.classList.remove('busy'); }
    });
  };

  /* ----- Animation de validation : obturateur, flash, coche ----- */
  const playSent = d => {
    const prenom = d.nom.split(/\s+/)[0];
    const blades = Array.from({length: 8}, (_, k) =>
      `<g transform="rotate(${k * 45})"><path class="bl" style="--k:${k}" d="M-8 -9 L70 -9 L70 -80 L-8 -80 Z"/></g>`).join('');
    const el = document.createElement('div');
    el.className = 'sent'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Demande envoyée');
    el.innerHTML = `
      <div class="sent-glow"></div>
      <div class="sent-in">
        <div class="sent-mark">
          <svg class="iris" viewBox="-50 -50 100 100" aria-hidden="true"><defs><clipPath id="irisClip"><circle r="46"/></clipPath></defs>
            <circle class="iris-ring" r="47"/><g clip-path="url(#irisClip)">${blades}</g></svg>
          <svg class="check" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><path d="M38 62l15 15 30-33"/></svg>
        </div>
        <h2><span class="w"><span>Demande</span></span> <span class="w"><span>envoyée</span></span></h2>
        <p>Merci ${esc(prenom)}. MTO PICT a bien reçu votre demande « ${esc(d.type)} »${d.date ? ' pour le ' + esc(new Date(d.date + 'T12:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'})) : ''} et vous répond très vite à <b>${esc(d.email)}</b>.</p>
        <button class="btn" type="button">Retour au site</button>
      </div>
      <div class="sent-flash"></div>`;
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('go')));
    const close = () => { el.classList.add('out'); document.body.style.overflow = ''; setTimeout(() => el.remove(), 450); };
    el.querySelector('button').addEventListener('click', close);
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    setTimeout(() => el.querySelector('button').focus({preventScroll: true}), 1900);
  };

  window.addEventListener('hashchange', route);
  route();
})();
