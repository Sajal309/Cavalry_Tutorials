#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var client = require('./lib/langchainAgentClient');

function parseArgs(argv) {
  var args = {
    catalog: path.join('tutorials', 'scenery', 'index.json'),
    outDir: path.join('tutorials', 'generated'),
    limit: 0,
    timeoutMs: 60000,
    onlyDownloaded: true,
    requireVideo: true,
    assistantId: null,
    endpoint: null,
    requestMode: null,
    envFile: '.env',
    help: false
  };

  for (var i = 2; i < argv.length; i += 1) {
    var token = argv[i];
    var value = argv[i + 1];

    if (token === '--help' || token === '-h') {
      args.help = true;
      continue;
    }
    if (token === '--catalog') {
      args.catalog = value;
      i += 1;
      continue;
    }
    if (token === '--out-dir') {
      args.outDir = value;
      i += 1;
      continue;
    }
    if (token === '--limit') {
      args.limit = Math.max(0, parseInt(value, 10) || 0);
      i += 1;
      continue;
    }
    if (token === '--timeout-ms') {
      args.timeoutMs = Math.max(1000, parseInt(value, 10) || args.timeoutMs);
      i += 1;
      continue;
    }
    if (token === '--only-downloaded') {
      args.onlyDownloaded = parseBoolean(value, args.onlyDownloaded);
      i += 1;
      continue;
    }
    if (token === '--require-video') {
      args.requireVideo = parseBoolean(value, args.requireVideo);
      i += 1;
      continue;
    }
    if (token === '--endpoint') {
      args.endpoint = value;
      i += 1;
      continue;
    }
    if (token === '--assistant-id') {
      args.assistantId = value;
      i += 1;
      continue;
    }
    if (token === '--request-mode') {
      args.requestMode = value;
      i += 1;
      continue;
    }
    if (token === '--env-file') {
      args.envFile = value || '.env';
      i += 1;
      continue;
    }
  }

  return args;
}

function parseBoolean(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  var normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return fallback;
}

function printHelp() {
  console.log('Generate tutorials via LangChain agent for a scenery catalog');
  console.log('');
  console.log('Usage:');
  console.log('  node tools/langchainGenerateFromCatalog.js --catalog tutorials/scenery/index.json --out-dir tutorials/generated');
  console.log('');
  console.log('Options:');
  console.log('  --catalog <path>            Default: tutorials/scenery/index.json');
  console.log('  --out-dir <path>            Default: tutorials/generated');
  console.log('  --limit <n>                 Process first N entries only (0 = all).');
  console.log('  --only-downloaded <bool>    Default: true');
  console.log('  --require-video <bool>      Default: true');
  console.log('  --timeout-ms <ms>           Default: 60000');
  console.log('  --assistant-id <id>         Override LANGGRAPH_ASSISTANT_ID for langgraph mode.');
  console.log('  --endpoint <url>            Override LANGCHAIN_AGENT_API_URL.');
  console.log('  --request-mode <mode>       auto (recommended), langserve, langgraph, or raw.');
  console.log('  --env-file <path>           Env file path. Default: .env');
  console.log('  --help, -h                  Show help.');
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function toSlug(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function chooseOutputPath(outDir, tutorialId, fallbackName) {
  var base = toSlug(tutorialId) || toSlug(fallbackName) || 'tutorial';
  var full = path.join(outDir, base + '.json');
  var n = 1;

  while (fs.existsSync(full)) {
    full = path.join(outDir, base + '_' + n + '.json');
    n += 1;
  }
  return full;
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getVideo(entry) {
  if (entry.bestVideoUrl) {
    return entry.bestVideoUrl;
  }
  if (Array.isArray(entry.videoUrls) && entry.videoUrls.length > 0) {
    return entry.videoUrls[0];
  }
  return null;
}

function selectEntries(catalog, args) {
  var entries = Array.isArray(catalog.entries) ? catalog.entries : [];
  var filtered = [];

  for (var i = 0; i < entries.length; i += 1) {
    var entry = entries[i];

    if (args.onlyDownloaded && entry.downloadStatus !== 'downloaded') {
      continue;
    }

    if (!entry.localPath) {
      continue;
    }

    if (args.requireVideo && !getVideo(entry)) {
      continue;
    }

    filtered.push(entry);
  }

  if (args.limit > 0) {
    return filtered.slice(0, args.limit);
  }

  return filtered;
}

async function main() {
  var args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }

  client.loadEnvFile(path.resolve(process.cwd(), args.envFile));

  var catalogPath = path.resolve(process.cwd(), args.catalog);
  if (!fs.existsSync(catalogPath)) {
    throw new Error('Catalog not found: ' + catalogPath);
  }

  var outDir = path.resolve(process.cwd(), args.outDir);
  ensureDir(outDir);

  var catalog = readJson(catalogPath);
  var selected = selectEntries(catalog, args);
  var manifest = [];

  process.stdout.write('[start] Generating tutorials from catalog...\n');
  process.stdout.write('[info] Catalog: ' + catalogPath + '\n');
  process.stdout.write('[info] Entries selected: ' + selected.length + '\n');

  for (var i = 0; i < selected.length; i += 1) {
    var entry = selected[i];
    var cvPath = path.resolve(process.cwd(), entry.localPath);
    var videoUrl = getVideo(entry);

    process.stdout.write('\n[item] ' + (i + 1) + '/' + selected.length + ' ' + (entry.cvUrl || cvPath) + '\n');

    if (!fs.existsSync(cvPath)) {
      process.stdout.write('[warn] Missing local file: ' + cvPath + '\n');
      manifest.push({
        cvUrl: entry.cvUrl,
        localPath: entry.localPath,
        videoUrl: videoUrl,
        status: 'skipped',
        reason: 'missing_local_file'
      });
      continue;
    }

    try {
      var cvBuffer = fs.readFileSync(cvPath);
      var cvText = '';
      try {
        cvText = fs.readFileSync(cvPath, 'utf8');
      } catch (errorReadText) {
        cvText = '';
      }
      var result = await client.generateTutorialViaAgent({
        endpoint: args.endpoint,
        requestMode: args.requestMode,
        timeoutMs: args.timeoutMs,
        assistantId: args.assistantId,
        cvFileName: path.basename(cvPath),
        cvFileText: cvText,
        cvFileBase64: cvBuffer.toString('base64'),
        videoUrl: videoUrl || '',
        requireVideo: args.requireVideo
      });

      var outputPath = chooseOutputPath(outDir, result.tutorial.id, path.basename(cvPath, path.extname(cvPath)));
      fs.writeFileSync(outputPath, JSON.stringify(result.tutorial, null, 2), 'utf8');
      process.stdout.write('[done] Saved: ' + path.relative(process.cwd(), outputPath) + '\n');
      if (result.usedTextFallback) {
        process.stdout.write('[warn] Non-schema output converted to tutorial JSON via text fallback.\n');
      }

      manifest.push({
        cvUrl: entry.cvUrl,
        localPath: entry.localPath,
        videoUrl: videoUrl,
        tutorialId: result.tutorial.id,
        tutorialPath: path.relative(process.cwd(), outputPath),
        status: 'generated'
      });
    } catch (error) {
      process.stdout.write('[warn] Failed: ' + error.message + '\n');
      manifest.push({
        cvUrl: entry.cvUrl,
        localPath: entry.localPath,
        videoUrl: videoUrl,
        status: 'failed',
        error: error.message
      });
    }
  }

  var manifestPath = path.join(outDir, 'index.json');
  fs.writeFileSync(manifestPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    sourceCatalog: path.relative(process.cwd(), catalogPath),
    totalSelected: selected.length,
    generated: manifest.filter(function (item) { return item.status === 'generated'; }).length,
    failed: manifest.filter(function (item) { return item.status === 'failed'; }).length,
    skipped: manifest.filter(function (item) { return item.status === 'skipped'; }).length,
    items: manifest
  }, null, 2), 'utf8');

  process.stdout.write('\n[done] Manifest: ' + path.relative(process.cwd(), manifestPath) + '\n');
}

main().catch(function (error) {
  console.error('\n[error] ' + error.message);
  process.exit(1);
});
