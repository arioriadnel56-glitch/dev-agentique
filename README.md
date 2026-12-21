# Apprendre le développement Agentique — plateforme d'inscription

Site de vente + inscription + espace admin, prêt pour **Vercel** (hébergement) et **Neon** (base Postgres).

- Page publique : `/`
- Après paiement (personnelle, par lien unique) : `/acces?t=…` (ou `/merci`)
- Administration : `/admin`. Aucun lien vers l'admin n'apparaît sur le site : ajoutez cette adresse à vos favoris.
- Le lien du **groupe WhatsApp privé** n'est jamais visible publiquement. Il n'est donné (page + e-mail) qu'aux inscrits dont le paiement est confirmé.

## 1. Base de données Neon

1. Créez un projet sur https://neon.tech.
2. Dans **Connection details**, activez **Pooled connection** et copiez la chaîne de connexion. C'est votre `DATABASE_URL`.
3. Rien d'autre à faire : les tables (`settings`, `registrants`, `hits`) sont créées automatiquement au premier appel. Le fichier `schema.sql` est fourni seulement si vous préférez les créer à la main.

## 2. Déploiement sur Vercel

1. Mettez ce dossier dans un dépôt GitHub (le fichier `.gitignore` est déjà prêt), puis **Add New > Project** sur https://vercel.com et importez le dépôt.
   (Ou, en ligne de commande : `npm i -g vercel` puis `vercel` dans ce dossier.)
2. Framework : **Other**. Aucune commande de build. Le dossier `public/` est servi tel quel, `api/` devient les fonctions.
3. Dans **Settings > Environment Variables**, ajoutez :

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Chaîne Neon (pooled). Obligatoire. |
| `ADMIN_PASSWORD` | Mot de passe de `/admin`. Obligatoire. |
| `SESSION_SECRET` | Phrase aléatoire d'au moins 32 caractères. Obligatoire. |
| `PUBLIC_URL` | Adresse du site, sans `/` final (ex. `https://votre-domaine.com`). Sert aux liens des e-mails. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Envoi des e-mails (Gmail : utilisez un mot de passe d'application). |
| `WEBHOOK_SECRET` | Facultatif, pour confirmer les paiements automatiquement. |

4. Cliquez sur **Deploy**, puis ajoutez votre nom de domaine dans **Settings > Domains** si vous en avez un.

## 3. Premier réglage (dans /admin)

Connectez-vous, puis dans **Réglages** renseignez :

- le **lien de paiement** (obligatoire : tant qu'il est vide, les inscriptions sont bloquées),
- le **lien du groupe WhatsApp** (doit commencer par `https://chat.whatsapp.com/`),
- le **lien de la formation** (Zoom, Meet…),
- la date, l'heure affichée, l'**heure de début en GMT** (elle règle le compte à rebours), le prix et le nombre de places (6 par défaut). Les dates et le nombre de places se mettent à jour partout sur le site.

Dans votre outil de paiement, mettez comme **adresse de retour après paiement** : `https://votre-domaine/merci`.

## 4. Comment un participant reçoit son groupe

1. Il s'inscrit, puis est redirigé vers le lien de paiement.
2. Vous confirmez son paiement dans `/admin` (bouton **Confirmer le paiement**), ou automatiquement via le webhook.
3. Il reçoit alors un e-mail avec le bouton du groupe WhatsApp, et sa page personnelle `/acces?t=…` affiche le lien. Tant que le paiement n'est pas confirmé, aucun lien n'apparaît.
4. La confirmation est idempotente : confirmer deux fois n'envoie qu'un seul e-mail. Le bouton **Renvoyer le lien** renvoie l'e-mail.
5. Quand les 6 places sont payées, les inscriptions se ferment (« Toutes les places sont prises »).

### Webhook (facultatif)

Si votre outil de paiement sait appeler une URL après un paiement réussi :

```
POST https://votre-domaine/api/webhook/payment?secret=VOTRE_WEBHOOK_SECRET
Content-Type: application/json
{ "email": "participant@exemple.com" }
```

Sans `WEBHOOK_SECRET`, le webhook est désactivé et vous confirmez à la main.

## 5. Conseils pour le groupe WhatsApp

- Dans les réglages du groupe, activez **Approuver les nouveaux participants**.
- Si le lien fuite, réinitialisez-le dans WhatsApp, puis collez le nouveau lien dans `/admin`, section des réglages.

## 6. Tester en local

```
npm install
cp .env.example .env      # puis remplissez DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET
npx vercel dev
```

## Décor de fêtes

Le bonnet de Père Noël, le message « Bonne et heureuse année 2027 » et le feu d'artifice s'arrêtent tout seuls après le 16 janvier 2027. Pour changer cette date, modifiez `FESTIVE_UNTIL` dans `public/site.js`. Le message plein écran ne se joue qu'une fois par visite ; le bouton « Bonne et heureuse année 2027 » de la page d'accueil relance le feu d'artifice.

## Structure

```
api/        5 fonctions : public, register, access, admin, webhook/payment
lib/        db (Neon), http (limites de débit), auth (cookie signé), registrants (e-mails)
public/     index.html, admin.html, acces.html, site.css, site.js, photo
vercel.json réécritures et en-têtes de sécurité
```

Sécurité : cookie d'admin signé (HMAC) et `Secure` en HTTPS, comparaison du mot de passe en temps constant, limite de 15 inscriptions par heure et par adresse IP (stockée en base), jetons personnels de 36 caractères hexadécimaux, pages privées en `no-store` et `noindex`.
