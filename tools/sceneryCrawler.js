#!/usr/bin/env node

/**
 * Crawl scenery.io, discover .cv files, collect related video links,
 * and optionally download the .cv files to a local folder.
 *
 * Usage:
 *   node tools/sceneryCrawler.js --start-url https://scenery.io/ --out-dir tutorials/scenery
 *   node tools/sceneryCrawler.js --download false --max-pages 50
 */

var fs = require('fs');
var path = require('path');
var http = require('http');
var https = require('https');

var DEFAULTS = {
  startUrl: 'https://scenery.io/',
  outDir: path.join('tutorials', 'scenery'),
  maxPages: 200,
  maxDepth: 4,
  timeoutMs: 15000,
  delayMs: 200,
  download: true,
  includeSubdomains: false,
  userAgent: 'CavalryTutorialCrawler/1.0 (+local-tool)'
};

var VIDEO_HOST_HINTS = [
  'youtube.com',
  'youtu.be',
  'vimeo.com',
  'loom.com',
  'wistia.com'
];

var NON_HTML_EXTENSIONS = [
  '.zip',
  '.rar',
  '.7z',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.webp',
  '.mp3',
  '.wav',
  '.ogg',
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.avi',
  '.pdf',
  '.css',
  '.js',
  '.json',
  '.xml',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf'
];

function parseArgs(argv) {
  var args = {
    startUrl: DEFAULTS.startUrl,
    outDir: DEFAULTS.outDir,
    maxPages: DEFAULTS.maxPages,
    maxDepth: DEFAULTS.maxDepth,
    timeoutMs: DEFAULTS.timeoutMs,
    delayMs: DEFAULTS.delayMs,
    download: DEFAULTS.download,
    includeSubdomains: DEFAULTS.includeSubdomains,
    userAgent: DEFAULTS.userAgent,
    help: false
  };

  for (var i = 2; i < argv.length; i += 1) {
    var token = argv[i];
    var value = argv[i + 1];

    if (token === '--help' || token === '-h') {
      args.help = true;
      continue;
    }

    if (token === '--start-url') {
      args.startUrl = value;
      i += 1;
      continue;
    }
    if (token === '--out-dir') {
      args.outDir = value;
      i += 1;
      continue;
    }
    if (token === '--max-pages') {
      args.maxPages = Math.max(1, parseInt(value, 10) || DEFAULTS.maxPages);
      i += 1;
      continue;
    }
    if (token === '--max-depth') {
      args.maxDepth = Math.max(0, parseInt(value, 10) || DEFAULTS.maxDepth);
      i += 1;
      continue;
    }
    if (token === '--timeout-ms') {
      args.timeoutMs = Math.max(1000, parseInt(value, 10) || DEFAULTS.timeoutMs);
      i += 1;
      continue;
    }
    if (token === '--delay-ms') {
      args.delayMs = Math.max(0, parseInt(value, 10) || DEFAULTS.delayMs);
      i += 1;
      continue;
    }
    if (token === '--download') {
      args.download = parseBoolean(value, DEFAULTS.download);
      i += 1;
      continue;
    }
    if (token === '--include-subdomains') {
      args.includeSubdomains = parseBoolean(value, DEFAULTS.includeSubdomains);
      i += 1;
      continue;
    }
    if (token === '--user-agent') {
      args.userAgent = value || DEFAULTS.userAgent;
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
  console.log('Scenery crawler for Cavalry tutorial ingestion');
  console.log('');
  console.log('Options:');
  console.log('  --start-url <url>            Default: https://scenery.io/');
  console.log('  --out-dir <path>             Default: tutorials/scenery');
  console.log('  --max-pages <n>              Default: 200');
  console.log('  --max-depth <n>              Default: 4');
  console.log('  --timeout-ms <n>             Default: 15000');
  console.log('  --delay-ms <n>               Default: 200');
  console.log('  --download <true|false>      Default: true');
  console.log('  --include-subdomains <bool>  Default: false');
  console.log('  --user-agent <string>        Default: CavalryTutorialCrawler/1.0 (+local-tool)');
  console.log('  --help, -h                   Show help');
}

function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function mkdirpSync(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function decodeHtmlEntities(text) {
  if (!text) {
    return '';
  }
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeWhitespace(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeFileName(name) {
  return String(name || '')
    .replace(/[\/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
}

function safeAbsoluteUrl(rawValue, baseUrl) {
  if (!rawValue) {
    return null;
  }
  var value = String(rawValue).trim();
  if (!value || value.indexOf('javascript:') === 0 || value.indexOf('mailto:') === 0 || value.indexOf('tel:') === 0) {
    return null;
  }

  try {
    var absolute = new URL(value, baseUrl);
    if (!absolute.protocol || (absolute.protocol !== 'http:' && absolute.protocol !== 'https:')) {
      return null;
    }
    absolute.hash = '';
    return absolute.toString();
  } catch (error) {
    return null;
  }
}

function isHostAllowed(candidateUrl, rootHost, includeSubdomains) {
  var host = candidateUrl.hostname.toLowerCase();
  var root = rootHost.toLowerCase();
  if (host === root) {
    return true;
  }
  if (!includeSubdomains) {
    return false;
  }
  return host.endsWith('.' + root);
}

function hasExtension(filePath, extensions) {
  var lower = filePath.toLowerCase();
  for (var i = 0; i < extensions.length; i += 1) {
    if (lower.endsWith(extensions[i])) {
      return true;
    }
  }
  return false;
}

function isCvUrl(urlString) {
  try {
    var url = new URL(urlString);
    return /\.cv($|[?#])/i.test(url.pathname + (url.search || ''));
  } catch (error) {
    return false;
  }
}

function isVideoUrl(urlString) {
  try {
    var url = new URL(urlString);
    var host = url.hostname.toLowerCase();
    var fullPath = (url.pathname + url.search).toLowerCase();

    if (hasExtension(fullPath, ['.mp4', '.mov', '.webm', '.m4v', '.avi'])) {
      return true;
    }

    for (var i = 0; i < VIDEO_HOST_HINTS.length; i += 1) {
      if (host.indexOf(VIDEO_HOST_HINTS[i]) !== -1) {
        return true;
      }
    }

    if (fullPath.indexOf('/video') !== -1 || fullPath.indexOf('watch?v=') !== -1) {
      return true;
    }

    return false;
  } catch (error) {
    return false;
  }
}

function isLikelyHtmlPage(urlString) {
  try {
    var url = new URL(urlString);
    if (hasExtension(url.pathname.toLowerCase(), NON_HTML_EXTENSIONS)) {
      return false;
    }
    if (isCvUrl(urlString)) {
      return false;
    }
    return true;
  } catch (error) {
    return false;
  }
}

function extractPageTitle(html) {
  var titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!titleMatch) {
    return '';
  }
  return normalizeWhitespace(decodeHtmlEntities(titleMatch[1]));
}

function extractUrlCandidates(html, baseUrl) {
  var results = [];
  var attrRegex = /(?:href|src|data-src|data-href|data-video)\s*=\s*(['"])(.*?)\1/gi;
  var match;
  while ((match = attrRegex.exec(html)) !== null) {
    var absolute = safeAbsoluteUrl(match[2], baseUrl);
    if (absolute) {
      results.push(absolute);
    }
  }
  return uniqueArray(results);
}

function uniqueArray(list) {
  var seen = Object.create(null);
  var out = [];
  for (var i = 0; i < list.length; i += 1) {
    var value = list[i];
    if (!seen[value]) {
      seen[value] = true;
      out.push(value);
    }
  }
  return out;
}

function tokenizeForMatch(urlString) {
  try {
    var url = new URL(urlString);
    var base = path.basename(url.pathname).toLowerCase();
    base = base.replace(/\.[a-z0-9]+$/i, '');
    var tokens = base.split(/[^a-z0-9]+/g).filter(Boolean);
    return uniqueArray(tokens);
  } catch (error) {
    return [];
  }
}

function chooseBestVideo(cvUrl, candidateVideos) {
  if (!candidateVideos || candidateVideos.length === 0) {
    return null;
  }
  if (candidateVideos.length === 1) {
    return candidateVideos[0];
  }

  var cvTokens = tokenizeForMatch(cvUrl);
  var bestScore = -1;
  var bestVideo = candidateVideos[0];

  for (var i = 0; i < candidateVideos.length; i += 1) {
    var candidate = candidateVideos[i];
    var candidateTokens = tokenizeForMatch(candidate);
    var score = 0;
    for (var t = 0; t < cvTokens.length; t += 1) {
      if (candidateTokens.indexOf(cvTokens[t]) !== -1) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestVideo = candidate;
    }
  }

  return bestVideo;
}

function requestUrl(urlString, timeoutMs, userAgent, redirectsRemaining) {
  return new Promise(function (resolve, reject) {
    var urlObj;
    try {
      urlObj = new URL(urlString);
    } catch (error) {
      reject(new Error('Invalid URL: ' + urlString));
      return;
    }

    var client = urlObj.protocol === 'https:' ? https : http;
    var request = client.get(
      {
        protocol: urlObj.protocol,
        hostname: urlObj.hostname,
        port: urlObj.port || undefined,
        path: urlObj.pathname + urlObj.search,
        headers: {
          'User-Agent': userAgent,
          Accept: '*/*'
        },
        timeout: timeoutMs
      },
      function (response) {
        var statusCode = response.statusCode || 0;
        var location = response.headers && response.headers.location;

        if (statusCode >= 300 && statusCode < 400 && location) {
          response.resume();
          if (redirectsRemaining <= 0) {
            reject(new Error('Too many redirects for ' + urlString));
            return;
          }
          var redirected = safeAbsoluteUrl(location, urlString);
          if (!redirected) {
            reject(new Error('Invalid redirect URL from ' + urlString));
            return;
          }
          resolve(requestUrl(redirected, timeoutMs, userAgent, redirectsRemaining - 1));
          return;
        }

        if (statusCode >= 400) {
          response.resume();
          reject(new Error('HTTP ' + statusCode + ' for ' + urlString));
          return;
        }

        var chunks = [];
        response.on('data', function (chunk) {
          chunks.push(chunk);
        });
        response.on('end', function () {
          var buffer = Buffer.concat(chunks);
          resolve({
            statusCode: statusCode,
            headers: response.headers || {},
            buffer: buffer,
            finalUrl: urlString
          });
        });
      }
    );

    request.on('timeout', function () {
      request.destroy(new Error('Request timed out: ' + urlString));
    });

    request.on('error', function (error) {
      reject(error);
    });
  });
}

async function fetchText(urlString, opts) {
  var response = await requestUrl(urlString, opts.timeoutMs, opts.userAgent, 5);
  return {
    headers: response.headers,
    text: response.buffer.toString('utf8')
  };
}

async function fetchBinary(urlString, opts) {
  var response = await requestUrl(urlString, opts.timeoutMs, opts.userAgent, 5);
  return response.buffer;
}

function ensureCvExtension(name) {
  if (!/\.cv$/i.test(name)) {
    return name + '.cv';
  }
  return name;
}

function chooseFileName(cvUrl, fallbackIndex) {
  try {
    var url = new URL(cvUrl);
    var baseName = path.basename(url.pathname || '').trim();
    if (baseName) {
      return ensureCvExtension(sanitizeFileName(baseName));
    }
  } catch (error) {
    // Ignore and fallback.
  }
  return 'scene_' + fallbackIndex + '.cv';
}

function nextAvailablePath(filePath) {
  if (!fs.existsSync(filePath)) {
    return filePath;
  }

  var ext = path.extname(filePath);
  var name = path.basename(filePath, ext);
  var dir = path.dirname(filePath);
  var index = 1;

  while (index < 10000) {
    var candidate = path.join(dir, name + '_' + index + ext);
    if (!fs.existsSync(candidate)) {
      return candidate;
    }
    index += 1;
  }

  return path.join(dir, name + '_' + Date.now() + ext);
}

function createEntry(cvUrl) {
  return {
    cvUrl: cvUrl,
    sourcePages: [],
    pageTitles: [],
    videoUrls: [],
    bestVideoUrl: null,
    localPath: null,
    downloadStatus: 'pending',
    downloadError: null
  };
}

function mergeEntry(entry, pageUrl, pageTitle, pageVideos) {
  if (entry.sourcePages.indexOf(pageUrl) === -1) {
    entry.sourcePages.push(pageUrl);
  }

  if (pageTitle && entry.pageTitles.indexOf(pageTitle) === -1) {
    entry.pageTitles.push(pageTitle);
  }

  for (var i = 0; i < pageVideos.length; i += 1) {
    if (entry.videoUrls.indexOf(pageVideos[i]) === -1) {
      entry.videoUrls.push(pageVideos[i]);
    }
  }

  entry.bestVideoUrl = chooseBestVideo(entry.cvUrl, entry.videoUrls);
}

async function crawlAndCollect(opts) {
  var start = new URL(opts.startUrl);
  var rootHost = start.hostname.toLowerCase();
  var queue = [{ url: start.toString(), depth: 0 }];
  var visited = Object.create(null);
  var entryMap = Object.create(null);

  while (queue.length > 0 && Object.keys(visited).length < opts.maxPages) {
    var current = queue.shift();
    if (visited[current.url]) {
      continue;
    }
    visited[current.url] = true;

    process.stdout.write('[crawl] ' + Object.keys(visited).length + '/' + opts.maxPages + ' ' + current.url + '\n');

    try {
      var page = await fetchText(current.url, opts);
      var links = extractUrlCandidates(page.text, current.url);
      var pageTitle = extractPageTitle(page.text);
      var cvLinks = [];
      var videoLinks = [];
      var internalPageLinks = [];

      for (var i = 0; i < links.length; i += 1) {
        var link = links[i];
        if (isCvUrl(link)) {
          cvLinks.push(link);
          continue;
        }
        if (isVideoUrl(link)) {
          videoLinks.push(link);
        }

        try {
          var linkUrl = new URL(link);
          if (isHostAllowed(linkUrl, rootHost, opts.includeSubdomains) && isLikelyHtmlPage(link)) {
            internalPageLinks.push(linkUrl.toString());
          }
        } catch (ignored) {
          // Skip invalid URL.
        }
      }

      cvLinks = uniqueArray(cvLinks);
      videoLinks = uniqueArray(videoLinks);
      internalPageLinks = uniqueArray(internalPageLinks);

      for (var c = 0; c < cvLinks.length; c += 1) {
        var cvUrl = cvLinks[c];
        if (!entryMap[cvUrl]) {
          entryMap[cvUrl] = createEntry(cvUrl);
        }
        mergeEntry(entryMap[cvUrl], current.url, pageTitle, videoLinks);
      }

      if (current.depth < opts.maxDepth) {
        for (var p = 0; p < internalPageLinks.length; p += 1) {
          var nextUrl = internalPageLinks[p];
          if (!visited[nextUrl]) {
            queue.push({ url: nextUrl, depth: current.depth + 1 });
          }
        }
      }
    } catch (error) {
      process.stdout.write('[warn] Failed page: ' + current.url + ' (' + error.message + ')\n');
    }

    if (opts.delayMs > 0) {
      await sleep(opts.delayMs);
    }
  }

  return {
    visitedPages: Object.keys(visited).length,
    entries: Object.keys(entryMap).map(function (key) {
      return entryMap[key];
    })
  };
}

async function downloadCvFiles(entries, filesDir, opts) {
  var downloaded = 0;
  var failed = 0;

  for (var i = 0; i < entries.length; i += 1) {
    var entry = entries[i];
    var fileName = chooseFileName(entry.cvUrl, i + 1);
    var targetPath = nextAvailablePath(path.join(filesDir, fileName));

    process.stdout.write('[download] ' + (i + 1) + '/' + entries.length + ' ' + entry.cvUrl + '\n');

    try {
      var binary = await fetchBinary(entry.cvUrl, opts);
      fs.writeFileSync(targetPath, binary);
      entry.localPath = path.relative(process.cwd(), targetPath);
      entry.downloadStatus = 'downloaded';
      downloaded += 1;
    } catch (error) {
      entry.downloadStatus = 'failed';
      entry.downloadError = error.message;
      failed += 1;
      process.stdout.write('[warn] Download failed: ' + entry.cvUrl + ' (' + error.message + ')\n');
    }

    if (opts.delayMs > 0) {
      await sleep(opts.delayMs);
    }
  }

  return { downloaded: downloaded, failed: failed };
}

function writeOutput(outDir, payload) {
  mkdirpSync(outDir);
  var outputPath = path.join(outDir, 'index.json');
  fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2), 'utf8');
  return outputPath;
}

async function main() {
  var args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }

  var startUrl;
  try {
    startUrl = new URL(args.startUrl);
  } catch (error) {
    throw new Error('Invalid --start-url: ' + args.startUrl);
  }

  if (startUrl.protocol !== 'http:' && startUrl.protocol !== 'https:') {
    throw new Error('--start-url must use http or https.');
  }

  var outRoot = path.resolve(process.cwd(), args.outDir);
  var filesDir = path.join(outRoot, 'files');

  mkdirpSync(outRoot);
  if (args.download) {
    mkdirpSync(filesDir);
  }

  process.stdout.write('[start] Crawling from ' + startUrl.toString() + '\n');
  var crawlResult = await crawlAndCollect(args);
  var entries = crawlResult.entries.sort(function (a, b) {
    return a.cvUrl.localeCompare(b.cvUrl);
  });

  var downloadStats = { downloaded: 0, failed: 0 };
  if (args.download) {
    downloadStats = await downloadCvFiles(entries, filesDir, args);
  } else {
    for (var i = 0; i < entries.length; i += 1) {
      entries[i].downloadStatus = 'skipped';
    }
  }

  var payload = {
    generatedAt: new Date().toISOString(),
    crawl: {
      startUrl: startUrl.toString(),
      visitedPages: crawlResult.visitedPages,
      maxPages: args.maxPages,
      maxDepth: args.maxDepth,
      delayMs: args.delayMs,
      includeSubdomains: args.includeSubdomains
    },
    stats: {
      discoveredCvFiles: entries.length,
      downloaded: downloadStats.downloaded,
      failedDownloads: downloadStats.failed
    },
    entries: entries
  };

  var indexPath = writeOutput(outRoot, payload);
  process.stdout.write('\n[done] Catalog saved: ' + path.relative(process.cwd(), indexPath) + '\n');
  process.stdout.write('[done] .cv files found: ' + entries.length + '\n');
  process.stdout.write('[done] Downloads success/fail: ' + downloadStats.downloaded + '/' + downloadStats.failed + '\n');
}

main().catch(function (error) {
  console.error('\n[error] ' + error.message);
  process.exit(1);
});
