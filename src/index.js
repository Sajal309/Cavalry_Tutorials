'use strict';

var CavalrySceneAdapter = require('./adapters/CavalrySceneAdapter');
var TargetResolver = require('./core/TargetResolver');
var ValidationEngine = require('./core/ValidationEngine');
var StepRunner = require('./core/StepRunner');
var TutorialEngine = require('./core/TutorialEngine');
var ProgressStore = require('./persistence/ProgressStore');
var Logger = require('./utils/Logger');
var SceneFingerprint = require('./utils/SceneFingerprint');
var TutorPanelUI = require('./ui/TutorPanelUI');
var Path = require('./utils/Path');
var Guard = require('./utils/Guard');

function getCwdSafe() {
  if (typeof process !== 'undefined' && process && typeof process.cwd === 'function') {
    return process.cwd();
  }
  return '.';
}

function createTutorPanelApp(options) {
  var opts = options || {};

  var adapter = new CavalrySceneAdapter(opts.hostApi || {}, opts.adapterOptions || {});
  var logger = opts.logger || new Logger({ enabled: true });
  var progressStore = opts.progressStore || new ProgressStore({
    basePath: opts.progressPath || Path.join([getCwdSafe(), '.cavalry_tutor_panel']),
    io: opts.io
  });

  var targetResolver = new TargetResolver(adapter, opts.targetResolverOptions || {});
  var validationEngine = new ValidationEngine(adapter, opts.validationOptions || {});

  var stepRunner = new StepRunner({
    adapter: adapter,
    targetResolver: targetResolver,
    validationEngine: validationEngine,
    logger: logger
  });

  var tutorialEngine = new TutorialEngine({
    adapter: adapter,
    progressStore: progressStore,
    logger: logger,
    stepRunner: stepRunner
  });

  var panelUi = new TutorPanelUI({
    engine: tutorialEngine,
    logger: logger,
    hostUi: opts.hostUi
  });

  return {
    adapter: adapter,
    logger: logger,
    progressStore: progressStore,
    targetResolver: targetResolver,
    validationEngine: validationEngine,
    stepRunner: stepRunner,
    tutorialEngine: tutorialEngine,
    panelUi: panelUi
  };
}

function loadTutorialFromFile(filePath) {
  var io = arguments.length > 1 ? arguments[1] : null;
  if (!io || typeof io.readFileSync !== 'function') {
    throw Guard.createError(
      'E_TUTORIAL_LOAD_FAILED',
      'No file IO bridge provided. Pass tutorialObject directly or provide options.io.readFileSync.'
    );
  }
  var raw = io.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function boot(options) {
  var opts = options || {};
  var app = createTutorPanelApp(opts);

  var tutorial = opts.tutorialObject;
  if (!tutorial && opts.tutorialPath) {
    tutorial = loadTutorialFromFile(opts.tutorialPath, opts.io);
  }

  if (!tutorial) {
    throw new Error('No tutorial provided. Pass tutorialObject or tutorialPath.');
  }

  var fingerprint = opts.sceneFingerprint || SceneFingerprint.build(app.adapter);
  app.tutorialEngine.loadTutorialObject(tutorial, fingerprint);
  app.panelUi.mount();

  return app;
}

module.exports = {
  createTutorPanelApp: createTutorPanelApp,
  loadTutorialFromFile: loadTutorialFromFile,
  boot: boot
};
