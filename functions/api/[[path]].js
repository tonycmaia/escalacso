/* Backend da distribuição CLI (Cloudflare Pages Functions + KV).
   Rotas:
     GET    /api/base                 base do mês (pública, só leitura)
     POST   /api/base                 enviar base (autorizado, senha própria)
     POST   /api/login                usuário + senha -> token de sessão
     POST   /api/change-password      trocar a própria senha
     POST   /api/setup-admin          criar senha do admin (uma vez, com
                                      código de ativação do ambiente)
     GET    /api/users                listar autorizados (admin)
     POST   /api/users                cadastrar autorizado (admin)
     DELETE /api/users/:username      remover acesso (admin)
     POST   /api/users/:username/reset  nova senha inicial (admin)
   Requer binding KV DISTRIBUICAO_KV e segredo ADMIN_SETUP_TOKEN.
   Senhas guardadas só como hash PBKDF2 com salt; nunca em texto. */
const ADMIN_USER = "1950X";
const SESSION_TTL = 60 * 60 * 12; // 12h
const INITIAL_TTL_MS = 7 * 24 * 60 * 60 * 1000; // senha inicial: 7 dias

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}
function b64(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function hashPassword(password, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return { salt: b64(salt), hash: b64(bits) };
}
async function verifyPassword(password, user) {
  const { hash } = await hashPassword(password, user.salt);
  const a = unb64(hash), b = unb64(user.hash);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function getUsers(kv) {
  const raw = await kv.get("users");
  return raw ? JSON.parse(raw) : {};
}
async function putUsers(kv, users) { await kv.put("users", JSON.stringify(users)); }
async function makeSession(kv, username, role) {
  const token = b64(crypto.getRandomValues(new Uint8Array(32)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await kv.put("session:" + token,
    JSON.stringify({ username, role }), { expirationTtl: SESSION_TTL });
  return token;
}
async function authUser(request, kv) {
  const header = request.headers.get("Authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const raw = await kv.get("session:" + token);
  if (!raw) return null;
  const session = JSON.parse(raw);
  const users = await getUsers(kv);
  const user = users[session.username];
  if (!user) return null;
  return { username: session.username, role: user.role, mustChange: !!user.mustChange };
}
/* A distribuição é somente do CLI Manhã: base de outro turno
   (ex.: CLI Tarde) não é aceita nem servida como distribuição. */
function baseEhCliManha(base) {
  if (!base || typeof base !== "object") return false;
  const norm = v => String(v || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const turno = norm(base.turno).trim();
  if (turno) return turno === "MANHA";
  const titulo = norm(base.titulo);
  return /\bCLI\b/.test(titulo) && /\bMANHA\b/.test(titulo) &&
    !/\bTARDE\b/.test(titulo);
}
function cleanUsername(u) {
  return String(u || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const kv = env.DISTRIBUICAO_KV;
  if (!kv) return json({ error: "Backend da distribuição ainda não ativado (KV não configurado)." }, 503);
  const parts = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean);
  const route = parts.join("/");
  const method = request.method;
  let body = {};
  if (method === "POST") {
    try { body = await request.json(); } catch (e) { body = {}; }
  }

  if (route === "base" && method === "GET") {
    const raw = await kv.get("base:current");
    if (!raw) return json({ base: null });
    const record = JSON.parse(raw);
    if (!baseEhCliManha(record && record.base)) return json({ base: null });
    return json(record);
  }

  if (route === "setup-admin" && method === "POST") {
    const users = await getUsers(kv);
    if (users[ADMIN_USER])
      return json({ error: "Administrador já cadastrado." }, 409);
    if (!env.ADMIN_SETUP_TOKEN ||
        request.headers.get("X-Setup-Token") !== env.ADMIN_SETUP_TOKEN)
      return json({ error: "Código de ativação inválido ou não configurado." }, 403);
    const password = String(body.password || "");
    if (password.length < 8)
      return json({ error: "Use uma senha com pelo menos 8 caracteres." }, 400);
    const { salt, hash } = await hashPassword(password);
    users[ADMIN_USER] = { salt, hash, role: "admin", mustChange: false,
      createdAt: new Date().toISOString() };
    await putUsers(kv, users);
    return json({ ok: true, username: ADMIN_USER });
  }

  if (route === "login" && method === "POST") {
    const username = cleanUsername(body.username);
    const password = String(body.password || "");
    const attemptKey = "attempts:" + username;
    const attempts = Number(await kv.get(attemptKey)) || 0;
    if (attempts >= 5)
      return json({ error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." }, 429);
    const users = await getUsers(kv);
    const user = users[username];
    if (!user || !(await verifyPassword(password, user))) {
      await kv.put(attemptKey, String(attempts + 1), { expirationTtl: 900 });
      return json({ error: "Usuário ou senha incorretos." }, 401);
    }
    if (user.mustChange && user.initialExpiresAt &&
        Date.now() > Date.parse(user.initialExpiresAt))
      return json({ error: "Senha inicial expirada. Peça ao administrador para gerar outra." }, 403);
    await kv.delete(attemptKey);
    const token = await makeSession(kv, username, user.role);
    return json({ token, username, role: user.role, mustChange: !!user.mustChange });
  }

  const me = await authUser(request, kv);
  if (!me) return json({ error: "Sessão inválida ou expirada. Entre de novo." }, 401);

  if (route === "change-password" && method === "POST") {
    const users = await getUsers(kv);
    const user = users[me.username];
    if (!(await verifyPassword(String(body.currentPassword || ""), user)))
      return json({ error: "Senha atual incorreta." }, 401);
    const password = String(body.newPassword || "");
    if (password.length < 8)
      return json({ error: "Use uma senha com pelo menos 8 caracteres." }, 400);
    if (password === me.username)
      return json({ error: "A nova senha não pode ser a própria matrícula." }, 400);
    const { salt, hash } = await hashPassword(password);
    user.salt = salt; user.hash = hash; user.mustChange = false;
    delete user.initialExpiresAt;
    await putUsers(kv, users);
    return json({ ok: true });
  }

  if (me.mustChange)
    return json({ error: "Troque a senha inicial antes de continuar." }, 403);

  if (route === "base" && method === "POST") {
    const base = body.base;
    if (!base || typeof base !== "object" || !base.equipes || !base.rotacao ||
        !base.calendario)
      return json({ error: "Base inválida." }, 400);
    if (!baseEhCliManha(base))
      return json({ error: "Documento recusado: a distribuição é somente do CLI Manhã." }, 400);
    const record = { base, uploadedBy: me.username,
      uploadedAt: new Date().toISOString() };
    await kv.put("base:current", JSON.stringify(record));
    return json({ ok: true, uploadedBy: record.uploadedBy, uploadedAt: record.uploadedAt });
  }

  if (route === "users" && method === "GET") {
    if (me.role !== "admin") return json({ error: "Somente o administrador." }, 403);
    const users = await getUsers(kv);
    return json({ users: Object.entries(users).map(([username, u]) => ({
      username, role: u.role, mustChange: !!u.mustChange })) });
  }
  if (route === "users" && method === "POST") {
    if (me.role !== "admin") return json({ error: "Somente o administrador." }, 403);
    const username = cleanUsername(body.username);
    if (!username) return json({ error: "Informe a matrícula sem hífen." }, 400);
    const users = await getUsers(kv);
    if (users[username]) return json({ error: "Usuário já cadastrado." }, 409);
    const { salt, hash } = await hashPassword(username); // senha inicial = matrícula
    users[username] = { salt, hash, role: "autorizado", mustChange: true,
      initialExpiresAt: new Date(Date.now() + INITIAL_TTL_MS).toISOString(),
      createdAt: new Date().toISOString() };
    await putUsers(kv, users);
    return json({ ok: true, username });
  }
  if (parts[0] === "users" && parts[1] && method === "DELETE") {
    if (me.role !== "admin") return json({ error: "Somente o administrador." }, 403);
    const username = cleanUsername(parts[1]);
    if (username === ADMIN_USER)
      return json({ error: "O administrador não pode ser removido." }, 400);
    const users = await getUsers(kv);
    if (!users[username]) return json({ error: "Usuário não encontrado." }, 404);
    delete users[username];
    await putUsers(kv, users);
    return json({ ok: true });
  }
  if (parts[0] === "users" && parts[1] && parts[2] === "reset" && method === "POST") {
    if (me.role !== "admin") return json({ error: "Somente o administrador." }, 403);
    const username = cleanUsername(parts[1]);
    const users = await getUsers(kv);
    if (!users[username] || users[username].role === "admin")
      return json({ error: "Usuário não encontrado." }, 404);
    const { salt, hash } = await hashPassword(username);
    users[username].salt = salt; users[username].hash = hash;
    users[username].mustChange = true;
    users[username].initialExpiresAt =
      new Date(Date.now() + INITIAL_TTL_MS).toISOString();
    await putUsers(kv, users);
    return json({ ok: true });
  }

  return json({ error: "Rota não encontrada." }, 404);
}
