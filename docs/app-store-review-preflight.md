# Noisers FC iOS App Store review preflight

Status: partially prepared. The support page and push-token disclosures are implemented locally; the support URL must be deployed before it is entered in App Store Connect. App Store Connect is not accessible from this session.

## Screenshots

`C:\Users\Admin\Downloads\img` contains 19 JPEGs, each 497 × 1080 pixels. They are too small for the required iPhone with Dynamic Island screenshot slot and appear to be compressed previews. Do not upscale or submit them as final store screenshots. Capture the actual app at full simulator/device resolution. The app is iPhone-only (`supportsTablet: false`), so no iPad screenshots are needed. Submit 3–5 screenshots showing the squad/home, player profile/stats, match detail, league or awards, and highlights. Apple requires at least one iPhone screenshot and that more than half show the app in use.

## Existing positives

- App icon is present at `mobile/assets/icon.png` (1024 × 1024).
- Public privacy policy exists at `https://noisersfc.com/privacy`.
- In-app squad profile deletion exists (player page → Edit profile → Delete my profile).
- Photo-library and motion permission strings explain their purpose; camera and microphone access are disabled.
- `mobile/app.json` includes a privacy manifest and declares encryption as non-exempt encryption not used.

## Must resolve before submission

1. Deploy the website change, confirm `https://noisersfc.com/support` loads with its support content, then enter that URL as the App Store Support URL. It provides `noisersfootball@gmail.com` and the club WhatsApp contact. The current live URL returns HTTP 200 but still serves the old site; it does not yet show the new support page.
2. Complete App Privacy answers in App Store Connect. Include name, email, phone, photos/videos, other user content, user ID, and device ID as applicable. Mark them linked to the user, not used for tracking, and collected for app functionality. Confirm retention answers against production behavior. The Expo push token is linked to the selected player or committee user and used for notifications. The native privacy manifest and local privacy policy now disclose that handling, but the live privacy page is not updated until deployment.
3. Provide a permanent demo path for review. The app requires either the shared squad passcode or committee credentials, and committee-only screens require a separate account. Add working credentials or an easily resettable review passcode in App Review Information, plus instructions for reaching both roles. Do not include real player contact data in the demo account.
4. Capture full-resolution screenshots from the submitted build. The provided WhatsApp JPEGs are 497 × 1080 and are not store-ready.
5. Test the production app and account APIs on a physical iPhone, including player passcode access, content loading, committee login, notifications opt-in/out, and player profile deletion. Use a disposable review player for deletion. Live endpoint access remains unverified from this environment.

## Suggested App Review Notes

Noisers FC is the official companion app for the Noisers five-a-side football club in Lekki, Lagos. Players can view the squad, their profile and match statistics, match sheets, league/awards content, and club highlights. Committee members can manage squad and match-day records. There are no paid digital features or subscriptions.

To review player features, choose “Squad pass” and enter the review passcode provided in the Sign-In Information field. Select the demo player when prompted. To review committee tools, switch to “Committee” and use the separate demo credentials provided below. The API is hosted at `https://api.noisersfc.com`; all core screens require network access. Profile deletion is available from a player's profile via Edit profile → Delete my profile. Push notifications are optional and may be declined.

Tested devices and OS versions: [fill in after device testing].

## Current release identifiers

- Version: 1.1.0
- iOS build: 20 (already changed locally from 19; confirm this is intentional and the uploaded build matches)
- Bundle ID: `com.noisersfc.app`
- App Store Connect app ID: `6848885141`

## Submission action

After the blockers above are resolved and the build/screenshots/metadata are attached, submit the version from App Store Connect. EAS Submit uploads a build; it does not by itself submit the version for App Review.
