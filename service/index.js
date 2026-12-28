'use strict';

const Service = require('webos-service');
const relay = require('./relay');

const service = new Service('org.quranradio.app.service');
const ready = relay.start();
const activities = {};

// The app subscribes while it is open; that keeps this service running.
const start = service.register('start', (message) => {
  if (message.isSubscription) {
    service.activityManager.create('stream', (activity) => {
      activities[message.uniqueToken] = activity;
    });
  }
  ready.then(
    (port) => message.respond({ returnValue: true, port: port }),
    (err) => message.respond({ returnValue: false, errorText: err.message })
  );
});

start.on('cancel', (message) => {
  const activity = activities[message.uniqueToken];
  delete activities[message.uniqueToken];
  if (activity) { service.activityManager.complete(activity); }
});
