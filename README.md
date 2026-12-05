# Netz Countdown

A Progressive Web App that counts down to today's visible sunrise (נץ החמה הנראה), using a calendar file each user imports on their own phone.

Live: https://samlizard.github.io/netz-countdown/

## For users

1. Open the link above in Safari on iPhone (or Chrome on Android).
2. Share → **Add to Home Screen**. Open the app from the new icon.
3. Tap **Import calendar file** and pick `zmanimData.json`. Do this once per year, when the new calendar comes out.

The calendar stays on the phone. Nothing is uploaded, and there is no account.

Open Settings (gear icon) to manage your calendar and prayer steps, choose a language, and adjust countdown colors. Under **Screen and battery → Advanced refresh settings**, choose when the countdown switches to one-second updates (20 seconds before the current target by default). The countdown stays visible after the last target by default; **Go dark after the last countdown** is optional. Existing saved preferences are preserved.

The landscape countdown fits on one screen without scrolling. The digits use as much of the available width and height as possible, with the clock details below. If you've added prayer steps, use the previous/next buttons or swipe horizontally to preview another step.

Prayer steps are timed relative to visible sunrise from your imported calendar, not a fixed clock time. If sunrise is at 06:30, a step set to 10 minutes before sunrise is at 06:20. Use **Copy as text** to share a list and **Paste a list** to bring it back; Paste also accepts the contents of an exported steps file.

### In another city for a day

Under **Settings → Sunrise time of a day**, enter the sunrise time for today or tomorrow. It replaces the calendar time for that day only, and the prayer steps follow it. A pencil mark next to the sunrise time shows that it was entered by hand. Turn on **Change it from the countdown screen** to edit it by tapping the sunrise time at the bottom of the countdown. This also works without a calendar file.

### Two profiles

**Settings → Profiles** gives you two sets of settings, for example a battery saver every day and a regular countdown when you need it. Each profile has its own prayer steps, display, and screen and battery settings, and you can rename both. The countdown uses the selected profile.

- **Go back to "Main" every day** (on by default): the second profile lasts for that day's countdown, and the first one comes back by itself 2 hours after sunrise. Turn it off to switch only by hand.
- **Switch button on the countdown screen**: one tap next to the gear icon changes profile.
- **Same in both profiles** (under Prayer steps, Countdown display, and Screen and battery): while it is on, a change in one profile is also made in the other. Turn it off for the parts you want to differ.

After the update, both profiles start as an exact copy of your current settings.

On a fresh iPhone Home Screen launch, tap **Keep screen on** if the button appears. The selected profile must have keep-awake enabled, and the countdown can use either an imported or a manually entered sunrise time.

## Getting a calendar file

The calendar file is made from the yearly PDF calendar of [Itim Labina](https://itimlabina.co.il/). The PDF is a paid product: communities that buy the printed calendar also receive the PDF.

If you have this PDF for your city and need it turned into a JSON file you can import here, open an issue at https://github.com/SamLizard/netz-countdown/issues and I will help you.

**Do not attach the PDF to the issue**, since issues are public. Send it privately by email to lizardesclave@gmail.com, and I will send you back the JSON file.

## For developers

See [docs/STANDARDS.md](docs/STANDARDS.md).

```
npm install
npm run dev        # http://localhost:4173
npm run build
npm run host       # after building, open the printed Network URL on a phone on the same Wi-Fi
npm run deploy     # build + publish dist to the gh-pages branch
```

The calendar data (`zmanimData.json`, PDFs) is private and must never be committed. It is in `.gitignore`.

Other docs:
- `shortcut/` contains the earlier Apple Shortcut version and its brief.
- `shortcut/FEATURE_PRAYER_STEPS.md` describes the planned multi-step prayer countdown.
