# Apex Drive

A foreground GPS speedometer for iOS and Android. Tap **Enable GPS** for speed in km/h. Tap **Arm timer** at a standstill to record a run. A single launch measures 0–60 km/h, 0–100 km/h and 402.336 metres. Session stats and results stay in memory on the device.

## Run locally

Use Node 22 or newer. Run `npm start` and open http://localhost:5173. The browser preview needs localhost or HTTPS and location access for real measurements. Run `npm test` for the timing checks.

## Build for phones

Install dependencies with `npm install`. Use Capacitor 8 with Xcode 26+ for iOS or Android Studio 2025.2.1+ and the Android SDK (API 36) for Android.

- iOS — run `npm run native -- ios`, then `npx cap open ios`. Select a signing team and a device in Xcode and run the app.
- Android — run `npm run native -- android`, then `npx cap open android`. Select a device in Android Studio and run the app.

The native commands generate or sync each platform project, bundle the native GPS plugin and configure location permissions. Run them again after changing the dashboard.

## Measurements

Use precise location with the app visible. GPS speed is preferred, with movement between fixes as a fallback. Timing estimates use the final stationary sample as the start and interpolate milestone crossings between fixes. Quarter-mile distance accumulates successive GPS segments. Sample cadence, turns, and location error affect precision. The timer requires a new stationary start after a signal gap. Backgrounding the app pauses tracking.
