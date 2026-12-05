#!/usr/bin/env node
/**
 * Builds the offline map pack of a congregation:
 *   src/assets/offline/<congregation>/basemap.pmtiles   vector basemap clipped to the territory
 *   src/assets/offline/<congregation>/offline-pack.json manifest (version, sizes, sha-256) used by the app
 *
 * Usage:
 *   node scripts/build-offline-pack.js <congregation> [--maxzoom=17] [--padding=0.01] [--build=YYYYMMDD]
 *
 * <congregation> is the suffix of src/app/core/config/maps.<congregation>.ts
 * (wheelwright, hughes, maria-teresa, arias, test-congregation).
 *
 * Needs the `pmtiles` CLI (https://github.com/protomaps/go-pmtiles). Point PMTILES_BIN to it
 * when it is not on PATH. Map data © OpenStreetMap contributors (ODbL), served by Protomaps builds.
 */
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PROTOMAPS_BUILDS = 'https://build.protomaps.com';
const DAYS_TO_LOOK_BACK = 14;
const BASEMAP_ASSETS = 'https://protomaps.github.io/basemaps-assets';
/** Fonts the Protomaps style uses; range 0-255 covers every Spanish character (ñ, tildes, ¿¡). */
const FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];
const GLYPH_RANGES = ['0-255'];
const SPRITES = ['light', 'dark'];

function parseArgs(argv) {
  const [congregation, ...flags] = argv;
  const options = { maxzoom: 17, padding: 0.01, build: undefined };
  for (const flag of flags) {
    const [key, value] = flag.replace(/^--/, '').split('=');
    if (key === 'maxzoom' || key === 'padding') options[key] = Number(value);
    else if (key === 'build') options.build = value;
    else throw new Error(`Unknown option --${key}`);
  }
  if (!congregation) throw new Error('Usage: build-offline-pack.js <congregation> [options]');
  return { congregation, ...options };
}

/** KML folders a congregation uses, read from its maps.<congregation>.ts (kmlUrl: 'assets/maps/<folder>/...'). */
function findKmlFolders(congregation) {
  const configPath = path.join(ROOT, 'src/app/core/config', `maps.${congregation}.ts`);
  if (!fs.existsSync(configPath)) throw new Error(`No map config at ${configPath}`);
  const source = fs.readFileSync(configPath, 'utf8');
  const folders = new Set([...source.matchAll(/assets\/maps\/([^/'"]+)\//g)].map((m) => m[1]));
  if (folders.size === 0) {
    throw new Error(
      `${congregation} has no kmlUrl entries yet (iframe-only). Export its KMLs from Google My Maps first.`,
    );
  }
  return [...folders];
}

/** Key the app uses for this congregation (environment.<congregation>.ts -> congregationKey). */
function findCongregationKey(congregation) {
  const envPath = path.join(ROOT, 'src/environments', `environment.${congregation}.ts`);
  if (!fs.existsSync(envPath)) throw new Error(`No environment at ${envPath}`);
  const match = /congregationKey:\s*'([^']+)'/.exec(fs.readFileSync(envPath, 'utf8'));
  if (!match) throw new Error(`No congregationKey in ${envPath}`);
  return match[1];
}

function listKmlFiles(folders) {
  return folders.flatMap((folder) => {
    const dir = path.join(ROOT, 'src/assets/maps', folder);
    return fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.kml'))
      .map((name) => path.join(dir, name));
  });
}

function emptyBounds() {
  return { minLon: Infinity, minLat: Infinity, maxLon: -Infinity, maxLat: -Infinity, points: 0 };
}

function extendBounds(bounds, lon, lat) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
  bounds.minLon = Math.min(bounds.minLon, lon);
  bounds.maxLon = Math.max(bounds.maxLon, lon);
  bounds.minLat = Math.min(bounds.minLat, lat);
  bounds.maxLat = Math.max(bounds.maxLat, lat);
  bounds.points += 1;
}

function computeBounds(kmlFiles) {
  const bounds = emptyBounds();
  for (const file of kmlFiles) {
    const xml = fs.readFileSync(file, 'utf8');
    for (const block of xml.matchAll(/<coordinates>([\s\S]*?)<\/coordinates>/g)) {
      for (const triple of block[1].trim().split(/\s+/)) {
        const [lon, lat] = triple.split(',').map(Number);
        extendBounds(bounds, lon, lat);
      }
    }
  }
  if (bounds.points === 0) throw new Error('No coordinates found in the KML files');
  return bounds;
}

function formatBbox(bounds, padding) {
  return [
    bounds.minLon - padding,
    bounds.minLat - padding,
    bounds.maxLon + padding,
    bounds.maxLat + padding,
  ].map((value) => value.toFixed(5));
}

async function buildExists(date) {
  const response = await fetch(`${PROTOMAPS_BUILDS}/${date}.pmtiles`, { method: 'HEAD' });
  return response.ok;
}

function formatDate(date) {
  return date.toISOString().slice(0, 10).replaceAll('-', '');
}

/** Protomaps only keeps the most recent daily builds, so walk back from today. */
async function findLatestBuild(requested) {
  if (requested) return requested;
  const day = new Date();
  for (let i = 0; i < DAYS_TO_LOOK_BACK; i += 1) {
    const candidate = formatDate(day);
    if (await buildExists(candidate)) return candidate;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  throw new Error(`No Protomaps build found in the last ${DAYS_TO_LOOK_BACK} days`);
}

async function download(url, target) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  return target;
}

/**
 * Street-name fonts and map icons, stored next to the basemap so labels and icons work offline.
 * Protomaps only publishes @2x sprites; they are saved under the plain name too (the sprite JSON
 * carries its own pixel ratio, so icons keep their size on any screen).
 */
async function downloadMapAssets(outDir) {
  const files = [];
  for (const font of FONTS) {
    for (const range of GLYPH_RANGES) {
      const url = `${BASEMAP_ASSETS}/fonts/${encodeURIComponent(font)}/${range}.pbf`;
      files.push(await download(url, path.join(outDir, 'glyphs', font, `${range}.pbf`)));
    }
  }
  for (const sprite of SPRITES) {
    for (const ext of ['json', 'png']) {
      const url = `${BASEMAP_ASSETS}/sprites/v4/${sprite}@2x.${ext}`;
      files.push(await download(url, path.join(outDir, 'sprites', `${sprite}.${ext}`)));
      files.push(await download(url, path.join(outDir, 'sprites', `${sprite}@2x.${ext}`)));
    }
  }
  return files;
}

function sha256(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function describeFile(file, publicPath) {
  return { path: publicPath, size: fs.statSync(file).size, sha256: sha256(file) };
}

function writeManifest({ outDir, build, bbox, maxzoom, kmlFiles, assetFiles }) {
  const publicPath = (file) => path.relative(path.join(ROOT, 'src'), file).split(path.sep).join('/');
  const files = [
    describeFile(path.join(outDir, 'basemap.pmtiles'), publicPath(path.join(outDir, 'basemap.pmtiles'))),
    ...assetFiles.map((file) => describeFile(file, publicPath(file))),
    ...kmlFiles.map((file) => describeFile(file, publicPath(file))),
  ];
  // The version only changes when a file's content changes, so users re-download only real updates.
  const version = createHash('sha256').update(files.map((f) => f.sha256).join('')).digest('hex').slice(0, 12);
  const manifest = {
    version,
    generatedAt: new Date().toISOString(),
    basemap: { source: 'Protomaps/OpenStreetMap', build, bbox: bbox.map(Number), maxzoom },
    attribution: 'Map data © OpenStreetMap contributors (ODbL). Fonts: Noto Sans (OFL). Icons: Protomaps.',
    files,
  };
  fs.writeFileSync(path.join(outDir, 'offline-pack.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

async function main() {
  const { congregation, maxzoom, padding, build: requestedBuild } = parseArgs(process.argv.slice(2));
  const kmlFiles = listKmlFiles(findKmlFolders(congregation));
  const bbox = formatBbox(computeBounds(kmlFiles), padding);
  const build = await findLatestBuild(requestedBuild);

  const key = findCongregationKey(congregation);
  const outDir = path.join(ROOT, 'src/assets/offline', key);
  fs.mkdirSync(outDir, { recursive: true });
  const output = path.join(outDir, 'basemap.pmtiles');
  fs.rmSync(output, { force: true }); // pmtiles refuses to overwrite an existing file

  console.log(`${congregation}: ${kmlFiles.length} KML files, bbox ${bbox.join(',')}, build ${build}`);
  execFileSync(
    process.env.PMTILES_BIN || 'pmtiles',
    ['extract', `${PROTOMAPS_BUILDS}/${build}.pmtiles`, output, `--bbox=${bbox.join(',')}`, `--maxzoom=${maxzoom}`],
    { stdio: 'inherit' },
  );

  const assetFiles = await downloadMapAssets(outDir);
  const manifest = writeManifest({ outDir, build, bbox, maxzoom, kmlFiles, assetFiles });
  const totalKb = Math.round(manifest.files.reduce((sum, f) => sum + f.size, 0) / 1024);
  console.log(`Pack ${manifest.version}: ${manifest.files.length} files, ${totalKb} KB -> ${path.relative(ROOT, outDir)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
