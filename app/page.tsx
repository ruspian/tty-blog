import Terminal from "@/components/Terminal";
import { getCatalog } from "./actions";
export const dynamic = "force-dynamic";
export default async function Page() {
  return <Terminal initial={await getCatalog()} />;
}
