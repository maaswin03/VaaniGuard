// One place for the site's name, address and description, used by metadata, the sitemap and the manifest.
export const SITE = {
  name: "VaaniGuard Saathi",
  shortName: "VaaniGuard",
  // NEXT_PUBLIC_SITE_URL is the public address (default set in next.config.ts); previews and the sitemap use it.
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, ""),
  description:
    "A voice-first safety helmet for sewer and mine workers. Workers speak in Tamil, Hindi, Kannada or Telugu; the helmet answers from the safety procedure, warns when gas rises and raises SOS by itself, even with no network.",
  themeColor: "#050608",
  accent: "#f2b705",
};
