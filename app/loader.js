// Connects hls.js to the bundled service (see service/relay.js), which fetches
// the stream over steadier connections than the TV's browser. The TV needs about
// 5 seconds to start the service, so until then the stream is fetched directly.
// In a normal browser there is no service and that never changes.
(function () {
  'use strict';

  var SERVICE = 'luna://org.quranradio.app.service/start';
  var DIRECT_ANSWER_MS = 1500; // direct requests often hang: ask again after this
  var bridge = null;  // kept: letting it go would end the subscription
  var starting = false; // the service has been asked for and has not replied
  var port = 0;       // 0 until the service is ready
  var direct = [];    // requests sent before that

  function isRunning(request) {
    var loader = request.loader;
    return loader.context === request.context && !loader.stats.loading.end;
  }

  function sendToService(request) {
    request.config.loadPolicy = request.policy;
    request.context.url = 'http://127.0.0.1:' + port + '/' + encodeURIComponent(request.url);
  }

  function sendDirectly(request, callbacks) {
    var again = { maxNumRetry: 12, retryDelayMs: 100, maxRetryDelayMs: 1000 };
    var onError = callbacks.onError;
    // hls.js gives up when a connection fails. Keep trying: the service is coming.
    callbacks.onError = function (error, ctx, details, stats) {
      if (starting && stats.retry < again.maxNumRetry) {
        request.loader.retry(again);
      } else {
        onError(error, ctx, details, stats);
      }
    };
    request.config.loadPolicy = {
      maxTimeToFirstByteMs: DIRECT_ANSWER_MS, maxLoadTimeMs: request.policy.maxLoadTimeMs,
      timeoutRetry: again, errorRetry: again
    };
    direct = direct.filter(isRunning).concat(request);
  }

  function connect() {
    if (!window.PalmServiceBridge || starting) { return; }
    if (bridge) { bridge.cancel(); }
    port = 0;
    starting = true;
    bridge = new window.PalmServiceBridge();
    bridge.onservicecallback = function (text) {
      var reply = JSON.parse(text);
      starting = false;
      port = reply.returnValue ? reply.port : 0;
      if (!port) { console.warn('stream service: ' + text); return; }
      direct.filter(isRunning).forEach(function (request) {
        var loader = request.loader;
        sendToService(request); // also used if hls.js retries
        // Without an answer so far, ask again through the service. These are
        // the steps of hls.js's own retry, so check them when updating hls.js.
        if (!loader.stats.loading.first) {
          loader.stats.retry = 0;
          loader.abortInternal();
          loader.resetInternalLoader();
          loader.loadInternal();
        }
      });
      direct = [];
    };
    bridge.call(SERVICE, JSON.stringify({ subscribe: true }));
  }

  // hls.js's own loader, with requests sent through the service.
  function StreamLoader(config) {
    var loader = new window.Hls.DefaultConfig.loader(config);
    if (!window.PalmServiceBridge) { return loader; }
    var load = loader.load;
    loader.load = function (context, loadConfig, callbacks) {
      var request = {
        loader: loader, context: context, url: context.url,
        config: loadConfig, policy: loadConfig.loadPolicy
      };
      var onSuccess = callbacks.onSuccess;
      callbacks.onSuccess = function (response, stats, ctx, details) {
        response.url = ctx.url = request.url; // relative addresses resolve against this
        onSuccess(response, stats, ctx, details);
      };
      if (port) {
        sendToService(request);
      } else {
        sendDirectly(request, callbacks);
      }
      load.call(loader, context, loadConfig, callbacks);
    };
    return loader;
  }

  window.StreamService = { connect: connect, Loader: StreamLoader };
}());
