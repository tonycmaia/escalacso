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
  simbolo: "simbolo-cso.png",
  defaultInspetoria: "CLI",
  inspetorias: [{value:"CTI",label:"CTI — Central"}, {value:"CLI",label:"CLI — Ceilândia"}, {value:"REI",label:"REI — Relógio"}, {value:"SAI",label:"SAI — Samambaia"}],
  patterns: { "1":"FTTTF", "2":"FFTTT", "3":"TFFTT", "4":"TTFFT", "5":"TTTFF" }
};
if (typeof window !== "undefined") window.ESCALA_CONFIG = ESCALA_CONFIG;
if (typeof module !== "undefined" && module.exports) module.exports = ESCALA_CONFIG;
