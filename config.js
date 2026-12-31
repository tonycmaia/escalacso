/* Configuração da área: Escala Segurança */
const ESCALA_CONFIG = {
  area: "seguranca",
  title: "Escala Seguran\u00e7a",
  publicUrl: "https://escalacso.pages.dev/",
  storageKey: "escala:seguranca:v2",
  migrateFromOldKey: false,
  baseDate: "2023-12-03",
  cycleDays: 5,
  tipologias: [{value:"1",label:"1"}, {value:"2",label:"2"}, {value:"3",label:"3"}, {value:"4",label:"4"}, {value:"5",label:"5"}],
  equipe: true,
  simbolo: "simbolo-cso.svg",
  /* Postos de fábrica (2.3.0): distribuição do efetivo do CSO de 20/10/2026,
     manhã e tarde como postos separados. São só o cadastro inicial: depois de
     semeados viram postos comuns, editáveis e apagáveis como qualquer outro.
     Formato: [nome do posto, [[tipologia, nome, matrícula], ...]] */
  factoryPostos: [
    ["CTI Manhã", [[5, "Samuel Souza", "1554-7"],[1, "Jorge", "0207-0"],[1, "Pedro", "1914-3"],[2, "Matias", "3359-6"],[2, "R. Soares", "3358-8"],[3, "Edimar Francisco", "2261-6"],[3, "Liliane", "3327-8"],[3, "Sérgio", "2964-5"],[4, "Clênio", "2262-4"],[4, "Demilson", "2252-7"],[5, "Heber Silva", "1541-5"]]],
    ["CDI Manhã", [[3, "Gedeone", "1967-4"],[1, "Barão", "2965-3"],[1, "Yuri", "3034-1"],[2, "Edilson", "2981-5"],[2, "Victor", "3078-3"],[3, "Leandro Sousa", "2251-9"],[4, "Eduardo", "3189-5"],[4, "Paulo Samir", "3342-1"],[4, "Micael", "1909-7"],[5, "Edson Ferreira", "2125-3"],[5, "Petterson", "3021-X"]]],
    ["SPI Manhã", [[1, "Aguiar", "2617-4"],[1, "Alexis Germano", "2310-8"],[1, "Mônica Silva", "2442-2"],[2, "Alessandro Vaz", "2248-9"],[2, "César Neri", "2413-9"],[2, "Wilker", "3308-1"],[3, "Diogo", "3148-8"],[3, "Pimentel", "3410-X"],[4, "Evilardo", "3408-8"],[4, "Wellington", "1990-9"],[5, "Diego Oliveira", "3372-3"],[5, "Kelson", "2432-5"]]],
    ["REI Manhã", [[2, "Clécio", "1901-1"],[1, "Bruno", "3142-9"],[1, "Izidório", "247-0"],[2, "Luciano", "3111-9"],[2, "Larissa", "3114-3"],[3, "Gomes", "2414-7"],[3, "Gilfabio", "3095-3"],[3, "Rômulo", "2216-0"],[4, "Machado", "3370-7"],[4, "Nonato", "2978-5"],[5, "Borges", "2380-9"],[5, "Cleuza", "1998-4"]]],
    ["CLI Manhã", [[4, "Douglas", "66-3"],[1, "Natanael", "1751-5"],[1, "Tony", "1950-X"],[2, "Cícero Evandro", "2295-0"],[2, "Lennon", "2304-3"],[2, "Vieira", "219-4"],[3, "Jadson Aguiar", "1339-0"],[3, "Uilson", "1343-9"],[4, "F. Chagas", "1904-6"],[4, "Gomes Lima", "2416-3"],[5, "Maurício", "2157-1"],[5, "Mendes", "2367-1"],[5, "Tertuliandro", "1786-8"]]],
    ["SAI Manhã", [[3, "Evandro", "1185-1"],[1, "Meiry", "2528-3"],[1, "Viana", "2888-6"],[1, "Josiberto", "3356-1"],[2, "Sandro", "1997-6"],[2, "Andrade", "3384-7"],[3, "Brandão", "2499-6"],[4, "César Sampaio", "2374-4"],[4, "Amilton", "2487-2"],[5, "D Sales", "3335-9"],[5, "Valdenis", "3349-9"]]],
    ["CTI Tarde", [[5, "Madalena", "3340-5"],[1, "Torres", "3416-9"],[1, "Janaina", "3396-0"],[2, "Alcantara", "3185-2"],[2, "Anderson Santos", "2431-7"],[2, "Reginaldo", "592-4"],[3, "Henrique", "3064-3"],[3, "Tercio", "3182-8"],[4, "Kairo", "3368-5"],[4, "Ricardino", "2273-X"],[4, "Welton", "2253-5"],[5, "Evangelista", "3398-7"],[5, "Marcelo Jesus", "1992-5"]]],
    ["CDI Tarde", [[4, "Nilson Oliveira", "1535-0"],[1, "Elias Machado", "1988-7"],[1, "Ésio", "597-5"],[1, "Rennan", "3183-6"],[2, "Helio Costa", "3200-X"],[2, "Moreira", "1817-1"],[3, "Carlos Eduardo", "2985-8"],[3, "Malta", "3113-5"],[4, "Abrão", "3006-6"],[5, "Hugo Borges", "3005-8"],[5, "Humberto", "2298-5"]]],
    ["SPI Tarde", [[3, "Victor Luis", "2503-8"],[1, "Oliveira", "2984-X"],[1, "Sousa", "3331-6"],[1, "Tiago Muniz", "3363-4"],[2, "W. Silva", "2535-6"],[2, "Sales", "2493-7"],[3, "Isadora", "3164-X"],[3, "Messias", "2509-7"],[3, "João Neto", "3033-3"],[4, "Pablo", "2877-0"],[4, "Ivan Barros", "2428-7"],[5, "Adriano", "3376-6"],[5, "Marques", "2502-X"],[5, "Adilson Souza", "3395-2"]]],
    ["REI Tarde", [[2, "Luiz Ferreira", "1549-0"],[1, "Anderson Ferreira", "1744-2"],[1, "Availton", "2168-7"],[1, "Braga", "3415-0"],[2, "Brandi", "3440-1"],[2, "Pereira", "3339-1"],[3, "Francisco Alves", "3366-9"],[3, "Junior Prado", "3360-X"],[3, "Leão", "3421-5"],[4, "Alonso", "2672-7"],[4, "Alves", "3364-2"],[5, "Lacerda", "2886-X"],[5, "Leandro", "3344-8"],[5, "Leandro Freire", "3374-X"]]],
    ["CLI Tarde", [[4, "André", "3431-2"],[1, "Amanda Ferreira", "3409-6"],[1, "Da Cruz", "3365-0"],[1, "Ramos", "3392-8"],[2, "Bandeira", "3314-6"],[2, "Renato", "1991-7"],[3, "David Carques", "2437-6"],[3, "Gilberto", "2267-5"],[3, "Medeiros", "3120-8"],[4, "Cleuto", "3011-2"],[4, "Luana", "3115-1"],[2, "Ramon", "3300-6"],[5, "Belo", "1612-8"],[5, "Cristiano", "3378-2"],[5, "Matos", "3386-3"]]],
    ["SAI Tarde", [[1, "Sidney", "49-3"],[1, "Nelita", "640-8"],[1, "S. Ribeiro", "3380-4"],[2, "Barros", "3035-X"],[2, "Galdino", "3353-7"],[2, "Uilas", "2966-1"],[3, "Junior", "3357-X"],[5, "Ivan", "3371-5"],[4, "Adriane", "2007-9"],[4, "Neto", "2411-2"],[4, "Rangel", "3381-2"],[5, "Júlio Gonçalves", "2162-8"],[5, "Mano", "3313-8"],[3, "Marival", "2980-7"]]]
  ],
  patterns: { "1":"FTTTF", "2":"FFTTT", "3":"TFFTT", "4":"TTFFT", "5":"TTTFF" }
};
if (typeof window !== "undefined") window.ESCALA_CONFIG = ESCALA_CONFIG;
if (typeof module !== "undefined" && module.exports) module.exports = ESCALA_CONFIG;
