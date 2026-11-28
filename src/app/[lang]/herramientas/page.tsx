import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { pageMeta } from "@/lib/seo";
import Link from "@/components/Link";
import { Icon } from "@/components/Icons";
import { PageHeader } from "@/components/PageHeader";
import { tools } from "@/lib/tools";

export async function generateMetadata({ params }: PageProps<"/[lang]/herramientas">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).pages.tools;
  return pageMeta({ lang, path: "/herramientas", title: t.metaTitle, description: t.metaDesc });
}

export default async function ToolsPage() {
  const m = await getT();
  const t = m.pages.tools;
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} />
      <ul className="keyboard mt-12" data-size="lg">
        {tools(m).map((tool, i) => (
          <li key={tool.href}>
            <Link href={tool.href} className="keytag group h-full">
              <span className="keytag-no" aria-hidden="true">{i + 1}</span>
              <span className="keytag-art !aspect-[16/9]">
                <span className="grid size-20 place-items-center rounded-full border border-brass text-brass transition-colors group-hover:bg-brass group-hover:text-ox-deep">
                  <Icon name={tool.icon} size={38} />
                </span>
              </span>
              <span className="keytag-body items-center !gap-2 !pb-5 text-center">
                <span className="font-display text-[1.5rem] font-bold leading-tight tracking-[0.08em] text-brass">
                  {tool.label.toUpperCase()}
                </span>
                <span className="text-sm text-ivory-dim">{tool.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
