const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const resolveBrowserExecutable = () => {
  const configuredPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (configuredPath) {
    if (!fs.existsSync(configuredPath)) {
      throw new Error(`PUPPETEER_EXECUTABLE_PATH does not exist: ${configuredPath}`);
    }

    return configuredPath;
  }

  const candidates = [];
  if (process.platform === 'win32') {
    const installRoots = [
      process.env.ProgramFiles || 'C:\\Program Files',
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
      process.env.LOCALAPPDATA,
    ].filter(Boolean);

    for (const root of installRoots) {
      candidates.push(
        path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(root, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')
      );
    }
  }

  const systemBrowser = candidates.find((candidate) => fs.existsSync(candidate));
  if (systemBrowser) {
    return systemBrowser;
  }

  const puppeteerBrowser = puppeteer.executablePath();
  return fs.existsSync(puppeteerBrowser) ? puppeteerBrowser : null;
};

module.exports = resolveBrowserExecutable;
