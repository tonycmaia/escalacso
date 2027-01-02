"use strict";
const assert = require("assert");
const cli = require("../cli.js");
const fixture = require("./fixtures/documento-cli-janeiro-2027.json");

// Parser com o documento exemplar de janeiro/2027
const parsed = cli.cliParseBase(fixture.tables, fixture.paras);
assert.strictEqual(parsed.ok, true, parsed.error);
const base = parsed.base;
assert.strictEqual(base.mesChave, "2027-01");
assert.strictEqual(base.turno, "Manhã");
assert.strictEqual(cli.cliAllAgents(base).length, 12);
assert.deepStrictEqual(base.equipes["5"].map(a => a.nome), ["Gomes Lima", "Tony"]);
assert.strictEqual(base.rotacao.CEC[0], 3, "segunda: equipe 3 no Centro");
assert.strictEqual(base.calendario["1"][0], false, "tipologia 1 de folga em 01/01");
assert.strictEqual(base.calendario["1"][1], true, "tipologia 1 trabalha em 02/01");

// Efetivo padrão do dia pelo calendário do documento
const ef4 = cli.cliDefaultEfetivo(base, "2027-01-04"); // segunda
assert.strictEqual(ef4.length, 7);
assert.ok(ef4.includes("eq5-2-tony"));

// Quantidades desejadas: CEC no mínimo 3 sempre; 4 = todos no CEC;
// preenchimento completa 3 por estação na prioridade, ninguém sozinho;
// 4 numa estação só quando todas as outras já têm 3 (ou manual).
const esperados = {
  1: [1,0,0,0,0,0], 2: [2,0,0,0,0,0], 3: [3,0,0,0,0,0],
  4: [4,0,0,0,0,0], 5: [3,2,0,0,0,0], 6: [3,3,0,0,0,0],
  7: [3,2,2,0,0,0], 8: [3,3,2,0,0,0], 9: [3,3,3,0,0,0],
  10: [3,3,2,2,0,0], 11: [3,3,3,2,0,0], 12: [3,3,3,3,0,0],
  13: [3,3,3,2,2,0], 14: [3,3,3,3,2,0], 15: [3,3,3,3,3,0],
  16: [3,3,3,3,2,2], 17: [3,3,3,3,3,2], 18: [3,3,3,3,3,3],
  19: [4,3,3,3,3,3], 20: [4,4,3,3,3,3], 24: [4,4,4,4,4,4]
};
for (const [total, counts] of Object.entries(esperados))
  assert.deepStrictEqual(
    cli.CLI_ESTACOES.map(e => cli.cliDesiredCounts(Number(total))[e.codigo]),
    counts, `${total} agentes = ${counts.join("+")}`);
for (let total = 1; total <= 24; total++) {
  const counts = cli.cliDesiredCounts(total);
  assert.strictEqual(Object.values(counts).reduce((x, y) => x + y, 0), total);
  for (const [codigo, n] of Object.entries(counts)) {
    if (total >= 3 && codigo === "CEC")
      assert.ok(n >= 3, `${total} agentes: CEC com ${n}, mínimo 3`);
    else if (!(total === 1 && codigo === "CEC"))
      assert.notStrictEqual(n, 1, `${total} agentes: ${codigo} sozinho`);
  }
}
// Ordem visual difere da prioridade, de propósito
assert.deepStrictEqual(cli.CLI_ORDEM_VISUAL,
  ["CEI", "CEN", "CEC", "GBA", "CES", "MET"]);
assert.deepStrictEqual(cli.cliEstacoesVisuais().map(e => e.codigo),
  ["CEI", "CEN", "CEC", "GBA", "CES", "MET"]);
assert.deepStrictEqual(cli.cliEstacoesVisuais().map(e => e.nome),
  ["Terminal Ceilândia", "Ceilândia Norte", "Ceilândia Centro",
   "Guariroba", "Ceilândia Sul", "Metropolitano"]);
assert.deepStrictEqual(cli.CLI_ESTACOES.map(e => e.codigo),
  ["CEC", "CEN", "MET", "CEI", "CES", "GBA"], "prioridade ratificada");

// Base sintética para os exemplos do Tony
function synthBase() {
  const equipes = {};
  for (let n = 1; n <= 6; n++) equipes[String(n)] = [];
  return { mesChave: "2027-01", calendario: {}, equipes,
    rotacao: { CEC: [1,1,1,1,1,1,1], CEN: [2,2,2,2,2,2,2], MET: [3,3,3,3,3,3,3],
      CEI: [4,4,4,4,4,4,4], CES: [5,5,5,5,5,5,5], GBA: [6,6,6,6,6,6,6] } };
}
function agent(equipe, posicao, nome, extra) {
  return Object.assign({ id: `a-${nome}`, nome, tipologia: "1", equipe, posicao }, extra || {});
}
const seg = "2027-01-04"; // segunda-feira

// Exemplo: 5 agentes = 3 Centro + 2 Norte
{
  const agentes = [agent(1,1,"A"), agent(1,2,"B"), agent(2,1,"C"),
    agent(3,1,"D"), agent(3,2,"E")];
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  assert.strictEqual(aloc.CEC.length, 3);
  assert.strictEqual(aloc.CEN.length, 2);
  assert.strictEqual(aloc.MET.length, 0);
}
// Exemplo: 7 agentes = 3 Centro + 2 Norte + 2 Metropolitano
{
  const agentes = [agent(1,1,"A"), agent(1,2,"B"), agent(2,1,"C"), agent(2,2,"D"),
    agent(3,1,"E"), agent(4,1,"F"), agent(4,2,"G")];
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  assert.deepStrictEqual(cli.CLI_ESTACOES.map(e => aloc[e.codigo].length),
    [3, 2, 2, 0, 0, 0]);
}
// Exemplo: 8 agentes = 3 Centro + 3 Norte + 2 Metropolitano;
// o terceiro do Metropolitano sobe para o Norte e quem ficou
// sozinho no Terminal completa o Norte (ninguém sozinho).
{
  const agentes = [agent(1,1,"A"), agent(1,2,"B"), agent(1,3,"C"),
    agent(2,1,"D"),
    agent(3,1,"E"), agent(3,2,"F"), agent(3,3,"G"),
    agent(4,1,"H")];
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  assert.deepStrictEqual(aloc.CEC.map(a => a.nome), ["A", "B", "C"],
    "CEC mantém os 3");
  assert.deepStrictEqual(aloc.CEN.map(a => a.nome), ["D", "G", "H"],
    "terceiro do Metropolitano e o do Terminal completam o Norte");
  assert.deepStrictEqual(aloc.MET.map(a => a.nome), ["E", "F"]);
  assert.strictEqual(aloc.CEI.length, 0);
}
// Exemplo: 4 agentes = todos no CEC
{
  const agentes = [agent(1,1,"A"), agent(2,1,"B"), agent(3,1,"C"), agent(4,1,"D")];
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  assert.strictEqual(aloc.CEC.length, 4, "4 agentes: todos no CEC");
  assert.strictEqual(aloc.CEN.length, 0);
}
// Ordem de saída: com 2 sai o primeiro; com 3 sai o terceiro
assert.strictEqual(cli.cliLeavingIndex([agent(1,1,"A"), agent(1,2,"B")]), 0);
assert.strictEqual(cli.cliLeavingIndex(
  [agent(1,1,"A"), agent(1,2,"B"), agent(1,3,"C")]), 2);
// Douglas fixo no Centro, segundo agente, conta nos 3 e não sai pela regra
{
  const douglas = agent(0, 2, "Douglas", { fixoCentro: true, tipologia: "4" });
  const agentes = [agent(1,1,"A"), agent(1,2,"B"), douglas,
    agent(2,1,"C"), agent(2,2,"D")];
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  assert.deepStrictEqual(aloc.CEC.map(a => a.nome), ["A", "Douglas", "B"]);
  assert.strictEqual(aloc.CEN.length, 2);
  assert.strictEqual(cli.cliLeavingIndex(aloc.CEC), 2, "Douglas nunca sai pela regra");
}
// Permuta de posição exata
{
  const aloc = { CEC: [agent(1,1,"A"), agent(1,2,"B"), agent(1,3,"C")],
    CEN: [agent(2,1,"D"), agent(2,2,"E")], MET: [], CEI: [], CES: [], GBA: [] };
  assert.strictEqual(cli.cliSwap(aloc, "a-E", "a-C"), true);
  assert.deepStrictEqual(aloc.CEC.map(a => a.nome), ["A", "B", "E"]);
  assert.deepStrictEqual(aloc.CEN.map(a => a.nome), ["D", "C"]);
  assert.strictEqual(cli.cliSwap(aloc, "a-E", "a-E"), false);
}
// Distribuição nunca deixa estação com 1 (4, 6, 8, 10 agentes)
for (const total of [4, 6, 8, 10]) {
  const agentes = [];
  for (let i = 0; i < total; i++)
    agentes.push(agent((i % 6) + 1, Math.floor(i / 6) + 1, "A" + i));
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  const counts = cli.CLI_ESTACOES.map(e => aloc[e.codigo].length);
  assert.strictEqual(counts.reduce((x, y) => x + y, 0), total);
  assert.ok(counts.every(n => n !== 1), `${total} agentes: ${counts}`);
  assert.deepStrictEqual(counts,
    cli.CLI_ESTACOES.map(e => cli.cliDesiredCounts(total)[e.codigo]));
}
// Douglas fora das equipes: entra por fora, segundo no CEC, sem duplicar
{
  const comDouglas = synthBase();
  comDouglas.equipes["3"] = [agent(3, 1, "E"), agent(3, 2, "Douglas", { tipologia: "2" })];
  comDouglas.equipes["1"] = [agent(1, 1, "A"), agent(1, 2, "B")];
  const agentes = cli.cliAgentsComDouglas(comDouglas);
  assert.strictEqual(agentes.filter(a => cli.cliIsDouglas(a)).length, 1,
    "Douglas do documento não duplica");
  const douglas = agentes.find(a => a.fixoCentro);
  assert.strictEqual(douglas.equipe, 0);
  assert.strictEqual(douglas.tipologia, "2", "tipologia vem do documento");
  const semDouglas = cli.cliAgentsComDouglas(synthBase());
  assert.strictEqual(semDouglas.find(a => a.fixoCentro).tipologia, "4",
    "sem Douglas no documento, tipologia do cadastro");
  // Segundo no CEC mesmo quando quem completa vem de outra estação
  const lista = [agent(2, 1, "C"), agent(2, 2, "D"), douglas];
  const aloc = cli.cliDistribute(synthBase(), seg, lista, lista.map(a => a.id));
  assert.strictEqual(aloc.CEC[1].nome, "Douglas");
  assert.strictEqual(aloc.CEC.length, 3);
  // Excluído manualmente no dia: fora do efetivo, distribuição sem ele
  const semEle = cli.cliDistribute(synthBase(), seg, lista, ["a-C", "a-D"]);
  assert.ok(!Object.values(semEle).flat().some(a => a.fixoCentro));
  assert.strictEqual(semEle.CEC.length, 2);
}
// ✕ na estação: excluir quem não veio refaz a distribuição na hora,
// só com os presentes (2.4.3), sem esperar o "Refazer automática"
{
  const douglas = agent(0, 2, "Douglas", { fixoCentro: true, tipologia: "4" });
  const agentes = [agent(1,1,"A"), agent(1,2,"B"), douglas,
    agent(2,1,"C"), agent(2,2,"D"), agent(2,3,"E"),
    agent(3,1,"F"), agent(3,2,"G")];
  const efetivo = agentes.map(a => a.id);
  const antes = cli.cliDistribute(synthBase(), seg, agentes, efetivo);
  assert.deepStrictEqual(cli.CLI_ESTACOES.map(e => antes[e.codigo].length),
    [3, 3, 2, 0, 0, 0], "8 agentes: CEC 3, CEN 3, MET 2");
  // Exclui F (MET): sem redistribuir, G ficaria sozinho no MET;
  // a exclusão já devolve a tabela refeita com os 7 presentes.
  const r = cli.cliExcludeAndRedistribute(synthBase(), seg, agentes, efetivo, "a-F");
  assert.ok(!r.efetivo.includes("a-F"), "excluído sai do efetivo");
  assert.strictEqual(r.efetivo.length, 7);
  assert.ok(!Object.values(r.alocacao).flat().some(a => a.id === "a-F"),
    "excluído fora da tabela");
  assert.deepStrictEqual(cli.CLI_ESTACOES.map(e => r.alocacao[e.codigo].length),
    [3, 2, 2, 0, 0, 0], "7 presentes: CEC 3, CEN 2, MET 2, ninguém sozinho");
  assert.deepStrictEqual(r.alocacao.CEC.map(a => a.nome), ["A", "Douglas", "B"],
    "Douglas continua segundo no CEC");
  assert.deepStrictEqual(r.alocacao.MET.map(a => a.nome), ["G", "E"],
    "terceiro do CEN completa o MET na hora");
  // Excluir o próprio Douglas pelo ✕: CEC continua com 3, sem ele
  const semDouglas = cli.cliExcludeAndRedistribute(
    synthBase(), seg, agentes, efetivo, douglas.id);
  assert.ok(!Object.values(semDouglas.alocacao).flat().some(a => a.fixoCentro));
  assert.strictEqual(semDouglas.alocacao.CEC.length, 3, "CEC mínimo 3 sem Douglas");
  assert.deepStrictEqual(
    cli.CLI_ESTACOES.map(e => semDouglas.alocacao[e.codigo].length),
    [3, 2, 2, 0, 0, 0]);
  // Ligação na tela: o botão ✕ chama a exclusão com redistribuição
  const src = require("fs").readFileSync(
    require("path").join(__dirname, "..", "app.js"), "utf8");
  const xHandler = src.slice(src.indexOf("[data-dist-x]"));
  assert.ok(xHandler.includes("cliExcludeAndRedistribute"),
    "✕ na tela dispara a redistribuição imediata");
  assert.ok(xHandler.includes("confirmModal"),
    "✕ mantém o aviso antes de desfazer ajustes manuais");
}

// Somente CLI Manhã: no CLI Tarde (e em qualquer outro posto) não há
// botão nem tela de distribuição, e documento/base do Tarde não entra.
{
  for (const nome of ["CLI Manhã", "cli manhã", "CLI  MANHA", " CLI Manhã "])
    assert.strictEqual(cli.cliIsCliManhaPosto(nome), true, nome);
  assert.strictEqual(cli.cliIsCliManhaPosto({ name: "CLI Manhã" }), true);
  for (const nome of ["CLI Tarde", "CLI", "CTI Manhã", "CLI Manhã Extra",
                      "Ceilândia Manhã", "", null, undefined])
    assert.strictEqual(cli.cliIsCliManhaPosto(nome), false, String(nome));
  assert.strictEqual(cli.cliIsCliManhaPosto({ name: "CLI Tarde" }), false);
  assert.strictEqual(cli.cliIsCliManhaPosto(null), false);

  // Documento do CLI Tarde é recusado na leitura, antes de virar base
  const parasTarde = fixture.paras.map(t => t.replace(/MANHÃ/g, "TARDE"));
  const tarde = cli.cliParseBase(fixture.tables, parasTarde);
  assert.strictEqual(tarde.ok, false, "documento do CLI Tarde recusado");
  assert.ok(/somente do CLI Manhã/.test(tarde.error), tarde.error);
  // Documento sem turno identificado também não vira base
  const parasSemTurno = fixture.paras.map(t => t.replace(/MANHÃ/g, ""));
  assert.strictEqual(cli.cliParseBase(fixture.tables, parasSemTurno).ok, false,
    "documento sem CLI Manhã no título recusado");
  // Base: só a do CLI Manhã é aceita/aplicada
  assert.strictEqual(cli.cliBaseEhCliManha(base), true);
  assert.strictEqual(cli.cliBaseEhCliManha({ ...base, turno: "Tarde" }), false);
  assert.strictEqual(cli.cliBaseEhCliManha(
    { titulo: "CLI TARDE - JANEIRO DE 2027" }), false);
  assert.strictEqual(cli.cliBaseEhCliManha(
    { titulo: "CLI MANHÃ - JANEIRO DE 2027" }), true);
  assert.strictEqual(cli.cliBaseEhCliManha(null), false);

  // Ligação na tela: botão e abertura da tela exigem CLI Manhã;
  // base central e envio também recusam outro turno.
  const fs = require("fs"), path = require("path");
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.ok(src.includes("${isCliManhaPosto(posto) ? `<div class=\"day-actions dist-entry\">"),
    "botão Distribuição só com CLI Manhã selecionado");
  assert.ok(!src.includes("/^CLI\\b/i.test(posto.name)"),
    "botão não aparece para qualquer posto CLI (incl. Tarde)");
  const openFn = src.slice(src.indexOf("function openDistribuicaoModal"));
  assert.ok(openFn.slice(0, 400).includes("if (!isCliManhaPosto(posto)) return;"),
    "tela de distribuição não abre fora do CLI Manhã");
  assert.ok(src.includes("!isCliManhaBase(data.base)"),
    "base central de outro turno não é aplicada");
  assert.ok(src.includes("if (!isCliManhaPosto(posto)) return [];"),
    "sem agentes de distribuição fora do CLI Manhã");
  const backend = fs.readFileSync(
    path.join(__dirname, "..", "functions", "api", "[[path]].js"), "utf8");
  assert.ok(backend.includes("if (!baseEhCliManha(base))"),
    "backend recusa base que não é do CLI Manhã");

  // Estado guardado: base do CLI Tarde não é aplicada e ajuste de dia
  // do CLI Tarde é descartado; o do CLI Manhã fica.
  const app = require("../app.js");
  const st = app.emptyState("seguranca");
  st.postosSemeados = true;
  st.distribuicao = {
    base: { ...base, turno: "Tarde", titulo: "CLI TARDE - JANEIRO DE 2027" },
    dias: {
      "2027-01-04|CLI Tarde": { efetivo: [], alocacao: {} },
      "2027-01-04|CLI Manhã": { efetivo: [], alocacao: {} },
      "2027-01-04|CTI Manhã": { efetivo: [], alocacao: {} }
    }
  };
  const norm = app.normalizeState(st, "seguranca");
  assert.strictEqual(norm.distribuicao.base, null,
    "base do CLI Tarde guardada não é aplicada");
  assert.deepStrictEqual(Object.keys(norm.distribuicao.dias),
    ["2027-01-04|CLI Manhã"], "só ajuste do CLI Manhã permanece");
  assert.strictEqual(app.isCliManhaPosto({ name: "CLI Tarde" }), false);
  assert.strictEqual(app.isCliManhaPosto({ name: "CLI Manhã" }), true);
}
// XML do documento: tabelas extraídas sem DOM
{
  const xml = `<w:document><w:body><w:p><w:r><w:t>CLI MANHÃ - JANEIRO DE 2027</w:t></w:r></w:p>` +
    `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>CEC</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`;
  assert.deepStrictEqual(cli.cliTablesFromXml(xml), [[["CEC"]]]);
  assert.ok(cli.cliParagraphsFromXml(xml)[0].includes("JANEIRO"));
}
console.log("cli.test.js: todos os testes passaram");
