import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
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

  const supabase = await createClient();
  const { data: chef } = await supabase.from("chefs").select("slug, name, role").eq("slug", slug).maybeSingle();
  if (!chef || isDeletedChef(chef)) notFound();

  return <QrPrint slug={chef.slug} name={chef.name ?? chef.slug} />;
}
