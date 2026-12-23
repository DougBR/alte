# Store listing

- `listing.json`: name, subtitle and descriptions in each language, for the App Store and Google Play.
- `captions.json`: the sentence above each screenshot.
- `images/`: made by `npm run images:store`, with `npm run server` running. Made-up players only.

`npm run build:store -- ios|android` builds the signed app into `build/`. The keys are in `~/.velha-signing`, never in the repo: without `velha-upload.jks` and its password, Android updates need Google to reset the key.
