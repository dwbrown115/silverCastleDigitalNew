import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";
import { build } from "vite";
import { getIndexablePaths, getPageSeo, normalizePath, renderSeoHead, SITE_ORIGIN } from "../src/seo.js";
import { collectListings } from "../server/stripe/catalog.mjs";

const projectDirectory = new URL("../src/Data/projects/", import.meta.url);
const projects = readdirSync(projectDirectory).filter((file) => file.endsWith(".json")).map((file) => JSON.parse(readFileSync(new URL(file, projectDirectory), "utf8")));
const projectIndex = Object.fromEntries(projects.map((project) => [project.slug, project]));
const dist = new URL("../dist/", import.meta.url);

test("canonical URLs ignore tracking parameters, anchors, and static-file aliases", () => {
  for (const suffix of ["", "/", ".html", "/index.html", "?utm_source=test#projects"]) {
    assert.equal(getPageSeo(`/recall-harbor-info${suffix}`, projectIndex).canonical, `${SITE_ORIGIN}/recall-harbor-info`);
  }
  assert.equal(normalizePath("/index.html"), "/");
});

test("unknown projects and child pages cannot become indexable homepage duplicates", () => {
  for (const route of ["/missing", "/kernel-info/missing", "/kernel-info/research-history/extra"]) {
    const metadata = getPageSeo(route, projectIndex);
    assert.equal(metadata.robots, "noindex, follow");
    assert.equal(metadata.canonical, null);
    assert.equal(metadata.structuredData, null);
  }
});

test("unknown routes at every depth render the existing error page and remain noindex", async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const serverDirectory = mkdtempSync(path.join(root, "node_modules/.seo-test-"));
  try {
    await build({ root, build: { ssr: "src/entry-server.jsx", outDir: serverDirectory }, logLevel: "silent" });
    const { renderPage } = await import(pathToFileURL(path.join(serverDirectory, "entry-server.js")));
    for (const route of ["/missing", "/kernel-info/missing", "/kernel-info/research-history/extra", "/missing/a/b/c/"]) {
      const { html, head } = renderPage(route);
      assert.equal((html.match(/<main\b/g) || []).length, 1, route);
      assert.equal((html.match(/<h1\b/g) || []).length, 1, route);
      assert.ok(html.includes("project-not-found"), route);
      assert.ok(html.includes('href="/#projects"'), route);
      assert.ok(head.includes('content="noindex, follow"'), route);
      assert.ok(!head.includes('rel="canonical"'), route);
    }
  } finally {
    rmSync(serverDirectory, { recursive: true, force: true });
  }
});

test("a project snippet override does not replace a deeper dive's own description", () => {
  const metadata = getPageSeo("/kernel-info/research-history", projectIndex);
  assert.equal(metadata.description, projectIndex["kernel-info"].pages[0].intro);
  assert.notEqual(metadata.description, projectIndex["kernel-info"].seoDescription);
});

test("metadata escapes content without allowing a JSON-LD script to close early", () => {
  const project = { slug: "escape-info", name: 'A "quoted" & <tag> project', intro: "</script><script>alert(1)</script>", pages: [] };
  const head = renderSeoHead(getPageSeo("/escape-info", { "escape-info": project }));
  assert.ok(head.includes("&lt;tag&gt;"));
  assert.equal((head.match(/<script\b/g) || []).length, 1);
  const json = head.match(/<script[^>]*>(.*?)<\/script>/s)[1];
  assert.ok(!json.includes("<"));
  assert.equal(JSON.parse(json)["@graph"].find((entry) => entry["@type"] === "CreativeWork").description, project.intro);
});

test("every generated page contains content, a unique title, and its own canonical metadata", () => {
  const titles = new Set();
  for (const route of getIndexablePaths(projectIndex)) {
    const html = readFileSync(new URL(`${route.slice(1)}${route === "/" ? "" : "/"}index.html`, dist), "utf8");
    const title = html.match(/<title[^>]*>(.*?)<\/title>/s)[1];
    assert.ok(!titles.has(title), `Duplicate title for ${route}`);
    titles.add(title);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, route);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1, route);
    assert.ok(html.includes(`href="${SITE_ORIGIN}${route}"`), route);
    assert.equal((html.match(/name="description"/g) || []).length, 1, route);
    assert.ok(html.includes('property="og:image"'), route);
    assert.ok(html.includes('name="twitter:card"'), route);
    JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
    for (const image of html.matchAll(/<img[^>]+src="(\/[^"?#]+)"/g)) {
      assert.ok(existsSync(new URL(image[1].slice(1), dist)), `${route}: missing ${image[1]}`);
    }
    if (route !== "/") assert.ok(existsSync(new URL(`${route.slice(1)}.html`, dist)), route);
  }
});

test("the sitemap lists only real pages, robots advertises it, and 404 pages stay out of search", () => {
  const sitemap = readFileSync(new URL("sitemap.xml", dist), "utf8");
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(urls, getIndexablePaths(projectIndex).map((route) => `${SITE_ORIGIN}${route}`));
  assert.ok(readFileSync(new URL("robots.txt", dist), "utf8").includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`));
  const error = readFileSync(new URL("404.html", dist), "utf8");
  assert.ok(error.includes('content="noindex, follow"'));
  assert.ok(!error.includes('rel="canonical"'));
});

test("SEO generation leaves the standalone privacy policy body unchanged", () => {
  const source = readFileSync(new URL("../public/privacy/kitten-jump/index.html", import.meta.url), "utf8");
  const generated = readFileSync(new URL("privacy/kitten-jump/index.html", dist), "utf8");
  assert.equal(generated.slice(generated.indexOf("<body>")), source.slice(source.indexOf("<body>")));
  assert.ok(!existsSync(path.join(new URL("../", import.meta.url).pathname, "dist-ssr")));
});

test("recommended hosting rules preserve page files and serve the generated error page for missing files", () => {
  const rules = JSON.parse(readFileSync(new URL("../hosting/amplify-redirects.json", import.meta.url), "utf8"));
  const domainRedirect = rules.find((rule) => rule.source === "https://silvercastledigital.com");
  assert.equal(domainRedirect.target, SITE_ORIGIN);
  assert.equal(domainRedirect.status, "301");
  assert.ok(!rules.some((rule) => rule.status === "200"));
  assert.deepEqual(rules.at(-1), { source: "/<*>", target: "/404.html", status: "404", condition: null });
  const error = readFileSync(new URL(rules.at(-1).target.slice(1), dist), "utf8");
  assert.ok(error.includes("project-not-found"));
  assert.ok(error.includes('content="noindex, follow"'));
  assert.ok(!error.includes('rel="canonical"'));
});

test("the public Stripe manifest matches project references and excludes synthetic preview data", () => {
  const manifest = JSON.parse(readFileSync(new URL("stripe-listings.json", dist), "utf8"));
  assert.deepEqual(manifest, collectListings(Object.values(projectIndex)));
  assert.ok(!JSON.stringify(manifest).includes("test_silverCastleDemo"));
  const sitemap = readFileSync(new URL("sitemap.xml", dist), "utf8");
  assert.ok(!sitemap.includes("/__stripe-preview"));
  assert.ok(!sitemap.includes("/__commerce-preview"));
  for (const file of readdirSync(new URL("assets/", dist)).filter((name) => name.endsWith(".js"))) {
    const source = readFileSync(new URL(`assets/${file}`, dist), "utf8");
    assert.ok(!source.includes("test_silverCastleDemo"), file);
    assert.ok(!source.includes("__commerce-preview"), file);
    assert.ok(!source.includes("castleaf.example.test"), file);
    assert.ok(!source.includes("Synthetic shared-catalog test"), file);
    assert.ok(!source.includes("STRIPE_SECRET_ARN"), file);
    assert.ok(!source.includes("api.stripe.com/v1"), file);
  }
});

test("the new portfolio cards and their static pages expose the same public destinations", () => {
  const home = readFileSync(new URL("index.html", dist), "utf8");
  const cards = home.match(/<article class="project-card [\s\S]*?<\/article>/g);
  const destinations = {
    "castleaf-info": ["https://castleaf.app/", "https://shop.silvercastledigital.com/products/castleaf"],
    "castlerely-info": [],
    "aetherforge-info": ["https://aetherforge-engine.com/"],
  };
  for (const [slug, links] of Object.entries(destinations)) {
    const matches = cards.filter((card) => card.includes(`href="/${slug}"`));
    assert.equal(matches.length, 1, slug);
    assert.ok(matches[0].includes(`<h3>${projectIndex[slug].name}</h3>`));
    const detail = readFileSync(new URL(`${slug}/index.html`, dist), "utf8");
    for (const markup of [matches[0], detail.match(/<main[\s\S]*?<\/main>/)[0]]) {
      if (slug === "aetherforge-info") {
        assert.ok(markup.includes(`<small class="project-disclaimer">${projectIndex[slug].disclaimer}</small>`));
      }
      assert.deepEqual([...markup.matchAll(/href="(https:\/\/[^"]+)"/g)].map((match) => match[1]), links);
    }
  }
});

test("the portfolio uses the Silvercastle name and links directly to the shop in its header", () => {
  for (const route of getIndexablePaths(projectIndex)) {
    const html = readFileSync(new URL(`${route.slice(1)}${route === "/" ? "" : "/"}index.html`, dist), "utf8");
    assert.doesNotMatch(html, /Silver Castle Digital|SilverCastle Digital/, route);
    assert.match(html, /<title[^>]*>[^<]*Silvercastle Digital/, route);
    if (route === "/privacy/kitten-jump") continue; // Standalone policy with its own return link.
    const header = html.match(/<header\b[\s\S]*?<\/header>/)[0];
    assert.match(header, /href="https:\/\/shop\.silvercastledigital\.com\/"[^>]*>[\s\S]*?Shop<\/a>/, route);
  }
});
