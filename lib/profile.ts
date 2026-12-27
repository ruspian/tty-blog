export const PROFILE = {
  user: "ruspian",
  host: "terminal",
  role: "Developer & penulis blog ini",
  stack: "Next.js · TypeScript · Tailwind · Prisma · PostgreSQL",
  github: "https://github.com/ruspian",
  bio: "Lebih betah di depan prompt daripada mengejar tombol. Di sini saya mencatat hal yang saya bangun, rusak, lalu perbaiki lagi.",
};
export const WHOAMI = `# ${PROFILE.user}

**${PROFILE.role}**

${PROFILE.bio}

- **Senjata:** ${PROFILE.stack}
- **GitHub:** [${PROFILE.github}](${PROFILE.github})

> Mau ngobrol? Ketik \`mail email-kamu\`.`;

export const SITE = { timeZone: "Asia/Makassar", url: process.env.SITE_URL ?? "http://localhost:3000" };
export const formatDate = (d: Date | string, dateStyle: "long" | "medium" = "long") => new Date(d).toLocaleDateString("id-ID", { dateStyle, timeZone: SITE.timeZone });
export const readingTime = (text: string) => Math.max(1, Math.ceil(text.split(/\s+/).length / 200));
