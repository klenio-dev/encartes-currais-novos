import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

type Imagem = {
  url_imagem: string;
  validade_inicio: string | null;
  validade_fim: string | null;
};

// Converte "2027-01-01T02:59:00+00:00" para a data daqui (2026-12-31)
const dataLocal = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" })
    .format(new Date(iso));

async function baixar(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Erro ${res.status} em ${url}`);
  return res;
}

async function nossoAtacarejo(): Promise<Imagem[]> {
  const url =
    "https://cdn.nossoatacarejo.com.br/official-website/flyers/data-backup/flyers_store_8.json";
  const dados = await (await baixar(url)).json();

  return dados.flyers
    .filter((f: any) => f.status === "active")
    .flatMap((f: any) =>
      f.images.map((i: any) => ({
        url_imagem: i.image_url,
        validade_inicio: dataLocal(f.start_date),
        validade_fim: dataLocal(f.end_date),
      }))
    );
}

async function vicunha(): Promise<Imagem[]> {
  const url = "https://atacadaovicunha.com.br/encarte-do-mes/";
  const html = await (await baixar(url)).text();
  const links = html.match(
    /https:\/\/[^"'\s]+ENCARTE[^"'\s]+\.(?:jpe?g|png|webp)/gi,
  ) ?? [];

  return [...new Set(links)].map((l) => ({
    url_imagem: l,
    validade_inicio: null, // preencher na aprovação
    validade_fim: null,
  }));
}

const fontes = [
  { mercado: "Nosso Atacarejo - Currais Novos", coletar: nossoAtacarejo },
  { mercado: "Atacadão Vicunha", coletar: vicunha },
];

Deno.serve(async () => {
  const resultado: Record<string, string> = {};

  for (const { mercado, coletar } of fontes) {
    try {
      const { data, error } = await db
        .from("mercados").select("id").eq("nome", mercado).single();
      if (error) throw new Error(error.message);

      const imagens = await coletar();
      if (imagens.length === 0) throw new Error("Nenhuma imagem encontrada");

      // Imagens já salvas são ignoradas
      const { data: novas, error: erro } = await db
        .from("publicacoes")
        .upsert(
          imagens.map((i) => ({ ...i, mercado_id: data.id })),
          { onConflict: "url_imagem", ignoreDuplicates: true },
        )
        .select("id");
      if (erro) throw new Error(erro.message);

      resultado[mercado] = `${imagens.length} encontradas, ${novas.length} novas`;
    } catch (e) {
      // Uma fonte com problema não impede a outra
      resultado[mercado] = `FALHOU: ${(e as Error).message}`;
    }
  }

  const falhou = Object.values(resultado).some((r) => r.startsWith("FALHOU"));
  return Response.json(resultado, { status: falhou ? 500 : 200 });
});
