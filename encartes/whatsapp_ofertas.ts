import { createClient } from "npm:@supabase/supabase-js@2";

type WhatsAppMessage = {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
};

type WhatsAppPayload = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: WhatsAppMessage[];
        statuses?: Array<{ status?: string; errors?: unknown[] }>;
      };
    }>;
  }>;
};

type OfertaWhatsApp = {
  oferta_id: number;
  produto: string;
  marca: string | null;
  quantidade: number | null;
  unidade: string | null;
  preco: number;
  preco_por: "unidade" | "kg";
  validade_inicio: string;
  validade_fim: string;
  mercado: string;
  encarte_url: string;
};

const stopWords = new Set([
  "a", "as", "o", "os", "um", "uma", "de", "do", "da", "dos", "das", "no",
  "na", "nos", "nas", "em", "por", "para", "com", "e", "ou", "tem", "têm",
  "quero", "procuro", "busco", "buscar", "pesquisar", "mostra", "mostrar",
  "me", "porfavor", "favor", "oferta", "ofertas", "produto", "produtos",
  "preco", "precos", "barato", "barata", "mais", "menor", "hoje", "agora",
  "qual", "quais", "onde", "quanto", "custa", "atacadao", "vicunha", "nosso",
  "atacarejo", "atacado", "mercado", "mercados", "loja", "lojas",
  "supermercado", "supermercados", "currais", "novos",
]);

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

function getEnvironment() {
  const values = {
    supabaseUrl: Deno.env.get("SUPABASE_URL"),
    serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    verifyToken: Deno.env.get("WHATSAPP_VERIFY_TOKEN"),
    appSecret: Deno.env.get("WHATSAPP_APP_SECRET"),
    accessToken: Deno.env.get("WHATSAPP_ACCESS_TOKEN"),
    phoneNumberId: Deno.env.get("WHATSAPP_PHONE_NUMBER_ID"),
    graphVersion: Deno.env.get("WHATSAPP_GRAPH_API_VERSION"),
  };
  const {
    supabaseUrl,
    serviceKey,
    verifyToken,
    appSecret,
    accessToken,
    phoneNumberId,
    graphVersion,
  } = values;
  if (
    !supabaseUrl || !serviceKey || !verifyToken || !appSecret ||
    !accessToken || !phoneNumberId || !graphVersion
  ) {
    throw new Error("A configuração do WhatsApp está incompleta.");
  }
  if (!/^v\d+\.\d+$/.test(graphVersion)) {
    throw new Error("WHATSAPP_GRAPH_API_VERSION deve ter o formato vNN.N.");
  }
  return { supabaseUrl, serviceKey, verifyToken, appSecret, accessToken, phoneNumberId, graphVersion };
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function assinaturaValida(body: string, signature: string | null, secret: string) {
  if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)),
  );
  const expected = `sha256=${Array.from(digest, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")}`;
  return constantTimeEqual(signature.toLowerCase(), expected);
}

function dataDeHoje() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
}

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function identificarMercado(texto: string) {
  const normalizado = normalizar(texto);
  if (normalizado.includes("atacadao") || normalizado.includes("vicunha")) {
    return "atacadao vicunha";
  }
  if (normalizado.includes("nosso") || normalizado.includes("atacarejo")) {
    return "nosso atacarejo";
  }
  return null;
}

function extrairTermos(texto: string) {
  return [...new Set(
    normalizar(texto)
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((termo) => termo.length > 1 && !/^\d/.test(termo) && !stopWords.has(termo)),
  )].slice(0, 8);
}

function reais(valor: number) {
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function dataBr(valor: string) {
  const [ano, mes, dia] = valor.split("-");
  return `${dia}/${mes}/${ano}`;
}

function precoPorMedida(oferta: OfertaWhatsApp) {
  if (oferta.preco_por === "kg") {
    return `${reais(Number(oferta.preco))} por kg`;
  }
  if (!oferta.quantidade || !oferta.unidade) return "";
  const fator = ["g", "ml"].includes(oferta.unidade) ? 1000 : 1;
  const medida = ["g", "kg"].includes(oferta.unidade) ? "kg" : "L";
  return `${reais(Number(oferta.preco) * fator / Number(oferta.quantidade))} por ${medida}`;
}

function criarResposta(ofertas: OfertaWhatsApp[], termos: string[], mercado: string | null) {
  if (!ofertas.length) {
    const busca = termos.length ? ` para “${termos.join(" ")}”` : "";
    const loja = mercado ? ` no mercado escolhido` : "";
    return `Não encontrei ofertas${busca}${loja} válidas hoje. Tente outro produto ou pergunte por outra loja.`;
  }

  const pesquisadas = ofertas.map((oferta) => {
    const textoOferta = normalizar(`${oferta.produto} ${oferta.marca ?? ""}`);
    const correspondencias = termos.filter((termo) => textoOferta.includes(termo)).length;
    const medida = precoPorMedida(oferta);
    return { oferta, correspondencias, medida };
  }).sort((a, b) =>
    b.correspondencias - a.correspondencias ||
    Number(a.oferta.preco) - Number(b.oferta.preco)
  ).slice(0, 5);

  const linhas = pesquisadas.map(({ oferta, medida }) => {
    const embalagem = oferta.quantidade && oferta.unidade
      ? ` · ${oferta.quantidade} ${oferta.unidade}`
      : "";
    const marca = oferta.marca ? ` · ${oferta.marca}` : "";
    return [
      `• *${oferta.produto}*${marca}${embalagem}`,
      `  ${oferta.mercado}: *${reais(Number(oferta.preco))}${oferta.preco_por === "kg" ? " /kg" : ""}*${medida && oferta.preco_por !== "kg" ? ` · ${medida}` : ""}`,
      `  Válida até ${dataBr(oferta.validade_fim)}`,
      `  Encarte: ${oferta.encarte_url}`,
    ].join("\n");
  });

  return `Encontrei estas ofertas válidas hoje:\n\n${linhas.join("\n\n")}\n\nEnvie outro produto ou o nome de um mercado para pesquisar novamente.`;
}

async function buscarResposta(
  db: ReturnType<typeof createClient>,
  texto: string,
) {
  const termos = extrairTermos(texto);
  const mercado = identificarMercado(texto);
  const { data, error } = await db.rpc("buscar_ofertas_whatsapp", {
    p_termos: termos,
    p_mercado: mercado,
    p_hoje: dataDeHoje(),
  });
  if (error) throw new Error("Não foi possível consultar as ofertas.");
  return criarResposta((data ?? []) as OfertaWhatsApp[], termos, mercado);
}

async function enviarMensagem(
  destino: string,
  texto: string,
  config: ReturnType<typeof getEnvironment>,
) {
  const response = await fetch(
    `https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`,
    {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: destino.replace(/^(55\d{2})([6-9]\d{7})$/, (_, ddd, numero) => `${ddd}9${numero}`),
        type: "text",
        text: { preview_url: false, body: texto },
      }),
    },
  );
  if (!response.ok) {
    console.error("WhatsApp Graph API recusou o envio:", response.status, await response.text());
    throw new Error("Não foi possível enviar a resposta pelo WhatsApp.");
  }
}

async function processarMensagem(
  mensagem: WhatsAppMessage,
  config: ReturnType<typeof getEnvironment>,
) {
  if (!mensagem.id || !mensagem.from) return;
  const db = createClient(config.supabaseUrl, config.serviceKey);
  const { data: podeProcessar, error: erroReserva } = await db.rpc(
    "reservar_mensagem_whatsapp",
    { p_message_id: mensagem.id },
  );
  if (erroReserva) throw new Error("Não foi possível registrar a mensagem recebida.");
  if (!podeProcessar) return;

  let enviado = false;
  try {
    const texto = mensagem.type === "text" && mensagem.text?.body
      ? await buscarResposta(db, mensagem.text.body)
      : "Por enquanto, consigo pesquisar ofertas a partir de mensagens de texto. Envie o nome de um produto, como “arroz”, ou pergunte “quais ofertas tem hoje?”.";
    await enviarMensagem(mensagem.from, texto, config);
    enviado = true;
    const { error } = await db.from("whatsapp_eventos")
      .update({ respondido_em: new Date().toISOString(), processando_ate: null })
      .eq("id", mensagem.id);
    if (error) throw new Error("Não foi possível confirmar o envio da resposta.");
  } catch (error) {
    if (!enviado) {
      const { error: erroLiberacao } = await db.from("whatsapp_eventos")
        .update({ processando_ate: null })
        .eq("id", mensagem.id)
        .is("respondido_em", null);
      if (erroLiberacao) {
        console.error("Não foi possível liberar a mensagem para nova tentativa.");
      }
    }
    throw error;
  }
}

Deno.serve(async (request) => {
  try {
    const config = getEnvironment();
    const url = new URL(request.url);

    if (request.method === "GET") {
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");
      if (mode === "subscribe" && token && constantTimeEqual(token, config.verifyToken) && challenge) {
        return new Response(challenge, { status: 200 });
      }
      return new Response("Verificação recusada.", { status: 403 });
    }

    if (request.method !== "POST") {
      return new Response("Método não permitido.", { status: 405 });
    }

    const body = await request.text();
    if (!await assinaturaValida(
      body,
      request.headers.get("x-hub-signature-256"),
      config.appSecret,
    )) {
      return new Response("Assinatura inválida.", { status: 401 });
    }

    let payload: WhatsAppPayload;
    try {
      payload = JSON.parse(body);
    } catch {
      return new Response("JSON inválido.", { status: 400 });
    }

    const mensagens = (payload.entry ?? [])
      .flatMap((entrada) => entrada.changes ?? [])
      .flatMap((alteracao) => alteracao.value?.messages ?? []);
    const valores = (payload.entry ?? [])
      .flatMap((entrada) => entrada.changes ?? [])
      .map((alteracao) => alteracao.value);
    console.log("Webhook:", JSON.stringify({
      mensagens: mensagens.length,
      status: valores.flatMap((valor) => valor?.statuses ?? [])
        .map((status) => ({ status: status.status, erros: status.errors })),
    }));
    for (const mensagem of mensagens) {
      await processarMensagem(mensagem, config);
    }
    return json({ recebido: true });
  } catch (error) {
    console.error("Falha ao processar webhook do WhatsApp:", error);
    return json({ erro: "Não foi possível processar a mensagem." }, 500);
  }
});
