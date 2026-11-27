# Колело на късмета

A frontend-only interview game built with JavaScript, **PixiJS 6.5.10** and Tween.js. The wheel and bonus level use the supplied artwork; the preview images are references, not baked game screens.

## Run

Use Node **24.21.0** (also recorded in `.nvmrc`). On Windows with NVM available, run `nvm use 24.21.0`.

```sh
npm.cmd ci
npm.cmd run dev
```

Open the localhost URL printed by Vite. On other shells, `npm` works in place of `npm.cmd`.

```sh
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

## Rules

- Balance starts at 1000 credits. Every paid spin costs a fixed 10 credits; cash prizes are credited at face value. The bet label is informational, with no bet selector.
- The wheel has 18 sectors: 16 cash prizes, FreeSpins, and BONUS, arranged in a fixed mixed order. Values and animation durations live in `src/config.js`. Scheduling and cheats find prizes by their value or type, so rearranging sectors preserves their behavior.
- Each block of 10 **paid** spins stops three times on the 10-credit sector and twice on the 20-credit sector. None of these five stops are adjacent, even across block boundaries. A valid arrangement is selected randomly before each block, and other positions use the remaining sectors.
- FreeSpins awards exactly three automatic, cash-only spins. They do not consume the paid-spin schedule. Their total appears after the third result. No retriggers or BONUS outcomes occur during free spins.
- BONUS shuffles three tiles of each color into nine positions. The player presses „Отвори“ to reveal a random remaining tile. Tiles are not directly clickable. The first collection of three ends the round: green ×2, blue ×4, red ×3, applied to the fixed 10-credit bet.
- Result messages block gameplay while visible. Hidden browser tabs pause the logical game clock. Refreshing resets all progress; there is no server or persistence.

## Code map

`rules.js` handles selection, shuffling, and landing-angle calculations without rendering. `game.js` owns the state machine and balance. `events.js` connects the controller to `view.js`, which draws Pixi scenes and advances Tween.js using the Pixi ticker. Input is accepted only in the corresponding idle or bonus state; animation completion events advance the game.

The states are loading → idle → spinning → resolving, followed by a result, free-spin announcement, or bonus. Bonus reveals temporarily lock input; the result returns to idle. Startup failures show a readable error instead of starting the controller.

## Local feature checks

Press **Cheat** while the game is idle, then choose **BONUS**, **FreeSpins**, or **0 win**. The choice immediately starts a normal five-second paid spin with that result. The menu is available in development and production builds, locks during active rounds, and respects the available balance. Cheat spins consume a paid schedule entry and bypass its distribution, so use normal spins when checking the ten-spin rule.

Development builds expose `window.wheelDebug` for inspecting the controller, events, and Pixi application. Use `?outcomes=3,10` to force FreeSpins on the first paid spin and BONUS on the second. Indices refer to the current mixed layout in `src/config.js`; index 8 is the zero-win sector. Overrides consume a scheduled paid entry and intentionally bypass its distribution; do not use them to verify the ten-spin rule.
