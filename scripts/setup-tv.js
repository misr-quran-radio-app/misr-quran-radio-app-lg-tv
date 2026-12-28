'use strict';

// Connects to the TV, then packages, installs and opens the app.
//
//   npm run setup-tv                  asks for the TV's IP address if needed
//   npm run setup-tv -- 192.168.1.20  uses this address
//
// It can be run again at any time: steps that are already done are skipped.

const { spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');
const readline = require('readline');

const ROOT = path.join(__dirname, '..');
const TOOLS = path.join(ROOT, 'node_modules', '@webos-tools', 'cli', 'bin');
const DEVICE = 'tv'; // the npm scripts use this name too
const SSH_PORT = 9922;
const KEY_PORT = 9991;
const KEY_TRIES = 3;

function fail(message) {
  console.error('\n' + message);
  process.exit(1);
}

function step(text) { console.log('\n== ' + text); }

// Runs one of LG's tools. Quiet ones return their output instead of showing it.
function ares(tool, args, quiet) {
  const result = spawnSync(process.execPath, [path.join(TOOLS, 'ares-' + tool + '.js')].concat(args), {
    cwd: ROOT, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit'
  });
  return { ok: result.status === 0, output: result.stdout || '' };
}

function mustRun(tool, args) {
  if (!ares(tool, args).ok) { fail('This step failed. See the message above.'); }
}

function ask(question) {
  if (!process.stdin.isTTY) { fail('Run this in a terminal, so it can ask you: ' + question); }
  const input = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    input.on('SIGINT', () => process.exit(1));
    input.question(question, (answer) => { input.close(); resolve(answer.trim()); });
  });
}

async function askAddress(current) {
  for (;;) {
    const answer = await ask('TV\'s IP address' + (current ? ' [' + current + ']' : '') + ': ') || current;
    if (net.isIPv4(answer)) { return answer; }
    console.log('That is not an IP address. Example: 192.168.1.20');
  }
}

function isOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: host, port: port, timeout: 4000 });
    const finish = (open) => { socket.destroy(); resolve(open); };
    socket.on('connect', () => finish(true));
    socket.on('timeout', () => finish(false));
    socket.on('error', () => finish(false));
  });
}

function savedAddress() {
  const list = JSON.parse(ares('setup-device', ['--listfull'], true).output);
  const device = list.find((d) => d.name === DEVICE);
  return device ? device.deviceinfo.ip : '';
}

function isConnected() { return ares('device', ['--device', DEVICE, '--system-info'], true).ok; }

async function findTv() {
  const saved = savedAddress();
  let address = process.argv[2] || saved;
  if (address && !net.isIPv4(address)) { fail('"' + address + '" is not an IP address.'); }
  if (!address) {
    console.log('The Developer Mode app on the TV shows its IP address.');
    address = await askAddress('');
  }
  while (!await isOpen(address, SSH_PORT)) {
    console.log('\nNo answer from ' + address + '. Check that:\n' +
      '  - the TV is on, and on the same network as this computer\n' +
      '  - Dev Mode Status is on in the Developer Mode app\n' +
      '  - this is the address that app shows');
    address = await askAddress(address);
  }
  if (address !== saved) {
    const info = ['-i', 'host=' + address, '-i', 'port=' + SSH_PORT, '-i', 'username=prisoner'];
    if (!ares('setup-device', [saved ? '--modify' : '--add', DEVICE].concat(info), true).ok) {
      fail('The TV could not be saved. Try: npx ares-setup-device');
    }
  }
  console.log('Found the TV at ' + address);
  return address;
}

async function getKey(address) {
  for (let i = 0; i < KEY_TRIES; i += 1) {
    while (!await isOpen(address, KEY_PORT)) {
      await ask('Turn on Key Server in the Developer Mode app on the TV, then press Enter here. ');
    }
    console.log('Enter the passphrase shown in the Developer Mode app. It is case-sensitive.');
    ares('novacom', ['--device', DEVICE, '--getkey']); // reports success even if it failed
    if (isConnected()) { return; }
    console.log('\nThe TV did not accept that passphrase.');
  }
  fail('Could not connect. Turn Key Server off and on again on the TV, then run this again.');
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 20) {
    fail('LG\'s tools need Node.js 20 or newer. This is ' + process.version + '.');
  }
  if (!fs.existsSync(TOOLS)) {
    step('Getting LG\'s tools');
    const npm = spawnSync('npm install', { cwd: ROOT, stdio: 'inherit', shell: true });
    if (npm.status !== 0) { fail('npm install failed. See the message above.'); }
  }

  step('Connecting to the TV');
  const address = await findTv();
  if (!isConnected()) { await getKey(address); }
  console.log('Connected');

  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'appinfo.json'), 'utf8'));
  step('Installing version ' + app.version);
  mustRun('package', ['--no-minify', 'app', 'service', '-o', 'dist']);
  mustRun('install', ['--device', DEVICE, path.join('dist', app.id + '_' + app.version + '_all.ipk')]);

  step('Opening the app');
  mustRun('launch', ['--device', DEVICE, app.id]);
  console.log('\nDone. Press EXTEND in the Developer Mode app about once a month, or the TV removes the app.');
}

main().catch((err) => fail(err.message));
