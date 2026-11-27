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
- Bangladesh phone validation, required fields, and a final details check.
- Save, restore, and remove a single jersey record on the current device using localStorage.
- Download a personalised PNG preview or an Excel-compatible CSV of saved details.
- Locally hosted fonts and images.

## Current data behaviour

This is the frontend implementation. Saving only writes to the current browser's localStorage. It does not send details to the club, collect submissions from other devices, or append rows to a shared Excel workbook.

For automatic shared Excel collection, add a server endpoint and a server-side Microsoft Graph integration for a workbook in OneDrive or SharePoint. The deployment would need a server runtime rather than the current static export. Keep all credentials on the server. Alternatively, collect to a Google Sheet and export to Excel. The user has deferred this integration until after frontend review.

CSV files are not typed workbooks. When importing the CSV into Excel, import the Phone column as text to retain leading zeros.

## Assets

The original user-supplied jersey, model kit, and size-chart references are in `public/images/`. The live preview uses `public/images/jersey-back.png`, generated with the built-in image generation tool from the supplied jersey reference. Its prompt is preserved in `ASSETS.md`.

## Validation

`npm run typecheck` checks TypeScript. `npm run build` validates the production export. Desktop and mobile browser checks cover live changes, size selection, phone validation, device save/restore/removal, CSV export, and PNG export.
