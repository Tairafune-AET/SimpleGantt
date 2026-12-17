'use strict';

// Preview has one trusted document. The Gantt srcdoc stays sandboxed by
// its iframe attributes. No network navigation inside this application.
function allowFrameNavigation(url, isMainFrame, entryUrl) {
  return isMainFrame
    ? url === entryUrl || url.startsWith(entryUrl + '#')
    : url === 'about:srcdoc' || url === 'about:blank';
}

function windowPreferences(test = false) {
  return {
    nodeIntegration: false,
    nodeIntegrationInSubFrames: false,
    contextIsolation: true,
    sandbox: true,
    webSecurity: true,
    webviewTag: false,
    devTools: test,
    // Isolate test runs from both regular preview and current Research Gantt.
    partition: test ? 'labdesk-smoke' : 'persist:labdesk-preview-v1'
  };
}

module.exports = { allowFrameNavigation, windowPreferences };
