const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('node:fs/promises');

if (require('electron-squirrel-startup')) {
  app.quit();
}

let mainWindow;
let isDirty = false;

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
    },
  });

  mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);

  mainWindow.on('close', (e) => {
    if (!isDirty) return;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['Cancel', 'Exit Without Saving'],
      defaultId: 0,
      cancelId: 0,
      title: 'Unsaved Changes',
      message: 'You have unsaved changes.',
      detail: 'Do you want to exit without saving?',
    });
    if (choice === 0) {
      e.preventDefault();
    }
  });
};

ipcMain.on('set-dirty', (event, value) => {
  isDirty = value;
});

ipcMain.handle('save-file', async (event, jsonString) => {
  try {
    const result = await dialog.showSaveDialog({
      title: 'Save Dashboard',
      defaultPath: 'gm-console-save.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    await fs.writeFile(result.filePath, jsonString, 'utf-8');
    isDirty = false;
    return { ok: true, path: result.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('load-file', async () => {
  try {
    const result = await dialog.showOpenDialog({
      title: 'Load Dashboard',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return { ok: false, canceled: true };
    const contents = await fs.readFile(result.filePaths[0], 'utf-8');
    isDirty = false;
    return { ok: true, data: contents };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});