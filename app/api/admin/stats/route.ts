import { NextResponse } from "next/server";
import { many, one } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (!user || !user.email_confirmed_at || !adminEmail || user.email.toLowerCase() !== adminEmail) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const [tips, chefs] = await Promise.all([
      many(
        `select t.id, t.amount_cents, t.tipper_name, t.created_at, t.chef_id,
                case when c.id is null then null else json_build_object('name', c.name, 'slug', c.slug) end as chefs
           from tips t left join chefs c on c.id = t.chef_id
          order by t.created_at desc limit 200`),
      one<{ count: string }>("select count(*) from chefs"),
    ]);
    return NextResponse.json({ tips, chefCount: Number(chefs?.count ?? 0) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin stats query failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to load admin statistics" }, { status: 500 });
  }
}
