const fs = require("fs");
const path = require("path");

const publicUrlInput = (process.env.WORD_ADDIN_PUBLIC_URL || "").trim();
let parsedPublicUrl;
try {
  parsedPublicUrl = new URL(publicUrlInput);
} catch {
  throw new Error(
    "WORD_ADDIN_PUBLIC_URL must be the deployed HTTPS origin for the Word add-in"
  );
}
if (
  parsedPublicUrl.protocol !== "https:" ||
  parsedPublicUrl.username ||
  parsedPublicUrl.password ||
  parsedPublicUrl.search ||
  parsedPublicUrl.hash ||
  parsedPublicUrl.pathname !== "/"
) {
  throw new Error(
    "WORD_ADDIN_PUBLIC_URL must be an HTTPS origin without credentials, a path, query, or fragment"
  );
}
const publicUrl = parsedPublicUrl.origin;

const sourcePath = path.resolve(__dirname, "../manifest.xml");
const distPath = path.resolve(__dirname, "../dist");
const outputPath = path.join(distPath, "manifest.xml");
// The deployment's own name for the add-in (REACT_APP_BRAND_NAME, as in the
// bundle) replaces "Mike" in the names and labels Word shows. Ids and the
// provider name stay as they are, so Word still treats it as the same add-in.
const brandName = (process.env.REACT_APP_BRAND_NAME || "")
  .replace(/[<>&"'`\\]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, 40)
  .trim();
// The publisher Word shows for the add-in: REACT_APP_BRAND_PUBLISHER, else
// the brand name, else MikeOSS as in the source manifest.
const publisher = (process.env.REACT_APP_BRAND_PUBLISHER || brandName)
  .replace(/[<>&"'`\\]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, 250);
const manifest = fs
  .readFileSync(sourcePath, "utf8")
  .replaceAll("https://localhost:3200", publicUrl)
  .replace(/DefaultValue="([^"]*)"/g, (attribute, value) =>
    brandName
      ? `DefaultValue="${value.replace(/\bMike\b/g, brandName)}"`
      : attribute
  )
  .replace(/<ProviderName>[^<]*<\/ProviderName>/, (element) =>
    publisher ? `<ProviderName>${publisher}</ProviderName>` : element
  );

if (manifest.includes("https://localhost:3200")) {
  throw new Error("Production manifest still contains localhost URLs");
}

fs.writeFileSync(outputPath, manifest);

const assetOutputPath = path.join(distPath, "assets");
fs.mkdirSync(assetOutputPath, { recursive: true });
for (const filename of ["icon-16.png", "icon-32.png", "icon-80.png"]) {
  fs.copyFileSync(
    path.resolve(__dirname, "../assets", filename),
    path.join(assetOutputPath, filename)
  );
}

console.log(`Wrote production manifest and ribbon icons for ${publicUrl}`);
