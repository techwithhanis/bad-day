/** The page served by the terminal app. */
export const screen = (conditions) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bad Day</title><body data-conditions="${JSON.stringify(conditions).replace(/"/g, '&quot;')}"><script type="module" src="web.js"></script></body></html>`;
