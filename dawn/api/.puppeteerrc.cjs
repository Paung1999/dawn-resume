const { join } = require("node:path");

/**
 * Keep Puppeteer's downloaded Chrome inside the project folder. Hosts such as Render
 * keep only the project folder between build and run, so the default ~/.cache/puppeteer
 * would be gone by the time the API starts and PDF export would fail.
 */
module.exports = {
  cacheDirectory: join(__dirname, ".cache", "puppeteer")
};
