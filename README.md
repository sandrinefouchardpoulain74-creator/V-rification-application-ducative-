# Serveur de synchronisation — Application éducative

Petit serveur (Cloudflare **Workers**) pour deux fonctions **facultatives** de l'appli :
la **synchronisation de la progression entre tes appareils** et les **défis entre amis**.

Il ne stocke que du **chiffré** et des codes temporaires. Il ne reçoit **jamais** ta clé secrète,
ton nom, ni la moindre donnée scolaire ou Pronote.

- `worker.js` — le code du serveur (rien à modifier).
- `wrangler.toml` — la configuration (tu y colleras l'identifiant du KV).

---

## Déploiement **sans PC**, depuis ton téléphone (navigateur)

Tout se fait sur **dash.cloudflare.com**. Compte **gratuit, sans carte bancaire**.

### 1) Créer le compte
- Va sur **dash.cloudflare.com**, crée un compte (e-mail + mot de passe). Aucune carte demandée.

### 2) Créer la base **KV** (le stockage)
- Menu **Storage & Databases → KV** (ou **Workers & Pages → KV**).
- **Create a namespace**, nomme-le **`SYNC`**, valide.
- Ouvre-le et **copie son ID** (une longue suite de lettres/chiffres).

### 3) Mettre l'ID dans `wrangler.toml`
- Reviens sur **GitHub**, ouvre `wrangler.toml` dans ce dépôt, bouton **crayon (Edit)**.
- Remplace `REMPLACE_PAR_L_ID_DE_TON_KV` par l'ID copié. **Commit**.

### 4) Déployer le Worker depuis GitHub
- Cloudflare → **Workers & Pages → Create → Workers → Import a repository** (connexion à GitHub).
- Choisis ce dépôt : **v-rification-application-ducative-**.
- **Réglages de build** :
  - **Type** : Worker
  - **Root directory** (dossier racine) : `/` (laisse vide / la racine)
  - **Build command** (commande de build) : *laisse vide*
  - **Deploy command** (commande de déploiement) : `npx wrangler deploy`
  - (Cloudflare lit `wrangler.toml` tout seul pour le reste, y compris le lien vers le KV `SYNC`.)
- **Save and Deploy**. À la fin, Cloudflare affiche l'URL, du type
  `https://appli-educative-sync.TON-COMPTE.workers.dev`.

### 5) Brancher l'appli
- Dans l'appli : **Réglages › Synchronisation**, colle cette URL, puis active la synchro
  et lie tes appareils (QR code ou code à 6 chiffres). Pour les amis : **Réglages › Défis entre amis**.

---

## Variante encore plus simple (copier-coller, sans build ni GitHub)

Si l'import GitHub te paraît compliqué sur téléphone :
1. Cloudflare → **Workers & Pages → Create → Workers → Start with Hello World → Deploy**.
2. Ouvre le Worker → **Edit code**, efface tout, **colle le contenu de `worker.js`**, **Deploy**.
3. Worker → **Settings → Bindings → Add → KV namespace** : variable **`SYNC`** → choisis le namespace `SYNC`. **Save**.
4. Récupère l'URL `…workers.dev` et branche-la dans l'appli (étape 5 ci-dessus).

---

## C'est bien gratuit ?

Oui. L'offre **Workers Free** suffit très largement pour un usage perso et **ne demande aucune carte bancaire** :
~100 000 requêtes/jour, et le stockage **KV** gratuit (lectures/écritures quotidiennes + 1 Go). Un ou deux
appareils et quelques amis sont très loin de ces limites.

Tu peux tout supprimer à tout moment (le Worker et le namespace KV) depuis le tableau de bord, et depuis
l'appli (« Effacer mes données du serveur », « Me retirer »).
