# MTO PICT — Installation (à faire une seule fois, par toi)

Le site devient un **Worker Cloudflare** avec :
- le site public (comme avant) ;
- une page **/admin** protégée par mot de passe, où ton ami ajoute ses projets et photos ;
- un stockage **R2** pour les photos qu'il envoie (gratuit jusqu'à 10 Go ≈ 15 000 photos).

Il faut **Node.js** installé (déjà le cas si tu as fait MDT).

## 1. Activer R2 (stockage des photos)
dash.cloudflare.com → menu **R2 Object Storage** → **Activer / Purchase R2**.
Cloudflare peut demander une carte bancaire même pour l'offre gratuite : rien n'est facturé
sous 10 Go de stockage (et ~1 million d'envois / 10 millions de lectures par mois).

## 2. Installer et se connecter
Dézipper `mto-pict.zip`, puis dans un terminal :
```
cd chemin/vers/mto-pict
npm install
npx wrangler login            # ouvre le navigateur → autoriser
npm run creer-stockage        # crée le stockage "mto-pict-photos"
```

## 3. Mettre en ligne
```
npm run deploy
npm run mot-de-passe          # tape le mot de passe admin (à donner à ton ami)
```
→ le site est sur `https://mto-pict.reyozz065.workers.dev`
→ l'admin sur `https://mto-pict.reyozz065.workers.dev/admin`

Choisis un mot de passe long (ex. 4 mots : `flash-club-nuit-2026`). Pour le changer plus tard : `npm run mot-de-passe` (ton ami devra se reconnecter).

## 4. Ranger l'ancien site
- L'ancien Worker `rough-surf-69a3` (envoi par zip) ne sert plus : Workers & Pages → rough-surf-69a3 → Paramètres → Supprimer.
- Le nom de domaine se branche sur **mto-pict** : Workers & Pages → mto-pict → **Domaines** → Ajouter `mtopict.fr` et `www.mtopict.fr`.

## Mettre à jour le design / le code plus tard
Modifier les fichiers, puis `npm run deploy`.
**Les projets et photos ajoutés par ton ami ne sont jamais écrasés** : ils vivent dans R2, pas dans le code.
(`public/data/projets.json` ne sert que de contenu de départ, tant que rien n'a été enregistré depuis l'admin.)

## Sauvegarde
Tout le contenu est dans le stockage R2 `mto-pict-photos` :
`data/projets.json` (textes, ordre) + `photos/…` (images). Téléchargeable depuis R2 dans le tableau de bord.

## Organisation des fichiers
```
wrangler.jsonc        configuration Cloudflare (nom, stockage R2)
src/worker.js         serveur : connexion, enregistrement, envoi et diffusion des photos
public/               le site
  index.html, css/, js/app.js   site public
  admin.html                    espace admin (mobile)
  data/projets.json             contenu de départ
  images/                       photos d'origine du site
  _headers                      règles de cache
```

## Boîte de réception et statistiques
Rien à installer : la base de données (demandes de contact + statistiques) est un « Durable Object »
créé automatiquement au déploiement, et l'archivage tourne tous les jours à 3 h (tâche planifiée déclarée dans wrangler.jsonc).

## (Facultatif) Envoyer les réponses directement depuis l'admin
Sans réglage, le bouton de réponse ouvre la messagerie de MTO avec le texte prêt.
Pour que l'admin envoie lui-même l'e-mail au client (et prévienne MTO par e-mail à chaque nouvelle demande) :
1. Créer un compte gratuit **Brevo** (300 e-mails/jour) → Expéditeurs → ajouter et valider l'adresse d'envoi
   (idéalement une adresse du nom de domaine du site).
2. Brevo → SMTP & API → créer une clé API.
3. Cloudflare → Worker mto-pict → Paramètres → Variables et secrets :
   - Secret `BREVO_API_KEY` = la clé API
   - Texte `MAIL_FROM` = `MTO PICT <adresse-validée@exemple.fr>`
   → Déployer. Le bouton « Envoyer au client » apparaît dans l'admin.
(Alternative : Resend, avec le secret `RESEND_API_KEY` ; il exige un nom de domaine vérifié.)
