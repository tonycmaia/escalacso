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

// Quantidades desejadas por prioridade
assert.deepStrictEqual(cli.cliDesiredCounts(5),
  { CEC: 3, CEN: 2, MET: 0, CEI: 0, CES: 0, GBA: 0 });
assert.deepStrictEqual(cli.cliDesiredCounts(7),
  { CEC: 3, CEN: 2, MET: 2, CEI: 0, CES: 0, GBA: 0 });
assert.deepStrictEqual(cli.cliDesiredCounts(13),
  { CEC: 3, CEN: 2, MET: 2, CEI: 2, CES: 2, GBA: 2 });
assert.strictEqual(cli.cliDesiredCounts(14).CEC, 4, "sobra completa na ordem de prioridade");
assert.deepStrictEqual(cli.cliDesiredCounts(2),
  { CEC: 2, CEN: 0, MET: 0, CEI: 0, CES: 0, GBA: 0 });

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
// Exemplo: 8 agentes com 3 no Metropolitano = o terceiro sobe para o Norte
{
  const agentes = [agent(1,1,"A"), agent(1,2,"B"), agent(1,3,"C"),
    agent(2,1,"D"),
    agent(3,1,"E"), agent(3,2,"F"), agent(3,3,"G"),
    agent(4,1,"H")];
  const aloc = cli.cliDistribute(synthBase(), seg, agentes, agentes.map(a => a.id));
  assert.deepStrictEqual(aloc.CEN.map(a => a.nome), ["D", "G"],
    "terceiro do Metropolitano completa o Norte");
  assert.deepStrictEqual(aloc.MET.map(a => a.nome), ["E", "F"]);
  assert.strictEqual(aloc.CEI.length, 1);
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
// XML do documento: tabelas extraídas sem DOM
{
  const xml = `<w:document><w:body><w:p><w:r><w:t>CLI MANHÃ - JANEIRO DE 2027</w:t></w:r></w:p>` +
    `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>CEC</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`;
  assert.deepStrictEqual(cli.cliTablesFromXml(xml), [[["CEC"]]]);
  assert.ok(cli.cliParagraphsFromXml(xml)[0].includes("JANEIRO"));
}
console.log("cli.test.js: todos os testes passaram");
