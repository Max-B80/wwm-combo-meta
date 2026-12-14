# WWM Combo Meta

WWM Combo Meta is a React and TypeScript strategy hub for *World War Machine*. It provides an interactive battlefield and a starter area for tank merges and attack/defense combinations.

## Project history

The app began as a Vite React starter and was developed into the current strategy experience in these steps:

1. Added React Router pages for Home (`/`) and Merges & Combos VS (`/merges-and-combos-vs`), plus the shared responsive header.
2. Replaced the Home starter screen with a responsive battlefield scene using the supplied battlefield image. Tank movement, tracks, and attacks use the same field coordinate system as the image, so they stay aligned as the view resizes while the image keeps its aspect ratio.
3. Added a draggable top-down tank, parallel tread marks, click-to-bomb impacts, and layered fire, embers, scorch marks, and rising smoke.
4. Added a top-down idle soldier assembled from separate transparent hat and left/right boot cutouts. The soldier runs toward the tank, swings an axe, and runs over to attack again after the tank moves.
5. Built the Merges & Combos VS starter view with clickable Attack and Defense tank cutouts. Attack opens the “Infantry vs Heavy Tank” matchup. Its image has a subtle hover lift and opens in a full-screen viewer when clicked. Defense remains a placeholder for future matchup data.
6. Integrated Clerk sign-in and sign-out controls. Clerk mounts only when `VITE_CLERK_PUBLISHABLE_KEY` is configured; the header then shows a sign-in modal while signed out and the user identity with a sign-out control while signed in.

## Current routes and interactions

### Home (`/`)

- Responsive battlefield background with preserved image proportions and coordinate-aligned interactions.
- Drag the tank to move it and leave twin tread tracks with cleats.
- Click a battlefield location to move the tank toward it, leave tracks, and spawn a bomb impact with fire and smoke.
- An idle soldier walks toward the tank and attacks with an axe. After a tank move, the soldier follows and attacks again.
- Use the “Merges and Combos VS” button or the hamburger menu to open the strategy page.

### Merges & Combos VS (`/merges-and-combos-vs`)

- Attack and Defense are represented by clickable, transparent tank cutouts without cards or borders around the tanks.
- Attack opens “Infantry vs Heavy Tank”. Click its image to see the full-size view; close it with the Close button, by clicking the dark backdrop, or with Escape.
- Defense is an interactive placeholder until its matchup assets are ready.

## Local setup

Requirements: Node.js and npm.

```sh
npm install
cp .env.example .env.local
```

To enable Clerk, set `VITE_CLERK_PUBLISHABLE_KEY` in `.env.local` to the publishable key from your Clerk application. Restart the Vite dev server after changing environment variables. `.env.local` is ignored by Git; do not commit it. The browser app only uses the publishable key. Never put a Clerk secret key in frontend code or a `VITE_` variable.

If the key is blank or absent, the app still runs and shows a disabled Login control. Sign-in requires a valid key and a Clerk instance configured for the local or deployed application URL.

## Development commands

```sh
npm run dev       # start the Vite development server
npm run lint      # run ESLint
npm run build     # run TypeScript checks and create a production build
npm run preview   # serve the production build locally
```

There is no test runner configured in this project yet.

## Assets and styling

- `src/assets/war-battlefield-bg.jpg` supplies the Home battlefield background.
- `src/assets/tank-choice-cutout.png` is the transparent tank used for the Attack and Defense choices.
- `src/assets/hat-cutout.png`, `src/assets/left-cutout.png`, and `src/assets/right-cutout.png` form the layered soldier. The original source images are kept alongside the cutouts.
- `src/assets/infantry_heavy.jpeg.jpeg` supplies the Attack matchup image.
- Black Ops One is loaded from Google Fonts for the Home and Merges & Combos VS headings, with local CSS fallbacks.

The main app component and its styles live in `src/App.tsx` and `src/App.css`. Global styles and font variables are in `src/index.css`.
