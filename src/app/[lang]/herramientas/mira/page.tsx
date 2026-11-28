import type { Metadata } from "next";
import { CrosshairEditor } from "@/components/CrosshairEditor";
import { PageHeader } from "@/components/PageHeader";
import { isLocale } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/herramientas/mira">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).crosshair;
  return pageMeta({ lang, path: "/herramientas/mira", title: t.metaTitle, description: t.metaDesc });
}

export default async function CrosshairPage() {
  const t = (await getT()).crosshair;
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} />
      <CrosshairEditor />
    </main>
  );
}
