# Test BandUp through localhost

## Recommended method

1. Install the current LTS version of Node.js if it is not already installed.
2. Open Terminal.
3. Type `cd `, including the space, then drag the BandUp project folder into
   the Terminal window and press Return.
4. Run `npm run dev`.
5. Open `http://localhost:5500/BandUp-1.html` in Chrome, Safari, or Firefox.
6. Keep Terminal open while testing. Press Control+C in Terminal to stop.

No package installation is required because the local server uses only Node.js
built-in features. It listens only on this computer at 127.0.0.1.

## Python alternative

From the BandUp project folder, run:

`python3 -m http.server 5500 --bind 127.0.0.1`

Then open `http://localhost:5500/BandUp-1.html`.
