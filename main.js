const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    title: 'SiGuru SMAN 1 Cilamaya',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    }
  });

  // Load local built web app for standalone offline-first execution
  mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));

  // Hide default menu bar for clean native app experience
  mainWindow.setMenuBarVisibility(false);

  // Open external links in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
