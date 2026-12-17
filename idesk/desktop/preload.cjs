'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const call=(method,...args)=>ipcRenderer.invoke('labdesk:gantt',method,...args);
contextBridge.exposeInMainWorld('iDeskPreview',Object.freeze({capture:rect=>ipcRenderer.invoke('idesk:quick-preview',rect)}));
contextBridge.exposeInMainWorld('iDeskClipboard',Object.freeze({
  copyNumber:text=>ipcRenderer.invoke('idesk:copy-number',text),
  copyText:text=>ipcRenderer.invoke('idesk:copy-text',text),
}));
contextBridge.exposeInMainWorld('labDeskGantt',Object.freeze({
  read:()=>call('read'),write:(text,revision)=>call('write',text,revision),
  chooseImport:()=>call('chooseImport'),previewLegacy:text=>call('previewLegacy',text),
  commitImport:token=>call('commitImport',token),cancelImport:token=>call('cancelImport',token),
  info:()=>call('info'),
  exportPng:(bytes,name)=>call('exportPng',bytes,name),
}));
