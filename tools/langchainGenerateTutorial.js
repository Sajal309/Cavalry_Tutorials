#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var client = require('./lib/langchainAgentClient');

function parseArgs(argv) {
  var args = {
    cvFile: null,
    videoUrl: null,
    assistantId: null,
    out: null,
    endpoint: null,
    requestMode: null,
    strictJson: false,
    rawResponseOut: null,
    timeoutMs: 60000,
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
    if (token === '--cv-file') {
      args.cvFile = value;
      i += 1;
      continue;
    }
    if (token === '--video-url') {
      args.videoUrl = value;
      i += 1;
      continue;
    }
    if (token === '--out') {
      args.out = value;
      i += 1;
      continue;
    }
    if (token === '--assistant-id') {
      args.assistantId = value;
      i += 1;
      continue;
    }
    if (token === '--endpoint') {
      args.endpoint = value;
      i += 1;
      continue;
    }
    if (token === '--request-mode') {
      args.requestMode = value;
      i += 1;
      continue;
    }
    if (token === '--strict-json') {
      args.strictJson = parseBoolean(value, false);
      i += 1;
      continue;
    }
    if (token === '--raw-response-out') {
      args.rawResponseOut = value;
      i += 1;
      continue;
    }
    if (token === '--timeout-ms') {
      args.timeoutMs = Math.max(1000, parseInt(value, 10) || args.timeoutMs);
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

function printHelp() {
  console.log('Generate tutorial JSON from LangChain agent API');
  console.log('');
  console.log('Usage:');
  console.log('  node tools/langchainGenerateTutorial.js --cv-file <path.cv> --video-url <url> [--out tutorials/generated/my.json]');
  console.log('');
  console.log('Options:');
  console.log('  --cv-file <path>          Required. Local .cv file path.');
  console.log('  --video-url <url>         Required. Tutorial/animation video URL.');
  console.log('  --out <path>              Optional output JSON path.');
  console.log('  --assistant-id <id>       Override LANGGRAPH_ASSISTANT_ID for langgraph mode.');
  console.log('  --endpoint <url>          Override LANGCHAIN_AGENT_API_URL.');
  console.log('  --request-mode <mode>     auto (recommended), langserve, langgraph, or raw.');
  console.log('  --strict-json <bool>      Disable text-to-tutorial fallback. Default: false');
  console.log('  --raw-response-out <path> Save raw API response JSON for debugging.');
  console.log('  --timeout-ms <ms>         Request timeout. Default: 60000');
  console.log('  --env-file <path>         Env file path. Default: .env');
  console.log('  --help, -h                Show help.');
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

function toSlug(filePath) {
  var base = path.basename(filePath, path.extname(filePath));
  return String(base)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'tutorial';
}

function ensureDir(filePath) {
  var dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function main() {
  var args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }

  if (!args.cvFile) {
    throw new Error('Missing --cv-file');
  }
  if (!args.videoUrl) {
    throw new Error('Missing --video-url');
  }

  client.loadEnvFile(path.resolve(process.cwd(), args.envFile));

  var cvPath = path.resolve(process.cwd(), args.cvFile);
  if (!fs.existsSync(cvPath)) {
    throw new Error('CV file not found: ' + cvPath);
  }

  var cvBuffer = fs.readFileSync(cvPath);
  var cvText = '';
  try {
    cvText = fs.readFileSync(cvPath, 'utf8');
  } catch (error) {
    cvText = '';
  }
  var outPath = args.out
    ? path.resolve(process.cwd(), args.out)
    : path.resolve(process.cwd(), 'tutorials', 'generated', toSlug(cvPath) + '.json');

  process.stdout.write('[start] Generating tutorial from agent API...\n');
  process.stdout.write('[info] CV file: ' + cvPath + '\n');
  process.stdout.write('[info] Video URL: ' + args.videoUrl + '\n');

  var result = await client.generateTutorialViaAgent({
    endpoint: args.endpoint,
    requestMode: args.requestMode,
    timeoutMs: args.timeoutMs,
    assistantId: args.assistantId,
    cvFileName: path.basename(cvPath),
    cvFileText: cvText,
    cvFileBase64: cvBuffer.toString('base64'),
    videoUrl: args.videoUrl,
    requireVideo: true,
    allowTextFallback: !args.strictJson
  });

  if (args.rawResponseOut) {
    var rawPath = path.resolve(process.cwd(), args.rawResponseOut);
    ensureDir(rawPath);
    fs.writeFileSync(rawPath, JSON.stringify(result.rawResponse, null, 2), 'utf8');
    process.stdout.write('[info] Raw response saved: ' + path.relative(process.cwd(), rawPath) + '\n');
  }

  ensureDir(outPath);
  fs.writeFileSync(outPath, JSON.stringify(result.tutorial, null, 2), 'utf8');

  if (result.usedTextFallback) {
    process.stdout.write('[warn] Agent returned non-schema output. Converted text response into tutorial JSON.\n');
  }

  process.stdout.write('[done] Tutorial saved: ' + path.relative(process.cwd(), outPath) + '\n');
  process.stdout.write('[done] Tutorial id: ' + result.tutorial.id + '\n');
  process.stdout.write('[done] Steps: ' + (Array.isArray(result.tutorial.steps) ? result.tutorial.steps.length : 0) + '\n');
}

main().catch(function (error) {
  console.error('\n[error] ' + error.message);
  process.exit(1);
});
