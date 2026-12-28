// Connects hls.js to the bundled service (see service/relay.js), which fetches
// the stream over steadier connections than the TV's browser. In a normal
// browser there is no service and the stream is fetched directly.
(function () {
  'use strict';

  var SERVICE = 'luna://org.quranradio.app.service/start';
  var WAIT_MS = 6000;
  var bridge = null; // kept: letting it go would end the subscription
  var port = 0;

  // Calls back once, when the service is ready or is not available.
  function connect(callback) {
    var called = false;
    function finish() { if (!called) { called = true; callback(); } }
    if (!window.PalmServiceBridge) { finish(); return; }
    if (bridge) { bridge.cancel(); }
    port = 0;
    bridge = new window.PalmServiceBridge();
    bridge.onservicecallback = function (text) {
      var reply = JSON.parse(text);
      port = reply.returnValue ? reply.port : 0;
      if (!port) { console.warn('stream service: ' + text); }
      finish();
    };
    bridge.call(SERVICE, JSON.stringify({ subscribe: true }));
    setTimeout(finish, WAIT_MS);
  }

  // hls.js's own loader, with requests sent through the service.
  function StreamLoader(config) {
    var loader = new window.Hls.DefaultConfig.loader(config);
    if (!port) { return loader; }
    var load = loader.load;
    loader.load = function (context, loadConfig, callbacks) {
      var url = context.url;
      var onSuccess = callbacks.onSuccess;
      context.url = 'http://127.0.0.1:' + port + '/' + encodeURIComponent(url);
      callbacks.onSuccess = function (response, stats, ctx, details) {
        response.url = ctx.url = url; // relative addresses resolve against this
        onSuccess(response, stats, ctx, details);
      };
      load.call(loader, context, loadConfig, callbacks);
    };
    return loader;
  }

  window.StreamService = { connect: connect, Loader: StreamLoader };
}());
