"use strict";
/* Distribuição CLI (2.4.0): lógica pura — parser do documento mensal
   (.docx) e algoritmo de distribuição por prioridade. Sem DOM aqui:
   a tela fica em app.js e os testes rodam em Node. */
const CLI_ESTACOES = [
  { codigo: "CEC", nome: "Ceilândia Centro", prioridade: 1, minimo: 3 },
  { codigo: "CEN", nome: "Ceilândia Norte", prioridade: 2, minimo: 2 },
  { codigo: "MET", nome: "Metropolitano", prioridade: 3, minimo: 2 },
  { codigo: "CEI", nome: "Terminal Ceilândia", prioridade: 4, minimo: 2 },
  { codigo: "CES", nome: "Ceilândia Sul", prioridade: 5, minimo: 2 },
  { codigo: "GBA", nome: "Guariroba", prioridade: 6, minimo: 2 }
];
const CLI_MESES = { JANEIRO:1, FEVEREIRO:2, MARCO:3, ABRIL:4, MAIO:5, JUNHO:6,
  JULHO:7, AGOSTO:8, SETEMBRO:9, OUTUBRO:10, NOVEMBRO:11, DEZEMBRO:12 };

function cliSlug(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function cliAgentId(equipe, posicao, nome) {
  return `eq${equipe}-${posicao}-${cliSlug(nome)}`;
}
/* Extrai tabelas (linhas de células de texto) do XML do documento.
   Funciona no navegador e em Node, sem DOMParser. */
function cliTablesFromXml(xml) {
  const tables = [];
  const tblRe = /<w:tbl(?:\s[^>]*)?>([\s\S]*?)<\/w:tbl>/g;
  let m;
  while ((m = tblRe.exec(String(xml || "")))) {
    const rows = [];
    const trRe = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g;
    let r;
    while ((r = trRe.exec(m[1]))) {
      const cells = [];
      const tcRe = /<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g;
      let c;
      while ((c = tcRe.exec(r[1]))) {
        const texts = [];
        const tRe = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
        let t;
        while ((t = tRe.exec(c[1]))) texts.push(t[1]);
        cells.push(texts.join("").replace(/\s+/g, " ").trim());
      }
      rows.push(cells);
    }
    tables.push(rows);
  }
  return tables;
}
function cliParagraphsFromXml(xml) {
  const out = [];
  const body = String(xml || "").split(/<w:tbl(?:\s[^>]*)?>/)[0];
  const pRe = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let p;
  while ((p = pRe.exec(body))) {
    const texts = [];
    const tRe = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
    let t;
    while ((t = tRe.exec(p[1]))) texts.push(t[1]);
    const txt = texts.join("").replace(/\s+/g, " ").trim();
    if (txt) out.push(txt);
  }
  return out;
}
/* Monta a base do mês a partir das tabelas do documento:
   1) calendário por tipologia (linhas 1-5, F = folga);
   2) rotação estações × dia da semana (número = equipe na estação);
   3) equipes 1-6 (tipologia + nome, ordem = posição na equipe). */
function cliParseBase(tables, paragraphs) {
  if (!Array.isArray(tables) || tables.length < 3)
    return { ok: false, error: "Documento sem as três tabelas esperadas (calendário, rotação e equipes)." };
  const titulo = (paragraphs || []).filter(p => /CLI|EQUIPES/i.test(p)).slice(0, 2).join(" · ") || (paragraphs || [])[0] || "";
  const norm = titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  let mes = null, ano = null;
  for (const [nome, num] of Object.entries(CLI_MESES))
    if (norm.includes(nome)) { mes = num; break; }
  const anoMatch = norm.match(/\b(20\d{2})\b/);
  if (anoMatch) ano = Number(anoMatch[1]);
  const turno = /TARDE/.test(norm) ? "Tarde" : /MANHA/.test(norm) ? "Manhã" : null;

  const cal = tables[0];
  const diasRow = cal.findIndex(row => row.length >= 28 && row[0] === "1" && row[1] === "2");
  if (diasRow < 0) return { ok: false, error: "Tabela do calendário não encontrada no documento." };
  const nDias = cal[diasRow].length;
  const calendario = {};
  for (let tip = 1; tip <= 5; tip++) {
    const row = cal[diasRow + 1 + tip];
    if (!row || row.length < nDias)
      return { ok: false, error: `Linha da tipologia ${tip} não encontrada no calendário.` };
    calendario[String(tip)] = row.slice(0, nDias).map(v => String(v).trim().toUpperCase() !== "F");
  }

  const rot = tables[1];
  const rotacao = {};
  for (const row of rot.slice(1)) {
    const codigo = String(row[0] || "").trim().toUpperCase();
    if (!CLI_ESTACOES.some(e => e.codigo === codigo)) continue;
    const nums = row.slice(-7).map(v => Number(v));
    if (nums.some(n => !Number.isInteger(n) || n < 1 || n > 6))
      return { ok: false, error: `Rotação da estação ${codigo} inválida no documento.` };
    rotacao[codigo] = nums; // Seg..Dom
  }
  for (const e of CLI_ESTACOES)
    if (!rotacao[e.codigo]) return { ok: false, error: `Estação ${e.codigo} não encontrada na rotação.` };

  const eqTable = tables[2];
  const equipes = {};
  let atuais = null;
  for (const row of eqTable) {
    const cells = row.map(v => String(v || "").trim());
    const headerNums = cells.filter(v => /^[1-6]$/.test(v)).map(Number);
    const isHeader = headerNums.length >= 2 && cells.every(v => v === "" || /^[1-6]$/.test(v));
    if (isHeader) {
      atuais = [];
      /* Blocos lado a lado: tipologia+nome nas colunas 0-1, 3-4 e 6-7
         (o número da equipe no cabeçalho nem sempre cai na mesma coluna). */
      headerNums.forEach((equipe, i) => {
        atuais.push({ equipe, col: i * 3 });
        equipes[String(equipe)] = equipes[String(equipe)] || [];
      });
      continue;
    }
    if (!atuais) continue;
    for (const { equipe, col } of atuais) {
      const tip = cells[col], nome = cells[col + 1];
      if (/^[1-5]$/.test(tip || "") && nome && !/^-+$/.test(nome)) {
        const posicao = equipes[String(equipe)].length + 1;
        equipes[String(equipe)].push({
          id: cliAgentId(equipe, posicao, nome), nome: nome.replace(/\s+/g, " "),
          tipologia: String(tip), equipe, posicao
        });
      }
    }
  }
  for (let n = 1; n <= 6; n++)
    if (!equipes[String(n)] || !equipes[String(n)].length)
      return { ok: false, error: `Equipe ${n} não encontrada no documento.` };

  return { ok: true, base: {
    titulo: titulo || "Equipes de trabalho", mes, ano, turno,
    mesChave: mes && ano ? `${ano}-${String(mes).padStart(2, "0")}` : null,
    nDias, calendario, rotacao, equipes
  } };
}
function cliParseDocxXml(xml) {
  return cliParseBase(cliTablesFromXml(xml), cliParagraphsFromXml(xml));
}
/* Lê word/document.xml de dentro do .docx (zip) no navegador, sem
   biblioteca: procura o arquivo no diretório central e descompacta
   com DecompressionStream quando está deflated. */
async function cliReadDocxXml(arrayBuffer) {
  const buf = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 66000; i--)
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Arquivo .docx inválido.");
  const total = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < total; n++) {
    if (view.getUint32(off, true) !== 0x02014b50) break;
    const method = view.getUint16(off + 10, true);
    const compSize = view.getUint32(off + 20, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOff = view.getUint32(off + 42, true);
    const name = dec.decode(buf.slice(off + 46, off + 46 + nameLen));
    if (name === "word/document.xml") {
      const lNameLen = view.getUint16(localOff + 26, true);
      const lExtraLen = view.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const comp = buf.slice(dataStart, dataStart + compSize);
      if (method === 0) return dec.decode(comp);
      if (method !== 8 || typeof DecompressionStream === "undefined")
        throw new Error("Este navegador não consegue abrir o .docx. Tente no Chrome atualizado.");
      const stream = new Blob([comp]).stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).text();
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error("Documento sem o conteúdo esperado (word/document.xml).");
}
async function cliParseDocxFile(file) {
  const xml = await cliReadDocxXml(await file.arrayBuffer());
  return cliParseDocxXml(xml);
}

/* ---------- Algoritmo de distribuição ---------- */
function cliAllAgents(base) {
  const out = [];
  for (let n = 1; n <= 6; n++) out.push(...(base.equipes[String(n)] || []));
  return out;
}
function cliWeekdayIndex(ds) { // Seg=0 .. Dom=6
  const [y, m, d] = String(ds).split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}
/* Efetivo padrão do dia: agentes cuja tipologia trabalha na data,
   pela tabela do calendário do documento (se o mês bate). */
function cliDefaultEfetivo(base, ds) {
  const [y, m, d] = String(ds).split("-").map(Number);
  const mesmoMes = base.mesChave === `${y}-${String(m).padStart(2, "0")}`;
  return cliAllAgents(base).filter(a => {
    if (mesmoMes && base.calendario[a.tipologia])
      return base.calendario[a.tipologia][d - 1] === true;
    return true;
  }).map(a => a.id);
}
/* Quantidade desejada por estação para um total de agentes:
   primeiro os mínimos por prioridade (3 Centro, 2 demais);
   sobra completa na mesma ordem, uma volta de cada vez. */
function cliDesiredCounts(total) {
  const desired = {};
  let rest = total;
  for (const e of CLI_ESTACOES) {
    desired[e.codigo] = Math.min(e.minimo, Math.max(rest, 0));
    rest -= desired[e.codigo];
  }
  let i = 0;
  while (rest > 0) {
    desired[CLI_ESTACOES[i % CLI_ESTACOES.length].codigo]++;
    rest--; i++;
  }
  return desired;
}
/* Quem sai de uma estação: com 3 ou mais sai o último (terceiro);
   com 2 sai o primeiro lotado; com 1 sai ele. Douglas nunca sai
   pela regra (fixo no Centro); só sai por ajuste manual. */
function cliLeavingIndex(lista) {
  const candidatos = lista.map((a, i) => ({ a, i })).filter(x => !x.a.fixoCentro);
  if (!candidatos.length) return -1;
  if (lista.length >= 3) return candidatos[candidatos.length - 1].i;
  return candidatos[0].i;
}
/* Distribui o efetivo do dia. agentes: lista completa com
   {id, nome, tipologia, equipe, posicao, fixoCentro?}.
   Retorna { CEC: [agente...], CEN: [...], ... } na ordem das posições. */
function cliDistribute(base, ds, agentes, efetivoIds) {
  const dow = cliWeekdayIndex(ds);
  const byId = new Map(agentes.map(a => [a.id, a]));
  const aloc = {};
  for (const e of CLI_ESTACOES) aloc[e.codigo] = [];
  const stationOfTeam = {};
  for (const e of CLI_ESTACOES) stationOfTeam[base.rotacao[e.codigo][dow]] = e.codigo;

  const presentes = efetivoIds.map(id => byId.get(id)).filter(Boolean);
  for (const a of presentes) {
    if (a.fixoCentro) continue;
    const st = stationOfTeam[a.equipe];
    if (st) aloc[st].push(a);
  }
  for (const e of CLI_ESTACOES)
    aloc[e.codigo].sort((x, y) => x.posicao - y.posicao);
  const douglas = presentes.find(a => a.fixoCentro);
  if (douglas) aloc.CEC.splice(Math.min(1, aloc.CEC.length), 0, douglas);

  const desired = cliDesiredCounts(presentes.length);
  for (const target of CLI_ESTACOES) {
    while (aloc[target.codigo].length < desired[target.codigo]) {
      const donors = CLI_ESTACOES
        .filter(e => e.prioridade > target.prioridade &&
          aloc[e.codigo].length > desired[e.codigo] &&
          cliLeavingIndex(aloc[e.codigo]) >= 0);
      if (!donors.length) break;
      /* Primeiro o terceiro das equipes com 3; empate: menor prioridade primeiro. */
      donors.sort((a, b) =>
        (aloc[b.codigo].length >= 3) - (aloc[a.codigo].length >= 3) ||
        b.prioridade - a.prioridade);
      const donor = donors[0];
      const idx = cliLeavingIndex(aloc[donor.codigo]);
      const [movido] = aloc[donor.codigo].splice(idx, 1);
      aloc[target.codigo].push(movido);
    }
  }
  return aloc;
}
/* Permuta de posição exata entre dois agentes alocados. */
function cliSwap(aloc, idA, idB) {
  let pa = null, pb = null;
  for (const [codigo, lista] of Object.entries(aloc)) {
    lista.forEach((a, i) => {
      if (a.id === idA) pa = { codigo, i };
      if (a.id === idB) pb = { codigo, i };
    });
  }
  if (!pa || !pb || idA === idB) return false;
  const tmp = aloc[pa.codigo][pa.i];
  aloc[pa.codigo][pa.i] = aloc[pb.codigo][pb.i];
  aloc[pb.codigo][pb.i] = tmp;
  return true;
}
function cliAlocToIds(aloc) {
  const out = {};
  for (const e of CLI_ESTACOES) out[e.codigo] = (aloc[e.codigo] || []).map(a => a.id);
  return out;
}
function cliAlocFromIds(ids, agentes) {
  const byId = new Map(agentes.map(a => [a.id, a]));
  const out = {};
  for (const e of CLI_ESTACOES)
    out[e.codigo] = ((ids || {})[e.codigo] || []).map(id => byId.get(id)).filter(Boolean);
  return out;
}

const CLI_DIST = { CLI_ESTACOES, cliTablesFromXml, cliParagraphsFromXml,
  cliParseBase, cliParseDocxXml, cliReadDocxXml, cliParseDocxFile,
  cliAllAgents, cliWeekdayIndex, cliDefaultEfetivo, cliDesiredCounts,
  cliLeavingIndex, cliDistribute, cliSwap, cliAlocToIds, cliAlocFromIds };
if (typeof window !== "undefined") window.CLI_DIST = CLI_DIST;
if (typeof module !== "undefined" && module.exports) module.exports = CLI_DIST;
