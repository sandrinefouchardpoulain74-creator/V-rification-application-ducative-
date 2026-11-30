# Serveur de synchronisation (compte chiffré) — Application éducative

Petit serveur **Cloudflare Workers** pour deux fonctions **facultatives** : la **synchronisation de la progression
entre appareils via un compte (pseudo + mot de passe)** et les **défis entre amis**.

Le serveur **ne peut jamais lire** ta progression : le mot de passe ne lui parvient pas, et il ne stocke que du
**chiffré**. Aucun email, aucun nom, aucune donnée scolaire ou Pronote. Identifiant d'un compte = `SHA-256(pseudo)`.

- `worker.js` — le code (rien à modifier).
- `wrangler.toml` — la configuration (tu y colleras l'ID du KV).

L'adresse du serveur est **déjà câblée dans l'appli** : l'élève n'a plus rien à coller, juste à créer un compte.

## Stockage : **KV** (pas besoin de D1)

Un seul namespace **KV** nommé **`SYNC`** suffit (celui que tu as déjà créé). Il garde, par compte, un sel, une
empreinte d'authentification et le blob **chiffré** ; plus les sessions et, pour les amis, `{ pseudo, score }`.

## Déployer / mettre à jour, sans PC (navigateur)

1. **Si ton Worker est connecté à ce dépôt GitHub** (Workers Builds) : chaque `push` ici le **redéploie tout seul**.
   Rien à faire d'autre.
2. **Si tu as collé le code à la main** : ouvre ton Worker sur dash.cloudflare.com → **Edit code**, efface tout,
   **colle le nouveau `worker.js`**, **Deploy**.
3. Vérifie que le **binding KV** existe toujours : Worker → **Settings → Bindings** → variable **`SYNC`** liée au
   namespace `SYNC`. (Si tu déploies par Git, c'est `wrangler.toml` qui le déclare — colle l'ID du KV dedans.)

## Gratuit, sans carte

Oui : offre **Workers Free** (~100 000 requêtes/jour) + **KV** gratuit. Un usage perso est très loin des limites,
et **aucune carte bancaire** n'est demandée.

Tu peux tout supprimer à tout moment (Worker + KV) depuis Cloudflare, et depuis l'appli
(« Supprimer mon compte et mes données »).
