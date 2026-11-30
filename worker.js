/*
 * Worker Cloudflare — comptes + synchronisation chiffrée de bout en bout (pseudo + mot de passe) et défis entre amis.
 *
 * LE SERVEUR NE PEUT JAMAIS LIRE LA PROGRESSION. Le mot de passe ne lui parvient jamais. Sur l'appareil, le mot de
 * passe + un sel dérivent (PBKDF2) DEUX secrets séparés : une clé de chiffrement (reste sur l'appareil) et une clé
 * d'authentification (seule son empreinte est envoyée). Le serveur ne garde que : l'identifiant = SHA-256(pseudo),
 * un sel, l'empreinte d'auth, et le blob CHIFFRÉ. Aucun email, aucun nom, aucune donnée scolaire ou Pronote.
 *
 * Stockage : un seul namespace KV lié sous le nom « SYNC » (celui déjà créé). Pas de base supplémentaire.
 *   a:<id>  -> { salt, authHash, maj }          (compte)
 *   d:<id>  -> blob chiffré (progression)
 *   s:<token> -> id                             (session, 30 jours)
 *   r:<id>  -> nombre de tentatives de login     (anti-force-brute, 15 min)
 *   f:<codeAmi> -> { pseudo, xp, maj }           (défis / classement, point 14)
 */
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,PUT,POST,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" };
const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: Object.assign({ "Content-Type": "application/json" }, CORS) });
const texte = (b, s) => new Response(b, { status: s || 200, headers: Object.assign({ "Content-Type": "text/plain" }, CORS) });
const estId = s => /^[0-9a-f]{64}$/.test(s || "");
const estTok = s => /^[0-9a-f]{64}$/.test(s || "");
const estAmi = s => /^[0-9a-f]{12}$/.test(s || "");
const court = s => typeof s === "string" && s.length <= 200;
const BLOB_MAX = 512 * 1024;
const jeton = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");

async function corps(request) { try { return await request.json(); } catch (e) { return {}; } }
async function idDuJeton(kv, token) { if (!estTok(token)) return null; return await kv.get("s:" + token); }

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const kv = env.SYNC; if (!kv) return json({ erreur: "KV « SYNC » non lié" }, 500);
    const url = new URL(request.url), parts = url.pathname.split("/").filter(Boolean);
    try {
      // ---------- Comptes (pseudo + chiffrement de bout en bout) ----------
      if (parts[0] === "c") {
        const b = await corps(request), route = parts[1];
        if (route === "register") {
          if (!estId(b.id) || !court(b.salt) || !court(b.authHash) || typeof b.blob !== "string" || b.blob.length > BLOB_MAX) return json({ erreur: "requête invalide" }, 400);
          if (await kv.get("a:" + b.id) !== null) return json({ erreur: "pseudo-pris" }, 409);
          await kv.put("a:" + b.id, JSON.stringify({ salt: b.salt, authHash: b.authHash, maj: Date.now() }));
          await kv.put("d:" + b.id, b.blob);
          const t = jeton(); await kv.put("s:" + t, b.id, { expirationTtl: 30 * 86400 });
          return json({ ok: true, token: t });
        }
        if (route === "salt") {
          if (!estId(b.id)) return json({ erreur: "requête invalide" }, 400);
          const a = await kv.get("a:" + b.id); if (a === null) return json({ erreur: "compte-inconnu" }, 404);
          return json({ salt: JSON.parse(a).salt });
        }
        if (route === "login") {
          if (!estId(b.id) || !court(b.authHash)) return json({ erreur: "requête invalide" }, 400);
          const rk = "r:" + b.id, n = parseInt(await kv.get(rk) || "0", 10);
          if (n >= 10) return json({ erreur: "trop-de-tentatives" }, 429);
          const a = await kv.get("a:" + b.id); if (a === null) return json({ erreur: "compte-inconnu" }, 404);
          if (JSON.parse(a).authHash !== b.authHash) { await kv.put(rk, String(n + 1), { expirationTtl: 900 }); return json({ erreur: "mot-de-passe-incorrect" }, 401); }
          await kv.delete(rk);
          const t = jeton(); await kv.put("s:" + t, b.id, { expirationTtl: 30 * 86400 });
          return json({ ok: true, token: t, blob: await kv.get("d:" + b.id) || "" });
        }
        if (route === "pull") {
          const id = await idDuJeton(kv, b.token); if (!id || id !== b.id) return json({ erreur: "session-expiree" }, 401);
          return json({ blob: await kv.get("d:" + id) || "" });
        }
        if (route === "push") {
          const id = await idDuJeton(kv, b.token); if (!id || id !== b.id) return json({ erreur: "session-expiree" }, 401);
          if (typeof b.blob !== "string" || b.blob.length > BLOB_MAX) return json({ erreur: "requête invalide" }, 400);
          await kv.put("d:" + id, b.blob); return json({ ok: true });
        }
        if (route === "password") {
          const id = await idDuJeton(kv, b.token); if (!id || id !== b.id) return json({ erreur: "session-expiree" }, 401);
          if (!court(b.salt) || !court(b.authHash) || typeof b.blob !== "string" || b.blob.length > BLOB_MAX) return json({ erreur: "requête invalide" }, 400);
          await kv.put("a:" + id, JSON.stringify({ salt: b.salt, authHash: b.authHash, maj: Date.now() }));
          await kv.put("d:" + id, b.blob); return json({ ok: true });
        }
        if (route === "delete") {
          const id = await idDuJeton(kv, b.token); if (!id || id !== b.id) return json({ erreur: "session-expiree" }, 401);
          await kv.delete("a:" + id); await kv.delete("d:" + id); await kv.delete("s:" + b.token); return json({ ok: true });
        }
        return texte("", 404);
      }
      // ---------- Défis / amis (point 14) : pseudo + score seulement ----------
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
