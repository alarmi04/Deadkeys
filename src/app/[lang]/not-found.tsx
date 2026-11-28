import Link from "@/components/Link";
import { PageHeader } from "@/components/PageHeader";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const c = (await getT()).common;
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-12 text-center sm:px-8">
      <PageHeader title={c.notFound.title} intro={c.notFound.text} centered />
      <Link href="/" className="mt-8 inline-flex min-h-11 items-center text-brass underline">
        {c.notFound.back}
      </Link>
    </main>
  );
}
