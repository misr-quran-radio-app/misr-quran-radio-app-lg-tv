'use strict';

// Local relay between the app and the station's servers.
//
// The TV's browser drops all its connections every few seconds, and some of the
// station's servers refuse about half of all new ones. This relay keeps its own
// connections open and prefers the servers that answer. It remembers them in a
// file, so the next launch starts with a good one.

const dns = require('dns');
const fs = require('fs');
const http = require('http');
const https = require('https');
const net = require('net');
const path = require('path');

const ALLOWED_HOST = /^[a-z0-9-]+\.webvideocore\.net$/;
const DNS_HOST = 'cdnvideo.webvideocore.net';
const SAVE_FILE = path.join(__dirname, 'servers.json');
const DNS_EVERY_MS = 10000;
const NEXT_TRY_MS = 600;     // no answer yet: also try another server
const TRY_TIMEOUT_MS = 4000;
const GIVE_UP_MS = 12000;
const BAD_FOR_MS = 60000;    // avoid a server for this long after a failure
const FORGET_MS = 600000;    // forget servers DNS no longer returns

const servers = new Map();   // ip -> { ip, agent, seenAt, failedAt, answeredAt }

let saved = '';

function addServer(ip) {
  if (!servers.has(ip)) {
    servers.set(ip, {
      ip: ip, failedAt: 0, answeredAt: 0, seenAt: 0,
      agent: new https.Agent({ keepAlive: true, maxFreeSockets: 2 })
    });
  }
  servers.get(ip).seenAt = Date.now();
}

// The file lists the servers that answered, best first.
function restore() {
  try {
    saved = fs.readFileSync(SAVE_FILE, 'utf8');
    const ips = JSON.parse(saved).filter((ip) => net.isIPv4(ip));
    ips.forEach((ip, i) => {
      addServer(ip);
      servers.get(ip).answeredAt = ips.length - i; // keeps the order; any new answer beats it
    });
  } catch (e) {
    saved = ''; // first launch, or a damaged file
  }
}

function save() {
  const text = JSON.stringify(ranked().filter((s) => s.answeredAt).map((s) => s.ip));
  if (text === saved || text === '[]') { return; }
  saved = text;
  fs.writeFile(SAVE_FILE, text, (err) => {
    if (err) { console.warn('servers not saved: ' + err.message); }
  });
}

function findServers() {
  // Each lookup returns one server, so the list builds up over time.
  dns.lookup(DNS_HOST, { family: 4 }, (err, ip) => {
    const now = Date.now();
    if (!err) { addServer(ip); }
    servers.forEach((s) => {
      if (now - s.seenAt > FORGET_MS && now - s.answeredAt > FORGET_MS) {
        s.agent.destroy();
        servers.delete(s.ip);
      }
    });
  });
}

// Servers without a recent failure first, then the one that answered last.
function ranked() {
  const now = Date.now();
  const bad = (s) => (now - s.failedAt < BAD_FOR_MS ? s.failedAt : 0);
  return Array.from(servers.values())
    .sort((a, b) => bad(a) - bad(b) || b.answeredAt - a.answeredAt);
}

function relay(target, res) {
  const tries = [];
  let count = 0;
  let done = false;
  let nextTimer = null;

  function finish() {
    done = true;
    clearTimeout(nextTimer);
    clearTimeout(giveUp);
  }

  const giveUp = setTimeout(() => {
    finish();
    tries.forEach((t) => t.abort());
    res.writeHead(504);
    res.end();
  }, GIVE_UP_MS);

  function tryNext() {
    if (done) { return; }
    clearTimeout(nextTimer);
    nextTimer = setTimeout(tryNext, NEXT_TRY_MS);
    const list = ranked();
    if (!list.length) { findServers(); return; }
    const server = list[count % list.length];
    count += 1;

    const req = https.get({
      host: server.ip, servername: target.hostname, path: target.pathname + target.search,
      headers: { Host: target.hostname }, agent: server.agent
    });
    let failed = false;
    const timer = setTimeout(() => { fail(); req.abort(); }, TRY_TIMEOUT_MS);
    req.server = server;
    tries.push(req);

    function fail() {
      clearTimeout(timer);
      if (failed || done) { return; }
      failed = true;
      server.failedAt = Date.now();
      tryNext();
    }

    req.on('error', fail);
    req.on('response', (upstream) => {
      clearTimeout(timer);
      server.answeredAt = Date.now();
      server.failedAt = 0;
      if (done) { upstream.resume(); return; }
      if (upstream.statusCode >= 500) { upstream.resume(); fail(); return; }
      finish();
      // Servers that were asked earlier and are still silent count as failing.
      tries.slice(0, tries.indexOf(req)).forEach((t) => {
        if (t.server !== server) { t.server.failedAt = Date.now(); }
      });
      tries.forEach((t) => { if (t !== req) { t.abort(); } });
      const headers = {};
      ['content-type', 'content-length'].forEach((h) => {
        if (upstream.headers[h]) { headers[h] = upstream.headers[h]; }
      });
      res.writeHead(upstream.statusCode, headers);
      upstream.on('aborted', () => res.destroy());
      upstream.pipe(res);
    });
  }

  res.on('close', () => {
    if (!done) { finish(); tries.forEach((t) => t.abort()); }
  });
  tryNext();
}

function start() {
  restore();
  findServers();
  setInterval(() => { findServers(); save(); }, DNS_EVERY_MS);
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    let target;
    try {
      target = new URL(decodeURIComponent(req.url.slice(1)));
    } catch (e) {
      target = null;
    }
    if (req.method !== 'GET' || !target || target.protocol !== 'https:' || !ALLOWED_HOST.test(target.hostname)) {
      res.writeHead(403);
      res.end();
      return;
    }
    relay(target, res);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

module.exports = { start: start, servers: servers };
