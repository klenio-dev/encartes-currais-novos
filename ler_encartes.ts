import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const MODELO = "gemini-3.8-flash";

const PROMPT = `Você vai ler um encarte de supermercado. Extraia TODAS as ofertas
desta imagem, de cima para baixo. Responda somente com uma lista JSON.
Cada item deve ter:
- produto: nome do produto sem a marca, o tamanho nem "Kg"; mantenha o tipo e a variedade/sabor
- marca: marca impressa na oferta, ou null; não repita a marca no campo produto
- quantidade: número do tamanho da embalagem, ou null
- unidade: "g", "kg", "ml", "l" ou null
- preco: número com ponto decimal
- preco_por: "kg" se o selo disser "Kg"; senão "unidade"
- duvida: explique se algo estiver ilegível ou contraditório, senão null
Não invente dados. Se a imagem não tiver ofertas, responda [].`;

async function lerImagem(url: string) {
  // O Gemini baixa a imagem pelo link: a função não precisa carregá-la
  const extensao = new URL(url).pathname.split(".").pop()!.toLowerCase();
  const tipo = extensao === "png" || extensao === "webp"
    ? `image/${extensao}`
    : "image/jpeg";

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(130000), // desiste antes dos 150 s
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": Deno.env.get("GEMINI_API_KEY")!,
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              file_data: { mime_type: tipo, file_uri: url },
            },
            { text: PROMPT },
          ],
        }],
        generationConfig: { responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: "low" }, // responde mais rápido
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);

  const dados = await res.json();
  const texto = dados.candidates?.[0]?.content?.parts
    ?.map((p: any) => p.text ?? "").join("");
  if (!texto) throw new Error("Gemini não devolveu texto");

  const lista = JSON.parse(texto);
  if (!Array.isArray(lista)) throw new Error("A resposta não é uma lista");
  return lista;
}

Deno.serve(async (req) => {
  const segredo = Deno.env.get("CRON_SECRET");
  if (!segredo || req.headers.get("x-cron-secret") !== segredo) {
    return new Response("Não autorizado", { status: 401 });
  }
  try {
    // Uma imagem por execução, para não estourar tempo nem cota
    const { data: pub, error } = await db
      .from("publicacoes")
      .select("*")
      .is("lida_em", null)
      .order("id")
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!pub) return Response.json({ mensagem: "Nada na fila" });

    const itens = await lerImagem(pub.url_imagem);

    const ofertas = itens
      .filter((i: any) => i.produto && Number(i.preco) > 0)
      .map((i: any) => ({
        publicacao_id: pub.id,
        produto: i.produto,
        marca: i.marca ?? null,
        quantidade: Number(i.quantidade) > 0 ? Number(i.quantidade) : null,
        unidade: ["g", "kg", "ml", "l"].includes(i.unidade) ? i.unidade : null,
        preco: Number(i.preco),
        preco_por: i.preco_por === "kg" ? "kg" : "unidade",
        validade_inicio: pub.validade_inicio,
        validade_fim: pub.validade_fim,
        duvida: i.duvida ?? null,
      }));

    // Se uma execução anterior parou no meio, evita duplicar
    const limpar = await db.from("ofertas").delete()
      .eq("publicacao_id", pub.id).eq("aprovada", false);
    if (limpar.error) throw new Error(limpar.error.message);

    if (ofertas.length > 0) {
      const salvar = await db.from("ofertas").insert(ofertas);
      if (salvar.error) throw new Error(salvar.error.message);
    }

    const marcar = await db.from("publicacoes")
      .update({ lida_em: new Date().toISOString() }).eq("id", pub.id);
    if (marcar.error) throw new Error(marcar.error.message);

    return Response.json({
      publicacao: pub.id,
      lidas: itens.length,
      salvas: ofertas.length,
    });
  } catch (e) {
    return Response.json({ erro: (e as Error).message }, { status: 500 });
  }
});
