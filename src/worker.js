/* MTO PICT — Worker Cloudflare
   - Sert le site (dossier public/) via les "static assets"
   - GET  /api/projets           : contenu du site (R2, sinon public/data/projets.json)
   - GET  /media/<clé>           : photos envoyées depuis l'admin (R2)
   - POST /api/login | /api/logout | GET /api/me
   - PUT  /api/admin/data        : enregistre le contenu (connexion requise)
   - POST /api/admin/upload      : envoie une photo (connexion requise)
   Secret requis : ADMIN_PASSWORD   (wrangler secret put ADMIN_PASSWORD)
   Binding R2   : BUCKET
*/

const DATA_KEY = 'data/projets.json';
const SESSION_DAYS = 30;
const enc = new TextEncoder();

const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}

async function isAuthed(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const tok = getCookie(req, 'mto_session');
  if (!tok) return false;
  const [exp, sig] = tok.split('.');
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  return safeEqual(sig, await hmac(env.ADMIN_PASSWORD, 'session:' + exp));
}

/* ---------- Validation du contenu ---------- */
const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max).trim();
const slugify = s => str(s, 80).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'projet';
const okSrc = s => typeof s === 'string' && /^(images|media)\/[A-Za-z0-9._\/-]+$/.test(s) && !s.includes('..');

function clean(data) {
  const site = data && data.site || {};
  const out = {
    site: {
      nom: str(site.nom, 60) || 'MTO PICT',
      email: str(site.email, 120),
      instagram: str(site.instagram, 60).replace(/^@/, ''),
      ville: str(site.ville, 80),
      whatsapp: str(site.whatsapp, 30).replace(/[^0-9+ .()-]/g, ''),
      collabIntro: str(site.collabIntro, 300)
    },
    collabs: [],
    projets: []
  };
  const seen = new Set();
  for (const p of (Array.isArray(data && data.projets) ? data.projets : []).slice(0, 200)) {
    if (!p || (!str(p.titre, 80) && !(Array.isArray(p.photos) && p.photos.length))) continue; // artiste vide abandonné
    let slug = slugify(p.slug || p.titre);
    if (['travail', 'contact', 'admin'].includes(slug)) slug += '-1';
    while (seen.has(slug)) slug += '-2';
    seen.add(slug);
    const photos = (Array.isArray(p.photos) ? p.photos : []).slice(0, 300)
      .map(f => (typeof f === 'string' ? { src: f, legende: '' } : f))
      .filter(f => f && okSrc(f.src))
      .map(f => ({ src: f.src, legende: str(f.legende, 120) }));
    const cover = okSrc(p.cover) ? p.cover : (photos[0] ? photos[0].src : '');
    const cadrage = /^\d{1,3}% \d{1,3}%$/.test(p.cadrage || '') ? p.cadrage : '50% 50%';
    out.projets.push({
      slug, titre: str(p.titre, 80) || 'Sans titre', annee: str(p.annee, 20), texte: str(p.texte, 400),
      cover, cadrage, masque: !!p.masque, photos
    });
  }
  for (const c of (Array.isArray(data && data.collabs) ? data.collabs : []).slice(0, 200)) {
    if (!c || !okSrc(c.photo)) continue;
    const lien = str(c.lien, 300);
    out.collabs.push({
      nom: str(c.nom, 80) || 'Sans nom', role: str(c.role, 80),
      instagram: str(c.instagram, 60).replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, ''),
      lien: /^https?:\/\//.test(lien) ? lien : '',
      photo: c.photo,
      cadrage: /^\d{1,3}% \d{1,3}%$/.test(c.cadrage || '') ? c.cadrage : '50% 50%'
    });
  }
  return out;
}

const mediaKeys = data => {
  const s = new Set();
  for (const p of data.projets || []) {
    if (p.cover && p.cover.startsWith('media/')) s.add(p.cover.slice(6));
    for (const f of p.photos || []) if (f.src.startsWith('media/')) s.add(f.src.slice(6));
  }
  for (const c of data.collabs || []) if (c.photo && c.photo.startsWith('media/')) s.add(c.photo.slice(6));
  return s;
};

async function readData(env, origin) {
  const seed = await (await env.ASSETS.fetch(new Request(origin + '/data/projets.json'))).json();
  const obj = env.BUCKET && await env.BUCKET.get(DATA_KEY);
  if (!obj) return seed;
  const data = await obj.json();
  // Les nouveaux champs ajoutés au site (ex. WhatsApp) sont repris du contenu de départ
  data.site = data.site || {};
  for (const [k, v] of Object.entries(seed.site || {})) if (!(k in data.site)) data.site[k] = v;
  if (!Array.isArray(data.collabs)) data.collabs = seed.collabs || [];
  if (data.site.ville === 'Paris & alentours') data.site.ville = seed.site.ville; // ancien texte provisoire
  return data;
}

/* ---------- Routes ---------- */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;

    try {
      if (path === '/api/projets' && method === 'GET') {
        const data = await readData(env, url.origin);
        const authed = await isAuthed(req, env);
        if (!authed) data.projets = (data.projets || []).filter(p => !p.masque);
        return json(data);
      }

      if (path.startsWith('/media/') && (method === 'GET' || method === 'HEAD')) {
        const key = decodeURIComponent(path.slice(7));
        const obj = await env.BUCKET.get(key);
        if (!obj) return new Response('Introuvable', { status: 404 });
        const h = new Headers();
        obj.writeHttpMetadata(h);
        h.set('etag', obj.httpEtag);
        h.set('cache-control', 'public, max-age=31536000, immutable');
        return new Response(method === 'HEAD' ? null : obj.body, { headers: h });
      }

      if (path === '/api/login' && method === 'POST') {
        if (!env.ADMIN_PASSWORD) return json({ error: "Mot de passe admin non configuré (wrangler secret put ADMIN_PASSWORD)." }, 500);
        const body = await req.json().catch(() => ({}));
        if (!safeEqual(String(body.password || ''), env.ADMIN_PASSWORD)) {
          await new Promise(r => setTimeout(r, 1200));
          return json({ error: 'Mot de passe incorrect.' }, 401);
        }
        const exp = Date.now() + SESSION_DAYS * 864e5;
        const tok = exp + '.' + await hmac(env.ADMIN_PASSWORD, 'session:' + exp);
        return json({ ok: true }, 200, {
          'set-cookie': `mto_session=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`
        });
      }

      if (path === '/api/logout' && method === 'POST') {
        return json({ ok: true }, 200, { 'set-cookie': 'mto_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
      }

      if (path === '/api/me') return json({ admin: await isAuthed(req, env) });

      if (path.startsWith('/api/admin/')) {
        if (!(await isAuthed(req, env))) return json({ error: 'Session expirée, reconnectez-vous.' }, 401);
        if (req.headers.get('x-mto') !== '1') return json({ error: 'Requête refusée.' }, 403);
        if (!env.BUCKET) return json({ error: 'Stockage R2 non relié (binding BUCKET).' }, 500);

        if (path === '/api/admin/data' && method === 'PUT') {
          const before = await readData(env, url.origin);
          const data = clean(await req.json());
          await env.BUCKET.put(DATA_KEY, JSON.stringify(data, null, 2), { httpMetadata: { contentType: 'application/json' } });
          // Supprime les photos qui ne sont plus utilisées nulle part
          const keep = mediaKeys(data);
          const gone = [...mediaKeys(before)].filter(k => !keep.has(k));
          if (gone.length) await env.BUCKET.delete(gone);
          return json({ ok: true, data, supprimees: gone.length });
        }

        if (path === '/api/admin/upload' && method === 'POST') {
          const type = req.headers.get('content-type') || '';
          if (!/^image\/(jpeg|png|webp)$/.test(type)) return json({ error: 'Format non accepté (JPEG, PNG ou WebP).' }, 415);
          const len = Number(req.headers.get('content-length') || 0);
          if (len > 15 * 1024 * 1024) return json({ error: 'Photo trop lourde (15 Mo max).' }, 413);
          const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
          const d = new Date();
          const key = `photos/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
          await env.BUCKET.put(key, req.body, { httpMetadata: { contentType: type } });
          return json({ ok: true, src: 'media/' + key });
        }

        return json({ error: 'Route inconnue.' }, 404);
      }

      return env.ASSETS.fetch(req);
    } catch (e) {
      return json({ error: 'Erreur serveur : ' + (e && e.message || e) }, 500);
    }
  }
};
