# Quran Radio for LG TV

An unofficial LG webOS TV app that plays the live audio of
[إذاعة القرآن الكريم من القاهرة](https://misrquran.gov.eg/home) (Quran Radio, Cairo).

It shows the current programme with a progress bar, today's programme list, prayer times, a digital clock, and the Gregorian and Hijri dates. Two buttons control the sound, Refresh and Stop/Play, and the app reconnects by itself if the stream drops. On the remote, Up and Down scroll the list. The moon button opens night mode, a dark screen with only the clock, the current programme and the next prayer. The remote's colour buttons work too: blue stops or plays, yellow refreshes, green opens night mode and red opens the settings.

Tested on webOS 22 (Chromium 87).

## Requirements

- Node.js and npm. LG recommends Node 14–16 for its tools; Node 24 has worked for this project.
- Google Chrome, for testing on a computer
- An [LG Developer account](https://webostv.developer.lge.com)
- An LG TV on the same network as the computer

## Set up

```
npm install
```

## Test in Chrome

```
google-chrome app/index.html
```

Chrome may block sound until you press Play (تشغيل). The arrow keys and Enter act as the TV remote.

## Connect the TV (once)

1. On the TV, install **Developer Mode** from the LG store and sign in.
2. Turn on **Dev Mode Status**. The TV reboots.
3. Open Developer Mode again and turn on **Key Server**.
4. On the computer, replace `TV_IP` with the TV's IP address and run:

   ```
   npx ares-setup-device --add tv -i "host=TV_IP" -i "port=9922" -i "username=prisoner"
   npx ares-novacom --device tv --getkey
   ```

   Enter the passphrase shown on the TV. It is case-sensitive.

The npm scripts expect the device to be named `tv`.

## Install on the TV

```
npm run package
npm run install-tv
npm run launch-tv
```

To open the debugger for the app running on the TV:

```
npm run inspect-tv
```

Developer Mode expires. Press **EXTEND** in the Developer Mode app before the time runs out, or the TV removes the app.

## Project files

| File | Purpose |
|---|---|
| `app/config.js` | Addresses, Hijri date adjustment |
| `app/app.js` | Playback, reconnecting and remote keys |
| `app/clock.js` | Cairo time, clock and dates |
| `app/schedule.js` | Programme list, current programme and progress |
| `app/night.js` | Night mode |
| `app/city.js` | The cities in Egypt for the prayer times, and choosing one |
| `app/prayers.js` | Prayer times, the current prayer and the countdown to the next |
| `app/visualizer.js` | Bars that move with the sound |
| `app/settings.js` | Settings window: screensaver on or off, colour theme |
| `app/autoclose.js` | Closes the app after a chosen time |
| `app/loader.js` | Sends stream requests directly at first, then through the service |
| `service/relay.js` | Fetches the stream over steady connections to the station's servers |
| `service/index.js`, `service/services.json` | Runs the relay as a webOS service |
| `app/index.html`, `app/style.css` | The screen |
| `app/appinfo.json` | App ID, name and version |
| `app/lib/` | Bundled copy of [hls.js](https://github.com/video-dev/hls.js) and its license |

## Good to know

- **The stream stops working everywhere:** the station may have changed its address. Update it in `app/config.js`.
- **Why hls.js:** the built-in HLS player on webOS 22 hangs on this stream without an error. It is only used if hls.js is not supported.
- **Why there is a service:** the test TV's browser dropped all its connections every few seconds, and some of the station's servers refuse about half of all new ones. Together that caused long silences. The service runs outside the browser, keeps its connections open and prefers the servers that answer. It saves them in a file for the next launch.
- **How the sound starts quickly:** the TV needs about 5 seconds to start the service, so the app fetches the stream directly until then and moves to the service when it is ready.
- **In Chrome there is no service:** the stream is fetched directly, so test connection problems on the TV.
- **The sound is about 25 seconds behind live:** that buffer covers short interruptions.
- **All times are Cairo time:** the app calculates Egypt's summer time itself, because webOS 22 does not know it returned in 2023.
- **The Hijri date is one day off:** it is calculated and can differ from the official date in Egypt. Set `hijriOffsetDays` in `app/config.js` to `1` or `-1`.
- **The broadcast day starts around 1 AM:** until then the app shows the previous day's list.
- **Turning the screensaver off:** webOS shows no screensaver over full-screen video, so the app makes the stream's hidden video full screen behind its own screen.
- **Changing the version:** update it in `app/appinfo.json`, and in both `version` and the `install-tv` script in `package.json`.
