# Turf Titans — Jersey

A responsive, single-page Next.js jersey personaliser built with TypeScript and React.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. For a production build, run `npm run build`; `npm start` serves the exported `out/` directory.

## Features

- Live player name and number printed over a navy jersey based on the supplied club reference.
- Adult sizes XS–3XL, with chest and length measurements transcribed from the supplied size chart.
- The supplied Turf Titans logo and a size-guide link with a clickable chart thumbnail.
- Half/full sleeve selection with a BDT 50 full-sleeve surcharge, and an explicit self-reported paid/not-paid choice.
- Bangladesh phone validation, required fields, and a final details check.
- Fresh form inputs on every load, with an automatic reset after a confirmed submission.
- Download a personalised PNG preview.
- Locally hosted fonts and images.

## Google Sheets submissions

The submission client is connected to the owner-authorized Google Apps Script deployment for the destination spreadsheet. A new phone number adds a row. Submitting an existing phone updates only Sleeve and Payment status in its original row, preserving all original jersey details. Bangladesh local and +880/880 phone formats are matched. Duplicate phone matches are rejected for manual resolution. Retries are protected by submission IDs and durable update receipts. See `integrations/google-sheets/README.md` for the exact spreadsheet, bound project, and configuration.

A success message appears only after the service confirms a row exists in the Sheet. Successful submissions clear the form and confirmation checkbox. Failed submissions keep the current input in memory for a retry. No input or receipt data is stored in localStorage or sessionStorage; previous app storage keys are removed on load. Retry IDs live only in memory for the current page.

## Assets

The original user-supplied jersey, model kit, and size-chart references are in `public/images/`. The live preview uses `public/images/jersey-back.png`, generated with the built-in image generation tool from the supplied jersey reference. Its prompt is preserved in `ASSETS.md`.

## Validation

`npm run typecheck` checks TypeScript. `npm run build` validates the production export. Desktop and mobile browser checks cover live changes, size selection, phone validation, form resets, fresh reloads, submission confirmation, and PNG export.
