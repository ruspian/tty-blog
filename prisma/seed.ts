import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const tags = (...n: string[]) => ({ connectOrCreate: n.map((name) => ({ where: { name }, create: { name } })) });
async function main() {
  await db.post.upsert({ where: { slug: "hello-tty.md" }, update: {}, create: {
    slug: "hello-tty.md", title: "Hello, TTY", tags: tags("meta", "nextjs"),
    content: "# Hello, TTY\n\nTanpa tombol. Hanya perintah.\n\n```ts\nconst shell = (cmd: string): string => `$ ${cmd}`;\n```\n\n| tombol | fungsi |\n|---|---|\n| Tab | melengkapi |\n" } });
  await db.project.upsert({ where: { slug: "tty-blog" }, update: {}, create: {
    slug: "tty-blog", name: "tty-blog", description: "Blog yang sedang kamu ketik ini.", tags: tags("nextjs") } });
}
main().finally(() => db.$disconnect());
