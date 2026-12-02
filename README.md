# DateHover

Select a date or time on any web page and hold <kbd>Ctrl</kbd>: a mini calendar pops up right under it.
Release <kbd>Ctrl</kbd> and it's gone. Works in Chrome, Opera, Opera GX, Edge and Brave.

<p align="center">
  <img src="docs/demo.svg" width="760" alt="DateHover demo: select a date, hold Ctrl, a mini calendar pops up">
</p>

- **Date** → month calendar with the date filled in, today outlined, and a corner badge: *in 9 days*, *3 days ago*.
- **Time** → 7-segment digital clock with the time left: *in 2h 36m*.
- **Both** → calendar plus clock, badge shows the total: *in 22d 4h*.
- **Light & dark** → follows your system / browser theme automatically:

<p align="center">
  <img src="docs/images/light.png" width="380" alt="Popup in light theme">
  <img src="docs/images/dark.png" width="380" alt="Popup in dark theme">
</p>

## Supported formats

English and Turkish, case-insensitive:

| | Examples |
|---|---|
| Month names | `Dec 11` · `dec11` · `December 11th, 2026` · `11 Aralık` · `11aralık` · `11Aralık` |
| Numeric | `11.12.2026` · `11/12/26` · `2026-12-11` |
| Relative | `today` · `tomorrow` · `yesterday` · `bugün` · `yarın` · `dün` |
| Time | `14:30` · `2:30 pm` · `3pm` · `saat 15` |

No year means the current year.

## Panel language

Dates are always recognized in both languages, but the panel itself always speaks one language.
By default it follows your browser language. To change it, click the DateHover icon in the toolbar
and pick **Automatic**, **English** or **Türkçe**.

## Install

1. Download the latest `DateHover-vX.Y.Z.zip` from [Releases](../../releases/latest) and extract it somewhere permanent.
2. Open `opera://extensions` (or `chrome://extensions`, `edge://extensions`).
3. Turn on **Developer mode** → **Load unpacked** → select the extracted `DateHover` folder.
4. Refresh any open tabs.

**Opera tip:** to use it on Google/Bing results, open the extension's **Details** and enable
**Allow access to search page results**.

## Privacy

Only the `storage` permission, used to remember your language choice. No network requests, no tracking; everything runs locally on the page.

## License

[MIT](LICENSE)
