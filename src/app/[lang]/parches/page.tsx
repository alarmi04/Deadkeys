import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { pageMeta } from "@/lib/seo";
import { PageHeader } from "@/components/PageHeader";
import { PatchView } from "@/components/PatchView";
import { Unavailable } from "@/components/Unavailable";
import { getHeroNamesEs, getHeroes, getPatch, getPatchIndex, safe } from "@/lib/api";

export async function generateMetadata({ params }: PageProps<"/[lang]/parches">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).patches;
  return pageMeta({ lang, path: "/parches", title: t.metaTitle, description: t.metaDesc });
}

/** El parche más reciente. Los anteriores viven en /parches/[id]. */
export default async function PatchesPage() {
  const m = await getT();
  const t = m.patches;
  const [index, heroes, names] = await Promise.all([
    safe(getPatchIndex()),
    safe(getHeroes()),
    m.lang === "es" ? safe(getHeroNamesEs()) : null,
  ]);
  const patch = index?.[0] ? await safe(getPatch(index[0].id)) : null;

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
