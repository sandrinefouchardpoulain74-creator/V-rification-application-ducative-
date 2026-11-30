/*
 * Worker Cloudflare — synchronisation chiffrée de la progression (point 13) et défis entre amis (point 14).
 *
 * CE SERVEUR NE VOIT QUE DU CHIFFRÉ. Il ne reçoit JAMAIS la clé secrète ni aucune donnée scolaire ou Pronote.
 *  - Synchro : l'appareil chiffre sa progression (AES-GCM) AVANT l'envoi, et la range sous un identifiant
 *    = SHA-256(clé). Le serveur stocke un blob opaque ; sans la clé (jamais transmise), il est illisible.
 *  - Appairage par code à 6 chiffres : le blob déposé est la clé CHIFFRÉE par le code (le serveur ne voit
 *    que du chiffré, et l'entrée expire en 10 minutes). Le QR code, lui, transporte la clé sans passer par le serveur.
 *  - Défis / amis (point 14) : on n'échange que pseudo + score + le défi, sous un « code ami ». Pas de vrai nom,
 *    pas de données scolaires, pas de messagerie.
 *
 * Déploiement : voir server/README.md. Nécessite un namespace KV lié sous le nom « SYNC ».
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,PUT,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};
const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: Object.assign({ "Content-Type": "application/json" }, CORS) });
const texte = (body, status) => new Response(body, { status: status || 200, headers: Object.assign({ "Content-Type": "text/plain" }, CORS) });
const estId = s => /^[0-9a-f]{64}$/.test(s || "");
const estCode = s => /^[0-9]{6}$/.test(s || "");
const estAmi = s => /^[0-9a-f]{12}$/.test(s || "");
const MAX = 512 * 1024;   // 512 Ko max par blob

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url), parts = url.pathname.split("/").filter(Boolean);
    const kv = env.SYNC;
    if (!kv) return json({ erreur: "KV « SYNC » non lié" }, 500);
    try {
      // --- Synchro : /b/<id> ---
      if (parts[0] === "b" && estId(parts[1])) {
        const id = "b:" + parts[1];
        if (request.method === "PUT") {
          const body = await request.text();
          if (body.length > MAX) return texte("trop volumineux", 413);
          await kv.put(id, body, { expirationTtl: 400 * 86400 });
          return json({ ok: true });
        }
        if (request.method === "GET") { const v = await kv.get(id); return v === null ? texte("", 404) : texte(v); }
        if (request.method === "DELETE") { await kv.delete(id); return json({ ok: true }); }
      }
      // --- Appairage par code à 6 chiffres : l'appareil choisit le code et dépose la CLÉ CHIFFRÉE par ce code.
      //     PUT /p/<code> (dépôt, 10 min) ; GET /p/<code> (retrait à usage unique). Le serveur ne voit que du chiffré. ---
      if (parts[0] === "p" && estCode(parts[1])) {
        const id = "p:" + parts[1];
        if (request.method === "PUT") { const body = await request.text(); if (body.length > 8192) return texte("trop volumineux", 413); await kv.put(id, body, { expirationTtl: 600 }); return json({ ok: true }); }
        if (request.method === "GET") { const v = await kv.get(id); if (v === null) return texte("", 404); await kv.delete(id); return texte(v); }
      }
      // --- Défis / amis (point 14) : /f/<codeAmi> ---
      if (parts[0] === "f" && estAmi(parts[1])) {
        const id = "f:" + parts[1];
        if (request.method === "PUT") { const body = await request.text(); if (body.length > 64 * 1024) return texte("trop volumineux", 413); await kv.put(id, body, { expirationTtl: 400 * 86400 }); return json({ ok: true }); }
        if (request.method === "GET") { const v = await kv.get(id); return v === null ? texte("{}", 404) : texte(v); }
        if (request.method === "DELETE") { await kv.delete(id); return json({ ok: true }); }
      }
      return texte("", 404);
    } catch (e) { return json({ erreur: String(e) }, 500); }
  }
};
