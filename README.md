# Clearpath

An ad-free arrow puzzle game for Android with endless levels, published by **The Solo Service Provider**.

Tap an arrow and it slides off the board in the direction it points. If another arrow is in the way, it bumps and you lose a heart. Clear every arrow to finish the level.

- **Endless levels.** Every level number builds its own board, and the same number always gives the same board.
- **Gets harder as you go.** Boards grow from 5×6 to 16×24 by about level 60. Arrows get longer and fewer of them can move at the start. After that, every level is a new board at that top difficulty.
- **Every 5th level is a hard level.** It uses a bigger board and a stronger trap layout.
- **Always solvable.** Boards are built in reverse, so a solution is guaranteed. Tests check levels 1–300 plus very late levels on every push.
- **More features:** 3 hearts per level, stars, hints (a flawless clear earns one), a daily puzzle, pinch-zoom on big boards, light and dark themes, sound and vibration toggles.
- **No ads, no accounts, no tracking.** The game works fully offline. Progress is stored on the device.

## Branding

Clearpath follows The Solo Service Provider brand rules in `brand-assets/BRAND-RULES.md`:

- **Palette:** charcoal `#0A0A0A`, weathered steel `#8A8F98`, burnished gold `#D4AF37` and electric blue `#0087FF`. Arrow colours are tints of these.
- **Type:** Rajdhani for headings and Inter for body text. Montra Bold, the brand headline font, isn't licensed yet, so Rajdhani stands in.
- **Logo:** the round gold THE SOLO SERVICE PROVIDER badge appears unaltered on the launch screen, in the menu and in the store listing. The app icon is the game's own arrow mark in brand colours, so it doesn't compete with the business logo.

## Project layout

| Path | What it is |
| --- | --- |
| `www/` | The game: plain HTML, CSS and JavaScript, no build step |
| `www/js/engine.js` | Level generator and solver |
| `www/js/game.js` | Rendering, input, progress, sound, Android integration |
| `android/` | Native Android project made by [Capacitor](https://capacitorjs.com) |
| `assets/` | Source art for the app icon and splash screens |
| `www/img/solo-badge.jpg` | The approved SOLO badge, downscaled from the 1254px master. Never edit or enlarge it. |
| `scripts/` | Generators for the icon, Play Store screenshots and feature graphic |
| `store/` | Play Store listing text, icon and screenshots |
| `tests/` | Generator unit tests and a browser playtest |

## Run it

```bash
npm install
npm run serve        # play in a browser at http://localhost:8080
npm test             # level generator tests
npm run test:e2e     # automated playtest (needs Playwright + Chromium)
```

## Build the Android app

You need Node 22+, Java 21 and the Android SDK (Android Studio installs it).

```bash
npm install
npm run android:debug     # -> android/app/build/outputs/apk/debug/app-debug.apk
npm run android:release   # -> android/app/build/outputs/bundle/release/app-release.aab
```

Copy changes from `www/` into the Android project with `npm run sync`. Open the project in Android Studio with `npx cap open android`.

**No Android setup?** Every push to `main` runs the **Android build** workflow on GitHub. Download the APK and AAB from the run's **Artifacts** section.

## Publish on Google Play

1. **Create a signing key once and keep it safe.** If you lose it, you can't update the app.
   ```bash
   keytool -genkey -v -keystore clearpath.keystore -alias clearpath -keyalg RSA -keysize 2048 -validity 10000
   ```
2. **Sign builds.** Pick one:
   - **Locally:** create `android/keystore.properties`. It's git-ignored.
     ```
     storeFile=/full/path/to/clearpath.keystore
     storePassword=...
     keyAlias=clearpath
     keyPassword=...
     ```
   - **On GitHub:** add these repository secrets: `ANDROID_KEYSTORE_BASE64` (output of `base64 -w0 clearpath.keystore`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`.
3. **Release with a version tag.** Google Play needs a higher version code on every upload. Don't edit it by hand; tag the commit instead:
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   ```
   The **Android build** workflow then:
   - sets the version name to `1.0.0` and the version code to `10000` (major×10000 + minor×100 + patch)
   - builds the signed AAB
   - creates a GitHub release with the AAB and a test APK attached

   Use `v1.0.1` for a fix and `v1.1.0` for new features. Minor and patch go up to 99.
4. **Set up the listing in the [Play Console](https://play.google.com/console).**
   - Create the app.
   - Upload the AAB to internal testing first.
   - Use the text, icon and screenshots in `store/`.
   - Privacy policy URL: `https://thesoloserviceprovider.com.au/privacy.html#clearpath`. It's added to the website's Privacy Notice in solo-commerce PR #76, and goes live when that's merged and deployed.
   - **Data safety:** the app collects and shares no data.
   - **Ads:** the app contains no ads.
5. **Package name.** It is `au.com.thesoloserviceprovider.clearpath`, matching the SOLO app's `au.com.thesoloserviceprovider.solo`. It can't change after publishing.
6. **Developer account.** Publish under the The Solo Service Provider Play Console account, never a WrightWayz one. Your brand rules keep the entities separate.
