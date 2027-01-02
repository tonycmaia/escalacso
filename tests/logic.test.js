"use strict";
const assert = require("assert");
const config = require("../config.js");
const app = require("../app.js");

// Ciclo / datas
if (config.area === "seguranca") {
  assert.strictEqual(app.statusForDate(config, "1", "2026-12-24"), "Trabalha", "Tony tipologia 1 em 24/12/2026");
  assert.strictEqual(app.statusForDate(config, "1", "2026-12-26"), "Folga");
  assert.strictEqual(app.statusForDate(config, "1", "2027-01-01"), app.statusForDate(config, "1", "2027-01-01"));
}
for (const t of config.tipologias) {
  const p = config.patterns[t.value];
  assert.strictEqual(p.length, config.cycleDays, "tamanho do ciclo " + t.value);
  assert.ok(/^[TF]+$/.test(p));
}
// Dia 1º sem erro de fuso: diferença de datas é exata
assert.strictEqual(app.diffDays("2026-12-31", "2027-01-01"), 1);
assert.strictEqual(app.diffDays("2024-02-28", "2024-03-01"), 2);

// Meio uso / TRE inteiro / totais
let st = app.emptyState(config.area);
st.entries.push(
  { id: "f1", kind: "credit", type: "Folga", amount: 1, date: "2026-12-01" },
  { id: "a1", kind: "credit", type: "Abono", amount: 4, year: 2026, date: null },
  { id: "t1", kind: "credit", type: "TRE", amount: 8, year: 2026, date: null });
st.entries.push({ id: "u1", kind: "use", type: "Folga", creditId: "f1", amount: 0.5, date: "2026-12-26" });
let b = app.balances(st);
assert.strictEqual(b.folgas, 0.5); assert.strictEqual(b.tre, 8); assert.strictEqual(b.abonos, 4);
assert.strictEqual(app.fmt(b.total), "12,5");
assert.strictEqual(app.fmt(10.5), "10,5");

// Abono manual + alerta de dezembro / ano anterior
assert.ok(app.abonoWarnings(st, "2026-12-10").some(w => w.includes("perto de vencer")));
assert.ok(app.abonoWarnings(st, "2027-01-10").some(w => w.includes("ano anterior")));
assert.strictEqual(app.abonoWarnings(st, "2026-11-10").length, 0);

// Exclusão individual devolve saldo; crédito utilizado é protegido
assert.strictEqual(app.deleteEntry(st, "f1").ok, false);
assert.strictEqual(app.deleteEntry(st, "u1").ok, true);
assert.strictEqual(app.balances(st).folgas, 1);
assert.strictEqual(app.deleteEntry(st, "f1").ok, true);
assert.strictEqual(app.balances(st).folgas, 0);

// Backup válido, inválido e de outra área
const backup = { app: "escala", area: config.area, version: 2, state: st };
assert.strictEqual(app.validateBackup(backup, config.area).ok, true);
assert.strictEqual(app.validateBackup({ ...backup, area: "outra" }, config.area).ok, false);
assert.strictEqual(app.validateBackup({ lixo: true }, config.area).ok, false);
const treHalf = JSON.parse(JSON.stringify(backup));
treHalf.state.entries.push({ id: "u9", kind: "use", type: "TRE", creditId: "t1", amount: 0.5, date: "2026-12-26" });
assert.strictEqual(app.validateBackup(treHalf, config.area).ok, false, "meio TRE deve ser rejeitado");
const badFraction = JSON.parse(JSON.stringify(backup));
badFraction.state.entries.push({ id: "u8", kind: "use", type: "Abono", creditId: "a1", amount: 0.75, date: "2026-12-26" });
assert.strictEqual(app.validateBackup(badFraction, config.area).ok, false, "0,75 deve ser rejeitado");

// Migração do formato antigo da estação
const old = [
  { id: "1", date: "2026-01-01", type: "Feriado", used: false, usedDate: null },
  { id: "2", date: "2026-02-01", type: "Folga", used: true, usedDate: "2026-03-01" },
  { id: "tre-1", type: "TRE", year: "2026", used: false, usedDate: null },
  { id: "ab-1", type: "Abono", name: "Abono 1", year: "2026", used: true, usedDate: "2026-04-01" }];
const mig = app.migrateOld(old, config.area);
const mb = app.balances(mig);
assert.strictEqual(mb.folgas, 1); assert.strictEqual(mb.tre, 1); assert.strictEqual(mb.abonos, 0);
assert.strictEqual(mig.entries.filter(e => e.kind === "use").length, 2);

console.log(`OK testes ${config.area}: ciclo, meio uso, TRE inteiro, abono/alerta, exclusão, backup, migração`);

// 2.1.0: normalização de dados antigos, férias, observação, equipe no backup
const oldState = { version: 2, area: config.area,
  settings: { tipologia: "1", fontSize: "normal", lastBackup: null },
  entries: [{ id: "f9", kind: "credit", type: "Folga", amount: 1, date: "2026-12-01" }] };
const oldBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(oldState)) };
const oldOk = app.validateBackup(oldBackup, config.area);
assert.strictEqual(oldOk.ok, true, "backup antigo sem campos novos deve importar");
assert.deepStrictEqual(oldOk.state.observations, {});
assert.deepStrictEqual(oldOk.state.vacations, []);
assert.strictEqual(oldOk.state.postos.length, 12, "backup antigo sem a marca recebe os postos de fábrica");
assert.strictEqual(oldOk.state.team.length, 151);
assert.strictEqual(oldOk.state.postosSemeados, true);
assert.strictEqual(oldOk.state.settings.posto, null, "semeadura não define posto padrão");

let st2 = app.emptyState(config.area); st2.postosSemeados = true;
st2.observations["2027-01-10"] = "Plantão trocado";
st2.vacations.push({ id: "v1", aquisitivo: 2026, periods: [{ start: "2027-01-01", days: 10 }, { start: "2027-07-01", days: 10 }] });
st2.team.push({ id: "m1", name: "Fulano", inspetoria: "CLI", tipologia: "1" });
st2.settings.inspetoria = "CLI";
const newBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(st2)) };
const newOk = app.validateBackup(newBackup, config.area);
assert.strictEqual(newOk.ok, true, "backup novo deve importar");
assert.strictEqual(newOk.state.observations["2027-01-10"], "Plantão trocado");
assert.strictEqual(newOk.state.vacations.length, 1);
assert.strictEqual(newOk.state.team[0].name, "Fulano");
// 2.1.3: inspetoria antiga com agentes vira posto "CLI", preferência preservada
assert.strictEqual(newOk.state.postos.length, 1);
assert.strictEqual(newOk.state.postos[0].name, "CLI");
assert.strictEqual(newOk.state.team[0].posto, newOk.state.postos[0].id);
assert.strictEqual(newOk.state.team[0].matricula, "", "agente antigo sem matrícula continua válido");
assert.strictEqual(newOk.state.settings.posto, newOk.state.postos[0].id);
assert.strictEqual(newOk.state.settings.inspetoria, undefined);
assert.ok(app.vacationOn(st2, "2027-01-01") && app.vacationOn(st2, "2027-01-10"));
assert.strictEqual(app.vacationOn(st2, "2027-01-11"), null);
const badObs = JSON.parse(JSON.stringify(newBackup)); badObs.state.observations = [];
assert.strictEqual(app.validateBackup(badObs, config.area).ok, false);
const dirty = app.normalizeState({ version: 2, area: config.area, settings: {}, entries: [],
  observations: { "2027-01-01": "ok", "lixo": "x", "2027-01-02": "  " },
  vacations: [{ id: "v", start: "2027-02-10", end: "2027-02-01" }, { id: "v2", start: "2027-03-01", end: "2027-03-05" },
    { id: "v3", aquisitivo: 2026, periods: [{ start: "2027-01-05", days: 18 }, { start: "2027-08-01", days: 12 }, { start: "2027-12-01", days: 5 }] },
    { id: "v4", aquisitivo: 2027, periods: [{ start: "lixo", days: 10 }] }],
  team: [{ id: "a", name: "A", inspetoria: "CLI", tipologia: "2" }, { id: "b", name: "" }] }, config.area);
assert.deepStrictEqual(Object.keys(dirty.observations), ["2027-01-01"]);
assert.strictEqual(dirty.vacations.length, 2, "inválidas fora, antiga convertida, nova mantida");
assert.strictEqual(dirty.team.filter(t => t.name === "A").length, 1);
if (config.equipe) {
  const working = app.workingTipologias(config, "2026-12-24");
  assert.ok(working.includes("1"), "tipologia 1 trabalha em 24/12/2026");
  const st2norm = app.normalizeState(JSON.parse(JSON.stringify(st2)), config.area);
  const day = app.teamOnDay(st2norm, config, st2norm.postos[0].id, "2026-12-24");
  assert.ok(day.some(g => g.tipologia === "1" && g.members.some(m => m.name === "Fulano")));
  assert.ok(day.every(g => working.includes(g.tipologia)));
}
console.log(`OK testes 2.1.0 ${config.area}: backup antigo/novo, férias, observação, equipe`);

// 2.1.1: férias por período aquisitivo, até 2 períodos, conversão do modelo antigo
assert.strictEqual(app.vacationDaysTotal(st2.vacations[0]), 20);
assert.strictEqual(app.vacationPeriodEnd(st2.vacations[0].periods[0]), "2027-01-10");
assert.strictEqual(app.addDays("2027-01-01", 9), "2027-01-10");
assert.strictEqual(app.addDays("2026-12-28", 9), "2027-01-06");
assert.ok(app.vacationOn(st2, "2027-07-10"), "2º período cobre o dia");
assert.strictEqual(app.vacationOn(st2, "2027-07-11"), null);
assert.strictEqual(app.vacationOn(st2, "2027-01-05").aquisitivo, 2026);
const conv = app.normalizeVacation({ id: "old", start: "2027-02-01", end: "2027-02-20" });
assert.deepStrictEqual(conv, { id: "old", aquisitivo: 2027, periods: [{ start: "2027-02-01", days: 20 }] });
assert.strictEqual(app.normalizeVacation({ id: "x", start: "2027-02-20", end: "2027-02-01" }), null);
assert.strictEqual(dirty.vacations.find(v => v.id === "v2").periods[0].days, 5, "antiga vira 5 dias");
assert.strictEqual(dirty.vacations.find(v => v.id === "v3").periods.length, 2, "no máximo 2 períodos");
// backup com modelo antigo de férias importa convertendo
const oldVacBackup = { app: "escala", area: config.area, version: 2, state: {
  version: 2, area: config.area, settings: {}, entries: [], observations: {}, team: [],
  vacations: [{ id: "ov", start: "2027-01-01", end: "2027-01-10" }] } };
const ovOk = app.validateBackup(oldVacBackup, config.area);
assert.strictEqual(ovOk.ok, true);
assert.deepStrictEqual(ovOk.state.vacations[0].periods, [{ start: "2027-01-01", days: 10 }]);
console.log(`OK testes 2.1.1 ${config.area}: férias aquisitivo/2 períodos, conversão antiga`);

// 2.1.2: abono pecuniário (10 + 10), campo preservado no backup/normalização
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:10},{start:"2027-07-01",days:10}]), true);
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:20},{start:"2027-07-01",days:10}]), false);
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:10}]), false);
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:18},{start:"2027-07-01",days:12}]), false);
const abonoVac = app.normalizeVacation({ id:"ab", aquisitivo:2026, abonoPecuniario:true,
  periods:[{start:"2027-01-04",days:10},{start:"2027-07-05",days:10}] });
assert.strictEqual(abonoVac.abonoPecuniario, true, "campo abonoPecuniario preservado");
const semCampo = app.normalizeVacation({ id:"sc", aquisitivo:2026,
  periods:[{start:"2027-01-04",days:10},{start:"2027-07-05",days:10}] });
assert.strictEqual(semCampo.abonoPecuniario, undefined, "férias antigas sem campo funcionam");
let stAbono = app.emptyState(config.area);
stAbono.vacations.push(abonoVac);
const abonoBackup = { app:"escala", area:config.area, version:2, state:JSON.parse(JSON.stringify(stAbono)) };
const abonoOk = app.validateBackup(abonoBackup, config.area);
assert.strictEqual(abonoOk.ok, true);
assert.strictEqual(abonoOk.state.vacations[0].abonoPecuniario, true, "backup leva abono pecuniário");
console.log(`OK testes 2.1.2 ${config.area}: abono pecuniário 10+10, campo no backup`);

// 2.1.3: postos cadastráveis, matrícula, migração e backup
let stPosto = app.emptyState(config.area); stPosto.postosSemeados = true;
assert.deepStrictEqual(stPosto.postos, [], "estado cru nasce sem postos; a semeadura é na normalização");
assert.strictEqual(stPosto.settings.posto, null);
stPosto.postos.push({ id: "p-cftv", name: "CFTV" }, { id: "p-cli", name: "CLI" });
stPosto.settings.posto = "p-cli";
stPosto.team.push(
  { id: "ag2", name: "Zeca", matricula: "2002", posto: "p-cli", tipologia: "1" },
  { id: "ag1", name: "Ana", matricula: "1001", posto: "p-cli", tipologia: "1" },
  { id: "ag3", name: "Beto", matricula: "3003", posto: "p-cftv", tipologia: "1" });
assert.deepStrictEqual(app.sortedPostos(stPosto).map(q => q.name), ["CFTV", "CLI"], "chips em ordem alfabética");
const postoBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(stPosto)) };
const postoOk = app.validateBackup(postoBackup, config.area);
assert.strictEqual(postoOk.ok, true, "backup com postos/matrículas importa");
assert.strictEqual(postoOk.state.postos.length, 2);
assert.strictEqual(postoOk.state.team.find(t => t.id === "ag1").matricula, "1001");
assert.strictEqual(postoOk.state.settings.posto, "p-cli");
if (config.equipe) {
  const diaCli = app.teamOnDay(postoOk.state, config, "p-cli", "2026-12-24");
  const tip1 = diaCli.find(g => g.tipologia === "1");
  assert.deepStrictEqual(tip1.members.map(m => m.name), ["Ana", "Zeca"], "equipe do dia só do posto, alfabética");
}
// preferência antiga automática sem agentes NÃO cria posto
const soPreferencia = app.normalizeState({ version: 2, area: config.area, postosSemeados: true,
  settings: { tipologia: "1", inspetoria: "CLI" }, entries: [], observations: {}, vacations: [], team: [] }, config.area);
assert.ok(!soPreferencia.postos.some(q => q.name === "CLI"),
  "CLI padrão antigo não vira posto sozinho (só o efetivo de fábrica, pelo reparo 2.4.2)");
assert.strictEqual(soPreferencia.settings.posto, null);
// várias inspetorias antigas com agentes viram postos, sem perder ninguém
const legado = app.normalizeState({ version: 2, area: config.area, postosSemeados: true,
  settings: { inspetoria: "REI" }, entries: [], observations: {}, vacations: [],
  team: [{ id: "l1", name: "Um", inspetoria: "CLI", tipologia: "2" },
         { id: "l2", name: "Dois", inspetoria: "CFTV", tipologia: "3" },
         { id: "l3", name: "Três", inspetoria: "CLI", tipologia: "2" }] }, config.area);
assert.deepStrictEqual(app.sortedPostos(legado).map(q => q.name), ["CFTV", "CLI"]);
assert.strictEqual(legado.team.length, 3);
assert.strictEqual(legado.settings.posto, null, "REI sem agentes não vira posto nem preferência");
// posto duplicado por caixa e agente órfão são limpos na normalização
const sujo = app.normalizeState({ version: 2, area: config.area, postosSemeados: true, settings: {}, entries: [],
  observations: {}, vacations: [],
  postos: [{ id: "x1", name: "CLI" }, { id: "x2", name: "cli" }, { id: "x3", name: "  " }],
  team: [{ id: "o1", name: "Órfão", posto: "sumiu", tipologia: "1" },
         { id: "o2", name: "Ok", matricula: " 42 ", posto: "x1", tipologia: "4" }] }, config.area);
assert.strictEqual(sujo.postos.length, 1);
assert.deepStrictEqual(sujo.team.map(t => t.name), ["Ok"]);
assert.strictEqual(sujo.team[0].matricula, "42");
const badPostos = JSON.parse(JSON.stringify(postoBackup)); badPostos.state.postos = {};
assert.strictEqual(app.validateBackup(badPostos, config.area).ok, false);
console.log(`OK testes 2.1.3 ${config.area}: postos cadastráveis, matrícula, migração antiga, backup`);

// 2.1.4: posto vazio válido e exclusão de posto
let stVazio = app.emptyState(config.area); stVazio.postosSemeados = true;
assert.deepStrictEqual(stVazio.postos, [], "quem já semeou e apagou tudo continua em branco");
stVazio.postos.push({ id: "p-vazio", name: "CFTV" });
stVazio.settings.posto = "p-vazio";
const vazioNorm = app.normalizeState(JSON.parse(JSON.stringify(stVazio)), config.area);
assert.strictEqual(vazioNorm.postos.length, 1, "posto sem agentes permanece");
assert.strictEqual(vazioNorm.settings.posto, "p-vazio");
const vazioBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(stVazio)) };
assert.strictEqual(app.validateBackup(vazioBackup, config.area).state.postos.length, 1, "backup leva posto vazio");
let stDel = app.emptyState(config.area);
stDel.postos.push({ id: "p1", name: "CLI" }, { id: "p2", name: "CFTV" });
stDel.settings.posto = "p1";
stDel.team.push({ id: "a1", name: "Ana", matricula: "1", posto: "p1", tipologia: "1" },
                { id: "a2", name: "Beto", matricula: "2", posto: "p2", tipologia: "2" });
assert.strictEqual(app.deletePosto(stDel, "p1"), true);
assert.deepStrictEqual(stDel.postos.map(q => q.id), ["p2"], "posto excluído sai da lista");
assert.deepStrictEqual(stDel.team.map(t => t.name), ["Beto"], "agentes do posto excluído saem junto");
assert.strictEqual(stDel.settings.posto, null, "escolha limpa ao excluir o posto escolhido");
assert.strictEqual(app.deletePosto(stDel, "inexistente"), false);
assert.strictEqual(stDel.postos.length, 1);
console.log(`OK testes 2.1.4 ${config.area}: posto vazio válido, excluir posto limpa escolha e agentes`);

// 2.1.5: modal do posto só lista tipologias com agentes
if (config.equipe) {
  let stGrupos = app.emptyState(config.area);
  stGrupos.postos.push({ id: "p-cli", name: "CLI" });
  assert.deepStrictEqual(app.postoGroups(stGrupos, config, "p-cli"), [], "posto vazio não lista tipologia");
  stGrupos.team.push(
    { id: "g2", name: "Zeca", matricula: "2", posto: "p-cli", tipologia: "1" },
    { id: "g1", name: "Ana", matricula: "1", posto: "p-cli", tipologia: "1" },
    { id: "g3", name: "Beto", matricula: "3", posto: "p-cli", tipologia: "4" });
  const grupos = app.postoGroups(stGrupos, config, "p-cli");
  assert.deepStrictEqual(grupos.map(g => g.tip), ["1", "4"], "só tipologias com agentes aparecem");
  assert.deepStrictEqual(grupos[0].members.map(m => m.name), ["Ana", "Zeca"], "ordem alfabética mantida");
}
console.log(`OK testes 2.1.5 ${config.area}: tipologias vazias ocultas no modal do posto`);

// 2.1.6: seleção temporária da tela Escala não sobrescreve o padrão das configurações
if (config.equipe) {
  let stSel = app.emptyState(config.area);
  stSel.postos.push({ id: "p-cli", name: "CLI" }, { id: "p-cftv", name: "CFTV" });
  stSel.settings.posto = "p-cli";
  stSel.settings.tipologia = "1";
  const sessao = app.defaultSelection(stSel, config);
  assert.deepStrictEqual(sessao, { posto: "p-cli", tipologia: "1" }, "ao abrir, tela vem com o padrão");
  sessao.posto = "p-cftv"; sessao.tipologia = "3";
  assert.strictEqual(stSel.settings.posto, "p-cli", "alternar na tela não muda o posto padrão");
  assert.strictEqual(stSel.settings.tipologia, "1", "alternar na tela não muda a tipologia padrão");
  assert.strictEqual(app.headerSelectionLabel(stSel, config, sessao), "CFTV · Tipologia 3");
  assert.strictEqual(app.headerSelectionLabel(stSel, config, app.defaultSelection(stSel, config)), "CLI · Tipologia 1");
  let stSemPosto = app.emptyState(config.area);
  assert.strictEqual(app.defaultSelection(stSemPosto, config).posto, null);
  assert.ok(app.headerSelectionLabel(stSemPosto, config, app.defaultSelection(stSemPosto, config)).includes("Tipologia"));
  stSel.settings.posto = "inexistente";
  assert.strictEqual(app.defaultSelection(stSel, config).posto, null, "padrão inválido não quebra");
}
console.log(`OK testes 2.1.6 ${config.area}: posto rápido na Escala, padrão preservado, cabeçalho dinâmico`);

// 2.2.0 migração automática entre endereços (aviso no endereço antigo, dados no fragmento)
{
  const st = app.emptyState(config.area);
  st.settings.tipologia = "1";
  st.observations = { "2027-01-05": "Observação com acentuação e ç" };
  const code = app.encodeMigration(st);
  assert.ok(/^[A-Za-z0-9_-]+$/.test(code), "código seguro para fragmento de URL");
  const back = app.decodeMigration(code, config.area);
  assert.strictEqual(back.observations["2027-01-05"], "Observação com acentuação e ç", "dados sobrevivem à migração");
  assert.strictEqual(app.decodeMigration(code, "outra-area"), null, "área errada é recusada");
  assert.strictEqual(app.decodeMigration("lixo!!!", config.area), null, "código inválido não quebra");
  // Estado antigo 2.0.x (sem postos/observações) migra e normaliza sem perda
  const old = { version: 2, area: config.area, settings: { tipologia: "1" }, entries: [], vacations: [] };
  const backOld = app.decodeMigration(app.encodeMigration(old), config.area);
  assert.ok(backOld && Array.isArray(backOld.postos), "estado 2.0.x migra normalizado");
  assert.strictEqual(app.isOldAddress("tonycmaia.github.io"), true);
  assert.strictEqual(app.isOldAddress("escalacso.pages.dev"), false);
  assert.strictEqual(app.isOldAddress("desenvolvimento.escalacso.pages.dev"), false);
}
console.log(`OK testes 2.2.0 ${config.area}: migração automática de dados entre endereços`);

// 2.2.1 anti-loop de migração: quem já migrou redireciona, sem aviso repetido
{
  assert.strictEqual(app.migrationDecision("tonycmaia.github.io", false), "notice", "primeira abertura antiga mostra o aviso");
  assert.strictEqual(app.migrationDecision("tonycmaia.github.io", true), "redirect", "já migrou: redireciona, sem loop do aviso");
  assert.strictEqual(app.migrationDecision("escalacso.pages.dev", false), "none");
  assert.strictEqual(app.migrationDecision("escalaestacao.pages.dev", true), "none");
  const stNovo = app.emptyState(config.area); stNovo.updatedAt = 2000;
  const stAntigo = app.emptyState(config.area); stAntigo.updatedAt = 1000;
  assert.strictEqual(app.shouldImportMigration(stNovo, stAntigo), false, "dado antigo não apaga o registrado no novo");
  assert.strictEqual(app.shouldImportMigration(stAntigo, stNovo), true, "registro mais novo no antigo é aproveitado");
  assert.strictEqual(app.shouldImportMigration(null, stAntigo), true, "sem dado local, importa");
  assert.strictEqual(app.shouldImportMigration(stNovo, null), false);
  const payload = app.decodeMigrationPayload(app.encodeMigration(stNovo, true), config.area);
  assert.strictEqual(payload.avisoAtalho, true, "chegada migrada pede instrução de trocar o atalho");
  assert.strictEqual(payload.state.updatedAt, 2000);
  const semAviso = app.decodeMigrationPayload(app.encodeMigration(stNovo), config.area);
  assert.strictEqual(semAviso.avisoAtalho, false);
}
console.log(`OK testes 2.2.1 ${config.area}: anti-loop de migração e troca de atalho`);

// 2.2.2 matrícula: teclado alfanumérico (padrão 1950-X) e fora do modal do dia
{
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "app.js"), "utf8");
  assert.ok(!src.includes('inputmode="numeric"'), "matrícula não abre só teclado numérico");
  assert.ok(src.includes('autocapitalize="characters"'), "matrícula com letra maiúscula");
  assert.ok(/function agentLabel\(m2\) \{\s*return m2\.name;/.test(src), "modal do dia lista só o nome, sem matrícula");
  assert.ok(src.includes("Matrícula ${esc(m2.matricula)}"), "matrícula continua visível no modal do posto");
}
console.log(`OK testes 2.2.2 ${config.area}: matrícula alfanumérica e fora do modal do dia`);

// 2.3.0 postos de fábrica: semeadura única, sem duplicar, apagado não volta
{
  const novo = app.normalizeState(app.emptyState(config.area), config.area);
  assert.strictEqual(novo.postos.length, 12, "instalação nova nasce com 12 postos");
  assert.strictEqual(novo.team.length, 151, "151 agentes de fábrica");
  assert.strictEqual(novo.postosSemeados, true);
  assert.strictEqual(novo.settings.posto, null, "nenhum posto padrão definido");
  const nomes = app.sortedPostos(novo).map(q => q.name);
  assert.deepStrictEqual(nomes, ["CDI Manhã", "CDI Tarde", "CLI Manhã", "CLI Tarde",
    "CTI Manhã", "CTI Tarde", "REI Manhã", "REI Tarde", "SAI Manhã", "SAI Tarde",
    "SPI Manhã", "SPI Tarde"], "manhã e tarde são postos separados");
  const cliManha = novo.postos.find(q => q.name === "CLI Manhã");
  const tony = novo.team.find(t => t.name === "Tony");
  assert.strictEqual(tony.posto, cliManha.id);
  assert.strictEqual(tony.tipologia, "1");
  assert.strictEqual(tony.matricula, "1950-X");
  assert.ok(novo.team.every(t => ["1", "2", "3", "4", "5"].includes(t.tipologia)),
    "só tipologias de 1 a 5 (5E fora)");
  // Normalizar de novo não duplica
  const deNovo = app.normalizeState(JSON.parse(JSON.stringify(novo)), config.area);
  assert.strictEqual(deNovo.postos.length, 12, "não duplica posto");
  assert.strictEqual(deNovo.team.length, 151, "não duplica agente");
  // Posto de fábrica apagado não ressuscita; agente apagado também não
  const cliTarde = deNovo.postos.find(q => q.name === "CLI Tarde");
  assert.strictEqual(app.deletePosto(deNovo, cliTarde.id), true);
  deNovo.team = deNovo.team.filter(t => t.name !== "Tony");
  const reaberto = app.normalizeState(JSON.parse(JSON.stringify(deNovo)), config.area);
  assert.strictEqual(reaberto.postos.length, 11, "posto apagado não volta");
  assert.ok(!reaberto.postos.some(q => q.name === "CLI Tarde"));
  assert.ok(!reaberto.team.some(t => t.name === "Tony"), "agente apagado não volta");
  // Backup antigo sem a marca semeia uma vez, sem duplicar posto já existente
  const antigo = { app: "escala", area: config.area, version: 2, state: {
    version: 2, area: config.area, settings: { tipologia: "1", posto: "meu-cli" },
    entries: [], observations: {}, vacations: [],
    postos: [{ id: "meu-cli", name: "CLI Manhã" }],
    team: [{ id: "eu", name: "Eu Mesmo", matricula: "1", posto: "meu-cli", tipologia: "1" }] } };
  const importado = app.validateBackup(JSON.parse(JSON.stringify(antigo)), config.area);
  assert.strictEqual(importado.ok, true);
  assert.strictEqual(importado.state.postos.length, 12, "11 de fábrica + o CLI Manhã do usuário");
  assert.strictEqual(importado.state.postos.filter(q => q.name === "CLI Manhã").length, 1,
    "posto existente com mesmo nome não duplica");
  assert.strictEqual(importado.state.settings.posto, "meu-cli", "preferência do usuário preservada");
  assert.ok(importado.state.team.some(t => t.name === "Eu Mesmo"), "agente do usuário preservado");
  assert.strictEqual(importado.state.team.length, 1 + 151 - 13,
    "agentes de fábrica do posto já existente não entram por cima");
  const reimportado = app.normalizeState(JSON.parse(JSON.stringify(importado.state)), config.area);
  assert.strictEqual(reimportado.postos.length, 12, "segunda normalização não semeia de novo");
  // Backup novo (com a marca) leva os postos como estão, inclusive apagados
  const bk = { app: "escala", area: config.area, version: 2,
    state: JSON.parse(JSON.stringify(reaberto)) };
  const bkOk = app.validateBackup(bk, config.area);
  assert.strictEqual(bkOk.state.postos.length, 11, "backup com a marca não ressuscita posto apagado");
}
console.log(`OK testes 2.3.0 ${config.area}: postos de fábrica, semeadura única, apagado não volta`);

// 2.4.2 reparo: marca gravada sem semeadura (zero postos) não prende o efetivo
{
  const clone = o => JSON.parse(JSON.stringify(o));
  const base = { version: 2, area: config.area, settings: { tipologia: "1", posto: null },
    entries: [], observations: {}, vacations: [], postos: [], team: [] };
  // Estado preso: postosSemeados=true, zero postos/agentes, sem exclusões
  const preso = app.normalizeState({ ...clone(base), postosSemeados: true }, config.area);
  assert.strictEqual(preso.postos.length, 12, "reparo semeia os 12 postos no estado preso");
  assert.strictEqual(preso.team.length, 151, "reparo semeia os 151 agentes");
  assert.strictEqual(preso.postosFabricaReparados, true, "reparo marcado como feito");
  const presoDeNovo = app.normalizeState(clone(preso), config.area);
  assert.strictEqual(presoDeNovo.postos.length, 12, "reparo não duplica ao reabrir");
  // Depois do reparo, apagar todos de propósito NÃO ressuscita
  for (const q of [...presoDeNovo.postos]) app.deletePosto(presoDeNovo, q.id);
  assert.strictEqual(presoDeNovo.postos.length, 0);
  assert.strictEqual(presoDeNovo.postosFabricaExcluidos.length, 12,
    "exclusão de posto de fábrica fica registrada");
  const apagouTudo = app.normalizeState(clone(presoDeNovo), config.area);
  assert.strictEqual(apagouTudo.postos.length, 0, "apagado de propósito não volta");
  assert.strictEqual(apagouTudo.team.length, 0);
  // Instalação nova: apagar todos também não ressuscita (registro de exclusão)
  const novo = app.normalizeState(app.emptyState(config.area), config.area);
  for (const q of [...novo.postos]) app.deletePosto(novo, q.id);
  assert.strictEqual(app.normalizeState(clone(novo), config.area).postos.length, 0,
    "quem apagou todos numa instalação nova não recebe de volta");
  // Apagou só alguns: os apagados não voltam, os demais ficam
  const parcial = app.normalizeState(app.emptyState(config.area), config.area);
  app.deletePosto(parcial, parcial.postos.find(q => q.name === "CLI Tarde").id);
  const parcialReaberto = app.normalizeState(clone(parcial), config.area);
  assert.strictEqual(parcialReaberto.postos.length, 11);
  assert.ok(!parcialReaberto.postos.some(q => q.name === "CLI Tarde"));
  // Tem posto próprio e nenhum de fábrica, com a marca: reparo não toca
  const proprio = app.normalizeState({ ...clone(base), postosSemeados: true,
    postos: [{ id: "meu", name: "Meu Posto" }],
    team: [{ id: "eu", name: "Eu", matricula: "1", posto: "meu", tipologia: "1" }] },
    config.area);
  assert.strictEqual(proprio.postos.length, 1, "posto próprio sem fábrica não recebe reparo");
  assert.strictEqual(proprio.postos[0].name, "Meu Posto");
  // Marca + zero postos mas com exclusões registradas: não semeia
  const excluiu = app.normalizeState({ ...clone(base), postosSemeados: true,
    postosFabricaExcluidos: ["CLI Manhã"] }, config.area);
  assert.strictEqual(excluiu.postos.length, 0,
    "zero postos com exclusão registrada é escolha do usuário");
  // Backup do estado reparado e depois apagado não ressuscita na importação
  const bk = { app: "escala", area: config.area, version: 2, state: clone(apagouTudo) };
  assert.strictEqual(app.validateBackup(bk, config.area).state.postos.length, 0,
    "backup com exclusões registradas não ressuscita");
}
console.log(`OK testes 2.4.2 ${config.area}: reparo do estado preso sem ressuscitar apagado`);

// Extrato: disponíveis em cima, utilizações embaixo, sem crédito esgotado
{
  const st2 = app.emptyState(config.area);
  st2.entries.push(
    { id: "u9", kind: "use", type: "Folga", creditId: "f9", amount: 1, date: "2027-01-10", createdAt: "2027-01-10" },
    { id: "f9", kind: "credit", type: "Folga", amount: 1, date: "2026-12-01", createdAt: "2026-12-01" },
    { id: "a9", kind: "credit", type: "Abono", amount: 5, year: 2027, date: null, createdAt: "2027-01-02" },
    { id: "f8", kind: "credit", type: "Folga", amount: 1, date: "2027-01-10", createdAt: "2027-01-10" });
  assert.deepStrictEqual(app.extratoEntries(st2).map(e => e.id), ["a9", "f8", "u9"],
    "crédito totalmente utilizado sai dos adquiridos e fica só como utilização embaixo");
  // Uso parcial: crédito continua em cima com o restante; parte usada vai para baixo
  st2.entries.push(
    { id: "fp", kind: "credit", type: "Feriado", amount: 1, date: "2026-11-02", createdAt: "2026-11-02" },
    { id: "up", kind: "use", type: "Feriado", creditId: "fp", amount: 0.5, date: "2027-01-05", createdAt: "2027-01-05" });
  assert.deepStrictEqual(app.extratoEntries(st2).map(e => e.id), ["fp", "a9", "f8", "up", "u9"],
    "disponíveis cronológicos em cima (incl. parcial), utilizações cronológicas embaixo");
  assert.strictEqual(app.remaining(st2, st2.entries.find(e => e.id === "fp")), 0.5,
    "parcial mostra quantidade restante disponível");
  assert.strictEqual(app.creditOriginLabel(st2.entries[1]), "Folga adquirida em 01/12/2026");
  assert.strictEqual(app.creditOriginLabel(st2.entries[2]), "Abono 2027");
  assert.ok(!app.creditOriginLabel(st2.entries[1]).includes("saldo"), "origem sem saldo zero");
  // Extrato completo: tudo intercalado em ordem cronológica, inclusive
  // o crédito esgotado (f9) na data da aquisição e a utilização (u9) na dela
  assert.deepStrictEqual(app.extratoCompletoEntries(st2).map(e => e.id),
    ["fp", "f9", "a9", "up", "f8", "u9"],
    "extrato completo cronológico: entra, sai, uma seguida da outra");
}
