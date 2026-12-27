import Link from "next/link";
import Terminal from "@/components/Terminal";
import { getCatalog } from "./actions";
import { isAdmin } from "./admin";
import { listFolders } from "./fs";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [items, folders, admin] = await Promise.all([getCatalog(), listFolders(), isAdmin()]);
  return (
    <>
      <h1 className="sr-only">Blog terminal</h1>
      {/* Tautan biasa supaya artikel bisa ditemukan mesin pencari dan pembaca layar. */}
      <nav aria-label="Daftar artikel" className="sr-only">
        {items.filter((i) => i.kind === "post" && !i.draft).map((i) => <Link key={i.slug} href={`/p/${i.slug}`} tabIndex={-1} prefetch={false}>{i.title}</Link>)}
      </nav>
      <Terminal initial={{ items, folders, admin }} />
    </>
  );
}
