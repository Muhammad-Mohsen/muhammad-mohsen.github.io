> **Tip:** in VS Code, press `Ctrl+Shift+V` to open this file as a preview.

# Tests

Browser tests for the app logic. No dependencies, no build step.

## Run

1. Serve the `web/` folder with any static server (for example `npx serve web`).
2. Open `tests/index.html` in the browser.
3. The page shows how many tests passed and failed. A failing test shows the expected and the actual value.

## Add a test

1. Write it in a `*.test.js` file with `test(name, fn)` and `expect(actual).toBe(expected)` from `test-lib.js`.
2. Add the file to `index.html` as `<script type="module" src="./your-file.test.js">`.
3. Write the expected value from the correct logic (the calendar or the rule), never from what the code returns.
