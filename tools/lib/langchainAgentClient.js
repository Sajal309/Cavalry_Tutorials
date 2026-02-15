'use strict';

var fs = require('fs');
var path = require('path');
var http = require('http');
var https = require('https');

function parseEnvLine(line) {
  var trimmed = String(line || '').trim();
  if (!trimmed || trimmed[0] === '#') {
    return null;
  }

  var eqIndex = trimmed.indexOf('=');
  if (eqIndex <= 0) {
    return null;
  }

  var key = trimmed.slice(0, eqIndex).trim();
  var rawValue = trimmed.slice(eqIndex + 1).trim();
  if (!key) {
    return null;
  }

  if ((rawValue[0] === '"' && rawValue[rawValue.length - 1] === '"') ||
      (rawValue[0] === "'" && rawValue[rawValue.length - 1] === "'")) {
    rawValue = rawValue.slice(1, -1);
  }

  return {
    key: key,
    value: rawValue
  };
}

function loadEnvFile(envFilePath) {
  var target = envFilePath || path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(target)) {
    return;
  }

  var text = fs.readFileSync(target, 'utf8');
  var lines = text.split(/\r?\n/g);
  for (var i = 0; i < lines.length; i += 1) {
    var parsed = parseEnvLine(lines[i]);
    if (!parsed) {
      continue;
    }
    if (typeof process.env[parsed.key] === 'undefined') {
      process.env[parsed.key] = parsed.value;
    }
  }
}

function parseJsonSafe(raw) {
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function parseJsonFromCodeBlock(text) {
  if (!text || typeof text !== 'string') {
    return null;
  }

  var blockMatch = text.match(/```json\s*([\s\S]*?)```/i);
  if (blockMatch && blockMatch[1]) {
    return parseJsonSafe(blockMatch[1].trim());
  }

  var firstBrace = text.indexOf('{');
  var lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return parseJsonSafe(text.slice(firstBrace, lastBrace + 1));
  }

  return null;
}

function normalizeWhitespace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function normalizeMultiline(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

function slugify(text) {
  return normalizeWhitespace(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function flattenText(value) {
  if (typeof value === 'string') {
    return normalizeMultiline(value);
  }
  if (!value) {
    return '';
  }
  if (Array.isArray(value)) {
    var chunks = [];
    for (var i = 0; i < value.length; i += 1) {
      var nested = flattenText(value[i]);
      if (nested) {
        chunks.push(nested);
      }
    }
    return normalizeMultiline(chunks.join('\n'));
  }
  if (typeof value === 'object') {
    if (typeof value.prompt === 'string') {
      return normalizeWhitespace(value.prompt);
    }
    if (typeof value.message === 'string') {
      return normalizeWhitespace(value.message);
    }
    if (typeof value.text === 'string') {
      return normalizeWhitespace(value.text);
    }
    if (typeof value.content === 'string') {
      return normalizeWhitespace(value.content);
    }
    if (Array.isArray(value.content)) {
      return flattenText(value.content);
    }
    if (typeof value.value === 'string') {
      return normalizeWhitespace(value.value);
    }
  }
  return '';
}

function hasTutorialShape(value) {
  return !!(
    value &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.version === 'string' &&
    value.metadata &&
    value.settings &&
    Array.isArray(value.steps)
  );
}

function extractTutorialFromResponse(responseJson) {
  var candidates = [];

  function pushCandidate(value) {
    if (typeof value === 'undefined' || value === null) {
      return;
    }
    candidates.push(value);
  }

  pushCandidate(responseJson);
  if (responseJson && typeof responseJson === 'object') {
    pushCandidate(responseJson.tutorial);
    pushCandidate(responseJson.output);
    pushCandidate(responseJson.result);
    pushCandidate(responseJson.data);
    pushCandidate(responseJson.values);
    pushCandidate(responseJson.state);
    pushCandidate(responseJson.__interrupt__);

    if (responseJson.output && typeof responseJson.output === 'object') {
      pushCandidate(responseJson.output.tutorial);
      pushCandidate(responseJson.output.result);
      pushCandidate(responseJson.output.data);
      pushCandidate(responseJson.output.values);
    }
    if (responseJson.result && typeof responseJson.result === 'object') {
      pushCandidate(responseJson.result.tutorial);
      pushCandidate(responseJson.result.output);
      pushCandidate(responseJson.result.data);
      pushCandidate(responseJson.result.values);
    }
    if (responseJson.data && typeof responseJson.data === 'object') {
      pushCandidate(responseJson.data.tutorial);
      pushCandidate(responseJson.data.output);
      pushCandidate(responseJson.data.result);
      pushCandidate(responseJson.data.values);
    }
    if (Array.isArray(responseJson.messages)) {
      for (var m = 0; m < responseJson.messages.length; m += 1) {
        var msg = responseJson.messages[m];
        if (msg && typeof msg === 'object') {
          pushCandidate(msg.content);
        } else {
          pushCandidate(msg);
        }
      }
    }
    if (responseJson.values && typeof responseJson.values === 'object' && Array.isArray(responseJson.values.messages)) {
      for (var vm = 0; vm < responseJson.values.messages.length; vm += 1) {
        var vmsg = responseJson.values.messages[vm];
        if (vmsg && typeof vmsg === 'object') {
          pushCandidate(vmsg.content);
        } else {
          pushCandidate(vmsg);
        }
      }
    }
  }

  for (var i = 0; i < candidates.length; i += 1) {
    if (hasTutorialShape(candidates[i])) {
      return candidates[i];
    }
  }

  for (var j = 0; j < candidates.length; j += 1) {
    if (typeof candidates[j] === 'string') {
      var parsed = parseJsonFromCodeBlock(candidates[j]);
      if (hasTutorialShape(parsed)) {
        return parsed;
      }
    }
  }

  return null;
}

function extractBestTextCandidate(responseJson) {
  var candidates = [];
  var prioritized = [];

  function pushText(value) {
    var text = flattenText(value);
    if (!text) {
      return;
    }
    candidates.push(text);
  }

  function pushPrioritized(value) {
    var text = flattenText(value);
    if (!text) {
      return;
    }
    prioritized.push(text);
  }

  pushText(responseJson);
  if (responseJson && typeof responseJson === 'object') {
    pushText(responseJson.output);
    pushText(responseJson.result);
    pushText(responseJson.data);
    pushText(responseJson.values);
    pushText(responseJson.state);
    pushText(responseJson.__interrupt__);
    pushText(responseJson.message);
    pushText(responseJson.content);

    if (Array.isArray(responseJson.messages)) {
      for (var i = 0; i < responseJson.messages.length; i += 1) {
        var msg = responseJson.messages[i];
        pushText(msg);
        if (msg && typeof msg === 'object') {
          var msgType = String(msg.type || msg.role || '').toLowerCase();
          if (msgType === 'ai' || msgType === 'assistant') {
            pushPrioritized(msg.content);
          }
        }
      }
    }
    if (responseJson.values && typeof responseJson.values === 'object' && Array.isArray(responseJson.values.messages)) {
      for (var j = 0; j < responseJson.values.messages.length; j += 1) {
        var vmsg = responseJson.values.messages[j];
        pushText(vmsg);
        if (vmsg && typeof vmsg === 'object') {
          var vmsgType = String(vmsg.type || vmsg.role || '').toLowerCase();
          if (vmsgType === 'ai' || vmsgType === 'assistant') {
            pushPrioritized(vmsg.content);
          }
        }
      }
    }
  }

  if (prioritized.length > 0) {
    var bestPrioritized = '';
    for (var p = 0; p < prioritized.length; p += 1) {
      if (prioritized[p].length > bestPrioritized.length) {
        bestPrioritized = prioritized[p];
      }
    }
    return bestPrioritized;
  }

  var best = '';
  for (var c = 0; c < candidates.length; c += 1) {
    if (candidates[c].length > best.length) {
      best = candidates[c];
    }
  }
  return best;
}

function extractStepLinesFromText(text) {
  var lines = String(text || '').split(/\r?\n/g);
  var steps = [];
  var current = '';
  var numberedPattern = /^\s*(?:\d+\s*[:.)-]\s*)?(?:\*{0,2}\s*)?step\s*\d+\s*[:.)-]?\s*(.+)$/i;
  var numberedPatternLoose = /^\s*\d+\s*[:.)-]\s*(.+)$/i;
  var bulletPattern = /^\s*[-*]\s+(.+)$/;

  function cleanStepText(raw) {
    return normalizeWhitespace(
      String(raw || '')
        .replace(/^\*+|\*+$/g, '')
        .replace(/`/g, '')
    );
  }

  for (var i = 0; i < lines.length; i += 1) {
    var line = lines[i];
    var clean = normalizeWhitespace(line);
    if (!clean) {
      continue;
    }

    var numbered = numberedPattern.exec(clean);
    if (!numbered) {
      numbered = numberedPatternLoose.exec(clean);
    }
    var bullet = bulletPattern.exec(clean);

    if (numbered || bullet) {
      if (current) {
        steps.push(current);
      }
      current = cleanStepText(numbered ? numbered[1] : bullet[1]);
      continue;
    }

    if (current) {
      current = normalizeWhitespace(current + ' ' + clean);
    } else {
      current = clean;
    }
  }

  if (current) {
    steps.push(current);
  }

  var unique = [];
  var seen = Object.create(null);
  for (var s = 0; s < steps.length; s += 1) {
    var step = normalizeWhitespace(steps[s]);
    if (!step) {
      continue;
    }
    if (seen[step]) {
      continue;
    }
    seen[step] = true;
    unique.push(step);
  }

  if (unique.length > 0) {
    return unique.slice(0, 15);
  }

  var sentenceParts = normalizeWhitespace(text).split(/[.!?]\s+/g).filter(Boolean);
  return sentenceParts.slice(0, 10);
}

function titleFromInstruction(text, index) {
  var words = normalizeWhitespace(text).split(' ').filter(Boolean).slice(0, 6);
  if (words.length === 0) {
    return 'Step ' + index;
  }
  var base = words.join(' ');
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function buildTutorialFromText(text, options) {
  var stepsRaw = extractStepLinesFromText(text);
  if (!stepsRaw || stepsRaw.length === 0) {
    return null;
  }

  var cvFileName = options && options.cvFileName ? options.cvFileName : 'scene.cv';
  var baseName = path.basename(cvFileName, path.extname(cvFileName));
  var tutorialId = slugify(baseName) || 'generated_tutorial';
  var titleBase = normalizeWhitespace(baseName.replace(/[_-]+/g, ' '));
  var title = titleBase ? ('Recreate ' + titleBase) : 'Generated Cavalry Tutorial';

  var tutorialSteps = [];
  for (var i = 0; i < stepsRaw.length; i += 1) {
    var instruction = stepsRaw[i];
    var stepNumber = i + 1;
    tutorialSteps.push({
      id: 'step_' + stepNumber,
      title: titleFromInstruction(instruction, stepNumber),
      instruction: instruction,
      target: {
        logicalId: 'scene_target_' + stepNumber,
        preferredType: 'layer',
        nameHints: ['Layer', 'Node']
      },
      checks: [
        {
          id: 'check_manual_' + stepNumber,
          type: 'manual_confirm',
          prompt: 'I completed this instruction in Cavalry.',
          nonBlocking: true,
          severity: 'warning',
          suggestion: 'Use the reference video and scene preview to validate this step.'
        }
      ],
      hints: [
        'Follow the instruction exactly, then preview in Cavalry.',
        'Use the linked reference video for timing and visual match.'
      ],
      autofix: {
        enabled: false,
        actions: []
      },
      successMessage: 'Step complete.'
    });
  }

  return {
    id: tutorialId + '_agent_v1',
    title: title,
    version: '1.0.0',
    metadata: {
      author: 'LangChain Agent',
      difficulty: 'intermediate',
      estimatedMinutes: Math.max(5, tutorialSteps.length * 2),
      tags: ['generated', 'langchain', 'cavalry']
    },
    settings: {
      allowAutoApply: false,
      strictMode: false
    },
    steps: tutorialSteps
  };
}

function summarizeResponseShape(responseJson) {
  if (!responseJson || typeof responseJson !== 'object') {
    return 'non-object response';
  }
  var keys = Object.keys(responseJson).slice(0, 12);
  return 'top-level keys: ' + keys.join(', ');
}

function clipText(text, maxChars) {
  var normalized = String(text || '');
  if (normalized.length <= maxChars) {
    return normalized;
  }
  return normalized.slice(0, maxChars) + '\n... [truncated]';
}

function buildHumanMessageContent(options) {
  var lines = [];
  lines.push('Use the following Cavalry scene JSON and reference video to produce the recreation steps.');
  if (options && options.videoUrl) {
    lines.push('Reference video: ' + options.videoUrl);
  }
  lines.push('Return numbered steps only.');

  var cvText = options && options.cvFileText ? String(options.cvFileText) : '';
  if (cvText) {
    lines.push('Scene JSON:');
    lines.push('```json');
    lines.push(clipText(cvText, 180000));
    lines.push('```');
  }

  return lines.join('\n');
}

function parseBooleanEnv(name, fallback) {
  var raw = process.env[name];
  if (typeof raw === 'undefined') {
    return fallback;
  }
  var normalized = String(raw).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return fallback;
}

function parseJsonObjectEnv(name) {
  var raw = process.env[name];
  if (!raw) {
    return null;
  }
  try {
    var parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return null;
  } catch (error) {
    return null;
  }
}

function isTemplatePassthroughHeaders(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  var keys = Object.keys(value);
  if (keys.length !== 1) {
    return false;
  }
  var onlyKey = keys[0];
  return onlyKey.toLowerCase() === 'x-custom-header' && String(value[onlyKey]).toLowerCase() === 'value';
}

function pickApiKey() {
  var candidates = [
    process.env.LANGSMITH_API_KEY,
    process.env.LANGCHAIN_API_KEY,
    process.env.LANGGRAPH_API_KEY
  ];

  for (var i = 0; i < candidates.length; i += 1) {
    var key = String(candidates[i] || '').trim();
    if (key && !isPlaceholderValue(key)) {
      return key;
    }
  }

  return '';
}

function buildAuthHeaders(mode) {
  var apiKey = pickApiKey();
  if (!apiKey) {
    return {};
  }

  var configuredHeader = process.env.LANGCHAIN_API_KEY_HEADER || '';
  var headerName = configuredHeader || 'Authorization';
  if (mode === 'langgraph' && (!configuredHeader || configuredHeader.toLowerCase() === 'authorization')) {
    // Agent Builder/LangGraph trigger endpoints generally expect X-API-Key.
    headerName = 'X-API-Key';
  }
  var prefix = process.env.LANGCHAIN_API_KEY_PREFIX || 'Bearer';
  var value = apiKey;

  if (headerName.toLowerCase() === 'authorization' && prefix) {
    value = prefix + ' ' + apiKey;
  }

  var headers = {};
  headers[headerName] = value;

  if (mode === 'langgraph') {
    if (parseBooleanEnv('LANGCHAIN_SEND_BEARER_AUTH', true)) {
      headers.Authorization = 'Bearer ' + apiKey;
    }

    var authScheme = process.env.LANGCHAIN_AUTH_SCHEME || 'langsmith-api-key';
    if (authScheme) {
      headers['X-Auth-Scheme'] = authScheme;
    }

    if (parseBooleanEnv('LANGCHAIN_PASSTHROUGH', true)) {
      headers['X-Langsmith-Passthrough'] = 'true';
    }

    var passthroughHeaders = parseJsonObjectEnv('LANGCHAIN_PASSTHROUGH_HEADERS_JSON');
    if (passthroughHeaders && !isTemplatePassthroughHeaders(passthroughHeaders)) {
      var passthroughNames = Object.keys(passthroughHeaders);
      for (var i = 0; i < passthroughNames.length; i += 1) {
        var passthroughName = passthroughNames[i];
        headers[passthroughName] = String(passthroughHeaders[passthroughName]);
      }
    }
  }

  return headers;
}

function isPlaceholderValue(value) {
  var text = String(value || '').trim().toLowerCase();
  if (!text) {
    return true;
  }
  if (text.indexOf('your-') !== -1 || text.indexOf('replace_with') !== -1 || text.indexOf('example.com') !== -1) {
    return true;
  }
  if (text[0] === '<' && text[text.length - 1] === '>') {
    return true;
  }
  return false;
}

function isValidHttpUrl(value) {
  try {
    var parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

function resolveRequestMode(rawMode, endpoint) {
  var mode = (rawMode || process.env.LANGCHAIN_REQUEST_MODE || 'langserve').toLowerCase();
  if (mode !== 'auto') {
    return mode;
  }

  try {
    var url = new URL(endpoint);
    if (url.hostname && url.hostname.toLowerCase().indexOf('langgraph.app') !== -1) {
      return 'langgraph';
    }
  } catch (error) {
    // Ignore and fallback.
  }
  return 'langserve';
}

function normalizeEndpoint(endpoint, mode) {
  var parsed = new URL(endpoint);
  var pathname = parsed.pathname || '/';

  if (mode === 'langserve') {
    if (pathname === '/' || pathname === '') {
      parsed.pathname = '/invoke';
    }
  } else if (mode === 'langgraph') {
    if (pathname === '/' || pathname === '') {
      parsed.pathname = '/runs/wait';
    }
  }

  return parsed.toString();
}

function requestJson(urlString, body, timeoutMs, mode) {
  return new Promise(function (resolve, reject) {
    var endpoint;
    try {
      endpoint = new URL(urlString);
    } catch (error) {
      reject(new Error('Invalid LANGCHAIN_AGENT_API_URL: ' + urlString));
      return;
    }

    var protocol = endpoint.protocol === 'https:' ? https : http;
    var payload = JSON.stringify(body);

    var headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    };

    var authHeaders = buildAuthHeaders(mode);
    var authHeaderNames = Object.keys(authHeaders);
    for (var i = 0; i < authHeaderNames.length; i += 1) {
      headers[authHeaderNames[i]] = authHeaders[authHeaderNames[i]];
    }

    var req = protocol.request(
      {
        method: 'POST',
        protocol: endpoint.protocol,
        hostname: endpoint.hostname,
        port: endpoint.port || undefined,
        path: endpoint.pathname + endpoint.search,
        headers: headers,
        timeout: timeoutMs
      },
      function (res) {
        var chunks = [];

        res.on('data', function (chunk) {
          chunks.push(chunk);
        });

        res.on('end', function () {
          var raw = Buffer.concat(chunks).toString('utf8');
          var json = parseJsonSafe(raw);

          if ((res.statusCode || 0) >= 400) {
            var detail = json && json.error ? JSON.stringify(json.error) : raw;
            reject(new Error('Agent API HTTP ' + res.statusCode + ': ' + detail));
            return;
          }

          if (!json) {
            reject(new Error('Agent API returned non-JSON response.'));
            return;
          }

          resolve(json);
        });
      }
    );

    req.on('timeout', function () {
      req.destroy(new Error('Agent API request timeout after ' + timeoutMs + 'ms'));
    });

    req.on('error', function (error) {
      reject(error);
    });

    req.write(payload);
    req.end();
  });
}

function buildAgentPayload(options) {
  var input = {
    cvFileName: options.cvFileName,
    cvFileBase64: options.cvFileBase64,
    videoUrl: options.videoUrl,
    cv_file_name: options.cvFileName,
    cv_file_base64: options.cvFileBase64,
    video_url: options.videoUrl
  };

  var mode = options.requestMode || process.env.LANGCHAIN_REQUEST_MODE || 'langserve';
  if (mode === 'raw') {
    return input;
  }
  if (mode === 'langgraph') {
    var assistantId = options.assistantId || process.env.LANGGRAPH_ASSISTANT_ID || '';
    if (!assistantId || isPlaceholderValue(assistantId) || assistantId === 'agent') {
      throw new Error(
        'Missing valid LANGGRAPH_ASSISTANT_ID. Set it to your deployed assistant UUID or registered graph name.'
      );
    }
    return {
      assistant_id: assistantId,
      input: {
        messages: [
          {
            type: 'human',
            content: buildHumanMessageContent(options)
          }
        ],
        cvFileName: options.cvFileName,
        cvFileBase64: options.cvFileBase64,
        videoUrl: options.videoUrl,
        cv_file_name: options.cvFileName,
        cv_file_base64: options.cvFileBase64,
        video_url: options.videoUrl
      }
    };
  }

  return {
    input: input
  };
}

async function generateTutorialViaAgent(options) {
  var endpoint = options.endpoint || process.env.LANGCHAIN_AGENT_API_URL || '';
  var videoUrl = options.videoUrl || '';
  if (!endpoint) {
    throw new Error('Missing LANGCHAIN_AGENT_API_URL in .env or --endpoint argument.');
  }
  if (isPlaceholderValue(endpoint) || !isValidHttpUrl(endpoint)) {
    throw new Error('LANGCHAIN_AGENT_API_URL is not configured with a real http(s) endpoint.');
  }
  if (options.requireVideo !== false) {
    if (isPlaceholderValue(videoUrl) || !isValidHttpUrl(videoUrl)) {
      throw new Error('videoUrl must be a real http(s) URL, not a placeholder.');
    }
  } else if (videoUrl && (isPlaceholderValue(videoUrl) || !isValidHttpUrl(videoUrl))) {
    throw new Error('videoUrl is provided but invalid; use a valid http(s) URL.');
  }

  var mode = resolveRequestMode(options.requestMode, endpoint);
  var normalizedEndpoint = normalizeEndpoint(endpoint, mode);
  var payload = buildAgentPayload({
    cvFileName: options.cvFileName,
    cvFileText: options.cvFileText,
    cvFileBase64: options.cvFileBase64,
    videoUrl: videoUrl,
    assistantId: options.assistantId,
    requestMode: mode
  });
  var response = await requestJson(normalizedEndpoint, payload, options.timeoutMs || 60000, mode);
  return convertAgentResponseToTutorial(response, options);
}

function convertAgentResponseToTutorial(response, options) {
  var tutorial = extractTutorialFromResponse(response);

  var allowTextFallback = options.allowTextFallback !== false && parseBooleanEnv('LANGCHAIN_TEXT_FALLBACK', true);
  var usedTextFallback = false;
  if (!tutorial && allowTextFallback) {
    var textCandidate = extractBestTextCandidate(response);
    if (textCandidate) {
      tutorial = buildTutorialFromText(textCandidate, {
        cvFileName: options.cvFileName
      });
      usedTextFallback = !!tutorial;
    }
  }

  if (!tutorial) {
    throw new Error(
      'Agent API response did not include a tutorial-shaped JSON payload (' + summarizeResponseShape(response) + ').'
    );
  }

  return {
    tutorial: tutorial,
    rawResponse: response,
    usedTextFallback: usedTextFallback
  };
}

module.exports = {
  loadEnvFile: loadEnvFile,
  generateTutorialViaAgent: generateTutorialViaAgent,
  convertAgentResponseToTutorial: convertAgentResponseToTutorial
};
