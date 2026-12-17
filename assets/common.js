/* Capim Limão — Tag Pet
 * Os dados do pet ficam DENTRO do link, depois do "#".
 * O que vem depois do "#" nunca é enviado ao servidor: tudo é lido
 * e montado no navegador de quem abre o link.
 */
(function (g) {
  "use strict";

  // Campos (chaves curtas para o link ficar menor)
  const FIELDS = {
    n: "nome",        // nome do pet
    d: "descricao",   // ex.: "Vira-lata caramelo, porte médio"
    t: "tutor",       // nome do tutor
    f1: "telefone1",
    f2: "telefone2",
    c: "regiao",      // bairro/cidade (opcional)
    o: "observacoes"  // cuidados, remédios, temperamento
  };

  // Limites aproximados de tamanho do link (caracteres) por tipo de tag
  const LIMITS = { NTAG213: 130, NTAG215: 480, NTAG216: 850 };

  function b64urlEncode(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function b64urlDecode(str) {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function pipe(bytes, stream) {
    const s = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  const canCompress = typeof CompressionStream !== "undefined";
  const canDecompress = typeof DecompressionStream !== "undefined";

  function clean(data) {
    const out = {};
    for (const k of Object.keys(FIELDS)) {
      const v = (data[k] || "").toString().trim();
      if (v) out[k] = v;
    }
    return out;
  }

  // objeto -> texto para colocar depois do "#"
  async function encode(data) {
    const json = JSON.stringify(clean(data));
    const raw = new TextEncoder().encode(json);
    if (canCompress) {
      try {
        const z = await pipe(raw, new CompressionStream("deflate-raw"));
        if (z.length < raw.length) return "z" + b64urlEncode(z);
      } catch (e) { /* usa sem compressão */ }
    }
    return "j" + b64urlEncode(raw);
  }

  // texto depois do "#" -> objeto
  async function decode(hash) {
    let s = (hash || "").replace(/^#/, "").trim();
    if (!s) return null;
    const kind = s[0];
    const bytes = b64urlDecode(s.slice(1));
    let raw;
    if (kind === "z") {
      if (!canDecompress) throw new Error("navegador-antigo");
      raw = await pipe(bytes, new DecompressionStream("deflate-raw"));
    } else if (kind === "j") {
      raw = bytes;
    } else {
      throw new Error("formato");
    }
    const obj = JSON.parse(new TextDecoder().decode(raw));
    return clean(obj);
  }

  // Extrai o "#..." de um link colado (ou aceita só o código)
  function hashFromLink(text) {
    text = (text || "").trim();
    const i = text.indexOf("#");
    return i >= 0 ? text.slice(i + 1) : text;
  }

  // Telefone brasileiro -> só dígitos com 55 na frente
  function phoneDigits(p) {
    let d = (p || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.length === 10 || d.length === 11) d = "55" + d;
    return d;
  }

  // Monta a URL de uma página irmã (funciona em qualquer endereço do GitHub Pages)
  function siteUrl(page) {
    return new URL("../" + page + "/", g.location.href).href.split("#")[0];
  }

  function tagFor(len) {
    if (len <= LIMITS.NTAG213) return "NTAG213";
    if (len <= LIMITS.NTAG215) return "NTAG215";
    if (len <= LIMITS.NTAG216) return "NTAG216";
    return null;
  }

  g.CL = { FIELDS, LIMITS, encode, decode, hashFromLink, phoneDigits, siteUrl, tagFor };
})(typeof window !== "undefined" ? window : globalThis);
