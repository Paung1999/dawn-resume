import fs from "node:fs";
import pLimit from "p-limit";
import puppeteer from "puppeteer";
import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

function resolveBrowserExecutable() {
  const candidates = [
    env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROME_PATH,
    puppeteer.executablePath(),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  ].filter((candidate): candidate is string => Boolean(candidate));
  const executablePath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!executablePath) {
    throw new AppError(503, "PDF_BROWSER_UNAVAILABLE", "PDF export is unavailable because Chrome or Chromium is not installed on the API server.");
  }
  return executablePath;
}

/** Each export launches a full Chromium process, so only a few may run at once across all users. */
export const PDF_EXPORT_CONCURRENCY = 2;
export const PDF_EXPORT_MAX_QUEUE = 8;
const pdfExportLimit = pLimit(PDF_EXPORT_CONCURRENCY);

export function renderBuilderResumePdf(printUrl: string): Promise<Uint8Array> {
  if (pdfExportLimit.activeCount >= PDF_EXPORT_CONCURRENCY && pdfExportLimit.pendingCount >= PDF_EXPORT_MAX_QUEUE) {
    return Promise.reject(new AppError(503, "PDF_EXPORT_BUSY", "PDF export is busy right now. Try again in a minute."));
  }
  return pdfExportLimit(() => renderPdfWithBrowser(printUrl));
}

async function renderPdfWithBrowser(printUrl: string) {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: resolveBrowserExecutable(),
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  try {
    const page = await browser.newPage();
    await page.emulateMediaType("print");
    await page.goto(printUrl, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-resume-print-ready="true"]', { timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    // A profile photo arrives as a data URL; make sure it has decoded before the page is printed.
    await page.evaluate(() => Promise.all(Array.from(document.images, (image) => image.complete ? undefined : image.decode().catch(() => undefined))));
    return await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true
    });
  } finally {
    await browser.close();
  }
}
