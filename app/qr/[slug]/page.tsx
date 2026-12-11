import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { one } from "@/lib/db";
import QrPrint from "./QrPrint";
import { isDeletedChef } from "@/lib/chef-live";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Print your QR · Tip a Chef",
  robots: { index: false, follow: false },
};

export default async function QrPage({ params }: { params: { slug: string } }) {
  const slug = String(params.slug ?? "").toLowerCase();
  if (!/^[a-z0-9-]{1,50}$/.test(slug)) notFound();

  const chef = await one<{ slug: string; name: string | null; role: string | null }>(
    "select slug, name, role from chefs where slug = $1", [slug]);
  if (!chef || isDeletedChef(chef)) notFound();

  return <QrPrint slug={chef.slug} name={chef.name ?? chef.slug} />;
}
