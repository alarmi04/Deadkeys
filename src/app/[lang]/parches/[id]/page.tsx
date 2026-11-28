import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { pageMeta } from "@/lib/seo";
import { PageHeader } from "@/components/PageHeader";
import { PatchView, patchDates } from "@/components/PatchView";
import { Unavailable } from "@/components/Unavailable";
import { getHeroNamesEs, getHeroes, getPatch, getPatchIndex, safe } from "@/lib/api";

/** `2026-11-26` o `2026-11-26-2`. Cualquier otra cosa es 404 sin consultar la caché (que no se llene de claves basura). */
const ID = /^\d{4}-\d{2}-\d{2}(-\d{1,2})?$/;

/** Se prerenderizan los parches conocidos al compilar; los nuevos se generan en la primera visita. */
export async function generateStaticParams() {
  const index = await safe(getPatchIndex());
  return (index ?? []).map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/parches/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang) || !ID.test(id)) return {};
  const t = getMessages(lang).patches;
  const summary = (await safe(getPatchIndex()))?.find((p) => p.id === id);
  if (!summary) return {};
  const date = patchDates(lang).long(summary.date);
  const heroes = Object.values(summary.tally).reduce((a, b) => a + b, 0);
  return pageMeta({
    lang,
    path: `/parches/${id}`,
    title: t.patchMetaTitle(date),
    description: t.patchMetaDesc(date, heroes),
  });
}

export default async function PatchPage({ params }: PageProps<"/[lang]/parches/[id]">) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const m = await getT();
  const t = m.patches;
  const [index, patch, heroes, names] = await Promise.all([
    safe(getPatchIndex()),
    safe(getPatch(id)),
    safe(getHeroes()),
    m.lang === "es" ? safe(getHeroNamesEs()) : null,
  ]);
  // Con el índice cargado y sin este id, el parche no existe; si la fuente falla, se avisa sin dar 404.
  if (index && !patch) notFound();

  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-12 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} />
      {index && patch ? (
        <PatchView index={index} patch={patch} heroes={heroes ?? []} names={names ?? {}} t={t} lang={m.lang} />
      ) : (
        <div className="mt-8">
          <Unavailable what={t.what} />
        </div>
      )}
    </main>
  );
}
