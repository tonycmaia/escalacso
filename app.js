"use strict";
/* Base comum dos sistemas de escala. A configuração de cada área fica em config.js. */
const APP_VERSION = "2.4.3";
const CREDIT_TYPES = ["Folga", "Feriado", "Ponto Facultativo", "Abono", "TRE"];
const HALF_TYPES = ["Folga", "Feriado", "Ponto Facultativo", "Abono"];

function parseDateStr(s) {
  const p = String(s || "").split("-").map(Number);
  return p.length === 3 && p.every(Number.isFinite) ? { y: p[0], m: p[1] - 1, d: p[2] } : null;
}
function dateStr(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function todayStr(now = new Date()) { return dateStr(now.getFullYear(), now.getMonth(), now.getDate()); }
function diffDays(a, b) { // b - a, em dias, sem fuso/DST
  const A = parseDateStr(a), B = parseDateStr(b);
  return Math.round((Date.UTC(B.y, B.m, B.d) - Date.UTC(A.y, A.m, A.d)) / 86400000);
}
function statusForDate(config, tipologia, ds) {
  const pattern = config.patterns[tipologia] || config.patterns[config.tipologias[0].value];
  const idx = ((diffDays(config.baseDate, ds) % pattern.length) + pattern.length) % pattern.length;
  return pattern[idx] === "F" ? "Folga" : "Trabalha";
}
function fmt(n) {
  const v = Math.round(Number(n || 0) * 2) / 2;
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
/* Postos de fábrica da área (config.js), quando existem. No navegador o
   config.js carrega antes e deixa ESCALA_CONFIG acessível; nos testes (Node)
   o mesmo config é lido por require. Área sem factoryPostos não semeia nada. */
const FACTORY_POSTOS = (() => {
  try {
    if (typeof ESCALA_CONFIG !== "undefined" && Array.isArray(ESCALA_CONFIG.factoryPostos))
      return ESCALA_CONFIG.factoryPostos;
  } catch (e) { /* sem config global */ }
  try {
    if (typeof require === "function") {
      const cfg = require("./config.js");
      if (cfg && Array.isArray(cfg.factoryPostos)) return cfg.factoryPostos;
    }
  } catch (e) { /* sem config local */ }
  return [];
})();
/* Regra de escopo da distribuição (cli.js, carregado antes no navegador;
   nos testes, por require): somente CLI Manhã. Sem cli.js, desligada. */
const CLI_DIST_PURE = (() => {
  try {
    if (typeof window !== "undefined" && window.CLI_DIST) return window.CLI_DIST;
  } catch (e) { /* sem cli.js no navegador */ }
  try {
    if (typeof require === "function") return require("./cli.js");
  } catch (e) { /* sem cli.js local */ }
  return null;
})();
function isCliManhaPosto(posto) {
  return !!(CLI_DIST_PURE && CLI_DIST_PURE.cliIsCliManhaPosto(posto));
}
function isCliManhaBase(base) {
  return !!(CLI_DIST_PURE && CLI_DIST_PURE.cliBaseEhCliManha(base));
}
function factorySlug(name) {
  return String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
/* Semeadura única dos postos de fábrica (2.3.0): acontece só quando o estado
   ainda não tem a marca postosSemeados (instalação nova, dado antigo ou
   backup antigo sem a marca). Posto já existente com o mesmo nome não é
   duplicado nem recebe agentes por cima. Depois da marca, os postos são
   comuns: apagar um posto de fábrica é definitivo, ele não ressuscita —
   a exclusão fica registrada em postosFabricaExcluidos (2.4.2).
   Não define posto padrão do usuário.

   Reparo único (2.4.2): estado com a marca mas ZERO postos e ZERO agentes,
   sem nenhum registro de exclusão, é estado preso — a marca foi gravada sem
   a semeadura ter acontecido (ex.: abrir o endereço de teste antes de o
   efetivo padrão existir, ou app.js novo com config.js antigo em cache, sem
   factoryPostos). Nesse caso semeia uma vez e marca postosFabricaReparados.
   Quem apagar os postos depois do reparo tem a exclusão registrada, então
   não ressuscita nunca mais. Quem tem qualquer posto próprio (apagou só os
   de fábrica) não é tocado: o reparo exige zero postos no total. */
function seedFactoryPostos(st) {
  if (!st || !FACTORY_POSTOS.length) return st; // sem efetivo no config, não queima a marca
  if (!Array.isArray(st.postosFabricaExcluidos)) st.postosFabricaExcluidos = [];
  const excluidos = new Set(st.postosFabricaExcluidos
    .map(n => String(n).toLocaleLowerCase("pt-BR")));
  const preso = st.postosSemeados === true && st.postos.length === 0 &&
    st.team.length === 0 && excluidos.size === 0 && st.postosFabricaReparados !== true;
  if (st.postosSemeados === true && !preso) return st;
  const byName = new Map(st.postos.map(q => [q.name.toLocaleLowerCase("pt-BR"), q]));
  for (const [name, agentes] of FACTORY_POSTOS) {
    const key = String(name).toLocaleLowerCase("pt-BR");
    if (byName.has(key) || excluidos.has(key)) continue;
    const posto = { id: "posto-fabrica-" + factorySlug(name), name: String(name) };
    st.postos.push(posto); byName.set(key, posto);
    for (const [tipologia, nome, matricula] of agentes)
      st.team.push({ id: "fabrica-" + factorySlug(name) + "-" + matricula,
        name: nome, matricula: String(matricula), posto: posto.id,
        tipologia: String(tipologia) });
  }
  st.postosSemeados = true;
  if (preso) st.postosFabricaReparados = true;
  return st;
}
function emptyState(area) {
  return { version: 2, area,
    settings: { tipologia: null, fontSize: "normal", lastBackup: null, posto: null },
    entries: [], observations: {}, vacations: [], postos: [], team: [],
    postosSemeados: false, postosFabricaExcluidos: [],
    distribuicao: { base: null, dias: {} }, updatedAt: 0 };
}
/* Completa campos novos (2.1.0) em dados antigos/backup antigo, sem perder nada. */
function normalizeState(st, area) {
  if (!st || typeof st !== "object") return seedFactoryPostos(emptyState(area));
  st.version = 2; st.area = area;
  st.updatedAt = Number(st.updatedAt) || 0;
  if (!st.settings || typeof st.settings !== "object") st.settings = {};
  if (!("tipologia" in st.settings)) st.settings.tipologia = null;
  if (!st.settings.fontSize) st.settings.fontSize = "normal";
  if (!("lastBackup" in st.settings)) st.settings.lastBackup = null;
  if (!("posto" in st.settings)) st.settings.posto = null;
  if (!Array.isArray(st.entries)) st.entries = [];
  if (!st.observations || typeof st.observations !== "object" || Array.isArray(st.observations)) st.observations = {};
  for (const [k, v] of Object.entries(st.observations))
    if (!parseDateStr(k) || typeof v !== "string" || !v.trim()) delete st.observations[k];
  if (!Array.isArray(st.vacations)) st.vacations = [];
  st.vacations = st.vacations.map(normalizeVacation).filter(Boolean);
  /* Postos de trabalho (2.1.3): cadastrados pelo usuário, sem inspetorias prontas.
     Dados antigos (agente com "inspetoria": "CLI") convertem: cada inspetoria
     que tinha agentes vira um posto com esse nome, sem perder ninguém.
     A preferência antiga só vira posto se já havia agentes nela — o padrão
     automático "CLI" das versões anteriores não cria posto sozinho. */
  if (!Array.isArray(st.postos)) st.postos = [];
  const postosById = new Map(), postosByName = new Map();
  for (const q of st.postos) {
    if (!q || !q.id || typeof q.name !== "string" || !q.name.trim()) continue;
    const name = q.name.trim(), key = name.toLocaleLowerCase("pt-BR");
    if (postosByName.has(key)) continue;
    const posto = { id: String(q.id), name };
    postosById.set(posto.id, posto); postosByName.set(key, posto);
  }
  const ensurePosto = name => {
    const clean = String(name || "").trim();
    if (!clean) return null;
    const key = clean.toLocaleLowerCase("pt-BR");
    if (!postosByName.has(key)) {
      const posto = { id: "posto-" + uid(), name: clean };
      postosById.set(posto.id, posto); postosByName.set(key, posto);
    }
    return postosByName.get(key);
  };
  if (!Array.isArray(st.team)) st.team = [];
  st.team = st.team.filter(t => t && t.id && typeof t.name === "string" && t.name.trim() && t.tipologia &&
    (t.posto || t.inspetoria)).map(t => {
    let posto = t.posto ? postosById.get(String(t.posto)) : null;
    if (!posto && t.inspetoria) posto = ensurePosto(t.inspetoria);
    if (!posto) return null;
    return { id: String(t.id), name: t.name.trim(),
      matricula: typeof t.matricula === "string" ? t.matricula.trim() : "",
      posto: posto.id, tipologia: String(t.tipologia) };
  }).filter(Boolean);
  st.postos = [...postosById.values()];
  if (st.settings.posto && !postosById.has(String(st.settings.posto))) st.settings.posto = null;
  if (!st.settings.posto && st.settings.inspetoria) {
    const antigo = postosByName.get(String(st.settings.inspetoria).trim().toLocaleLowerCase("pt-BR"));
    if (antigo) st.settings.posto = antigo.id;
  }
  delete st.settings.inspetoria;
  /* Distribuição CLI (2.4.1): base do mês + ajustes por dia, locais.
     Somente CLI Manhã: base de outro turno (ex.: CLI Tarde, carregada
     antes desta regra ou vinda de backup) não é aplicada, e ajustes de
     dia de qualquer outro posto são descartados. */
  if (!st.distribuicao || typeof st.distribuicao !== "object" || Array.isArray(st.distribuicao))
    st.distribuicao = { base: null, dias: {} };
  if (!st.distribuicao.dias || typeof st.distribuicao.dias !== "object" || Array.isArray(st.distribuicao.dias))
    st.distribuicao.dias = {};
  for (const key of Object.keys(st.distribuicao.dias))
    if (!isCliManhaPosto(key.split("|").slice(1).join("|")))
      delete st.distribuicao.dias[key];
  if (st.distribuicao.base !== null &&
      (typeof st.distribuicao.base !== "object" || !st.distribuicao.base.equipes ||
       !st.distribuicao.base.rotacao || !isCliManhaBase(st.distribuicao.base)))
    st.distribuicao.base = null;
  if (!Array.isArray(st.postosFabricaExcluidos)) st.postosFabricaExcluidos = [];
  st.postosFabricaExcluidos = st.postosFabricaExcluidos
    .filter(n => typeof n === "string" && n.trim()).map(n => n.trim());
  seedFactoryPostos(st);
  return st;
}
/* Férias (2.1.1): { id, aquisitivo: ano, periods: [{ start, days }] } — até 2 períodos.
   Formato anterior { id, start, end } é convertido sem perder o período. */
function addDays(ds, n) {
  const q = parseDateStr(ds); if (!q) return null;
  const t = new Date(Date.UTC(q.y, q.m, q.d + n));
  return dateStr(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}
function vacationPeriodEnd(period) { return addDays(period.start, Number(period.days) - 1); }
function normalizeVacation(v) {
  if (!v || typeof v !== "object" || !v.id) return null;
  if (Array.isArray(v.periods)) {
    const periods = v.periods
      .filter(q => q && parseDateStr(q.start) && Number.isInteger(Number(q.days)) && Number(q.days) > 0)
      .slice(0, 2)
      .map(q => ({ start: q.start, days: Number(q.days) }));
    if (!periods.length) return null;
    const aq = Number.isInteger(Number(v.aquisitivo)) ? Number(v.aquisitivo)
      : parseDateStr(periods[0].start).y;
    const out = { id: String(v.id), aquisitivo: aq, periods };
    if (v.abonoPecuniario === true) out.abonoPecuniario = true;
    return out;
  }
  if (parseDateStr(v.start) && parseDateStr(v.end) && v.start <= v.end)
    return { id: String(v.id), aquisitivo: parseDateStr(v.start).y,
      periods: [{ start: v.start, days: diffDays(v.start, v.end) + 1 }] };
  return null;
}
/* 10 + 10 dias = vendeu 10 (abono pecuniário), não é saldo faltando. */
function isAbonoPecuniarioPeriods(periods) {
  return Array.isArray(periods) && periods.length === 2 &&
    periods.every(q => Number(q.days) === 10);
}
function vacationDaysTotal(v) {
  return (v.periods || []).reduce((sum, q) => sum + Number(q.days || 0), 0);
}
function vacationOn(state, ds) {
  return (state.vacations || []).find(v =>
    (v.periods || []).some(q => q.start <= ds && ds <= vacationPeriodEnd(q))) || null;
}
function workingTipologias(config, ds) {
  return config.tipologias.map(t => t.value)
    .filter(t => statusForDate(config, t, ds) === "Trabalha");
}
function teamOnDay(state, config, postoId, ds) {
  const working = workingTipologias(config, ds);
  return working.map(tip => ({ tipologia: tip,
    members: (state.team || []).filter(t => t.posto === postoId && String(t.tipologia) === String(tip))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) }));
}
/* Grupos do modal do posto: só tipologias com agentes incluídos. */
function postoGroups(state, config, postoId) {
  return config.tipologias.map(t => t.value).map(tip => ({
    tip, members: (state.team || []).filter(m2 => m2.posto === postoId && String(m2.tipologia) === String(tip))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) }))
    .filter(g => g.members.length);
}
function sortedPostos(state) {
  return [...(state.postos || [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/* Seleção padrão (Configurações) vs seleção temporária da tela Escala (2.1.6):
   ao abrir o app, a tela vem com o padrão; alternar na tela não sobrescreve o padrão. */
function defaultSelection(state, config) {
  const posto = (state.postos || []).some(q => q.id === state.settings.posto)
    ? state.settings.posto : null;
  const tipologia = config.tipologias.some(t => String(t.value) === String(state.settings.tipologia))
    ? String(state.settings.tipologia) : String(config.tipologias[0].value);
  return { posto, tipologia };
}
function headerSelectionLabel(state, config, selection) {
  const sel = selection || defaultSelection(state, config);
  const posto = (state.postos || []).find(q => q.id === sel.posto) || null;
  return posto ? `${posto.name} · Tipologia ${sel.tipologia}`
    : `Cadastre seu posto · Tipologia ${sel.tipologia}`;
}
/* Exclui o posto e seus agentes; se era o posto escolhido, limpa a escolha. */
function deletePosto(state, postoId) {
  const alvo = (state.postos || []).find(q => q.id === postoId);
  if (!alvo) return false;
  state.postos = (state.postos || []).filter(q => q.id !== postoId);
  /* Posto de fábrica apagado de propósito fica registrado (2.4.2): a
     semeadura/reparo nunca o traz de volta. */
  if (String(alvo.id).startsWith("posto-fabrica-")) {
    if (!Array.isArray(state.postosFabricaExcluidos)) state.postosFabricaExcluidos = [];
    if (!state.postosFabricaExcluidos.includes(alvo.name))
      state.postosFabricaExcluidos.push(alvo.name);
  }
  state.team = (state.team || []).filter(t => t.posto !== postoId);
  if (state.settings && state.settings.posto === postoId) state.settings.posto = null;
  return true;
}
function usedAmount(state, creditId) {
  return state.entries.filter(e => e.kind === "use" && e.creditId === creditId)
    .reduce((s, e) => s + Number(e.amount || 0), 0);
}
function remaining(state, credit) { return Math.round((Number(credit.amount || 0) - usedAmount(state, credit.id)) * 2) / 2; }
function balances(state) {
  const b = { folgas: 0, tre: 0, abonos: 0, total: 0 };
  for (const e of state.entries) {
    if (e.kind !== "credit") continue;
    const r = remaining(state, e);
    if (e.type === "TRE") b.tre += r;
    else if (e.type === "Abono") b.abonos += r;
    else b.folgas += r;
  }
  b.total = b.folgas + b.tre + b.abonos;
  return b;
}
function creditLabel(state, e) {
  const rest = fmt(remaining(state, e));
  if (e.type === "Abono") return `Abono ${e.year} — saldo ${rest}`;
  if (e.type === "TRE") return `TRE ${e.year} — saldo ${rest}`;
  const p = parseDateStr(e.date);
  return `${e.type} de ${String(p.d).padStart(2, "0")}/${String(p.m + 1).padStart(2, "0")}/${p.y} — saldo ${rest}`;
}
/* Extrato em duas partes: em cima só os créditos ainda disponíveis
   (saldo restante > 0, verdes), embaixo as utilizações (vermelhas).
   Crédito totalmente utilizado sai da parte de cima e aparece só como
   utilização embaixo; uso parcial mantém o crédito em cima com a
   quantidade restante. Cada parte em ordem cronológica crescente. */
function extratoEntries(state) {
  const key = e => String(e.date || e.year || "");
  const chrono = (a, b) => key(a).localeCompare(key(b)) ||
    String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
  const disponiveis = state.entries
    .filter(e => e.kind === "credit" && remaining(state, e) > 0).sort(chrono);
  const utilizadas = state.entries.filter(e => e.kind === "use").sort(chrono);
  return [...disponiveis, ...utilizadas];
}
/* Extrato completo (botão Extrato): todos os acontecimentos intercalados
   em ordem cronológica crescente — folga que entra, folga que sai —,
   inclusive créditos já totalmente utilizados. Somente leitura. */
function extratoCompletoEntries(state) {
  const key = e => String(e.date || e.year || "");
  return [...state.entries].sort((a, b) => key(a).localeCompare(key(b)) ||
    String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
    (a.kind === b.kind ? 0 : a.kind === "credit" ? -1 : 1));
}
/* Origem de uma utilização, sem saldo (o saldo fica nos cartões do topo). */
function creditOriginLabel(e) {
  if (e.type === "Abono" || e.type === "TRE") return `${e.type} ${e.year}`;
  const p = parseDateStr(e.date);
  return p ? `${e.type} adquirida em ${String(p.d).padStart(2, "0")}/${String(p.m + 1).padStart(2, "0")}/${p.y}` : e.type;
}
function abonoWarnings(state, today = todayStr()) {
  const year = Number(today.slice(0, 4)), month = Number(today.slice(5, 7));
  const warnings = [];
  for (const e of state.entries) {
    if (e.kind !== "credit" || e.type !== "Abono" || remaining(state, e) <= 0) continue;
    if (Number(e.year) === year && month === 12)
      warnings.push(`⚠ Abono de ${e.year} perto de vencer (saldo ${fmt(remaining(state, e))}).`);
    else if (Number(e.year) < year)
      warnings.push(`⚠ Abono de ${e.year} (ano anterior, saldo ${fmt(remaining(state, e))}) — confirme se ainda pode utilizar.`);
  }
  return warnings;
}
function validateEntry(e) {
  if (!e || typeof e !== "object" || !e.id || !CREDIT_TYPES.includes(e.type)) return false;
  if (e.kind === "credit") {
    if (!Number.isInteger(e.amount) || e.amount < 0) return false;
    if ((e.type === "Abono" || e.type === "TRE") && !Number.isInteger(Number(e.year))) return false;
    if (!["Abono", "TRE"].includes(e.type) && !parseDateStr(e.date)) return false;
    return true;
  }
  if (e.kind === "use") {
    if (!e.creditId || !parseDateStr(e.date)) return false;
    if (e.type === "TRE") return e.amount === 1;
    return e.amount === 1 || e.amount === 0.5;
  }
  return false;
}
function validateBackup(data, area) {
  if (!data || data.app !== "escala" || data.version !== 2) return { ok: false, error: "Arquivo de backup inválido." };
  if (data.area !== area) return { ok: false, error: "Este backup é de outra área e não pode ser importado aqui." };
  const st = data.state;
  if (!st || st.version !== 2 || st.area !== area || !Array.isArray(st.entries) || !st.settings)
    return { ok: false, error: "Arquivo de backup inválido." };
  if (!st.entries.every(validateEntry)) return { ok: false, error: "Backup com lançamentos inválidos." };
  const credits = new Map(st.entries.filter(e => e.kind === "credit").map(e => [e.id, e]));
  for (const e of st.entries) {
    if (e.kind === "use") {
      const c = credits.get(e.creditId);
      if (!c || c.type !== e.type) return { ok: false, error: "Backup com utilização sem crédito correspondente." };
    }
  }
  for (const c of credits.values()) if (remaining(st, c) < 0) return { ok: false, error: "Backup com saldo negativo." };
  if (st.observations !== undefined &&
      (typeof st.observations !== "object" || st.observations === null || Array.isArray(st.observations)))
    return { ok: false, error: "Backup com observações inválidas." };
  if (st.vacations !== undefined && !Array.isArray(st.vacations))
    return { ok: false, error: "Backup com férias inválidas." };
  if (st.team !== undefined && !Array.isArray(st.team))
    return { ok: false, error: "Backup com equipe inválida." };
  if (st.postos !== undefined && !Array.isArray(st.postos))
    return { ok: false, error: "Backup com postos de trabalho inválidos." };
  if (st.distribuicao !== undefined &&
      (typeof st.distribuicao !== "object" || st.distribuicao === null || Array.isArray(st.distribuicao)))
    return { ok: false, error: "Backup com distribuição inválida." };
  return { ok: true, state: normalizeState(st, area) };
}
function migrateOld(old, area) {
  const st = emptyState(area);
  if (!Array.isArray(old)) return st;
  const abonoUsedByYear = {};
  for (const f of old) {
    if (!f || !CREDIT_TYPES.includes(f.type)) continue;
    if (f.type === "Abono") { // abonos antigos eram automáticos; usuário corrige a quantidade real
      if (f.used) abonoUsedByYear[f.year] = (abonoUsedByYear[f.year] || 0) + 1;
      continue;
    }
    const credit = { id: String(f.id || uid()), kind: "credit", type: f.type, amount: 1,
      date: f.date || null, year: f.year ? Number(f.year) : null, createdAt: f.date || null, migrated: true };
    st.entries.push(credit);
    if (f.used) st.entries.push({ id: uid(), kind: "use", type: f.type, creditId: credit.id,
      amount: 1, date: f.usedDate || f.date || todayStr(), createdAt: f.usedDate || null, migrated: true });
  }
  for (const [year, count] of Object.entries(abonoUsedByYear)) {
    const credit = { id: uid(), kind: "credit", type: "Abono", amount: count, year: Number(year), date: null, migrated: true };
    st.entries.push(credit);
    for (let i = 0; i < count; i++)
      st.entries.push({ id: uid(), kind: "use", type: "Abono", creditId: credit.id, amount: 1,
        date: `${year}-01-01`, migrated: true });
  }
  return st;
}
function deleteEntry(state, id) {
  const e = state.entries.find(x => x.id === id);
  if (!e) return { ok: false, error: "Lançamento não encontrado." };
  if (e.kind === "credit" && usedAmount(state, e.id) > 0)
    return { ok: false, error: "Este crédito já foi utilizado. Apague primeiro a utilização no extrato." };
  state.entries = state.entries.filter(x => x.id !== id);
  return { ok: true };
}

/* Migração automática de dados entre endereços (fragmento da URL, sem servidor). */
function encodeMigration(state, avisoAtalho) {
  const json = JSON.stringify({ v: 1, area: state.area, avisoAtalho: !!avisoAtalho, state });
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeMigrationPayload(code, area) {
  try {
    const b64 = String(code || "").replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(decodeURIComponent(escape(atob(b64))));
    if (!payload || payload.v !== 1 || payload.area !== area) return null;
    const st = payload.state;
    if (!st || st.version !== 2 || st.area !== area) return null;
    return { state: normalizeState(st, area), avisoAtalho: !!payload.avisoAtalho };
  } catch (e) { return null; }
}
function decodeMigration(code, area) {
  const p = decodeMigrationPayload(code, area);
  return p ? p.state : null;
}
function isOldAddress(hostname) { return /(^|\.)github\.io$/.test(String(hostname || "")); }
/* Anti-loop: quem já migrou (marca gravada no aparelho, na origem antiga)
   nunca mais vê o aviso — a abertura pelo atalho antigo redireciona direto
   para o endereço novo. Quem ainda não migrou vê o aviso (OK/Agora não). */
function migrationDecision(hostname, jaMigrou) {
  if (!isOldAddress(hostname)) return "none";
  return jaMigrou ? "redirect" : "notice";
}
/* Dados vindos do endereço antigo só substituem os locais se forem mais
   novos: abrir o atalho antigo depois de já usar o novo não apaga o que
   foi registrado no novo; registro feito no antigo depois da migração,
   por ser mais novo, é aproveitado. */
function shouldImportMigration(local, migrated) {
  if (!migrated) return false;
  if (!local) return true;
  return (Number(migrated.updatedAt) || 0) >= (Number(local.updatedAt) || 0);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP_VERSION, encodeMigration, decodeMigration, decodeMigrationPayload, isOldAddress, migrationDecision, shouldImportMigration, statusForDate, diffDays, addDays, fmt, emptyState, normalizeState, seedFactoryPostos, FACTORY_POSTOS,
    normalizeVacation, vacationPeriodEnd, vacationDaysTotal, vacationOn, isAbonoPecuniarioPeriods,
    workingTipologias, teamOnDay, postoGroups, sortedPostos, deletePosto,
    defaultSelection, headerSelectionLabel, remaining, usedAmount,
    balances, abonoWarnings, validateBackup, migrateOld, deleteEntry, creditLabel, extratoEntries, extratoCompletoEntries, creditOriginLabel,
    isCliManhaPosto, isCliManhaBase };
}

if (typeof window !== "undefined") {
const CONFIG = window.ESCALA_CONFIG;
const $ = s => document.querySelector(s);
let state = loadState();
let viewMonth = (() => { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() }; })();
let holidays = {}; let deferredInstall = null; let lastFocus = null;
let modalReturn = null; // volta à lista de observações na mesma posição
let sessionSelection = defaultSelection(state, CONFIG); // temporária da tela Escala; padrão fica em state.settings

function loadState() {
  try {
    const m = (location.hash || "").match(/^#migrar=([A-Za-z0-9_-]+)$/);
    if (m) {
      const payload = decodeMigrationPayload(m[1], CONFIG.area);
      history.replaceState(null, "", location.pathname + location.search + "#menu");
      if (payload) {
        let local = null;
        try {
          const rawLocal = localStorage.getItem(CONFIG.storageKey);
          if (rawLocal) { const stLocal = JSON.parse(rawLocal); if (stLocal && stLocal.version === 2 && stLocal.area === CONFIG.area) local = normalizeState(stLocal, CONFIG.area); }
        } catch (e) { /* sem dados locais válidos */ }
        if (payload.avisoAtalho && !localStorage.getItem(CONFIG.storageKey + ":atalhoAvisado"))
          localStorage.setItem(CONFIG.storageKey + ":atalhoAvisoPendente", "1");
        if (shouldImportMigration(local, payload.state)) {
          localStorage.setItem(CONFIG.storageKey, JSON.stringify(payload.state));
          return payload.state;
        }
        if (local) return local;
      }
    }
  } catch (e) { /* fragmento inválido: segue com os dados locais */ }
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (raw) { const st = JSON.parse(raw); if (st && st.version === 2 && st.area === CONFIG.area) return normalizeState(st, CONFIG.area); }
  } catch (e) { /* segue para migração/estado novo */ }
  let st = emptyState(CONFIG.area);
  if (CONFIG.migrateFromOldKey) {
    try {
      const old = JSON.parse(localStorage.getItem("saldoFolgas") || "null");
      if (Array.isArray(old) && old.length) st = migrateOld(old, CONFIG.area);
    } catch (e) { /* sem migração */ }
  }
  return normalizeState(st, CONFIG.area); // instalação nova já nasce com os postos de fábrica
}
function saveState() { state.updatedAt = Date.now(); localStorage.setItem(CONFIG.storageKey, JSON.stringify(state)); }
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add("hidden"), 3400);
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function fmtDate(ds) { const p = parseDateStr(ds); return p ? `${String(p.d).padStart(2,"0")}/${String(p.m+1).padStart(2,"0")}/${p.y}` : ""; }

function showView(name) {
  for (const v of ["menu", "escala", "saldo", "ferias", "observacoes", "config"])
    $("#view-" + v).classList.toggle("hidden", v !== name);
  if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  if (name === "escala") renderCalendar();
  if (name === "saldo") renderSaldo();
  if (name === "ferias") renderVacations();
  if (name === "observacoes") renderObservations();
  if (name === "config") renderConfig();
  if (name === "observacoes") $("#view-observacoes").scrollTop = 0;
  else window.scrollTo(0, 0);
}

/* ---------- Calendário ---------- */
async function fetchHolidays(year) {
  if (holidays[year]) return holidays[year];
  const cacheKey = CONFIG.storageKey + ":feriados:" + year;
  try { const c = JSON.parse(localStorage.getItem(cacheKey) || "null"); if (Array.isArray(c)) { holidays[year] = c; return c; } } catch (e) {}
  try {
    const r = await fetch(`https://brasilapi.com.br/api/feriados/v1/${year}`);
    if (!r.ok) throw new Error("api");
    const data = await r.json();
    holidays[year] = data; localStorage.setItem(cacheKey, JSON.stringify(data));
  } catch (e) { holidays[year] = []; }
  return holidays[year];
}
const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
function updateTodayButton() {
  const btn = $("#today-btn");
  if (!btn) return;
  const now = new Date();
  const isCurrentMonth = viewMonth.y === now.getFullYear() && viewMonth.m === now.getMonth();
  btn.disabled = isCurrentMonth;
  btn.setAttribute("aria-disabled", String(isCurrentMonth));
  btn.title = isCurrentMonth ? "Você já está no mês atual" : "Voltar para o dia atual";
}
async function renderCalendar() {
  const tip = sessionSelection.tipologia;
  updateHeaderSelection();
  const { y, m } = viewMonth;
  updateTodayButton();
  const monthTitle = $("#month-title");
  monthTitle.classList.add("notranslate"); monthTitle.setAttribute("translate", "no");
  monthTitle.textContent = `${MONTHS[m]} ${y}`;
  const feriados = await fetchHolidays(y);
  const byDate = {}; feriados.forEach(f => byDate[f.date] = f.name);
  const firstDow = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const prevLast = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = todayStr();
  let html = "";
  /* Dias de outro mês: mesma cor da escala, bem clarinha. */
  const inactiveDay = (ds, num) => {
    const st = statusForDate(CONFIG, tip, ds);
    const nums = CONFIG.equipe ? workingTipologias(CONFIG, ds).join("·") : "";
    return `<button type="button" class="day inactive ${st === "Folga" ? "off" : "work"}" disabled aria-hidden="true"><span class="day-num">${num}</span>${nums ? `<span class="team-nums" aria-hidden="true">${nums}</span>` : ""}</button>`;
  };
  for (let i = firstDow; i > 0; i--) {
    const t = new Date(Date.UTC(y, m, 1 - i));
    html += inactiveDay(dateStr(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()), prevLast - i + 1);
  }
  const shiftDay = (ds, n) => { const q = parseDateStr(ds);
    const t = new Date(Date.UTC(q.y, q.m, q.d + n));
    return dateStr(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
  for (let d = 1; d <= lastDay; d++) {
    const ds = dateStr(y, m, d);
    const st = statusForDate(CONFIG, tip, ds);
    const hol = byDate[ds];
    const vac = vacationOn(state, ds);
    const obs = state.observations[ds];
    const dow = new Date(Date.UTC(y, m, d)).getUTCDay();
    let vacCls = "";
    if (vac) {
      vacCls = " vacation";
      if (!vacationOn(state, shiftDay(ds, -1)) || dow === 0) vacCls += " vac-left";
      if (!vacationOn(state, shiftDay(ds, 1)) || dow === 6) vacCls += " vac-right";
    }
    const nums = CONFIG.equipe ? workingTipologias(CONFIG, ds).join("·") : "";
    const label = `${fmtDate(ds)}, ${st}${hol ? ", feriado: " + hol : ""}${vac ? ", férias" : ""}${obs ? ", com observação" : ""}`;
    html += `<button type="button" role="gridcell" class="day ${st === "Folga" ? "off" : "work"}${ds === today ? " today" : ""}${vacCls}"
      data-date="${ds}" aria-label="${esc(label)}" title="${esc(hol || (vac ? "Férias" : st))}"><span class="day-num">${d}</span>${nums ? `<span class="team-nums" aria-hidden="true">${nums}</span>` : ""}${hol ? '<span class="holiday-dot"></span>' : ""}${obs ? '<span class="obs-dot"></span>' : ""}</button>`;
  }
  const total = firstDow + lastDay, rest = (7 - (total % 7)) % 7;
  for (let d = 1; d <= rest; d++) {
    const t = new Date(Date.UTC(y, m + 1, d));
    html += inactiveDay(dateStr(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()), d);
  }
  $("#days").innerHTML = html;
}

/* ---------- Modal genérico ---------- */
function openModal(title, bodyHtml, fullscreen) {
  lastFocus = document.activeElement;
  const titleEl = $("#modal-title"), bodyEl = $("#modal-body");
  titleEl.classList.add("notranslate"); titleEl.setAttribute("translate", "no");
  bodyEl.classList.add("notranslate"); bodyEl.setAttribute("translate", "no");
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  $("#modal").classList.toggle("fullscreen", !!fullscreen);
  $("#modal").classList.remove("hidden");
  const f = $("#modal-body button, #modal-body select, #modal-body input");
  if (f) f.focus();
}
function closeModal() {
  $("#modal").classList.add("hidden");
  $("#modal").classList.remove("fullscreen");
  if (modalReturn) {
    const ret = modalReturn; modalReturn = null;
    renderObservations();
    const view = $("#view-observacoes");
    view.scrollTop = ret.scroll;
    return;
  }
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function confirmModal(title, text, confirmLabel, onConfirm, danger, onCancel) {
  openModal(title, `<p>${esc(text)}</p><div class="modal-actions">
    <button type="button" class="btn-cancel" id="m-cancel">Cancelar</button>
    <button type="button" class="${danger ? "btn-danger" : "primary-btn"}" id="m-ok">${esc(confirmLabel)}</button></div>`);
  $("#m-cancel").onclick = () => { closeModal(); if (onCancel) onCancel(); };
  $("#m-ok").onclick = () => { closeModal(); onConfirm(); };
}

/* ---------- Adquirir / utilizar ---------- */
function postoAtual() {
  if (!CONFIG.equipe) return null;
  return (state.postos || []).find(q => q.id === sessionSelection.posto) || null;
}
function updateHeaderSelection() {
  const el = $("#header-subtitle");
  if (el) el.textContent = headerSelectionLabel(state, CONFIG, sessionSelection);
}
function renderEscalaPosto() {
  const sel = $("#posto-escala");
  if (!sel) return;
  const postos = sortedPostos(state);
  sel.innerHTML = postos.length
    ? `<option value="">Selecione o posto...</option>` +
      postos.map(q => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join("")
    : `<option value="">Nenhum posto cadastrado</option>`;
  if (sessionSelection.posto && !postos.some(q => q.id === sessionSelection.posto))
    sessionSelection.posto = null;
  sel.value = sessionSelection.posto || "";
  sel.disabled = !postos.length;
  updateHeaderSelection();
}
function agentLabel(m2) {
  return m2.name; /* matrícula é controle interno: só no cadastro/posto, não no modal do dia */
}
function folgaStatusHtml(ds) {
  const lines = [];
  for (const e of state.entries) {
    if (e.kind === "credit" && e.date === ds && !["Abono", "TRE"].includes(e.type))
      lines.push(`✅ ${esc(e.type)} adquirida neste dia — saldo ${fmt(remaining(state, e))}`);
    if (e.kind === "use" && e.date === ds) {
      const c = state.entries.find(x => x.id === e.creditId);
      lines.push(`📌 Folga utilizada neste dia (${fmt(e.amount)}) — referente a ${esc(c ? creditLabel(state, c) : e.type)}`);
    }
  }
  return lines.length ? `<div class="day-folga-status">${lines.map(l => `<p>${l}</p>`).join("")}</div>` : "";
}
function openDayModal(ds) {
  const posto = postoAtual();
  const vac = vacationOn(state, ds);
  const teamHtml = CONFIG.equipe ? (posto ? `
    <div class="day-team">
      <h4>Equipe de trabalho — ${esc(posto.name)}</h4>
      ${teamOnDay(state, CONFIG, posto.id, ds).map(g => `
        <p class="team-line"><strong>Tipologia ${esc(g.tipologia)}:</strong>
        ${g.members.length ? g.members.map(m2 => esc(agentLabel(m2))).join(", ") : "<em>sem cadastro</em>"}</p>`).join("")}
    </div>` : `
    <div class="day-team">
      <p class="team-line">Nenhum posto de trabalho escolhido. Cadastre o seu em
      <strong>Configurações → Incluir posto ou inspetoria</strong> para ver a equipe do dia aqui.</p>
    </div>`) : "";
  const obsAtual = state.observations[ds] || "";
  openModal(fmtDate(ds), `
    ${CONFIG.equipe && CONFIG.simbolo ? `<div class="modal-symbol"><img src="${CONFIG.simbolo}" alt="Símbolo do CSO"></div>` : ""}
    ${CONFIG.equipe ? `<p class="modal-insp">${posto ? esc(posto.name) + " · " : ""}${fmtDate(ds)}</p>` : ""}
    ${vac ? `<p class="day-vacation-line">🏖️ Férias (período aquisitivo ${vac.aquisitivo})</p>` : ""}
    ${teamHtml}
    ${isCliManhaPosto(posto) ? `<div class="day-actions dist-entry">
      <button type="button" class="primary-btn" id="dist-open">Distribuição</button>
    </div>` : ""}
    ${folgaStatusHtml(ds)}
    ${obsAtual ? `<p class="day-obs-text">📝 ${esc(obsAtual)}</p>` : ""}
    <div class="day-actions">
      <button type="button" class="primary-btn" id="obs-toggle">✏️ ${obsAtual ? "Editar observação" : "Inserir observação"}</button>
      <button type="button" class="primary-btn" id="folga-open">Folga: adquirir/utilizar</button>
    </div>
    <div class="day-obs hidden" id="obs-editor">
      <label class="form-label" for="obs-text">Observação do dia</label>
      <textarea id="obs-text" rows="3" placeholder="Escreva uma observação para este dia...">${esc(obsAtual)}</textarea>
      <div class="modal-actions">
        <button type="button" class="btn-cancel ${obsAtual ? "" : "hidden"}" id="obs-delete">Apagar</button>
        <button type="button" class="btn-cancel" id="obs-cancel">Cancelar</button>
        <button type="button" class="primary-btn" id="obs-save">Salvar observação</button>
      </div>
    </div>
    <div class="modal-actions modal-close-bottom">
      <button type="button" class="btn-cancel" id="day-close">Fechar</button>
    </div>`, true);
  $("#day-close").onclick = closeModal;
  $("#obs-toggle").onclick = () => {
    const ed = $("#obs-editor");
    ed.classList.toggle("hidden");
    if (!ed.classList.contains("hidden")) $("#obs-text").focus();
  };
  $("#obs-cancel").onclick = () => $("#obs-editor").classList.add("hidden");
  $("#obs-save").onclick = () => {
    const txt = $("#obs-text").value.trim();
    if (!txt) return toast("Escreva a observação antes de salvar.");
    state.observations[ds] = txt; saveState(); renderCalendar();
    toast(`Observação salva em ${fmtDate(ds)}.`);
    openDayModal(ds);
  };
  $("#obs-delete").onclick = () => {
    delete state.observations[ds]; saveState(); renderCalendar();
    toast(`Observação de ${fmtDate(ds)} apagada.`);
    openDayModal(ds);
  };
  $("#folga-open").onclick = () => openFolgaModal(ds);
  const distBtn = $("#dist-open");
  if (distBtn) distBtn.onclick = () => openDistribuicaoModal(ds);
}
function openFolgaModal(ds) {
  const warnings = abonoWarnings(state);
  openModal(`Folga — ${fmtDate(ds)}`, `
    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn active" data-tab="adquirir">Adquirir</button>
      <button type="button" class="tab-btn" data-tab="utilizar">Utilizar</button>
    </div>
    <div id="tab-adquirir">
      <p>Tipo de folga adquirida nesta data:</p>
      <div class="radio-group">
        ${["Feriado", "Ponto Facultativo", "Folga"].map(t =>
          `<label class="radio-label"><input type="radio" name="acq-type" value="${t}"> ${t}</label>`).join("")}
      </div>
      <div class="modal-actions"><button type="button" class="primary-btn" id="save-acq">Salvar aquisição</button></div>
    </div>
    <div id="tab-utilizar" class="hidden">
      ${warnings.length ? `<div class="warning">${warnings.map(esc).join("<br>")}</div>` : ""}
      <label class="form-label" for="use-credit">Qual saldo utilizar?</label>
      <select id="use-credit"></select>
      <div class="radio-group" id="use-amount">
        <label class="radio-label"><input type="radio" name="use-amt" value="1" checked> Integral (1)</label>
        <label class="radio-label" id="half-label"><input type="radio" name="use-amt" value="0.5"> Meio (0,5)</label>
      </div>
      <div class="modal-actions"><button type="button" class="primary-btn" id="save-use">Salvar utilização</button></div>
    </div>
    <div class="modal-actions"><button type="button" class="btn-cancel" id="folga-back">‹ Voltar ao dia</button></div>`, true);
  document.querySelectorAll(".tab-btn").forEach(b => b.onclick = () => {
    document.querySelectorAll(".tab-btn").forEach(x => x.classList.toggle("active", x === b));
    $("#tab-adquirir").classList.toggle("hidden", b.dataset.tab !== "adquirir");
    $("#tab-utilizar").classList.toggle("hidden", b.dataset.tab !== "utilizar");
  });
  const sel = $("#use-credit");
  const available = state.entries.filter(e => e.kind === "credit" && remaining(state, e) > 0);
  sel.innerHTML = available.length
    ? available.map(e => `<option value="${e.id}">${esc(creditLabel(state, e))}${e.type === "Abono" && abonoWarnings(state).some(w => w.includes(String(e.year))) ? " ⚠" : ""}</option>`).join("")
    : `<option value="">Nenhum saldo disponível</option>`;
  const syncAmount = () => {
    const c = state.entries.find(e => e.id === sel.value);
    const canHalf = c && HALF_TYPES.includes(c.type) && remaining(state, c) >= 1;
    $("#half-label").classList.toggle("hidden", !canHalf);
    if (!canHalf) document.querySelector('input[name="use-amt"][value="1"]').checked = true;
    if (c && remaining(state, c) === 0.5)
      document.querySelector('input[name="use-amt"][value="0.5"]').checked = true;
  };
  sel.onchange = syncAmount; syncAmount();
  $("#folga-back").onclick = () => openDayModal(ds);
  $("#save-acq").onclick = () => {
    const type = document.querySelector('input[name="acq-type"]:checked')?.value;
    if (!type) return toast("Selecione o tipo de folga.");
    const existing = state.entries.find(e => e.kind === "credit" && e.date === ds && HALF_TYPES.includes(e.type) && e.type !== "Abono");
    if (existing && usedAmount(state, existing.id) > 0)
      return toast("Já há lançamento utilizado nesta data. Apague a utilização no extrato primeiro.");
    if (existing) existing.type = type;
    else state.entries.push({ id: uid(), kind: "credit", type, amount: 1, date: ds, createdAt: todayStr() });
    saveState(); toast(`${type} salva para ${fmtDate(ds)}.`);
    openDayModal(ds);
  };
  $("#save-use").onclick = () => {
    const c = state.entries.find(e => e.id === sel.value);
    if (!c) return toast("Nenhum saldo disponível para utilizar.");
    let amount = Number(document.querySelector('input[name="use-amt"]:checked').value);
    if (c.type === "TRE") amount = 1;
    if (amount > remaining(state, c)) return toast("Saldo insuficiente neste lançamento.");
    state.entries.push({ id: uid(), kind: "use", type: c.type, creditId: c.id, amount, date: ds, createdAt: todayStr() });
    saveState(); toast(`Utilização de ${fmt(amount)} salva em ${fmtDate(ds)}.`);
    openDayModal(ds);
  };
}

/* ---------- Saldo / extrato ---------- */
function entryTitle(e, quantidadeOriginal) {
  if (e.kind === "use") return `Utilização — ${e.type} (${fmt(e.amount)})`;
  const q = quantidadeOriginal ? e.amount : remaining(state, e);
  if (e.type === "Abono") return `Abono ${e.year} (${fmt(q)})`;
  if (e.type === "TRE") return `TRE ${e.year} (${fmt(q)})`;
  return `${e.type} adquirida (${fmt(q)})`;
}
function entryBadge(e) {
  if (e.kind === "use") return `<span class="badge used">Utilizada</span>`;
  if (usedAmount(state, e.id) > 0 && remaining(state, e) > 0)
    return `<span class="badge partial">Adquirida</span>`;
  return `<span class="badge">Adquirida</span>`;
}
function entrySub(e) {
  if (e.kind === "use") {
    const c = state.entries.find(x => x.id === e.creditId);
    return `Utilizada em ${fmtDate(e.date)}${c ? " · referente a " + creditOriginLabel(c) : ""}`;
  }
  if (e.type === "Abono" || e.type === "TRE") return `Crédito do ano de ${e.year}`;
  return `Adquirida em ${fmtDate(e.date)}`;
}
function renderSaldo() {
  const b = balances(state);
  $("#bal-folgas").textContent = fmt(b.folgas);
  $("#bal-tre").textContent = fmt(b.tre);
  $("#bal-abonos").textContent = fmt(b.abonos);
  $("#bal-total").textContent = fmt(b.total);
  const w = abonoWarnings(state);
  const warn = $("#abono-warning");
  warn.classList.toggle("hidden", !w.length);
  warn.innerHTML = w.map(esc).join("<br>");
  const sorted = extratoEntries(state);
  $("#extrato").innerHTML = sorted.length ? sorted.map(e => {
    const badge = entryBadge(e);
    return `<li class="extrato-item ${e.kind === "use" ? "use" : ""}">
      <div class="item-info"><strong>${esc(entryTitle(e))}</strong><span>${esc(entrySub(e))}</span></div>
      ${badge}
      <button type="button" class="delete-btn" data-del="${e.id}" aria-label="Apagar lançamento ${esc(entryTitle(e))}" title="Apagar este lançamento">🗑️</button>
    </li>`;
  }).join("") : `<li class="empty-state">Nenhuma movimentação ainda.<br>Toque em um dia da escala para adquirir folga.</li>`;
  document.querySelectorAll("[data-del]").forEach(btn => btn.onclick = () => {
    const e = state.entries.find(x => x.id === btn.dataset.del);
    confirmModal("Apagar lançamento",
      `Apagar somente este lançamento?\n${entryTitle(e)} — ${entrySub(e)}`,
      "Apagar", () => {
        const r = deleteEntry(state, e.id);
        if (!r.ok) return toast(r.error);
        saveState(); renderSaldo(); toast("Lançamento apagado. Saldo recalculado.");
      }, true);
  });
}
function openExtratoModal() {
  const itens = extratoCompletoEntries(state);
  const lista = itens.length ? `<ul class="extrato-list notranslate" translate="no">${itens.map(e => `
    <li class="extrato-item ${e.kind === "use" ? "use" : ""}">
      <div class="item-info"><strong>${esc(entryTitle(e, true))}</strong><span>${esc(entrySub(e))}</span></div>
      ${entryBadge(e)}
    </li>`).join("")}</ul>`
    : `<p class="empty-state">Nenhuma movimentação ainda.</p>`;
  openModal("Extrato", lista + `
    <div class="modal-actions modal-close-bottom">
      <button type="button" class="btn-cancel" id="extrato-close">Fechar</button>
    </div>`, true);
  $("#extrato-close").onclick = closeModal;
}
function openAbonoModal() {
  const year = new Date().getFullYear();
  openModal("Cadastrar abonos do ano", `
    <label class="form-label" for="abono-year">Ano</label>
    <input type="number" id="abono-year" min="2000" max="2100" value="${year}">
    <label class="form-label" for="abono-qty">Quantidade real recebida</label>
    <input type="number" id="abono-qty" min="0" max="30" step="1" value="">
    <p class="hint left">Normalmente são 5, mas cadastre somente a quantidade que a pessoa realmente tem. Se já houver cadastro neste ano, ele será corrigido sem duplicar.</p>
    <div class="modal-actions"><button type="button" class="btn-cancel" id="m-cancel">Cancelar</button>
    <button type="button" class="primary-btn" id="save-abono">Salvar</button></div>`);
  const yearInput = $("#abono-year"), qtyInput = $("#abono-qty");
  const sync = () => {
    const c = state.entries.find(e => e.kind === "credit" && e.type === "Abono" && Number(e.year) === Number(yearInput.value));
    qtyInput.value = c ? c.amount : "";
  };
  yearInput.onchange = sync; sync();
  $("#m-cancel").onclick = closeModal;
  $("#save-abono").onclick = () => {
    const y = Number(yearInput.value), q = Number(qtyInput.value);
    if (!Number.isInteger(y) || !Number.isInteger(q) || q < 0) return toast("Informe ano e quantidade inteira válida.");
    const c = state.entries.find(e => e.kind === "credit" && e.type === "Abono" && Number(e.year) === y);
    if (c && q < usedAmount(state, c.id)) return toast("Quantidade menor que o já utilizado neste ano.");
    if (c) c.amount = q;
    else if (q > 0) state.entries.push({ id: uid(), kind: "credit", type: "Abono", amount: q, year: y, date: null, createdAt: todayStr() });
    saveState(); closeModal(); renderSaldo(); toast(`Abonos de ${y} salvos: ${q}.`);
  };
}
function openTreModal() {
  const year = new Date().getFullYear();
  openModal("Adicionar folgas TRE", `
    <label class="form-label" for="tre-year">Ano de aquisição</label>
    <input type="number" id="tre-year" min="2000" max="2100" value="${year}">
    <label class="form-label" for="tre-qty">Quantidade (somente inteira)</label>
    <input type="number" id="tre-qty" min="1" max="100" step="1" value="1">
    <div class="modal-actions"><button type="button" class="btn-cancel" id="m-cancel">Cancelar</button>
    <button type="button" class="primary-btn" id="save-tre">Salvar</button></div>`);
  $("#m-cancel").onclick = closeModal;
  $("#save-tre").onclick = () => {
    const y = Number($("#tre-year").value), q = Number($("#tre-qty").value);
    if (!Number.isInteger(y) || !Number.isInteger(q) || q <= 0) return toast("Informe ano e quantidade inteira válida.");
    state.entries.push({ id: uid(), kind: "credit", type: "TRE", amount: q, year: y, date: null, createdAt: todayStr() });
    saveState(); closeModal(); renderSaldo(); toast(`${q} folga(s) TRE de ${y} adicionada(s).`);
  };
}

/* ---------- Distribuição CLI (2.4.1) ---------- */
const DIST = window.CLI_DIST;
function distBase() { return state.distribuicao && state.distribuicao.base; }
function distAgents(posto) {
  const base = distBase();
  if (!base) return [];
  /* Douglas: não consta nas equipes mensais; no CLI Manhã entra por
     fora, fixo como segundo agente do CEC. Se o documento trouxer
     Douglas numa equipe, sai da equipe e entra uma vez só. */
  if (!isCliManhaPosto(posto)) return [];
  return DIST.cliAgentsComDouglas(base);
}
function distDefaultEfetivo(base, ds, agentes) {
  const mesmoMes = base.mesChave === ds.slice(0, 7);
  return agentes.filter(a => mesmoMes && base.calendario[a.tipologia]
    ? base.calendario[a.tipologia][Number(ds.slice(8, 10)) - 1] === true
    : statusForDate(CONFIG, a.tipologia, ds) === "Trabalha").map(a => a.id);
}
function distDiaKey(ds, posto) { return ds + "|" + (posto ? posto.name : "CLI Manhã"); }
function distGetDia(ds, posto) {
  const base = distBase();
  const agentes = distAgents(posto);
  const key = distDiaKey(ds, posto);
  let dia = state.distribuicao.dias[key];
  if (!dia || !Array.isArray(dia.efetivo) || !dia.alocacao) {
    const efetivo = distDefaultEfetivo(base, ds, agentes);
    dia = { efetivo, ajustesManuais: false, regra: 2,
      alocacao: DIST.cliAlocToIds(DIST.cliDistribute(base, ds, agentes, efetivo)) };
    state.distribuicao.dias[key] = dia;
    saveState();
  } else if (dia.regra !== 2) {
    /* Dia salvo antes da regra "ninguém sozinho" (2.4.1): troca o id
       do Douglas de equipe pelo fixo e, sem ajustes manuais, refaz a
       automática já com as quantidades novas. */
    const idsAntigos = DIST.cliAllAgents(base)
      .filter(a => DIST.cliIsDouglas(a)).map(a => a.id);
    const troca = id => idsAntigos.includes(id) ? "fixo-douglas" : id;
    dia.efetivo = [...new Set(dia.efetivo.map(troca))];
    for (const codigo of Object.keys(dia.alocacao))
      dia.alocacao[codigo] = [...new Set((dia.alocacao[codigo] || []).map(troca))];
    if (!dia.ajustesManuais)
      dia.alocacao = DIST.cliAlocToIds(
        DIST.cliDistribute(base, ds, agentes, dia.efetivo));
    dia.regra = 2;
    saveState();
  }
  return { dia, agentes, key };
}
function distRedistribute(ds, posto) {
  const { dia, agentes } = distGetDia(ds, posto);
  dia.alocacao = DIST.cliAlocToIds(
    DIST.cliDistribute(distBase(), ds, agentes, dia.efetivo));
  dia.ajustesManuais = false;
  saveState();
}
function openDistribuicaoModal(ds) {
  const posto = postoAtual();
  /* Somente CLI Manhã: em qualquer outro posto (incl. CLI Tarde) a
     tela de distribuição não existe, nem por chamada direta. */
  if (!isCliManhaPosto(posto)) return;
  const base = distBase();
  if (!base) {
    openModal("Distribuição — " + fmtDate(ds), `
      <p>A distribuição do mês ainda não foi carregada.</p>
      <p>Quem abastece o documento mensal é a pessoa autorizada, na
      <strong>Área do responsável</strong>, no fim das Configurações.
      Depois do carregamento, a distribuição aparece aqui para todo mundo.</p>
      <div class="modal-actions">
        <button type="button" class="btn-cancel" id="dist-back">‹ Voltar ao dia</button>
        <button type="button" class="primary-btn" id="dist-area">Área do responsável</button>
      </div>`, true);
    $("#dist-back").onclick = () => openDayModal(ds);
    $("#dist-area").onclick = () => { closeModal(); showView("config"); openAreaResponsavel(); };
    return;
  }
  const { dia, agentes } = distGetDia(ds, posto);
  const aloc = DIST.cliAlocFromIds(dia.alocacao, agentes);
  const efetivo = new Set(dia.efetivo);
  const chip = a => `
    <span class="dist-chip" data-agent-chip="${esc(a.id)}" title="Arraste sobre outro nome para trocar de posição">
      <span class="dist-chip-name">${esc(a.nome)}</span>
      <button type="button" class="dist-x" data-dist-x="${esc(a.id)}"
        aria-label="Excluir ${esc(a.nome)} da distribuição do dia" title="Excluir do dia">✕</button>
    </span>`;
  /* Ordem visual: CEI, CEN, CEC, GBA, CES, MET (sigla em destaque);
     a prioridade de preenchimento é outra: CEC, CEN, MET, CEI, CES, GBA. */
  const estacoesHtml = DIST.cliEstacoesVisuais().map(e => `
    <div class="dist-station">
      <h4><span class="dist-code">${esc(e.codigo)}</span> ${esc(e.nome)}
        <span class="dist-count">${aloc[e.codigo].length}</span></h4>
      <div class="dist-chips">${aloc[e.codigo].length
        ? aloc[e.codigo].map(chip).join("")
        : `<span class="dist-empty">sem agente</span>`}</div>
    </div>`).join("");
  const teamChip = a => `
    <button type="button" class="dist-team-chip ${efetivo.has(a.id) ? "in" : "out"}"
      data-dist-toggle="${esc(a.id)}"
      aria-label="${esc(a.nome)} ${efetivo.has(a.id) ? "no efetivo do dia; toque para tirar" : "fora do dia; toque para incluir"}">
      ${esc(a.nome)}</button>`;
  const douglas = agentes.find(a => a.fixoCentro);
  const equipesHtml = [1, 2, 3, 4, 5, 6].map(n => `
    <div class="dist-team"><h5>Equipe ${n}</h5>
      <div class="dist-chips">${(base.equipes[String(n)] || [])
        .filter(a => !douglas || !DIST.cliIsDouglas(a)).map(teamChip).join("")}</div>
    </div>`).join("");
  openModal("Distribuição — " + fmtDate(ds), `
    <p class="hint left">${esc(base.titulo || "")}${base.uploadedBy
      ? ` · carregado por ${esc(base.uploadedBy)}` : ""}</p>
    ${base.mesChave && base.mesChave !== ds.slice(0, 7)
      ? `<div class="warning">A base carregada é de outro mês (${esc(base.mesChave)}). Equipes e rotação são dela; o efetivo segue a tipologia do dia.</div>` : ""}
    <div class="dist-stations">${estacoesHtml}</div>
    <p class="hint left">Arraste um nome sobre outro para trocar de posição.
    O ✕ tira o agente do dia e refaz a distribuição na hora, só com os presentes. Abaixo, verdinho está no efetivo e
    vermelhinho está fora: toque para incluir ou tirar, e a distribuição
    se refaz na hora.</p>
    ${douglas ? `<div class="dist-team dist-fixo"><h5>Fixo no Centro</h5>
      <div class="dist-chips">${teamChip(douglas)}</div></div>` : ""}
    <div class="dist-teams">${equipesHtml}</div>
    <div class="modal-actions">
      <button type="button" class="btn-cancel" id="dist-back">‹ Voltar ao dia</button>
      <button type="button" class="btn-cancel" id="dist-reset">Refazer automática</button>
    </div>`, true);
  $("#dist-back").onclick = () => openDayModal(ds);
  $("#dist-reset").onclick = () => {
    const redo = () => { distRedistribute(ds, posto); openDistribuicaoModal(ds); };
    if (dia.ajustesManuais)
      confirmModal("Refazer distribuição",
        "Isso desfaz os ajustes manuais deste dia (trocas de posição e exclusões). Continuar?",
        "Refazer", redo, true, () => openDistribuicaoModal(ds));
    else redo();
  };
  document.querySelectorAll("[data-dist-toggle]").forEach(btn =>
    btn.onclick = () => {
      const apply = () => {
        const id = btn.dataset.distToggle;
        dia.efetivo = efetivo.has(id)
          ? dia.efetivo.filter(x => x !== id) : [...dia.efetivo, id];
        saveState(); distRedistribute(ds, posto); openDistribuicaoModal(ds);
      };
      if (dia.ajustesManuais)
        confirmModal("Redistribuir",
          "Há ajustes manuais neste dia (trocas de posição/exclusões). Redistribuir desfaz esses ajustes. Continuar?",
          "Redistribuir", apply, true, () => openDistribuicaoModal(ds));
      else apply();
    });
  document.querySelectorAll("[data-dist-x]").forEach(btn =>
    btn.onclick = ev => {
      ev.stopPropagation();
      const id = btn.dataset.distX;
      /* ✕ = não veio: sai do efetivo e a distribuição se refaz na
         hora, só com os presentes (igual ao verdinho/vermelhinho). */
      const apply = () => {
        const r = DIST.cliExcludeAndRedistribute(
          distBase(), ds, agentes, dia.efetivo, id);
        dia.efetivo = r.efetivo;
        dia.alocacao = DIST.cliAlocToIds(r.alocacao);
        dia.ajustesManuais = false;
        saveState(); openDistribuicaoModal(ds);
      };
      if (dia.ajustesManuais)
        confirmModal("Redistribuir",
          "Há ajustes manuais neste dia (trocas de posição). Excluir e redistribuir desfaz esses ajustes. Continuar?",
          "Redistribuir", apply, true, () => openDistribuicaoModal(ds));
      else apply();
    });
  /* Arrastar nome sobre nome = permuta de posição exata (toque e mouse). */
  document.querySelectorAll("[data-agent-chip]").forEach(el => {
    el.addEventListener("pointerdown", ev => {
      if (ev.target.closest("[data-dist-x]")) return;
      const fromId = el.dataset.agentChip;
      el.classList.add("dragging");
      const move = e2 => {
        const t = document.elementFromPoint(e2.clientX, e2.clientY);
        const over = t && t.closest ? t.closest("[data-agent-chip]") : null;
        document.querySelectorAll(".dist-chip.over").forEach(x =>
          x.classList.toggle("over", x === over && over.dataset.agentChip !== fromId));
      };
      const up = e2 => {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
        el.classList.remove("dragging");
        const t = document.elementFromPoint(e2.clientX, e2.clientY);
        const over = t && t.closest ? t.closest("[data-agent-chip]") : null;
        if (over && over.dataset.agentChip !== fromId) {
          const alocAtual = DIST.cliAlocFromIds(dia.alocacao, agentes);
          if (DIST.cliSwap(alocAtual, fromId, over.dataset.agentChip)) {
            dia.alocacao = DIST.cliAlocToIds(alocAtual);
            dia.ajustesManuais = true;
            saveState(); toast("Posições trocadas.");
          }
        }
        openDistribuicaoModal(ds);
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
    });
  });
}
/* Base central: busca ao abrir; cache local é a própria base salva. */
async function fetchDistBaseCentral() {
  try {
    const r = await fetch("api/base", { headers: { "Accept": "application/json" } });
    if (!r.ok) return;
    const data = await r.json();
    if (!data || !data.base || !data.base.equipes || !isCliManhaBase(data.base)) return;
    const atual = distBase();
    if (!atual || String(data.uploadedAt || "") > String(atual.uploadedAt || "")) {
      state.distribuicao.base = { ...data.base,
        uploadedBy: data.uploadedBy || null, uploadedAt: data.uploadedAt || null };
      saveState();
    }
  } catch (e) { /* sem backend/sem rede: usa a base guardada no aparelho */ }
}

/* ---------- Área do responsável ---------- */
function distSession() {
  try { return JSON.parse(sessionStorage.getItem("dist-session") || "null"); }
  catch (e) { return null; }
}
function setDistSession(s) {
  if (s) sessionStorage.setItem("dist-session", JSON.stringify(s));
  else sessionStorage.removeItem("dist-session");
}
async function distApi(path, options) {
  const s = distSession();
  const r = await fetch("api/" + path, {
    method: (options && options.method) || "GET",
    headers: { "Content-Type": "application/json",
      ...(s && s.token ? { "Authorization": "Bearer " + s.token } : {}),
      ...((options && options.headers) || {}) },
    body: options && options.body ? JSON.stringify(options.body) : undefined
  });
  let data = null;
  try { data = await r.json(); } catch (e) { /* sem JSON */ }
  if (!r.ok) throw new Error((data && data.error) ||
    "Servidor da distribuição não respondeu. O backend pode ainda não estar ativado.");
  return data;
}
let pendingDistBase = null;
function openAreaResponsavel() {
  const s = distSession();
  if (!s) return openDistLogin();
  if (s.mustChange) return openDistChangePassword(true);
  const base = distBase();
  openModal("Área do responsável", `
    <p>Conectado como <strong>${esc(s.username)}</strong>${s.role === "admin" ? " (administrador)" : ""}.</p>
    <h3 class="team-group-title">Documento do mês</h3>
    <p class="hint left">${base
      ? `Base atual: ${esc(base.titulo || "")}${base.uploadedBy ? " · carregado por " + esc(base.uploadedBy) : ""}`
      : "Nenhuma base carregada ainda."}</p>
    <label class="form-label" for="dist-file">Arquivo .docx das equipes</label>
    <input type="file" id="dist-file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document">
    <p class="hint left" id="dist-preview"></p>
    <div class="modal-actions">
      <button type="button" class="primary-btn" id="dist-send" disabled>Enviar para todos</button>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-cancel" id="dist-local" disabled>Usar só neste aparelho (teste)</button>
    </div>
    ${s.role === "admin" ? `
    <h3 class="team-group-title">Autorizados</h3>
    <div id="dist-users"><p class="hint left">Carregando...</p></div>
    <label class="form-label" for="dist-new-user">Matrícula do autorizado (sem hífen)</label>
    <input type="text" id="dist-new-user" autocomplete="off" autocapitalize="characters" placeholder="Ex.: 1234X">
    <div class="modal-actions">
      <button type="button" class="primary-btn" id="dist-add-user">Cadastrar autorizado</button>
    </div>
    <p class="hint left">A senha inicial é a própria matrícula, válida por 7 dias,
    com troca obrigatória no primeiro acesso.</p>` : ""}
    <div class="modal-actions">
      <button type="button" class="btn-cancel" id="dist-change">Trocar minha senha</button>
      <button type="button" class="btn-cancel" id="dist-logout">Sair</button>
    </div>
    <div class="modal-actions modal-close-bottom">
      <button type="button" class="btn-cancel" id="dist-close">Fechar</button>
    </div>`, true);
  $("#dist-close").onclick = closeModal;
  $("#dist-logout").onclick = () => { setDistSession(null); closeModal(); toast("Sessão encerrada."); };
  $("#dist-change").onclick = () => openDistChangePassword(false);
  $("#dist-file").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const r = await DIST.cliParseDocxFile(file);
      if (!r.ok) throw new Error(r.error);
      pendingDistBase = r.base;
      const total = DIST.cliAllAgents(r.base).length;
      $("#dist-preview").textContent =
        `Lido: ${r.base.titulo} · 6 equipes, ${total} agentes. Confira e envie.`;
      $("#dist-send").disabled = false;
      $("#dist-local").disabled = false;
    } catch (err) {
      pendingDistBase = null;
      $("#dist-preview").textContent = "Não consegui ler: " + err.message;
      $("#dist-send").disabled = true;
      $("#dist-local").disabled = true;
    }
  };
  $("#dist-send").onclick = async () => {
    if (!pendingDistBase || !isCliManhaBase(pendingDistBase))
      return toast("Documento recusado: a distribuição é somente do CLI Manhã.");
    try {
      const r = await distApi("base", { method: "POST", body: { base: pendingDistBase } });
      state.distribuicao.base = { ...pendingDistBase,
        uploadedBy: r.uploadedBy, uploadedAt: r.uploadedAt };
      pendingDistBase = null; saveState();
      toast("Documento enviado. Todos recebem a nova base.");
      openAreaResponsavel();
    } catch (err) { toast(err.message); }
  };
  $("#dist-local").onclick = () => {
    if (!pendingDistBase || !isCliManhaBase(pendingDistBase))
      return toast("Documento recusado: a distribuição é somente do CLI Manhã.");
    state.distribuicao.base = { ...pendingDistBase,
      uploadedBy: s.username + " (neste aparelho)", uploadedAt: new Date().toISOString() };
    pendingDistBase = null; saveState();
    toast("Base guardada só neste aparelho, para teste.");
    openAreaResponsavel();
  };
  if (s.role === "admin") {
    const renderUsers = async () => {
      try {
        const r = await distApi("users");
        $("#dist-users").innerHTML = r.users.length ? `<ul class="extrato-list">` +
          r.users.map(u => `<li class="extrato-item"><div class="item-info">
            <strong>${esc(u.username)}</strong>
            <span>${u.role === "admin" ? "administrador" :
              u.mustChange ? "senha inicial pendente de troca" : "senha própria ativa"}</span></div>
            ${u.role !== "admin" ? `
            <button type="button" class="icon-action" data-user-reset="${esc(u.username)}" title="Gerar nova senha inicial">↺</button>
            <button type="button" class="delete-btn" data-user-del="${esc(u.username)}" title="Remover acesso">🗑️</button>` : ""}
            </li>`).join("") + `</ul>`
          : `<p class="hint left">Nenhum autorizado cadastrado.</p>`;
        document.querySelectorAll("[data-user-del]").forEach(b => b.onclick = async () => {
          try { await distApi("users/" + encodeURIComponent(b.dataset.userDel), { method: "DELETE" });
            toast("Acesso removido."); renderUsers(); }
          catch (err) { toast(err.message); }
        });
        document.querySelectorAll("[data-user-reset]").forEach(b => b.onclick = async () => {
          try { await distApi("users/" + encodeURIComponent(b.dataset.userReset) + "/reset", { method: "POST", body: {} });
            toast("Nova senha inicial gerada: a própria matrícula, válida por 7 dias."); renderUsers(); }
          catch (err) { toast(err.message); }
        });
      } catch (err) {
        $("#dist-users").innerHTML = `<p class="hint left">${esc(err.message)}</p>`;
      }
    };
    renderUsers();
    $("#dist-add-user").onclick = async () => {
      const username = $("#dist-new-user").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!username) return toast("Informe a matrícula sem hífen.");
      try {
        await distApi("users", { method: "POST", body: { username } });
        toast(`Autorizado ${username} cadastrado. Senha inicial: a própria matrícula, por 7 dias.`);
        $("#dist-new-user").value = ""; renderUsers();
      } catch (err) { toast(err.message); }
    };
  }
}
function openDistLogin() {
  openModal("Área do responsável", `
    <p class="hint left">Somente para quem abastece o documento mensal da distribuição do CLI Manhã.</p>
    <label class="form-label" for="dist-user">Usuário (matrícula sem hífen)</label>
    <input type="text" id="dist-user" autocomplete="username" autocapitalize="characters">
    <label class="form-label" for="dist-pass">Senha</label>
    <input type="password" id="dist-pass" autocomplete="current-password">
    <div class="modal-actions">
      <button type="button" class="btn-cancel" id="dist-close">Fechar</button>
      <button type="button" class="primary-btn" id="dist-login">Entrar</button>
    </div>
    <p class="hint left"><button type="button" class="back-btn" id="dist-setup-link">
      Primeiro acesso do administrador</button></p>
    <div id="dist-setup" class="hidden">
      <p class="hint left">Defina a senha do administrador geral (usuário 1950X)
      usando o código de ativação recebido na implantação. Isso só funciona
      uma vez, antes de qualquer outro cadastro.</p>
      <label class="form-label" for="dist-setup-token">Código de ativação</label>
      <input type="password" id="dist-setup-token" autocomplete="off">
      <label class="form-label" for="dist-setup-pass">Nova senha do administrador</label>
      <input type="password" id="dist-setup-pass" autocomplete="new-password">
      <label class="form-label" for="dist-setup-pass2">Repita a nova senha</label>
      <input type="password" id="dist-setup-pass2" autocomplete="new-password">
      <div class="modal-actions">
        <button type="button" class="primary-btn" id="dist-setup-btn">Criar senha do administrador</button>
      </div>
    </div>`, true);
  $("#dist-close").onclick = closeModal;
  $("#dist-setup-link").onclick = () => $("#dist-setup").classList.toggle("hidden");
  $("#dist-login").onclick = async () => {
    const username = $("#dist-user").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const password = $("#dist-pass").value;
    if (!username || !password) return toast("Informe usuário e senha.");
    try {
      const r = await distApi("login", { method: "POST", body: { username, password } });
      setDistSession({ token: r.token, username: r.username, role: r.role, mustChange: !!r.mustChange });
      if (r.mustChange) openDistChangePassword(true);
      else openAreaResponsavel();
    } catch (err) { toast(err.message); }
  };
  $("#dist-setup-btn").onclick = async () => {
    const token = $("#dist-setup-token").value.trim();
    const p1 = $("#dist-setup-pass").value, p2 = $("#dist-setup-pass2").value;
    if (!token || !p1) return toast("Informe o código de ativação e a nova senha.");
    if (p1 !== p2) return toast("As senhas não conferem.");
    if (p1.length < 8) return toast("Use uma senha com pelo menos 8 caracteres.");
    try {
      await distApi("setup-admin", { method: "POST",
        headers: { "X-Setup-Token": token }, body: { password: p1 } });
      toast("Senha do administrador criada. Entre com o usuário 1950X.");
      openDistLogin();
    } catch (err) { toast(err.message); }
  };
}
function openDistChangePassword(obrigatoria) {
  openModal("Trocar senha", `
    ${obrigatoria ? `<p>Primeiro acesso: crie sua senha própria para continuar.</p>` : ""}
    <label class="form-label" for="dist-cur-pass">Senha atual</label>
    <input type="password" id="dist-cur-pass" autocomplete="current-password">
    <label class="form-label" for="dist-new-pass">Nova senha</label>
    <input type="password" id="dist-new-pass" autocomplete="new-password">
    <label class="form-label" for="dist-new-pass2">Repita a nova senha</label>
    <input type="password" id="dist-new-pass2" autocomplete="new-password">
    <div class="modal-actions">
      ${obrigatoria ? "" : `<button type="button" class="btn-cancel" id="dist-back-area">Voltar</button>`}
      <button type="button" class="primary-btn" id="dist-save-pass">Salvar nova senha</button>
    </div>`, true);
  const back = $("#dist-back-area");
  if (back) back.onclick = openAreaResponsavel;
  $("#dist-save-pass").onclick = async () => {
    const current = $("#dist-cur-pass").value;
    const p1 = $("#dist-new-pass").value, p2 = $("#dist-new-pass2").value;
    if (!current || !p1) return toast("Informe a senha atual e a nova.");
    if (p1 !== p2) return toast("As senhas não conferem.");
    if (p1.length < 8) return toast("Use uma senha com pelo menos 8 caracteres.");
    try {
      await distApi("change-password", { method: "POST",
        body: { currentPassword: current, newPassword: p1 } });
      const s = distSession(); s.mustChange = false; setDistSession(s);
      toast("Senha trocada.");
      openAreaResponsavel();
    } catch (err) { toast(err.message); }
  };
}


/* ---------- Configurações ---------- */
function renderConfig() {
  $("#public-url").textContent = CONFIG.publicUrl;
  $("#last-backup").textContent = "Último backup: " +
    (state.settings.lastBackup ? fmtDate(state.settings.lastBackup.slice(0, 10)) : "nunca");
  $("#default-tip").value = state.settings.tipologia || CONFIG.tipologias[0].value;
  $("#font-size").value = state.settings.fontSize || "normal";
  $("#about-text").textContent = `${CONFIG.title} · versão ${APP_VERSION}. Dados salvos somente neste aparelho.`;
  if (CONFIG.equipe) {
    $("#posto-wrap").classList.remove("hidden");
    $("#equipe-section").classList.remove("hidden");
    renderPostos();
  }
  updateStorageStatus();
}
/* ---------- Férias (tela própria) ---------- */
function vacationLabel(v) {
  return `Férias ${v.aquisitivo} — ` + v.periods.map(q =>
    `${q.days} dia${q.days === 1 ? "" : "s"} a partir de ${fmtDate(q.start)}`).join(" + ");
}
function vacationSaldoText(v) {
  const total = vacationDaysTotal(v);
  if (total > 30) return `⚠ ${total} dias marcados, acima dos 30.`;
  return "";
}
function renderVacations() {
  const list = [...state.vacations].sort((a, b) =>
    a.aquisitivo - b.aquisitivo || a.periods[0].start.localeCompare(b.periods[0].start));
  $("#vacation-list").innerHTML = list.length ? list.map(v =>
    `<li class="extrato-item"><button type="button" class="vac-item-main" data-vac-go="${v.id}"
       aria-label="Ver ${esc(vacationLabel(v))} na escala">
     <strong>${esc(vacationLabel(v))}</strong>
     <span>${v.periods.map(q => `${fmtDate(q.start)} a ${fmtDate(vacationPeriodEnd(q))}`).join(" · ")}</span>
     ${v.abonoPecuniario ? `<span class="vac-abono-line"><strong>${v.periods.map(q => q.days).join(" + ")} dias · abono pecuniário</strong></span>` : ""}
     ${vacationSaldoText(v) ? `<span class="vac-warning">${esc(vacationSaldoText(v))}</span>` : ""}
     </button>
     <button type="button" class="icon-action" data-vac-edit="${v.id}" aria-label="Editar ${esc(vacationLabel(v))}" title="Editar férias">✏️</button>
     <button type="button" class="delete-btn" data-vac-del="${v.id}" aria-label="Excluir ${esc(vacationLabel(v))}" title="Excluir férias">🗑️</button></li>`).join("")
    : `<li class="empty-state">Nenhuma férias cadastrada ainda.</li>`;
  document.querySelectorAll("[data-vac-go]").forEach(btn =>
    btn.onclick = () => goToVacationInCalendar(btn.dataset.vacGo));
  document.querySelectorAll("[data-vac-edit]").forEach(btn =>
    btn.onclick = () => openVacationModal(btn.dataset.vacEdit));
  document.querySelectorAll("[data-vac-del]").forEach(btn => btn.onclick = () => {
    const v = state.vacations.find(x => x.id === btn.dataset.vacDel);
    confirmModal("Excluir férias",
      `Excluir ${vacationLabel(v)}?`,
      "Excluir", () => {
        state.vacations = state.vacations.filter(x => x.id !== v.id);
        saveState(); renderVacations(); toast("Férias excluídas.");
      }, true);
  });
}
async function goToVacationInCalendar(id) {
  const v = state.vacations.find(x => x.id === id);
  if (!v || !v.periods.length) return;
  const start = v.periods[0].start, q = parseDateStr(start);
  viewMonth = { y: q.y, m: q.m };
  $("#date-input").value = start;
  showView("escala");
  await renderCalendar();
  const cell = document.querySelector(`#days [data-date="${start}"]`);
  if (cell) {
    cell.classList.add("vac-highlight");
    cell.scrollIntoView({ behavior: "smooth", block: "center" });
    cell.focus({ preventScroll: true });
    setTimeout(() => cell.classList.remove("vac-highlight"), 2600);
  }
}
function openVacationModal(id, draft) {
  const v = id ? state.vacations.find(x => x.id === id) : null;
  const base = draft || v;
  const p1 = base ? base.periods[0] : { start: "", days: "" };
  const p2 = base && base.periods[1] ? base.periods[1] : { start: "", days: "" };
  const aqPadrao = base ? base.aquisitivo : new Date().getFullYear() - 1;
  openModal(v ? "Editar férias" : "Adicionar férias", `
    <label class="form-label" for="vac-aquisitivo">Período aquisitivo (ano)</label>
    <input type="number" id="vac-aquisitivo" min="2000" max="2100" step="1" value="${aqPadrao}">
    <h4 class="vac-period-title">1º período</h4>
    <label class="form-label" for="vac-p1-start">Data de início</label>
    <input type="date" id="vac-p1-start" value="${p1.start}">
    <label class="form-label" for="vac-p1-days">Quantidade de dias</label>
    <input type="number" id="vac-p1-days" min="1" max="60" step="1" value="${p1.days}" placeholder="Ex.: 10">
    <h4 class="vac-period-title">2º período (opcional)</h4>
    <label class="form-label" for="vac-p2-start">Data de início</label>
    <input type="date" id="vac-p2-start" value="${p2.start}">
    <label class="form-label" for="vac-p2-days">Quantidade de dias</label>
    <input type="number" id="vac-p2-days" min="1" max="60" step="1" value="${p2.days}" placeholder="Ex.: 10, 20, 18, 12...">
    <p class="vac-warning" id="vac-warning"></p>
    <div class="modal-actions"><button type="button" class="btn-cancel" id="m-cancel">Cancelar</button>
    <button type="button" class="primary-btn" id="vac-save">Salvar férias</button></div>`);
  const sync = () => {
    let total = 0;
    for (const n of [1, 2]) {
      const days = Number($(`#vac-p${n}-days`).value);
      if (Number.isInteger(days) && days > 0) total += days;
    }
    $("#vac-warning").textContent = total > 30
      ? `⚠ ${total} dias marcados, acima dos 30.` : "";
  };
  for (const sel of ["#vac-p1-start", "#vac-p1-days", "#vac-p2-start", "#vac-p2-days"])
    $(sel).oninput = sync;
  sync();
  $("#m-cancel").onclick = closeModal;
  $("#vac-save").onclick = () => {
    const aquisitivo = Number($("#vac-aquisitivo").value);
    if (!Number.isInteger(aquisitivo) || aquisitivo < 2000 || aquisitivo > 2100)
      return toast("Informe o ano do período aquisitivo.");
    const periods = [];
    for (const n of [1, 2]) {
      const start = $(`#vac-p${n}-start`).value;
      const daysRaw = $(`#vac-p${n}-days`).value;
      if (!start && !daysRaw) { if (n === 2) continue; return toast("Informe início e dias do 1º período."); }
      const days = Number(daysRaw);
      if (!parseDateStr(start) || !Number.isInteger(days) || days <= 0)
        return toast(`Informe início e quantidade de dias do ${n}º período.`);
      periods.push({ start, days });
    }
    const persist = abonoPecuniario => {
      if (v) {
        v.aquisitivo = aquisitivo; v.periods = periods;
        if (abonoPecuniario) v.abonoPecuniario = true; else delete v.abonoPecuniario;
      } else {
        const nova = { id: uid(), aquisitivo, periods };
        if (abonoPecuniario) nova.abonoPecuniario = true;
        state.vacations.push(nova);
      }
      saveState(); closeModal(); renderVacations();
      toast(`Férias ${aquisitivo} salvas${abonoPecuniario ? " com abono pecuniário" : ""}.`);
    };
    if (isAbonoPecuniarioPeriods(periods) && !(v && v.abonoPecuniario)) {
      openModal("Abono pecuniário", `
        <p>Dois períodos de 10 dias. Confirma a aquisição do abono pecuniário?</p>
        <div class="modal-actions">
          <button type="button" class="btn-cancel" id="abono-back">Voltar</button>
          <button type="button" class="primary-btn" id="abono-confirm">Confirmar</button>
        </div>`);
      $("#abono-back").onclick = () => openVacationModal(id, { aquisitivo, periods });
      $("#abono-confirm").onclick = () => persist(true);
      return;
    }
    persist(isAbonoPecuniarioPeriods(periods));
  };
}

/* ---------- Observações (resumo cronológico) ---------- */
function renderObservations() {
  const all = Object.entries(state.observations).sort((a, b) => a[0].localeCompare(b[0]));
  const term = ($("#obs-search").value || "").trim().toLowerCase();
  const filtered = all.filter(([ds, txt]) =>
    !term || txt.toLowerCase().includes(term));
  if (!all.length) {
    $("#obs-list").innerHTML = `<li class="empty-state">Nenhuma observação ainda.<br>Toque em um dia da escala e use “✏️ Inserir observação”.</li>`;
    return;
  }
  if (!filtered.length) {
    $("#obs-list").innerHTML = `<li class="empty-state">Nenhuma observação encontrada para essa busca.</li>`;
    return;
  }
  let html = "", lastMonth = "";
  for (const [ds, txt] of filtered) {
    const mk = ds.slice(0, 7);
    if (mk !== lastMonth) {
      const q = parseDateStr(ds);
      html += `<h3 class="obs-month-title">${MONTHS[q.m]} ${q.y}</h3>`;
      lastMonth = mk;
    }
    html += `<li><button type="button" class="obs-item" data-obs-date="${ds}">
      <strong>${fmtDate(ds)}</strong><span>${esc(txt)}</span></button></li>`;
  }
  $("#obs-list").innerHTML = html;
  document.querySelectorAll("[data-obs-date]").forEach(btn =>
    btn.onclick = () => {
      modalReturn = { scroll: $("#view-observacoes").scrollTop };
      openDayModal(btn.dataset.obsDate);
    });
}
/* ---------- Postos de trabalho e equipe (2.1.3) ---------- */
function renderPostos() {
  const postos = sortedPostos(state);
  const sel = $("#default-posto");
  sel.innerHTML = postos.length
    ? `<option value="">Selecione o seu posto...</option>` +
      postos.map(q => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join("")
    : `<option value="">Nenhum posto cadastrado</option>`;
  sel.value = state.settings.posto || "";
  sel.disabled = !postos.length;
  $("#posto-chips").innerHTML = postos.map(q =>
    `<button type="button" class="posto-chip${q.id === state.settings.posto ? " selected" : ""}"
       data-posto-open="${esc(q.id)}" aria-label="Abrir ${esc(q.name)}">${esc(q.name)}</button>`).join("");
  $("#posto-empty").classList.toggle("hidden", postos.length > 0);
  document.querySelectorAll("[data-posto-open]").forEach(btn =>
    btn.onclick = () => openPostoModal(btn.dataset.postoOpen));
  renderEscalaPosto();
}
function openPostoCreateModal() {
  openModal("Incluir posto ou inspetoria", `
    <p>Crie o posto de trabalho com o nome que você usa: pode ser uma inspetoria,
    o CFTV ou outro setor. Você pode salvar o posto sem nenhum agente e incluir os agentes depois.</p>
    <label class="form-label" for="posto-name">Nome do posto</label>
    <input type="text" id="posto-name" autocomplete="off" placeholder="Ex.: CLI">
    <div class="modal-actions"><button type="button" class="btn-cancel" id="m-cancel">Cancelar</button>
    <button type="button" class="primary-btn" id="save-posto">Salvar posto</button></div>`);
  $("#m-cancel").onclick = closeModal;
  $("#posto-name").focus();
  $("#save-posto").onclick = () => {
    const name = $("#posto-name").value.trim();
    if (!name) return toast("Informe o nome do posto.");
    if (state.postos.some(q => q.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR")))
      return toast(`O posto ${name} já está cadastrado.`);
    const posto = { id: "posto-" + uid(), name };
    state.postos.push(posto);
    if (!state.settings.posto) state.settings.posto = posto.id;
    if (!sessionSelection.posto) sessionSelection.posto = posto.id;
    saveState(); renderPostos();
    toast(`Posto ${name} criado.`);
    openPostoModal(posto.id);
  };
}
function openPostoModal(postoId) {
  const posto = state.postos.find(q => q.id === postoId);
  if (!posto) return;
  const groups = postoGroups(state, CONFIG, posto.id);
  openModal(posto.name, `
    ${CONFIG.simbolo ? `<div class="modal-symbol"><img src="${CONFIG.simbolo}" alt="Símbolo do CSO"></div>` : ""}
    <p class="posto-modal-name"><strong>${esc(posto.name)}</strong></p>
    ${groups.length ? groups.map(g => `
      <h3 class="team-group-title">Tipologia ${esc(g.tip)}</h3>
      <ul class="extrato-list notranslate" translate="no">
      ${g.members.map(m2 => `
        <li class="extrato-item"><div class="item-info"><strong>${esc(m2.name)}</strong>
        ${m2.matricula ? `<span>Matrícula ${esc(m2.matricula)}</span>` : ""}</div>
        <button type="button" class="icon-action" data-agent-edit="${esc(m2.id)}" aria-label="Editar ${esc(m2.name)}" title="Editar agente">✏️</button>
        <button type="button" class="delete-btn" data-agent-del="${esc(m2.id)}" aria-label="Excluir ${esc(m2.name)}" title="Excluir agente">🗑️</button></li>`).join("")}
      </ul>`).join("") : `<p class="hint left">Nenhum agente cadastrado ainda. Inclua os agentes abaixo.</p>`}
    <h3 class="team-group-title">Incluir agente</h3>
    <label class="form-label" for="agent-name">Nome do agente</label>
    <input type="text" id="agent-name" autocomplete="off" placeholder="Nome">
    <label class="form-label" for="agent-matricula">Matrícula</label>
    <input type="text" id="agent-matricula" autocomplete="off" autocapitalize="characters" placeholder="Ex.: 1950-X">
    <label class="form-label" for="agent-tipologia">Tipologia</label>
    <select id="agent-tipologia">${CONFIG.tipologias.map(t =>
      `<option value="${t.value}">${esc(t.label)}</option>`).join("")}</select>
    <div class="modal-actions">
      <button type="button" class="btn-cancel" id="posto-close">Fechar</button>
      <button type="button" class="primary-btn" id="agent-add">+ Incluir agente</button>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-danger" id="posto-delete">Excluir posto de trabalho</button>
    </div>`);
  $("#posto-close").onclick = () => { closeModal(); renderPostos(); };
  $("#posto-delete").onclick = () => {
    confirmModal("Excluir posto de trabalho",
      "Tem certeza que quer excluir esse posto de trabalho?",
      "Excluir", () => {
        const eraEscolhido = state.settings.posto === posto.id;
        if (sessionSelection.posto === posto.id) sessionSelection.posto = null;
        deletePosto(state, posto.id);
        saveState(); renderPostos();
        toast(eraEscolhido
          ? `Posto ${posto.name} excluído. Escolha ou inclua outro posto em Configurações.`
          : `Posto ${posto.name} excluído.`);
      }, true, () => openPostoModal(posto.id));
  };
  $("#agent-add").onclick = () => {
    const name = $("#agent-name").value.trim();
    if (!name) return toast("Informe o nome do agente.");
    state.team.push({ id: uid(), name, matricula: $("#agent-matricula").value.trim(),
      posto: posto.id, tipologia: $("#agent-tipologia").value });
    saveState(); toast(`${name} incluído em ${posto.name}.`);
    openPostoModal(posto.id);
  };
  document.querySelectorAll("[data-agent-edit]").forEach(btn =>
    btn.onclick = () => openAgentEditModal(btn.dataset.agentEdit));
  document.querySelectorAll("[data-agent-del]").forEach(btn => btn.onclick = () => {
    const m2 = state.team.find(x => x.id === btn.dataset.agentDel);
    confirmModal("Excluir agente",
      `Excluir ${m2.name} de ${posto.name} (tipologia ${m2.tipologia})?`,
      "Excluir", () => {
        state.team = state.team.filter(x => x.id !== m2.id);
        saveState(); toast("Agente excluído."); openPostoModal(posto.id);
      }, true, () => openPostoModal(posto.id));
  });
}
function openAgentEditModal(id) {
  const m2 = state.team.find(x => x.id === id);
  if (!m2) return;
  openModal("Editar agente", `
    <label class="form-label" for="edit-name">Nome</label>
    <input type="text" id="edit-name" value="${esc(m2.name)}" autocomplete="off">
    <label class="form-label" for="edit-matricula">Matrícula</label>
    <input type="text" id="edit-matricula" value="${esc(m2.matricula || "")}" autocomplete="off" autocapitalize="characters" placeholder="Ex.: 1950-X">
    <label class="form-label" for="edit-tipologia">Tipologia</label>
    <select id="edit-tipologia">${CONFIG.tipologias.map(t =>
      `<option value="${t.value}"${String(t.value) === String(m2.tipologia) ? " selected" : ""}>${esc(t.label)}</option>`).join("")}</select>
    <div class="modal-actions"><button type="button" class="btn-cancel" id="m-cancel">Cancelar</button>
    <button type="button" class="primary-btn" id="save-agent-edit">Salvar</button></div>`);
  $("#m-cancel").onclick = () => openPostoModal(m2.posto);
  $("#save-agent-edit").onclick = () => {
    const name = $("#edit-name").value.trim();
    if (!name) return toast("Informe o nome do agente.");
    m2.name = name;
    m2.matricula = $("#edit-matricula").value.trim();
    m2.tipologia = $("#edit-tipologia").value;
    saveState(); toast("Agente atualizado.");
    openPostoModal(m2.posto);
  };
}
async function updateStorageStatus() {
  const el = $("#storage-status");
  try {
    if (navigator.storage && navigator.storage.persist) {
      const persisted = await navigator.storage.persisted();
      el.textContent = persisted
        ? "Armazenamento persistente ativado pelo navegador."
        : "O navegador ainda não garantiu armazenamento persistente. Faça backup com frequência.";
    }
  } catch (e) { el.textContent = ""; }
}
async function requestPersist() {
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
}
function exportBackup() {
  const data = { app: "escala", area: CONFIG.area, version: 2, exportedAt: new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `backup-escala-${CONFIG.area}-${todayStr()}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  state.settings.lastBackup = new Date().toISOString(); saveState(); renderConfig();
  toast("Backup exportado.");
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); }
  catch (e) { return toast("Arquivo de backup inválido."); }
  const r = validateBackup(data, CONFIG.area);
  if (!r.ok) return toast(r.error);
  const credits = r.state.entries.filter(e => e.kind === "credit").length;
  const uses = r.state.entries.filter(e => e.kind === "use").length;
  const extras = [];
  if (Object.keys(r.state.observations).length) extras.push(`${Object.keys(r.state.observations).length} observação(ões)`);
  if (r.state.vacations.length) extras.push(`${r.state.vacations.length} férias`);
  if (r.state.postos.length) extras.push(`${r.state.postos.length} posto(s) de trabalho`);
  if (r.state.team.length) extras.push(`${r.state.team.length} agente(s) da equipe`);
  confirmModal("Importar backup",
    `Backup de ${data.exportedAt ? fmtDate(data.exportedAt.slice(0, 10)) : "data desconhecida"} com ${credits} crédito(s) e ${uses} utilização(ões)${extras.length ? ", " + extras.join(", ") : ""}. Ele substituirá os dados atuais deste aparelho. Continuar?`,
    "Substituir dados", () => {
      state = r.state; sessionSelection = defaultSelection(state, CONFIG); saveState(); applySettings(); renderConfig(); toast("Backup importado.");
    }, true);
}
function applySettings() {
  document.documentElement.classList.toggle("font-grande", state.settings.fontSize === "grande");
  $("#default-tip").value = state.settings.tipologia || CONFIG.tipologias[0].value;
  $("#tip").value = sessionSelection.tipologia;
  renderEscalaPosto();
}

/* ---------- Tela acesa (Wake Lock) ---------- */
let wakeLock = null;
async function requestWakeLock() {
  try {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch (e) { /* sem suporte ou negado: segue sem travar a tela */ }
}
function initWakeLock() {
  const arm = () => requestWakeLock();
  document.addEventListener("pointerdown", arm);
  document.addEventListener("touchstart", arm, { passive: true });
  document.addEventListener("keydown", arm);
  document.addEventListener("click", arm);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestWakeLock();
  });
}

/* ---------- Inicialização ---------- */
function init() {
  document.title = CONFIG.title;
  $("#area-title").textContent = CONFIG.title.toUpperCase();
  const tipOptions = CONFIG.tipologias.map(t => `<option value="${t.value}">${t.label}</option>`).join("");
  $("#tip").innerHTML = tipOptions; $("#default-tip").innerHTML = tipOptions;
  if (CONFIG.equipe) renderPostos();
  if (!state.settings.tipologia) state.settings.tipologia = CONFIG.tipologias[0].value;
  applySettings(); saveState();
  document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => showView(b.dataset.go));
  $("#btn-settings").onclick = () => showView("config");
  $("#tip").onchange = e => { sessionSelection.tipologia = e.target.value; renderCalendar(); };
  if (CONFIG.equipe) $("#posto-escala").onchange = e => {
    sessionSelection.posto = e.target.value || null; updateHeaderSelection(); renderCalendar();
  };
  $("#date-input").onchange = e => {
    const p = parseDateStr(e.target.value); if (!p) return;
    viewMonth = { y: p.y, m: p.m }; renderCalendar();
  };
  $("#prev-month").onclick = () => { viewMonth.m--; if (viewMonth.m < 0) { viewMonth.m = 11; viewMonth.y--; } renderCalendar(); };
  $("#next-month").onclick = () => { viewMonth.m++; if (viewMonth.m > 11) { viewMonth.m = 0; viewMonth.y++; } renderCalendar(); };
  $("#today-btn").onclick = async () => {
    const now = new Date();
    viewMonth = { y: now.getFullYear(), m: now.getMonth() };
    $("#date-input").value = todayStr(now);
    await renderCalendar();
    const todayCell = $("#days .day.today");
    if (todayCell) {
      const r = todayCell.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight)
        todayCell.scrollIntoView({ behavior: "smooth", block: "center" });
      todayCell.focus({ preventScroll: true });
    }
  };
  $("#days").onclick = e => { const b = e.target.closest("[data-date]"); if (b) openDayModal(b.dataset.date); };
  $("#btn-abono").onclick = openAbonoModal;
  const areaBtn = $("#btn-area-responsavel");
  if (areaBtn) areaBtn.onclick = openAreaResponsavel;
  fetchDistBaseCentral();
  $("#btn-extrato").onclick = openExtratoModal;
  $("#btn-tre").onclick = openTreModal;
  $("#modal-close").onclick = closeModal;
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
  $("#default-tip").onchange = e => { state.settings.tipologia = e.target.value; saveState(); toast("Tipologia padrão salva. Vale ao abrir o aplicativo."); };
  $("#btn-vacation-add").onclick = () => openVacationModal(null);
  $("#obs-search").oninput = renderObservations;
  $("#obs-close").onclick = () => showView("menu");
  if (CONFIG.equipe) {
    $("#default-posto").onchange = e => {
      state.settings.posto = e.target.value || null; saveState(); renderPostos();
      const posto = (state.postos || []).find(q => q.id === state.settings.posto) || null;
      toast(posto ? `Seu posto padrão: ${posto.name}. Vale ao abrir o aplicativo.` : "Posto padrão limpo.");
    };
    $("#btn-posto-add").onclick = openPostoCreateModal;
  }
  $("#font-size").onchange = e => { state.settings.fontSize = e.target.value; saveState(); applySettings(); };
  $("#btn-export").onclick = exportBackup;
  $("#btn-import").onclick = () => $("#import-file").click();
  $("#import-file").onchange = e => { if (e.target.files[0]) importBackup(e.target.files[0]); e.target.value = ""; };
  $("#btn-share").onclick = async () => {
    const shareData = { title: CONFIG.title, text: `Instale o aplicativo ${CONFIG.title}:`, url: CONFIG.publicUrl };
    try { if (navigator.share) await navigator.share(shareData); else throw new Error("sem share"); }
    catch (e) { copyLink(); }
  };
  $("#btn-copy-link").onclick = copyLink;
  $("#btn-install").onclick = async () => {
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; return; }
    const help = $("#install-help"); help.classList.remove("hidden");
    help.textContent = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? "No iPhone/iPad: toque em Compartilhar no Safari e depois em “Adicionar à Tela de Início”."
      : "No Android/Chrome: toque nos três pontinhos do navegador e escolha “Instalar app” ou “Adicionar à tela inicial”. Se já estiver instalado, abra pelo ícone na tela inicial.";
  };
  $("#btn-update").onclick = async () => {
    if (!("serviceWorker" in navigator)) return toast("Atualização automática não disponível neste navegador.");
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return toast("Aplicativo ainda não registrado para uso offline.");
    await reg.update();
    toast(reg.waiting || reg.installing ? "Nova versão encontrada. Feche e abra o aplicativo." : "Você já está na versão mais recente.");
  };
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; });
  requestPersist();
  initWakeLock();
  if ("serviceWorker" in navigator)
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  const initial = (location.hash || "#menu").slice(1);
  showView(["menu", "escala", "saldo", "ferias", "observacoes", "config"].includes(initial) ? initial : "menu");
  handleMigration();
}

function handleMigration() {
  const jaMigrou = !!localStorage.getItem(CONFIG.storageKey + ":migrado");
  const decisao = migrationDecision(location.hostname, jaMigrou);
  if (decisao === "redirect") {
    // Já migrou e abriu pelo atalho antigo: vai direto ao endereço novo,
    // levando os dados daqui (só substituem os de lá se forem mais novos).
    location.replace(CONFIG.publicUrl + "#migrar=" + encodeMigration(state, true));
    return;
  }
  if (decisao === "notice") { showUpdateNotice(); return; }
  showShortcutNotice();
}
function showUpdateNotice() {
  openModal("Aplicativo atualizado", `
    <p>O aplicativo foi atualizado. Toque em <strong>OK</strong> para continuar usando a nova versão.</p>
    <p>Seus dados serão mantidos automaticamente.</p>
    <div class="modal-actions">
      <button id="btn-update-ok" class="primary-btn" type="button">OK</button>
      <button id="btn-update-later" class="btn-cancel" type="button">Agora não</button>
    </div>`);
  $("#btn-update-ok").onclick = () => {
    saveState();
    // Marca no aparelho que a migração já foi feita: o atalho antigo não
    // se desinstala sozinho, mas nunca mais mostra este aviso em loop.
    localStorage.setItem(CONFIG.storageKey + ":migrado", "1");
    location.href = CONFIG.publicUrl + "#migrar=" + encodeMigration(state, true);
  };
  $("#btn-update-later").onclick = closeModal;
}
/* Primeira chegada ao endereço novo vindo da migração: ensina a trocar o
   atalho uma única vez (o antigo continua na tela inicial até ser removido
   manualmente; abrindo por ele, o aplicativo redireciona para cá). */
function showShortcutNotice() {
  if (!localStorage.getItem(CONFIG.storageKey + ":atalhoAvisoPendente")) return;
  localStorage.removeItem(CONFIG.storageKey + ":atalhoAvisoPendente");
  localStorage.setItem(CONFIG.storageKey + ":atalhoAvisado", "1");
  openModal("Troque o atalho", `
    <p>Você já está na nova versão, com seus dados.</p>
    <p>Para não abrir o atalho antigo sem querer: <strong>remova o atalho antigo</strong> da tela inicial (segure o dedo nele e escolha remover/desinstalar) e <strong>instale o novo</strong> por aqui, em Configurações, no botão de instalar o aplicativo.</p>
    <p>Se abrir pelo atalho antigo, você é trazido para cá automaticamente.</p>
    <div class="modal-actions">
      <button id="btn-shortcut-ok" class="primary-btn" type="button">Entendi</button>
    </div>`);
  $("#btn-shortcut-ok").onclick = closeModal;
}
async function copyLink() {
  try { await navigator.clipboard.writeText(CONFIG.publicUrl); toast("Link copiado."); }
  catch (e) { toast(CONFIG.publicUrl); }
}
document.addEventListener("DOMContentLoaded", init);
}
