/* MTO PICT — base de données (Durable Object SQLite, créé automatiquement au déploiement)
   - messages : demandes du formulaire de contact
   - hits     : statistiques de visites (sans cookie, visiteur = empreinte anonyme du jour)
*/
import { DurableObject } from 'cloudflare:workers';

const DAY = 864e5;
export const STATUTS = ['nouveau', 'lu', 'repondu', 'termine', 'archive'];
export const CATEGORIES = ['Soirée / club', 'Artiste / promo', 'Shooting privé', 'Événement', 'Cover', 'Autre'];
const ARCHIVE_APRES = 30 * DAY;   // demandes traitées sans activité depuis 30 jours → archives
const PURGE_APRES = 30 * DAY;     // archives supprimées 30 jours après l'archivage
const HITS_GARDE = 400 * DAY;     // statistiques détaillées gardées ~13 mois

export class MtoStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    for (const q of [
      `CREATE TABLE IF NOT EXISTS messages (
         id TEXT PRIMARY KEY, created INTEGER NOT NULL, updated INTEGER NOT NULL,
         nom TEXT, email TEXT, type TEXT, categorie TEXT, date_souhaitee TEXT, message TEXT,
         statut TEXT NOT NULL DEFAULT 'nouveau', archived INTEGER, ip_hash TEXT, reponses TEXT NOT NULL DEFAULT '[]')`,
      `CREATE INDEX IF NOT EXISTS messages_created ON messages(created)`,
      `CREATE TABLE IF NOT EXISTS hits (
         ts INTEGER NOT NULL, day TEXT NOT NULL, path TEXT, ref TEXT, country TEXT, device TEXT, visitor TEXT)`,
      `CREATE INDEX IF NOT EXISTS hits_day ON hits(day)`
    ]) this.sql.exec(q);
  }

  rows(q, ...b) { return this.sql.exec(q, ...b).toArray(); }

  /* ---------- Messages ---------- */
  addMessage(m, ipHash, now) {
    const recent = this.rows('SELECT COUNT(*) AS n FROM messages WHERE ip_hash = ? AND created > ?', ipHash, now - 3600e3)[0].n;
    if (recent >= 5) return { error: 'Trop de demandes envoyées. Réessayez dans une heure ou écrivez sur WhatsApp.' };
    const id = crypto.randomUUID();
    this.sql.exec(
      `INSERT INTO messages (id, created, updated, nom, email, type, categorie, date_souhaitee, message, statut, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'nouveau', ?)`,
      id, now, now, m.nom, m.email, m.type, m.type, m.date, m.message, ipHash);
    return { id };
  }

  listMessages(now) {
    this.maintenance(now);
    return this.rows(`SELECT id, created, updated, nom, email, type, categorie, date_souhaitee, message, statut, archived, reponses
                      FROM messages ORDER BY created DESC LIMIT 1000`)
      .map(r => ({ ...r, reponses: JSON.parse(r.reponses || '[]') }));
  }

  getMessage(id) {
    const r = this.rows('SELECT * FROM messages WHERE id = ?', id)[0];
    return r ? { ...r, reponses: JSON.parse(r.reponses || '[]') } : null;
  }

  updateMessage(id, patch, now) {
    const cur = this.getMessage(id);
    if (!cur) return { error: 'Demande introuvable.' };
    const statut = STATUTS.includes(patch.statut) ? patch.statut : cur.statut;
    const categorie = CATEGORIES.includes(patch.categorie) ? patch.categorie : cur.categorie;
    const archived = statut === 'archive' ? (cur.statut === 'archive' ? cur.archived : now) : null;
    this.sql.exec('UPDATE messages SET statut = ?, categorie = ?, archived = ?, updated = ? WHERE id = ?',
      statut, categorie, archived, now, id);
    return { ok: true, message: this.getMessage(id) };
  }

  addReply(id, reply, now) {
    const cur = this.getMessage(id);
    if (!cur) return { error: 'Demande introuvable.' };
    const reponses = [...cur.reponses, reply].slice(-30);
    const statut = cur.statut === 'termine' ? 'termine' : 'repondu';
    this.sql.exec('UPDATE messages SET reponses = ?, statut = ?, archived = NULL, updated = ? WHERE id = ?',
      JSON.stringify(reponses), statut, now, id);
    return { ok: true, message: this.getMessage(id) };
  }

  deleteMessage(id) {
    this.sql.exec('DELETE FROM messages WHERE id = ?', id);
    return { ok: true };
  }

  maintenance(now) {
    // Les nouvelles demandes ne partent jamais seules aux archives
    const a = this.sql.exec(`UPDATE messages SET statut = 'archive', archived = ?
                             WHERE statut IN ('lu','repondu','termine') AND updated < ?`, now, now - ARCHIVE_APRES).rowsWritten;
    const d = this.sql.exec(`DELETE FROM messages WHERE statut = 'archive' AND archived < ?`, now - PURGE_APRES).rowsWritten;
    this.sql.exec('DELETE FROM hits WHERE ts < ?', now - HITS_GARDE);
    return { archivees: a, supprimees: d };
  }

  /* ---------- Statistiques ---------- */
  hit(h) {
    this.sql.exec('INSERT INTO hits (ts, day, path, ref, country, device, visitor) VALUES (?, ?, ?, ?, ?, ?, ?)',
      h.ts, h.day, h.path, h.ref, h.country, h.device, h.visitor);
    return { ok: true };
  }

  stats(days, now) {
    // days : { today, yesterday, d7, d30, d365 } au format AAAA-MM-JJ (heure de Paris)
    const one = (q, ...b) => this.rows(q, ...b)[0];
    const period = since => one(`SELECT COUNT(*) AS pages, COUNT(DISTINCT day || visitor) AS visites FROM hits WHERE day >= ?`, since);
    const top = (col, since, lim) => this.rows(
      `SELECT ${col} AS k, COUNT(*) AS n, COUNT(DISTINCT day || visitor) AS v FROM hits
       WHERE day >= ? AND ${col} IS NOT NULL AND ${col} != '' GROUP BY ${col} ORDER BY v DESC, n DESC LIMIT ?`, since, lim);
    return {
      totaux: {
        aujourdhui: period(days.today),
        hier: one(`SELECT COUNT(*) AS pages, COUNT(DISTINCT visitor) AS visites FROM hits WHERE day = ?`, days.yesterday),
        j7: period(days.d7),
        j30: period(days.d30),
        depuis_debut: one(`SELECT COUNT(*) AS pages, COUNT(DISTINCT day || visitor) AS visites, MIN(day) AS premier FROM hits`)
      },
      parJour: this.rows(`SELECT day, COUNT(*) AS pages, COUNT(DISTINCT visitor) AS visites FROM hits
                          WHERE day >= ? GROUP BY day ORDER BY day`, days.d30),
      parMois: this.rows(`SELECT substr(day, 1, 7) AS mois, COUNT(*) AS pages, COUNT(DISTINCT day || visitor) AS visites
                          FROM hits WHERE day >= ? GROUP BY mois ORDER BY mois`, days.d365),
      pages: top('path', days.d30, 15),
      provenances: top('ref', days.d30, 10),
      pays: top('country', days.d30, 10),
      appareils: top('device', days.d30, 5),
      demandes: {
        j30: one('SELECT COUNT(*) AS n FROM messages WHERE created >= ?', now - 30 * DAY).n,
        nouvelles: one(`SELECT COUNT(*) AS n FROM messages WHERE statut = 'nouveau'`).n
      }
    };
  }
}
