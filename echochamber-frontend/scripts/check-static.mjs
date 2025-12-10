import * as fs from "fs";
import * as path from "path";

const errors = [];

function checkDirectory(dir, relativePath = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.join(relativePath, entry.name);

    if (entry.isDirectory()) {
      // Check for dynamic routes
      if (entry.name.includes("[") && entry.name.includes("]")) {
        const generateStaticParamsPath = path.join(
          fullPath,
          "generateStaticParams.ts"
        );
        const generateStaticParamsPath2 = path.join(
          fullPath,
          "generateStaticParams.tsx"
        );
        if (
          !fs.existsSync(generateStaticParamsPath) &&
          !fs.existsSync(generateStaticParamsPath2)
        ) {
          errors.push(
            `Dynamic route ${relPath} missing generateStaticParams.ts(x)`
          );
        }
      }

      // Skip node_modules and .next
      if (
        entry.name !== "node_modules" &&
        entry.name !== ".next" &&
        entry.name !== "out"
      ) {
        checkDirectory(fullPath, relPath);
      }
    } else if (entry.isFile()) {
      // Check for server-only imports
      if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        const content = fs.readFileSync(fullPath, "utf-8");
        const filePath = relPath;

        // Check for forbidden imports
        const forbiddenPatterns = [
          { pattern: /getServerSideProps/, name: "getServerSideProps" },
          { pattern: /getStaticProps/, name: "getStaticProps" },
          { pattern: /server-only/, name: "server-only" },
          { pattern: /next\/headers/, name: "next/headers" },
          { pattern: /cookies\(\)/, name: "cookies()" },
          { pattern: /dynamic\s*=\s*['"]force-dynamic['"]/, name: "dynamic='force-dynamic'" },
        ];

        // Check for API routes
        if (filePath.includes("/api/") || filePath.includes("\\api\\")) {
          errors.push(`API route found: ${filePath} (not allowed in static export)`);
        }

        // Check for route handlers
        if (filePath.includes("/route.") || filePath.includes("\\route.")) {
          errors.push(`Route handler found: ${filePath} (not allowed in static export)`);
        }

        for (const { pattern, name } of forbiddenPatterns) {
          if (pattern.test(content)) {
            errors.push(`${filePath}: Found forbidden ${name}`);
          }
        }
      }
    }
  }
}

console.log("Checking for static export violations...\n");

const appDir = path.resolve("./app");
const pagesDir = path.resolve("./pages");

if (fs.existsSync(appDir)) {
  checkDirectory(appDir, "app");
}

if (fs.existsSync(pagesDir)) {
  checkDirectory(pagesDir, "pages");
}

if (errors.length > 0) {
  console.error("❌ Static export check failed:\n");
  errors.forEach((error) => console.error(`  - ${error}`));
  process.exit(1);
} else {
  console.log("✅ Static export check passed!");
  process.exit(0);
}

