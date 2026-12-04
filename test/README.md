# Tests
End-to-end multiplayer run through the real public MQTT relay.

    npm i playwright-core jsqr pngjs && npx playwright install chromium
    node test/serve.js &            # serves the repo on http://localhost:8772
    node test/e2e.js http://localhost:8772/ first     # slides all at the start
    node test/e2e.js http://localhost:8772/ between   # slides before each battle

Optional env: CHROME=<browser binary>, PW=<path to playwright-core>, SHOTS=<screenshot dir>.
It hosts a game, joins 3 phones plus 2 that never finish joining (they get auto-assigned),
checks the QR decodes to the game link, plays 3 battles, recaps, then the two-step reveal.
