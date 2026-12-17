'use strict';

const { app, BrowserWindow, session, ipcMain, dialog, clipboard, nativeImage } = require('electron');
const { createPngExporter } = require('./png-export.cjs');
const { join, basename, resolve } = require('node:path');
const fs = require('node:fs/promises');
const { createGanttStorage } = require('./gantt-storage.cjs');
const { initialGantt } = require('./gantt-model.cjs');
const { pathToFileURL } = require('node:url');
const { allowFrameNavigation, windowPreferences } = require('./policy.cjs');
const preview = join(__dirname, '..', 'renderer', 'index.html');
const entryUrl = pathToFileURL(preview).href;
const smoke = process.argv.includes('--smoke');
if(smoke&&['1','1.25'].includes(process.env.IDESK_TEST_SCALE))app.commandLine.appendSwitch('force-device-scale-factor',process.env.IDESK_TEST_SCALE);
let mainWindow;
let ganttStorage;
let smokeDirectory=smoke?(process.env.IDESK_SMOKE_PROFILE?resolve(process.env.IDESK_SMOKE_PROFILE):require('node:fs').mkdtempSync(join(app.getPath('temp'),'idesk-smoke-'))):undefined;
const smokeOutput=smoke?(app.isPackaged?join(smokeDirectory,'artifacts'):join(__dirname,'..','.tmp')):null;
let smokeSource;
const smokeClipboardValues=[];
const smokePngChoices=[];
const smokePngRequests=[];
// Preserve the existing profile and Gantt data through the display-name change.
app.setPath('userData',smoke?smokeDirectory:join(app.getPath('appData'),'Lab Desk Preview'));
app.setName('iDesk');

async function setupGantt() {
  require('./quick-preview.cjs')({ipcMain,getWindow:()=>mainWindow,entryUrl});
  const exportPng=createPngExporter({
    choose:async name=>{
      if(smoke){smokePngRequests.push(name);return smokePngChoices.shift()||{canceled:true};}
      return dialog.showSaveDialog(mainWindow,{title:'GanttをPNGで保存',defaultPath:name,
        filters:[{name:'PNG画像',extensions:['png']}],properties:['showOverwriteConfirmation','createDirectory']});
    },
    decode:bytes=>{const image=nativeImage.createFromBuffer(bytes);return image.isEmpty()?null:image.getSize();},
  });
  ipcMain.handle('idesk:copy-text',(event,text)=>{
    if(event.sender!==mainWindow?.webContents||event.senderFrame!==event.sender.mainFrame||
      !allowFrameNavigation(event.senderFrame.url,true,entryUrl))throw Error('許可されていない呼び出しです。');
    if(typeof text!=='string'||!text.trim()||text.length>16384||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))throw Error('コピーする式が不正です。');
    if(smoke)smokeClipboardValues.push(text);else clipboard.writeText(text);
    return true;
  });
  ipcMain.handle('idesk:copy-number',(event,text)=>{
    if(event.sender!==mainWindow?.webContents||event.senderFrame!==event.sender.mainFrame||
      !allowFrameNavigation(event.senderFrame.url,true,entryUrl))throw Error('許可されていない呼び出しです。');
    if(typeof text!=='string'||text.length>128||!Number.isFinite(Number(text))||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))throw Error('コピーする数値が不正です。');
    if(smoke)smokeClipboardValues.push(text);else clipboard.writeText(text);
    return true;
  });
  // Test data never shares a directory with either application or the preview.
  ganttStorage=createGanttStorage(smoke?smokeDirectory:join(app.getPath('appData'),'Lab Desk Preview','data'));
  if(smoke){
    const data=initialGantt();data.workspace.name='取込テストの計画';
    data.settings.appearance='light';
    data.themes=[{id:'theme-1',name:'取込テーマ',color:'c4',order:0,collapsed:false}];
    data.tasks=[{id:'task-1',themeId:'theme-1',name:'取込タスク',kind:'task',start:'2026-12-15',end:'2026-12-20',status:'doing',order:0}];
    smokeSource=JSON.stringify(data);
    await fs.writeFile(join(smokeDirectory,'取込元.json'),smokeSource);
  }
  ipcMain.handle('labdesk:gantt',async(event,method,...args)=>{
    if(event.sender!==mainWindow?.webContents||event.senderFrame!==event.sender.mainFrame||
      !allowFrameNavigation(event.senderFrame.url,true,entryUrl))throw Error('許可されていない呼び出しです。');
    switch(method){
      case 'exportPng':return exportPng(args[0],args[1]);
      case 'info':return {filePath:ganttStorage.filePath};
      case 'read':return JSON.stringify(await ganttStorage.read());
      case 'write':return ganttStorage.write(args[0],args[1]);
      case 'previewLegacy':return ganttStorage.prepare(args[0],'旧プレビューのコピー');
      case 'chooseImport':{
        const selected=smoke?{canceled:false,filePaths:[join(smokeDirectory,'取込元.json')]}:
          await dialog.showOpenDialog(mainWindow,{title:'Gantt JSONをコピーして取り込む',properties:['openFile'],filters:[{name:'Gantt JSON',extensions:['json']}]});
        if(selected.canceled||!selected.filePaths[0])return null;
        const source=selected.filePaths[0];
        if(resolve(source).toLowerCase()===resolve(ganttStorage.filePath).toLowerCase())throw Error('現在の保存先と同じファイルです。別のファイルを選択してください。');
        const handle=await fs.open(source,'r');
        try{
          const stat=await handle.stat();
          if(!stat.isFile()||stat.size>8*1024*1024)throw Error('8 MiB以内のJSONファイルを選択してください。');
          return await ganttStorage.prepare(await handle.readFile('utf8'),basename(source));
        }finally{await handle.close();}
      }
      case 'commitImport':return ganttStorage.commit(args[0]);
      case 'cancelImport':ganttStorage.cancel(args[0]);return null;
      default:throw Error('未対応の操作です。');
    }
  });
}

function window() {
  if (mainWindow) return mainWindow;
  const webPreferences = {...windowPreferences(smoke),...(smoke?{backgroundThrottling:false}:{}),
    ...(smoke&&process.env.IDESK_SMOKE_PROFILE?{partition:'persist:idesk-install-test'}:{}),preload:join(__dirname,'preload.cjs')};
  const ses = session.fromPartition(webPreferences.partition);
  ses.setPermissionCheckHandler(() => false);
  ses.setPermissionRequestHandler((_wc, _kind, cb) => cb(false));
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_details, cb) => cb({ cancel: true }));
  const win = new BrowserWindow({
    width: 1360,
    height: 920,
    minWidth: 760,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#eeedf0',
    icon: join(__dirname,'..','build',process.platform==='win32'?'iDesk-Prism-Windows.png':'iDesk-Prism.png'),
    title: 'iDesk',
    webPreferences
  });
  mainWindow = win;
  const contents = win.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-attach-webview', (e) => e.preventDefault());
  contents.on('will-navigate', (e, url) => {
    if (!allowFrameNavigation(e.url ?? url ?? '', true, entryUrl)) e.preventDefault();
  });
  contents.on('will-frame-navigate', (e) => {
    if (!allowFrameNavigation(e.url, e.isMainFrame, entryUrl)) e.preventDefault();
  });
  win.once('ready-to-show', () => { if (!smoke) win.show(); });
  let closing=false,allowClose=false;
  win.on('close',event=>{
    if(allowClose||smoke||!contents.mainFrame.frames.some(frame=>frame.url==='about:srcdoc'))return;
    event.preventDefault();
    if(closing)return;
    closing=true;
    (async()=>{
      try{
        await contents.executeJavaScript('window.labDeskFinishGantt()');
        allowClose=true;win.close();
      }catch(error){
        if(win.isDestroyed())return;
        const answer=await dialog.showMessageBox(win,{type:'warning',title:'Ganttの保存を確認できません',
          message:'編集を続けて保存状態を確認してください。',detail:String(error.message||error),
          buttons:['編集を続ける','保存せず終了'],defaultId:0,cancelId:0});
        if(answer.response===1){allowClose=true;win.destroy();}
      }finally{closing=false;}
    })();
  });
  win.on('closed', () => { mainWindow = undefined; });
  return win;
}

async function run() {
  const win = window();
  const errors = [];
  win.webContents.on('preload-error', (_e, _path, err) => errors.push(String(err)));
  win.webContents.on('render-process-gone', (_e, details) => {
    if (smoke) { console.error('Renderer terminated:', details.reason); app.exit(1); }
  });
  await win.loadFile(preview);
  if (!smoke) return;
  await fs.mkdir(smokeOutput,{recursive:true});
  if(process.argv.includes('--morning-interactions')){await require('./morning-interaction-smoke.cjs')(win,smokeOutput);app.exit(0);return;}
  if(process.argv.includes('--morning')){await require('./morning-smoke.cjs')(win,smokeOutput);app.exit(0);return;}
  if(process.argv.includes('--quick-stage')){await require('./quick-stage-smoke.cjs')(win,smokeOutput);app.exit(0);return;}
  if(process.argv.includes('--integrated-interactions')){await require('./integrated-interaction-smoke.cjs')(win,smokeOutput);app.exit(0);return;}
  const integratedChecks=await require('./integrated-smoke.cjs')(win,smokeOutput);
  const result = await win.webContents.executeJavaScript(`
    (async () => {
      const click = id => choose(id);
      const tabs = document.querySelectorAll('[data-tab]').length;
      // Assertions below use Japanese captions; keep interrupted test profiles deterministic.
      window.iDeskLanguage.set('ja');
      const initialAppearance={theme:document.documentElement.dataset.theme,stored:localStorage.getItem('idesk.appearance')};
      const empty=()=>!document.querySelector('#smithSvg *, #smithMini *')&&document.getElementById('smithSave').disabled&&document.getElementById('sp').disabled&&document.getElementById('smithLegendLine').hidden;
      const initiallyEmpty=empty()&&!document.getElementById('smithSample');
      document.getElementById('openCart').click();
      document.getElementById('smithMini').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
      const load = async (text, name) => {
        const input = document.getElementById('sf');
        const transfer = new DataTransfer();
        transfer.items.add(new File([text], name));
        input.files = transfer.files;
        await input.onchange({ target: input });
      };
      await load('bad','bad.txt');
      const emptyOnError=empty();
      await load('# MHz S RI R 75\\n1000 .3 -.4\\n2000 0 0', '測定 data.s1p');
      document.getElementById('smithExtToggle').click();
      const max = document.querySelector('[data-extreme=Max]');
      const maxVisible = !!max && getComputedStyle(max).display !== 'none';
      const imported = document.getElementById('filename').textContent.includes('実データ') &&
        document.getElementById('sp').options.length === 1 &&
        document.getElementById('smithMetadata').textContent.includes('75');
      const trace = document.querySelector('#smithSvg polyline').getAttribute('points');
      await load('bad', 'bad.txt');
      const preserved = document.getElementById('smithLoadError').textContent.includes('bad.txt')&&document.getElementById('filename').textContent.includes('測定 data.s1p') &&
        document.querySelector('#smithSvg polyline').getAttribute('points') === trace;
      const chartValid = ![...document.querySelectorAll('#smithSvg *, #smithMini *')].some(n =>
        [...n.attributes].some(a => ['points','d','x','y','x1','x2','y1','y2','cx','cy','r','transform'].includes(a.name) && /NaN|Infinity/.test(a.value)));
      await load('# Hz S RI\\n0 0 0', 'zero.s1p');
      const singlePoint = !document.querySelector('#smithMini polyline').getAttribute('points').includes('NaN');
      await load('# GHz S RI\\n' + Array.from({length:101},(_,i)=>(270+i/10)+' .1 0').join('\\n'), '101 points.s1p');
      const chart = document.getElementById('smithMini');
      chart.dispatchEvent(new KeyboardEvent('keydown', {key:'End',bubbles:true}));
      const lastPoint = document.getElementById('smithTipFreq').textContent.includes('280.000');
      // Exercise the real Save button while capturing its Blob, never writing user files.
      const captured = [], downloads = [], originalCreate = URL.createObjectURL, originalClick = HTMLAnchorElement.prototype.click;
      URL.createObjectURL = function(blob) { captured.push(blob); return originalCreate.call(this,blob); };
      HTMLAnchorElement.prototype.click = function() { downloads.push(this.download); };
      const pngChecks = [];
      try {
        for (const theme of ['light','dark']) {
          window.iDeskTheme.set(theme);
          // Finish theme transitions before sampling the computed appearance.
          await new Promise(resolve=>setTimeout(resolve,400));
          for (const mode of ['smith','cartesian','plot']) {
            const cartesian = mode === 'cartesian', graph = mode === 'plot';
            click(graph?'plot':'smith');
            if(!graph)document.getElementById(cartesian?'openCart':'openSmith').click();
            else document.getElementById('plotFit').click();
            const saveButton = document.getElementById(graph?'plotSave':'smithSave');
            await saveButton.onclick();
            const blob = captured.pop(), bytes = new Uint8Array(await blob.arrayBuffer());
            const pngHeader = [137,80,78,71,13,10,26,10].every((value,i)=>bytes[i]===value);
            const source = document.getElementById(graph?'plotSvg':cartesian?'smithMini':'smithSvg');
            const dimensions = source.getAttribute('viewBox').split(/\\s+/).map(Number);
            const objectUrl = originalCreate.call(URL,blob), image = new Image();
            let painted = false, sized = false, opaque = true;
            try {
              image.src = objectUrl; await image.decode();
              sized = image.naturalWidth === dimensions[2]*2 && image.naturalHeight === dimensions[3]*2;
              const canvas = document.createElement('canvas');
              canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
              const context = canvas.getContext('2d'); context.drawImage(image,0,0);
              const pixels = context.getImageData(0,0,canvas.width,canvas.height).data;
              let different = 0;
              for (let i=0;i<pixels.length;i+=4) {
                if(pixels[i]!==pixels[0] || pixels[i+1]!==pixels[1] || pixels[i+2]!==pixels[2]) different++;
                if(pixels[i+3]!==255)opaque=false;
              }
              painted = different > 100;
            } finally { URL.revokeObjectURL(objectUrl); }
            pngChecks.push(blob.type === 'image/png' && pngHeader && painted && sized && opaque &&
              downloads.pop() === (graph?'plot.png':(cartesian?'cartesian-':'smith-')+'S11.png') && !saveButton.disabled);
            captured.length=0;
          }
        }
      } finally {
        URL.createObjectURL = originalCreate; HTMLAnchorElement.prototype.click = originalClick;
      }
      const pngExport = pngChecks.length === 6 && pngChecks.every(Boolean);
      click('calc');
      const answer = document.getElementById('calcResult').textContent.trim();
      click('gantt');
      const frame = document.getElementById('researchGantt');
      if (frame.getAttribute('srcdoc')) await new Promise(r => setTimeout(r, 800));
      const originalGantt = await window.labDeskGantt.read();
      const initialWorkspace=JSON.parse(originalGantt).workspace.name;
      const legacyData=JSON.parse(originalGantt);legacyData.workspace.name='旧プレビュー取込テスト';
      const legacyText=JSON.stringify(legacyData);
      localStorage.setItem('labdesk.simplegantt.preview.v1',legacyText);
      await document.getElementById('ganttLegacy').onclick();
      const legacyReview=!document.getElementById('ganttImportReview').hidden && document.getElementById('ganttImportSummary').textContent.includes('旧プレビュー取込テスト');
      await document.getElementById('ganttImportCancel').onclick();
      const legacyPreserved=localStorage.getItem('labdesk.simplegantt.preview.v1')===legacyText && await window.labDeskGantt.read()===originalGantt;
      await document.getElementById('ganttImport').onclick();
      const review = !document.getElementById('ganttImportReview').hidden && document.getElementById('ganttImportSummary').textContent.includes('取込テストの計画');
      await document.getElementById('ganttImportCancel').onclick();
      const cancelled = await window.labDeskGantt.read() === originalGantt;
      await document.getElementById('ganttImport').onclick();
      await document.getElementById('ganttImportConfirm').onclick();
      const ganttData = JSON.parse(await window.labDeskGantt.read());
      const ganttImport = legacyReview && legacyPreserved && review && cancelled && ganttData.workspace.name === '取込テストの計画' && ganttData.tasks.length === 1 &&
        document.getElementById('ganttImportMessage').textContent.includes('コピーを取り込みました');
      return {tabs, initialAppearance, initialWorkspace, initiallyEmpty, emptyOnError, maxVisible, imported, preserved, chartValid, singlePoint, lastPoint, pngExport, answer, ganttImport, gantt: frame.hasAttribute('srcdoc'),
        ganttSandbox: Array.from(frame.sandbox).join(' '), node: typeof require};
    })()
  `);
  if (errors.length || result.tabs !== 8 || result.answer !== '= 5' ||
      !result.initiallyEmpty || !result.emptyOnError || !result.maxVisible || !result.imported || !result.preserved || !result.chartValid ||
      !result.singlePoint || !result.lastPoint || !result.pngExport ||
      !result.ganttImport ||
      !result.gantt || result.ganttSandbox.includes('allow-same-origin') ||
      result.node !== 'undefined' || !win.webContents.mainFrame.frames.some(f => f.url === 'about:srcdoc')) {
    throw Error(JSON.stringify({result, errors, frames: win.webContents.mainFrame.frames.map(f => f.url)}));
  }
  const child=win.webContents.mainFrame.frames.find(frame=>frame.url==='about:srcdoc');
  const childState=await child.executeJavaScript(`({text:document.body.textContent,bridge:typeof window.labDeskGantt})`);
  if(!childState.text.includes('取込タスク')||childState.bridge!=='undefined'||
    await fs.readFile(join(smokeDirectory,'取込元.json'),'utf8')!==smokeSource||
    (await createGanttStorage(smokeDirectory).read()).tasks.length!==1)throw Error('Gantt restore/isolation failed');
  const themeChecks=[];
  for(const desired of ['light','dark']){
    await win.webContents.executeJavaScript(`(()=>{
      document.querySelector('[data-settings]').click();document.querySelector('[data-appearance='+${JSON.stringify(desired)}+']').click();document.getElementById('settingsClose').click();
    })()`);
    await new Promise(resolve=>setTimeout(resolve,350));
    const shared=await win.webContents.executeJavaScript(`(()=>{
      const style=getComputedStyle(document.documentElement),button=document.getElementById('themeToggle');
      return {theme:document.documentElement.dataset.theme,bg:style.getPropertyValue('--bg').trim(),
        ink:style.getPropertyValue('--ink').trim(),accent:style.getPropertyValue('--accent').trim(),
        glass:style.getPropertyValue('--glass').trim(),stored:localStorage.getItem('idesk.appearance'),
        dock:button.hidden&&document.querySelectorAll('.dock>[data-settings]').length===1,svg:!!document.querySelector('[data-settings] img'),
        switches:document.querySelectorAll('#themeToggle').length};
    })()`);
    const embedded=await child.executeJavaScript(`(()=>{
      const style=getComputedStyle(document.documentElement);
      return {theme:document.documentElement.dataset.theme,bg:style.getPropertyValue('--bg').trim(),
        ink:style.getPropertyValue('--text').trim(),accent:style.getPropertyValue('--accent').trim(),
        glass:style.getPropertyValue('--glass-fill').trim(),
        switches:[...document.querySelectorAll('button')].filter(button=>/モードに切り替え/.test(button.getAttribute('aria-label')||'')).length};
    })()`);
    themeChecks.push(shared.theme===desired&&embedded.theme===desired&&shared.stored===desired&&
      shared.bg===embedded.bg&&shared.ink===embedded.ink&&shared.accent===embedded.accent&&shared.glass===embedded.glass&&
      shared.dock&&shared.svg&&shared.switches===1&&embedded.switches===0);
  }
  // Reload the embedded renderer with an imported light preference while the app is dark.
  await win.webContents.executeJavaScript(`new Promise(resolve=>{
    const frame=document.getElementById('researchGantt');frame.addEventListener('load',resolve,{once:true});frame.srcdoc=frame.srcdoc;
  })`);
  await new Promise(resolve=>setTimeout(resolve,150));
  const currentChild=win.webContents.mainFrame.frames.find(frame=>frame.url==='about:srcdoc');
  if(themeChecks.some(value=>!value)||await currentChild.executeJavaScript(`document.documentElement.dataset.theme`)!=='dark')throw Error('Shared theme sync failed');
  result.sharedTheme=true;
  win.showInactive();
  result.motion=await win.webContents.executeJavaScript(`(async()=>{
    const motion=window.iDeskMotion,byId=id=>document.getElementById(id);
    const click=id=>choose(id);
    const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    const checks={};
    const tools=['smith','plot','analysis','calc','particle','rel','periodic'];
    checks.entries=tools.every(id=>{click(id);return byId(id).getAnimations().some(a=>a.effect.getTiming().duration===280)});
    for(let i=0;i<28;i++)click(tools[i%tools.length]);
    checks.latestTool=tools.filter(id=>!byId(id).hidden).length===1&&!byId('periodic').hidden;
    let runs=0,last=-1;
    for(let i=0;i<30;i++)motion.frame('smoke-batch',()=>{runs++;last=i;});
    await frames();checks.batched=runs===1&&last===29;
    let position=0;
    motion.tween('smoke-reset',{x:0},{x:10},value=>position=value.x);await frames();
    motion.tween('smoke-reset',{x:position},{x:20},value=>position=value.x);motion.finish();await frames();
    checks.cancelledTween=position===20;
    click('analysis');byId('analysisExpr').focus();await frames();
    checks.stableInput=document.activeElement===byId('analysisExpr')&&getComputedStyle(byId('analysis')).transform==='none';
    document.querySelector('[data-analysis="derivative"]').click();await frames();
    checks.analysis=!!byId('analysisSvg').querySelector('[data-math-trace]');
    click('rel');document.querySelector('[data-conv="wave"]').click();await frames();
    checks.converter=!byId('waveBody').hidden&&byId('relOut').children.length>0;
    click('periodic');document.querySelector('[data-z="8"]').click();await frames();
    checks.periodic=byId('elSymbol').textContent==='O'&&byId('elementPanel').getAnimations().length>0;
    click('particle');document.querySelector('#plist [data-particle-key="13"]').click();await frames();
    checks.particle=byId('pn').textContent.includes('μ');
    click('calc');byId('tex').focus();byId('tex').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await frames();
    checks.calculator=byId('calcResult').textContent.trim()==='= 5';
    const zoom=(id)=>{
      const svg=byId(id),point=new DOMPoint(300,150).matrixTransform(svg.getScreenCTM());
      for(let i=0;i<12;i++)svg.dispatchEvent(new WheelEvent('wheel',{clientX:point.x,clientY:point.y,deltaY:-2,bubbles:true,cancelable:true}));
    };
    click('plot');motion.finish();
    const before=byId('plotSvg').querySelector('[data-series]').getAttribute('d');
    zoom('plotSvg');motion.finish();
    const changed=byId('plotSvg').querySelector('[data-series]').getAttribute('d')!==before;
    byId('plotFit').click();motion.finish();
    checks.plotZoomReset=changed&&byId('plotSvg').querySelector('[data-series]').getAttribute('d')===before;
    const count=document.querySelectorAll('#plotRows [data-plot-row]').length;
    byId('addPlotLayer').click();
    const rows=[...document.querySelectorAll('#plotRows [data-plot-row]')];
    rows.at(-1).querySelector('.plotRowDelete').click();motion.finish();await frames();
    checks.seriesRemoval=rows.length===count+1&&document.querySelectorAll('#plotRows [data-plot-row]').length===count;
    click('analysis');motion.finish();
    const original=byId('analysisSvg').querySelector('[data-math-trace="1"]').getAttribute('d');
    zoom('analysisSvg');motion.finish();
    const analysisChanged=byId('analysisSvg').querySelector('[data-math-trace="1"]').getAttribute('d')!==original;
    byId('analysisResetView').click();motion.finish();
    checks.analysisZoomReset=analysisChanged&&byId('analysisSvg').querySelector('[data-math-trace="1"]').getAttribute('d')===original;
    click('gantt');motion.finish();await frames();
    const selected=document.querySelector('[data-tab="gantt"]'),thumb=selected.parentElement.querySelector('.motion-thumb');
    await new Promise(resolve=>setTimeout(resolve,420));
    checks.segment=!!thumb&&getComputedStyle(thumb).display!=='none'&&Math.abs(thumb.getBoundingClientRect().left-selected.getBoundingClientRect().left)<2&&!!selected.querySelector('.toolTile');
    return checks;
  })()`);
  if(Object.values(result.motion).some(value=>!value))throw Error('Tool motion: '+JSON.stringify(result.motion));
  const graphCheck=await win.webContents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id);
    choose('plot');window.iDeskMotion.finish();
    const baselineCount=document.querySelectorAll('#plotSvg [data-series]').length;
    const baselineRight=!!document.querySelector('#plotSvg [data-y-label="right"]');
    byId('addPlotLayer').click();
    const row=[...document.querySelectorAll('#plotRows [data-plot-row]')].at(-1),id=row.dataset.plotRow;
    const type=row.querySelector('.plotRowType');type.value='ascii';type.dispatchEvent(new Event('change',{bubbles:true}));
    async function load(text,name){
      const transfer=new DataTransfer();transfer.items.add(new File([text],name));const input=row.querySelector('.plotRowFile');
      input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
      for(let i=0;i<80;i++){
        const text=row.querySelector('.plotRowStatus').textContent;
        if(text.includes(name)||text.includes('読込エラー'))break;
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      window.iDeskMotion.finish();
    }
    await load('x,Re,Im\\n1,3,4\\n2,0,1\\n3,-3,4','複素データ sample.csv');
    row.querySelector('.plotRowAxis').click();window.iDeskMotion.finish();
    const trace=()=>document.querySelector('#plotSvg [data-series="'+id+'"]');
    const mode=row.querySelector('.plotComplexMode');mode.value='Mag';mode.dispatchEvent(new Event('change',{bubbles:true}));window.iDeskMotion.finish();
    const magnitude=trace()?.getAttribute('d');
    const paired=!!document.querySelector('#plotSvg [data-y-label="right"]')&&document.querySelectorAll('#plotSvg [data-series]').length===baselineCount+1;
    mode.value='Phase';mode.dispatchEvent(new Event('change',{bubbles:true}));window.iDeskMotion.finish();
    const phase=trace()?.getAttribute('d');
    await load('x,y,z\\n1,2\\n2,3','invalid.csv');
    const preserved=row.querySelector('.plotRowStatus').textContent.includes('読込エラー')&&trace()?.getAttribute('d')===phase;
    row.querySelector('.plotRowToggle').click();window.iDeskMotion.finish();const hidden=!trace();
    row.querySelector('.plotRowToggle').click();window.iDeskMotion.finish();const restored=!!trace();
    row.querySelector('.plotRowDelete').click();window.iDeskMotion.finish();
    const removed=document.querySelectorAll('#plotSvg [data-series]').length===baselineCount&&!!document.querySelector('#plotSvg [data-y-label="right"]')===baselineRight;
    return {checks:{paired,magnitude:!!magnitude,phase:!!phase,different:phase!==magnitude,finite:!/NaN|Infinity/.test(phase),preserved,hidden,restored,removed},status:row.querySelector('.plotRowStatus').textContent};
  })()`);
  if(Object.values(graphCheck.checks).some(value=>!value))throw Error('Graph data/dual-axis integration failed: '+JSON.stringify(graphCheck));
  result.graphData=true;
  await win.webContents.executeJavaScript(`document.querySelector('#plotRows .plotRowAxis').click();window.iDeskMotion.finish();`);
  const prismLayouts=[];
  await fs.mkdir(smokeOutput,{recursive:true});
  for(const theme of ['light','dark']){
    await win.webContents.executeJavaScript(`window.iDeskTheme.set('${theme}');choose('plot');window.iDeskMotion.finish();`);
    await new Promise(resolve=>setTimeout(resolve,350));
    await fs.writeFile(join(smokeOutput,'idesk-prism-plot-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());
    for(const [width,zoom] of [[1360,1],[760,1],[760,1.25],[760,1.5]]){
      win.setSize(width,920);win.webContents.setZoomFactor(zoom);
      await new Promise(resolve=>setTimeout(resolve,160));
      const layout=await win.webContents.executeJavaScript(`(()=>{
        const dock=document.querySelector('.dock'),themeButton=dock.querySelector('[data-settings]'),toolButtons=[...dock.querySelectorAll('[data-tab],[data-settings]')];
        const buttons=[...toolButtons],rects=buttons.map(b=>b.getBoundingClientRect());
        const overlap=rects.some((r,i)=>rects.some((s,j)=>j>i&&Math.min(r.right,s.right)-Math.max(r.left,s.left)>1&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>1));
        const colors=[...document.querySelectorAll('#plotSvg [data-series]')].map(n=>n.getAttribute('stroke'));
        const motifs=[...dock.querySelectorAll('[data-tab],[data-settings]')].map(b=>b.querySelector('.toolTile')?.dataset.icon);
        const validNames=buttons.every(b=>b.getAttribute('aria-label'));
        const labelFit=buttons.filter(b=>b.dataset.tab).every(b=>{const label=b.querySelector('.toolLabel'),r=label.getBoundingClientRect(),p=b.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1;});
        const expectedTile=50,expectedMark=43;
        const images=toolButtons.map(b=>b.querySelector('.toolTile img'));
        const imagesLoaded=images.every(img=>img&&img.complete&&img.naturalWidth>0&&img.getAttribute('src').startsWith('assets/tools/'));
        const iconFit=toolButtons.every(b=>{const tile=b.querySelector('.toolTile').getBoundingClientRect(),mark=b.querySelector('img').getBoundingClientRect();return Math.abs(tile.width-expectedTile)<.6&&Math.abs(mark.width-expectedMark)<.6&&mark.left>=tile.left&&mark.right<=tile.right&&mark.top>=tile.top&&mark.bottom<=tile.bottom;});
        const navRows=new Set(toolButtons.map(b=>Math.round(b.getBoundingClientRect().top))).size;
        const toolbar=document.querySelector('.toolbar').getBoundingClientRect(),insideToolbar=rects.every(r=>r.top>=toolbar.top&&r.bottom<=toolbar.bottom&&r.left>=toolbar.left&&r.right<=toolbar.right);
        const themeSeparate=themeButton.parentElement===dock&&dock.querySelectorAll(':scope>.motion-thumb').length===1;
        const previous=document.activeElement;let focusable=true;
        for(const b of buttons){b.focus({preventScroll:true});if(document.activeElement!==b)focusable=false;}
        previous?.focus?.({preventScroll:true});
        return {width:innerWidth,overlap,overflow:document.documentElement.scrollWidth>innerWidth+1,labelFit,validNames,motifs,colors,imagesLoaded,iconFit,navRows,themeSeparate,insideToolbar,focusable};
      })()`);
      const tools=await win.webContents.executeJavaScript(`(async()=>{
        const checks=[];
        for(const id of ['smith','analysis','calc','rel','particle','periodic']){
          choose(id);window.iDeskMotion.finish();
          await new Promise(resolve=>setTimeout(resolve,20));
          checks.push({id,overflow:document.documentElement.scrollWidth>innerWidth+1});
        }
        choose('plot');window.iDeskMotion.finish();return checks;
      })()`);
      prismLayouts.push({theme,zoom,...layout,tools});
      // Mutation observers schedule entry and selection motion after executeJavaScript returns.
      await new Promise(resolve=>setTimeout(resolve,400));
      const settled=await win.webContents.executeJavaScript(`(()=>{
        const selected=document.querySelector('[data-tab="plot"]'),thumb=document.querySelector('.dock>.motion-thumb');
        const a=selected.getBoundingClientRect(),b=thumb.getBoundingClientRect(),panel=document.getElementById('plot');
        return !panel.hidden&&Number(getComputedStyle(panel).opacity)>.99&&Math.abs(a.left-b.left)<2&&Math.abs(a.top-b.top)<2;
      })()`);
      if(!settled)throw Error('Toolbar selection or tool entry did not settle');
      await fs.writeFile(join(smokeOutput,'lit-toolbar-'+theme+'-'+width+'-'+zoom+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    win.webContents.setZoomFactor(1);win.setSize(1360,920);
  }
  if(prismLayouts.some(r=>r.overlap||r.overflow||r.tools.some(t=>t.overflow)||!r.labelFit||!r.validNames||!r.imagesLoaded||!r.iconFit||!r.insideToolbar||!r.themeSeparate||!r.focusable||r.navRows!==(r.width<=720?2:1)||r.motifs.join(',')!=='smith-B,plot-A,analysis-A,calc-C,rel-01,particle-B,periodic-A,gantt-A,settings-C'||r.colors.join(',')!==prismLayouts[0].colors.join(',')))throw Error('Prism layouts: '+JSON.stringify(prismLayouts));
  result.prismLayouts=prismLayouts;
  const sourceCopyStart=smokeClipboardValues.length;
  await win.webContents.executeJavaScript(`choose('calc');document.querySelector('#calc .sourceFoot a').click();`);
  await new Promise(resolve=>setTimeout(resolve,100));
  if(smokeClipboardValues[sourceCopyStart]!=='https://www.bipm.org/en/measurement-units/si-defining-constants')throw Error('Source URL copy failed');
  result.sourceUrlCopy=true;
  const copyStart=smokeClipboardValues.length;
  const copyChecks=await win.webContents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id),expected=[];
    choose('rel');
    const fields=['mass','energyValue','energyFrom'],saved=fields.map(id=>byId(id).value);
    let valid=true;
    for(const mode of ['massive','massless','wave','energy']){
      document.querySelector('[data-conv="'+mode+'"]').click();
      if(mode==='energy'){
        byId('energyValue').value='-2.5';byId('energyFrom').value='eV';
        byId('energyValue').dispatchEvent(new Event('input',{bubbles:true}));
      }
      const rows=[...document.querySelectorAll('#relOut .convResultRow')];
      if(!rows.length)valid=false;
      for(const row of rows){
        const text=row.querySelector('b').textContent,button=row.querySelector('.convCopy');
        if(text==='定義なし'){if(button)valid=false;continue;}
        if(!button){valid=false;continue;}
        expected.push(text.split(/\\s+/)[0]);await button.onclick();
        if(button.dataset.state!=='copied'||button.disabled||!button.getAttribute('aria-label').includes('コピーしました'))valid=false;
        const a=row.querySelector('b').getBoundingClientRect(),b=button.getBoundingClientRect();
        if(b.left<a.right-1)valid=false;
      }
    }
    let rejected=false;try{await window.iDeskClipboard.copyNumber('not a number');}catch{rejected=true;}
    document.querySelector('[data-conv="massive"]').click();byId('mass').value='0';byId('mass').dispatchEvent(new Event('input',{bubbles:true}));
    const noInvalidCopy=document.querySelectorAll('#relOut .convCopy').length===0;
    fields.forEach((id,i)=>{byId(id).value=saved[i];});byId('mass').dispatchEvent(new Event('input',{bubbles:true}));
    window.iDeskMotion.finish();return {valid,rejected,noInvalidCopy,expected};
  })()`);
  if(!copyChecks.valid||!copyChecks.rejected||!copyChecks.noInvalidCopy||
    JSON.stringify(smokeClipboardValues.slice(copyStart))!==JSON.stringify(copyChecks.expected))throw Error('Converter copy failed: '+JSON.stringify(copyChecks));
  result.converterCopy=true;
  const mathCopyStart=smokeClipboardValues.length;
  const mathChecks=await win.webContents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id),expected=[],checks={};
    const tool=id=>choose(id);
    const calculate=()=>byId('tex').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    const input=value=>{byId('tex').value=value;byId('tex').dispatchEvent(new Event('input',{bubbles:true}));};
    tool('calc');
    const order=[...document.querySelectorAll('[data-tab]')].map(node=>node.dataset.tab);
    checks.adjacentTools=order.indexOf('rel')===order.indexOf('calc')+1;
    input('\\\\sqrt(\\\\frac{9}{4})');calculate();
    checks.correctedRoot=byId('calcResult').textContent.trim()==='= 1.5'&&!!byId('calcPreview').querySelector('msqrt mfrac');
    input('(\\\\frac{1}{2})');calculate();
    checks.stretchyBrackets=byId('calcPreview').dataset.tex.includes('\\\\left(')&&byId('calcPreview').dataset.tex.includes('\\\\right)')&&byId('calcResult').textContent.trim()==='= 0.5';
    checks.multiplication=true;
    for(const command of ['*','cdot','times']){
      input('2'+String.fromCharCode(92)+command+'3');calculate();
      const symbols=[...byId('calcPreview').querySelectorAll('mo')].map(node=>node.textContent);
      if(byId('calcResult').textContent.trim()!=='= 6'||(command==='times'?!symbols.includes('×'):!symbols.some(s=>s==='⋅'||s==='·')))checks.multiplication=false;
    }
    document.querySelector('[data-energy-unit="J"]').click();input('');byId('tex').setSelectionRange(0,0);
    document.querySelector('#calcConstants [data-constant="m_e"]').click();calculate();
    const kg=Number(byId('calcResult').textContent.replace(/^=\\s*/,''));
    document.querySelector('[data-energy-unit="eV"]').click();
    const mev=Number(byId('calcResult').textContent.replace(/^=\\s*/,''));
    checks.electronMass=Math.abs(kg/9.1093837139e-31-1)<1e-11&&Math.abs(mev/.51099895069-1)<1e-11;
    input('20');calculate();
    document.querySelector('[data-temperature-unit="C"]').click();
    checks.temperature=byId('calcResult').textContent.trim()==='= 20'&&byId('calcTemperatureUnits').textContent==='Temperature: ℃';
    document.querySelector('[data-temperature-unit="K"]').click();
    checks.temperature=checks.temperature&&byId('calcResult').textContent.trim()==='= 20'&&byId('calcTemperatureUnits').textContent==='Temperature: K';
    checks.noTemperatureParameter=!byId('calcTemperature')&&!byId('calcInsertTemperature')&&!byId('calcUnitNote');
    checks.units=byId('calcEnergyUnits').textContent==='energy: eV';
    tool('rel');document.querySelector('[data-conv="temperature"]').click();
    byId('temperatureFrom').value='C';byId('temperatureValue').value='25';byId('temperatureValue').dispatchEvent(new Event('input',{bubbles:true}));
    checks.converterTemperature=byId('relOut').firstElementChild.dataset.displayValue==='298.15 K';
    expected.push('298.15');await byId('relOut').querySelector('button').onclick();
    byId('temperatureValue').value='-274';byId('temperatureValue').dispatchEvent(new Event('input',{bubbles:true}));
    checks.absoluteZero=!byId('relOut').querySelector('button');
    byId('temperatureValue').value='25';byId('temperatureValue').dispatchEvent(new Event('input',{bubbles:true}));
    tool('calc');document.querySelector('[data-energy-unit="J"]').click();
    input('\\\\frac{1}{2}+\\\\sqrt{9}');calculate();
    checks.texPreview=!!byId('calcPreview').querySelector('math mfrac')&&!!byId('calcPreview').querySelector('msqrt');
    checks.calcValue=byId('calcResult').textContent.trim()==='= 3.5';
    expected.push('3.5');await byId('calcCopySlot').querySelector('button').onclick();
    input('sin(0)+1/(1+2^2)');calculate();
    checks.asciiPreview=!!byId('calcPreview').querySelector('mfrac')&&!!byId('calcPreview').querySelector('msup');
    checks.prefixes=true;
    for(const [symbol,power] of [['m',-3],['μ',-6],['n',-9],['k',3],['M',6],['G',9]]){
      input('2');byId('tex').setSelectionRange(1,1);
      document.querySelector('[data-prefix="'+symbol+'"]').click();calculate();
      const actual=Number(byId('calcResult').textContent.replace(/^=\\s*/,'')),target=2*10**power;
      if(!byId('tex').value.includes('10^{'+power+'}')||Math.abs(actual-target)>Math.abs(target)*1e-11||!byId('calcPreview').querySelector('msup'))checks.prefixes=false;
      input('');byId('tex').setSelectionRange(0,0);document.querySelector('[data-prefix="'+symbol+'"]').click();calculate();
      if(!Number.isFinite(Number(byId('calcResult').textContent.replace(/^=\\s*/,''))))checks.prefixes=false;
    }
    input('12+3');byId('tex').setSelectionRange(0,2);document.querySelector('[data-prefix="m"]').click();calculate();
    checks.selection=byId('tex').value==='10^{-3}+3'&&byId('calcResult').textContent.trim()==='= 3.001';
    input('2+');calculate();checks.noInvalidCopy=!byId('calcCopySlot').querySelector('button');
    input(Array(18).fill(String.fromCharCode(92)+'frac{12345}{6789}').join('+'));calculate();window.iDeskMathLayout.fitAll();
    const preview=byId('calcPreview'),host=preview.querySelector('.mathHost');
    checks.longFormula=host&&host.scrollWidth<=host.clientWidth+2&&preview.scrollWidth<=preview.clientWidth+2&&host.dataset.mathWrapped==='true';
    checks.constantUnits=[...document.querySelectorAll('#calcConstants .constantUnit')].every(node=>node.textContent&&node.getBoundingClientRect().height>0&&getComputedStyle(node).overflow!=='hidden');
    for(const alias of [String.fromCharCode(92).repeat(2)+'*','¥*','＼*']){
      input('2'+alias+'3');calculate();
      if(byId('calcResult').textContent.trim()!=='= 6'||![...byId('calcPreview').querySelectorAll('mo')].some(node=>/^[⋅·]$/.test(node.textContent)))checks.multiplication=false;
    }
    input('2+3');calculate();
    tool('analysis');document.querySelector('[data-analysis="taylor"]').click();
    const equation=byId('analysisResultEq');
    expected.push(equation.dataset.tex);await byId('analysisFormulaCopy').querySelector('button').onclick();
    checks.formula=!!equation.querySelector('math')&&expected.at(-1).includes('P_');
    const valueCell=document.querySelector('#analysisNumbers .mathCell3');
    expected.push(valueCell.querySelector('span').dataset.tex.replace(/^\\\\simeq\\s*/,''));await valueCell.querySelector('button').onclick();
    checks.coefficient=!!valueCell.querySelector('math');
    document.querySelector('[data-analysis="derivative"]').click();
    expected.push(byId('analysisResultEq').dataset.tex);await byId('analysisFormulaCopy').querySelector('button').onclick();
    checks.derivative=!!byId('analysisResultEq').querySelector('math');
    document.querySelector('[data-analysis="fourier"]').click();
    const fourier=document.querySelector('#analysisNumbers .mathCell3 button');
    checks.fourier=!!fourier;
    if(fourier){await fourier.onclick();expected.push(document.querySelector('#analysisNumbers .mathCell3 span').dataset.tex.replace(/^\\\\simeq\\s*/,''));}
    document.querySelector('[data-analysis="taylor"]').click();
    tool('plot');window.iDeskMotion.finish();
    checks.graphPreview=!!document.querySelector('#plotRows .plotTexPreview math');
    tool('calc');window.iDeskMotion.finish();return {checks,expected};
  })()`);
  if(Object.values(mathChecks.checks).some(value=>!value)||
    JSON.stringify(smokeClipboardValues.slice(mathCopyStart))!==JSON.stringify(mathChecks.expected))throw Error('Math copy/preview/prefix: '+JSON.stringify({mathChecks,copied:smokeClipboardValues.slice(mathCopyStart)}));
  result.mathResults=true;
  const referenceChecks=await win.webContents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id),checks={};
    const tab=name=>choose(name);
    const input=(id,value)=>{byId(id).value=value;byId(id).dispatchEvent(new Event('input',{bubbles:true}));};
    try{await fetch('https://pdgapi.lbl.gov/info');checks.offline=false;}catch{checks.offline=true;}
    const counts=window.iDeskReferenceModel.validateReference(window.iDeskReference);
    checks.reference=counts.particles===46&&counts.elements===118;
    tab('rel');document.querySelector('[data-conv="massive"]').click();
    input('mass',3);input('kind','p');input('rv',4);
    const text=[...byId('relOut').children].map(n=>n.dataset.displayValue).join('|');
    checks.massive=text.includes('5 MeV')&&text.includes('2 MeV')&&text.includes('4 MeV/c');
    document.querySelector('[data-conv="wave"]').click();input('waveKind','f');input('waveUnit','GHz');input('waveValue',1);
    checks.wave=[...byId('relOut').children].some(n=>n.dataset.displayValue==='299.792458 mm');
    tab('particle');document.querySelector('#plist [data-particle-key="22"]').click();byId('toRel').onclick();
    checks.photon=!byId('masslessBody').hidden;
    tab('particle');document.querySelector('#plist [data-particle-key="11"]').click();byId('toRel').onclick();
    checks.mass=byId('mass').valueAsNumber===.51099895069&&!byId('massiveBody').hidden;
    tab('particle');document.querySelector('[data-particle-cat="meson"]').click();
    document.querySelector('#plist [data-particle-key="111"]').click();
    checks.excess=byId('branchPieContents').hidden&&byId('branchNote').textContent.includes('100%')&&byId('branchPieEmpty').textContent.includes('100%');
    document.querySelector('#plist [data-particle-key="211"]').click();
    const fractions=[...byId('branchPie').querySelectorAll('[data-fraction]')].map(n=>Number(n.dataset.fraction));
    checks.partition=!byId('branchPieContents').hidden&&Math.abs(fractions.reduce((a,b)=>a+b,0)-1)<1e-8;
    tab('periodic');document.querySelector('[data-z="1"]').click();
    checks.entities=['isotope','nucleus','molecule'].every(kind=>byId('elRelated').querySelector('[data-entity-kind="'+kind+'"]'));
    tab('calc');window.iDeskMotion.finish();return checks;
  })()`);
  if(Object.values(referenceChecks).some(ok=>!ok))throw Error('Offline physics/reference checks: '+JSON.stringify(referenceChecks));
  result.physicsReference=true;
  const refinement=await win.webContents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id),checks={},wait=ms=>new Promise(r=>setTimeout(r,ms));
    const tool=id=>{choose(id);window.iDeskMotion.finish();};
    const input=(id,value)=>{byId(id).value=value;byId(id).dispatchEvent(new Event('input',{bubbles:true}));};
    checks.singleUnit=!byId('energyTo')&&!byId('temperatureTo');
    tool('rel');document.querySelector('[data-conv="energy"]').click();input('energyFrom','J');input('energyValue',1);
    checks.jouleToEv=byId('relOut').textContent.includes('eV')&&Number(byId('relOut').querySelector('b').textContent.split(' ')[0])>6e18;
    input('energyFrom','MeV');checks.mevToJ=byId('relOut').textContent.includes('J')&&Number(byId('relOut').querySelector('b').textContent.split(' ')[0])<2e-13;
    document.querySelector('[data-conv="temperature"]').click();input('temperatureFrom','K');input('temperatureValue',273.15);
    checks.kelvinToC=byId('relOut').firstElementChild.dataset.displayValue==='0 ℃';input('temperatureFrom','C');input('temperatureValue',0);
    checks.cToKelvin=byId('relOut').firstElementChild.dataset.displayValue==='273.15 K';
    tool('smith');const drop=byId('drop'),normal=getComputedStyle(drop).backgroundColor;
    drop.dispatchEvent(new DragEvent('dragenter',{bubbles:true,cancelable:true}));await wait(180);
    const highlighted=getComputedStyle(drop).backgroundColor!==normal&&drop.classList.contains('over');
    drop.querySelector('strong').dispatchEvent(new DragEvent('dragenter',{bubbles:true}));
    drop.querySelector('strong').dispatchEvent(new DragEvent('dragleave',{bubbles:true,relatedTarget:drop}));
    const remains=drop.classList.contains('over');drop.dispatchEvent(new DragEvent('dragleave',{bubbles:true}));
    checks.drop=highlighted&&remains&&!drop.classList.contains('over');
    tool('plot');byId('addPlotLayer').click();const row=byId('plotRows').lastElementChild;
    await wait(80);const partial=row.getBoundingClientRect().height;await wait(400);const full=row.getBoundingClientRect().height;
    checks.insert=partial>0&&partial<full&&document.activeElement===row.querySelector('.plotRowExpr');
    const select=row.querySelector('.plotRowType');select.value='ascii';select.dispatchEvent(new Event('change',{bubbles:true}));
    const asciiDrop=row.querySelector('.plotRowDrop');asciiDrop.dispatchEvent(new DragEvent('dragenter',{bubbles:true,cancelable:true}));
    checks.asciiDrop=asciiDrop.classList.contains('over');asciiDrop.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true}));
    checks.asciiDrop=checks.asciiDrop&&!asciiDrop.classList.contains('over');row.querySelector('.plotRowDelete').click();window.iDeskMotion.finish();
    tool('calc');const tan=[...byId('calcFunctions').querySelectorAll('button')].find(b=>b.textContent==='tan');
    checks.tan=tan.querySelector('path').getAttribute('d').split('M').length===2;
    checks.fraction=[...byId('calcFunctions').querySelectorAll('button')].some(b=>b.textContent==='fraction')&&[...document.querySelectorAll('#plot .plotRowTemplates button')].some(b=>b.textContent.includes('fraction'));
    tool('particle');input('pq','eta');document.querySelector('#plist [data-particle-key="221"]').click();window.iDeskMathLayout.fitAll();await wait(80);
    checks.eta=byId('pn').textContent.includes('η')&&byId('pw').textContent.includes('keV')&&byId('branchValues').children.length>0;
    checks.reactions=[...document.querySelectorAll('.branchRow a')].every(a=>getComputedStyle(a).textAlign==='left'&&getComputedStyle(a).overflowY!=='auto'&&a.scrollHeight<=a.clientHeight+2);
    input('pq','');document.querySelector('[data-particle-cat="sm"]').click();
    checks.sm=document.querySelectorAll('#plist [data-particle-key]').length===17;
    tool('calc');window.iDeskMotion.finish();return checks;
  })()`);
  if(Object.values(refinement).some(ok=>!ok))throw Error('Liquid Glass refinement: '+JSON.stringify(refinement));
  result.refinement=refinement;
  await new Promise(resolve=>setTimeout(resolve,100));
  await fs.mkdir(smokeOutput,{recursive:true});
  await fs.writeFile(join(smokeOutput,'idesk-calculator.png'),(await win.webContents.capturePage()).toPNG());
  await win.webContents.executeJavaScript(`choose('analysis');window.iDeskMotion.finish();`);
  await new Promise(resolve=>setTimeout(resolve,100));
  await fs.writeFile(join(smokeOutput,'idesk-analysis.png'),(await win.webContents.capturePage()).toPNG());
  await win.webContents.executeJavaScript(`choose('gantt');window.iDeskMotion.finish();`);
  const layoutChecks=[];
  for(const width of [1360,1024,760]){
    win.setSize(width,920);
    await new Promise(resolve=>setTimeout(resolve,200));
    const layout=await currentChild.executeJavaScript(`(()=>{
      const header=document.querySelector('header'),actions=header.querySelector('.idesk-gantt-actions');
      const exportButton=actions.querySelector('button'),importButton=document.getElementById('ganttJsonImport');
      const a=exportButton.getBoundingClientRect(),b=importButton.getBoundingClientRect();
      const bounds=header.getBoundingClientRect();
      const elements=[...header.querySelectorAll('button,input[type=search],input[aria-label="ワークスペース名"]')];
      const rects=elements.map(node=>node.getBoundingClientRect()).filter(rect=>rect.width&&rect.height);
      const overlap=rects.some((r,i)=>rects.some((s,j)=>j>i&&Math.min(r.right,s.right)-Math.max(r.left,s.left)>1&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>1));
      const title=header.querySelector('input[aria-label="ワークスペース名"]');
      const titleFits=title.clientWidth>300&&title.scrollWidth<=title.clientWidth+1;
      const neutralBackground=[...document.querySelectorAll('.bg-blobs')].every(n=>getComputedStyle(n).display==='none');
      return {width:innerWidth,headerHeight:bounds.height,overflow:header.scrollWidth>header.clientWidth+1,titleFits,neutralBackground,
        adjacent:Math.abs(a.top-b.top)<2&&b.left-a.right>=8,
        clean:!header.textContent.includes('Research Gantt')&&!header.textContent.includes('保存済み')&&!header.querySelector('svg rect._logo1_ln9yo_29'),
        overlap};
    })()`);
    layoutChecks.push(layout);
  }
  if(layoutChecks.some(layout=>layout.overflow||layout.overlap||!layout.adjacent||!layout.clean||!layout.titleFits||!layout.neutralBackground))throw Error('Gantt toolbar layout: '+JSON.stringify(layoutChecks));
  win.setSize(1360,920);
  await new Promise(resolve=>setTimeout(resolve,200));
  await currentChild.executeJavaScript(`document.getElementById('ganttJsonImport').click()`);
  const toolbarImport=await win.webContents.executeJavaScript(`new Promise(resolve=>setTimeout(()=>resolve(document.getElementById('ganttImportDialog').open),100))`);
  if(!toolbarImport)throw Error('Toolbar import command failed');
  await win.webContents.executeJavaScript(`document.getElementById('ganttDialogClose').onclick()`);
  if(app.getName()!=='iDesk'||win.getTitle()!=='iDesk'||await win.webContents.executeJavaScript(`!!document.getElementById('ganttLocation')`))throw Error('iDesk branding/layout failed');
  result.ganttToolbar=layoutChecks;
  const screenshotPath=join(smokeOutput,'idesk-gantt.png');
  await fs.mkdir(smokeOutput,{recursive:true});
  win.showInactive();
  await new Promise(resolve=>setTimeout(resolve,420));
  await fs.writeFile(screenshotPath,(await win.webContents.capturePage()).toPNG());
  win.hide();
  await currentChild.executeJavaScript(`(async()=>{
    const input=document.querySelector('input[aria-label="ワークスペース名"]');
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'自動保存の確認');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,20));
    input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));input.blur();
    input.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));
  })()`);
  let autosaved=false;
  for(let i=0;i<40;i++){
    if((await ganttStorage.read()).workspace.name==='自動保存の確認'){autosaved=true;break;}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!autosaved)throw Error('Gantt UI autosave failed: '+JSON.stringify({disk:await ganttStorage.read(),ui:await currentChild.executeJavaScript(`document.body.textContent.slice(-2000) + '\\n INPUT=' + document.querySelector('input[aria-label="ワークスペース名"]').value`)}));
  result.ganttAutosave=true;
  await currentChild.executeJavaScript(`(async()=>{
    const input=document.querySelector('input[aria-label="ワークスペース名"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'終了時保存の確認');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,20));
    input.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));
  })()`);
  await win.webContents.executeJavaScript('window.labDeskFinishGantt()');
  if((await createGanttStorage(smokeDirectory).read()).workspace.name!=='終了時保存の確認')throw Error('Gantt final flush failed');
  result.ganttFlush=true;
  const pngPath=join(smokeDirectory,'研究 Gantt chart.png');
  const ganttBeforePng=await fs.readFile(ganttStorage.filePath,'utf8');
  let downloadAttempts=0;
  win.webContents.session.on('will-download',event=>{event.preventDefault();downloadAttempts++;});
  async function exportChart(choice){
    const before=smokePngRequests.length;
    smokePngChoices.push(choice);
    await currentChild.executeJavaScript(`document.querySelector('.idesk-gantt-actions button').click()`);
    let done=false;
    for(let i=0;i<200;i++){
      if(smokePngRequests.length>before&&await currentChild.executeJavaScript(`document.querySelector('.idesk-gantt-actions button').getAttribute('aria-busy')==='false'`)){done=true;break;}
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(!done)throw Error('Gantt PNG export did not complete: '+await currentChild.executeJavaScript(`document.body.textContent.slice(-500)`));
  }
  await exportChart({canceled:false,filePath:pngPath});
  const firstPng=await fs.readFile(pngPath),decoded=nativeImage.createFromBuffer(firstPng);
  if(decoded.isEmpty()||decoded.getSize().width<500||decoded.getSize().height<100)throw Error('Gantt export is empty or too small');
  // Keep the real output available for visual inspection, outside user data.
  await fs.writeFile(join(smokeOutput,'idesk-gantt-export.png'),firstPng);
  await exportChart({canceled:true});
  if(!(await fs.readFile(pngPath)).equals(firstPng))throw Error('Cancel changed exported file');
  await exportChart({canceled:false,filePath:pngPath});
  await win.webContents.executeJavaScript(`window.iDeskTheme.set('light')`);
  await new Promise(resolve=>setTimeout(resolve,150));
  const lightPngPath=join(smokeDirectory,'研究 Gantt light.png');
  await exportChart({canceled:false,filePath:lightPngPath});
  const lightPng=await fs.readFile(lightPngPath),lightImage=nativeImage.createFromBuffer(lightPng);
  if(lightImage.isEmpty()||lightImage.getSize().width!==decoded.getSize().width||lightPng.equals(firstPng))throw Error('Gantt light-theme export failed');
  await fs.writeFile(join(smokeOutput,'idesk-gantt-export-light.png'),lightPng);
  const invalid=await win.webContents.executeJavaScript(`window.labDeskGantt.exportPng(new Uint8Array([1,2,3]),'bad.png').then(()=>false,()=>true)`);
  const childHasBridge=await currentChild.executeJavaScript(`typeof window.labDeskGantt`);
  if(!invalid||childHasBridge!=='undefined'||downloadAttempts||await fs.readFile(ganttStorage.filePath,'utf8')!==ganttBeforePng)throw Error('Gantt PNG isolation/cancel failed');
  result.ganttPng={...decoded.getSize(),canceled:true,replaced:true,isolated:true,lightAndDark:true};
  const uiCheck=await win.webContents.executeJavaScript(`(async()=>{
    const checks={},errors=[],byId=id=>document.getElementById(id),wait=ms=>new Promise(r=>setTimeout(r,ms));
    for(const rows of Object.values(pdgBranch))for(const [,reaction,value] of rows)for(const tex of [branchReaction(reaction),branchValue(value)]){
      try{katex.renderToString(window.iDeskMathInput.typeset(tex),{output:'mathml',throwOnError:true,strict:'ignore'});}catch(error){errors.push({reaction,value,tex,error:String(error)});}
    }
    checks.branchMath=errors.length===0;
    selectP(catalog.findIndex(p=>p.mcid===25));
    checks.higgs=byId('branchPie').querySelectorAll('[data-fraction]').length===8&&Math.abs([...byId('branchPie').querySelectorAll('[data-fraction]')].reduce((s,n)=>s+Number(n.dataset.fraction),0)-1)<1e-12;
    choose('particle');await wait(350);
    const reactions=[...document.querySelectorAll('.branchRow a')].map(n=>n.getBoundingClientRect().left),rates=[...document.querySelectorAll('.branchVal')].map(n=>n.getBoundingClientRect().left);
    checks.branchAligned=reactions.every(x=>Math.abs(x-reactions[0])<1)&&rates.every(x=>Math.abs(x-rates[0])<1);
    checks.legendFit=[...byId('branchLegend').children].every(n=>getComputedStyle(n).overflowY!=='auto'&&n.scrollHeight<=n.clientHeight+1);
    choose('plot');await wait(400);const original=plotRows[0].color;
    byId('addPlotLayer').click();const added=byId('plotRows').lastElementChild;
    checks.seriesInsert=added.getAnimations().some(a=>a.playState==='running'&&a.effect.getKeyframes().some(f=>f.height==='0px'));
    added.querySelector('.plotRowDelete').click();await wait(450);window.scrollTo(0,0);
    document.querySelector('.plotRowColor').click();byId('colorHex').value='#12345680';byId('colorApply').click();
    await wait(350);
    checks.color=plotRows[0].color==='#12345680'&&document.querySelector('#plotSvg [data-series]').getAttribute('stroke')==='#12345680';
    document.querySelector('.plotRowColor').click();byId('colorHex').value='#ffffff';byId('colorCancel').click();checks.colorCancel=plotRows[0].color==='#12345680';
    document.querySelector('.plotRowColor').click();byId('colorHex').value=original;byId('colorApply').click();
    const initial={mass:byId('mass').value,rv:byId('rv').value,kind:byId('kind').value,ml:byId('mlValue').value,mlKind:byId('mlKind').value};
    const input=(id,value)=>{byId(id).value=value;byId(id).dispatchEvent(new Event('input',{bubbles:true}));};
    choose('rel');selectConv('massive');input('kind','e');input('rv',2);input('rvScale','GeV');
    checks.inputEnergy=[...byId('relOut').children].some(n=>n.dataset.displayValue==='2000 MeV');
    input('rvScale','MeV');input('kind','g');input('rv',2);input('massScale','kg');input('mass',.511*1.7826619216278976e-30);
    checks.inputMass=[...byId('relOut').children].some(n=>Math.abs(parseFloat(n.dataset.displayValue)-1.022)<1e-8&&n.dataset.displayValue.endsWith('MeV'));
    selectConv('massless');input('mlKind','e');input('mlValue',2);input('mlValueScale','MeV');
    const row=[...byId('relOut').children].find(n=>n.dataset.displayValue==='2 MeV');row.querySelector('.resultUnit').value='GeV';row.querySelector('.resultUnit').dispatchEvent(new Event('input',{bubbles:true}));
    checks.outputScale=row.dataset.displayValue==='0.002 GeV'&&row.querySelector('b').textContent==='0.002';await row.querySelector('.convCopy').onclick();
    checks.outputCopy=row.querySelector('.convCopy').dataset.state==='copied';
    window.iDeskUI.resetMassUnit();input('mass',initial.mass);input('kind',initial.kind);input('rv',initial.rv);input('mlKind',initial.mlKind);input('mlValue',initial.ml);selectConv('massive');
    const positions=[];
    for(const id of ['smith','plot','analysis','calc','rel','particle','periodic','plot']){choose(id);await wait(380);positions.push(document.querySelector('.toolbar').getBoundingClientRect().left);}
    checks.noShift=positions.every(x=>Math.abs(x-positions[0])<.5);
    window.iDeskLanguage.set('en');await wait(300);
    checks.language=document.documentElement.lang==='en'&&localStorage.getItem('idesk.language')==='en'&&byId('addPlotLayer').textContent.includes('Add series');
    checks.toolNames=[...document.querySelectorAll('.toolLabel')].map(n=>n.textContent).join('|')==='Smith|Graph|Analysis|Calculator|Convertor|Particle Data|Periodic Table|Gantt|Settings';
    const untranslated=[];
    for(const id of ['smith','plot','analysis','calc','rel','particle','periodic']){
      choose(id);await wait(70);const walker=document.createTreeWalker(byId(id),NodeFilter.SHOW_TEXT);let n;
      while(n=walker.nextNode())if(n.parentElement.getClientRects().length&&!n.parentElement.closest('math,input,textarea,script,style')&&/[ぁ-んァ-ヶ一-龯]/.test(n.data))untranslated.push(n.data.trim());
    }
    choose('plot');await wait(400);return {checks,errors,untranslated:[...new Set(untranslated)]};
  })()`);
  await fs.writeFile(join(smokeOutput,'ui-details.json'),JSON.stringify(uiCheck,null,2));
  if(Object.values(uiCheck.checks).some(value=>!value))throw Error('UI update checks: '+JSON.stringify(uiCheck));
  result.uiUpdate=uiCheck.checks;
  await fs.writeFile(join(smokeOutput,'idesk-ui-english.png'),(await win.webContents.capturePage()).toPNG());
  const languageChild=win.webContents.mainFrame.frames.find(frame=>frame.url==='about:srcdoc');
  if(await languageChild.executeJavaScript(`document.documentElement.lang`)!=='en')throw Error('Gantt language sync failed');
  if(!await languageChild.executeJavaScript(`document.body.innerText.includes('Theme / Task')`))throw Error('Gantt column localization failed');
  for(const [name,action] of [['color',`choose('plot');document.querySelector('.plotRowColor').click()`],['calculator',`document.getElementById('colorDialog').close();choose('calc')`],['higgs',`choose('particle')`],['gantt',`choose('gantt')`]]){
    await win.webContents.executeJavaScript(action);await new Promise(resolve=>setTimeout(resolve,400));
    await fs.writeFile(join(smokeOutput,'idesk-ui-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
  }
  const untranslatedGantt=await languageChild.executeJavaScript(`(()=>{const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),out=[];let n;while(n=walker.nextNode())if(n.parentElement.getClientRects().length&&!n.parentElement.closest('script,style,input,textarea,[contenteditable]')&&/[ぁ-んァ-ヶ一-龯]/.test(n.data))out.push(n.data);return [...new Set(out)]})()`);
  await fs.writeFile(join(smokeOutput,'gantt-language-review.json'),JSON.stringify(untranslatedGantt,null,2));
  const screenChecks=await win.webContents.executeJavaScript(`(async()=>{
    const checks={},byId=id=>document.getElementById(id),wait=ms=>new Promise(r=>setTimeout(r,ms));
    choose('plot');await wait(350);const old=plotRows[0].color,button=document.querySelector('.plotRowColor');button.click();
    checks.nonModal=byId('colorDialog').open&&!byId('colorDialog').matches(':modal')&&!byId('colorAdvanced').open;
    const before=color=>plotRows[0].color===color;
    byId('colorDialog').querySelector('.colorSwatches').click();checks.blankFrame=before(old)&&byId('colorAdvanced').open;
    byId('colorDialog').querySelector('[aria-label="#2b958b"]').click();await wait(350);
    checks.liveColor=plotRows[0].color==='#2b958bff'&&document.querySelector('#plotSvg [data-series]').getAttribute('stroke')==='#2b958bff';
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await wait(350);checks.escapeRestores=before(old)&&!byId('colorDialog').open;
    const axisGroups=[...document.querySelectorAll('.axisTable .axisRow')];checks.axes=axisGroups.length===4&&byId('rs').closest('#rightBox')&&['xs','ys','xmin','xmax','ymin','ymax','xl','yl','rs','rmin','rmax','rl'].every(id=>document.querySelectorAll('#'+id).length===1);
    choose('calc');checks.constants=[...byId('calcConstants').children].every(b=>b.querySelector('.constantTop .constantUnit')&&b.lastElementChild.classList.contains('constantValue'));
    choose('analysis');checks.analysis=!!document.querySelector('.analysisSettings #analysisVar')&&!!document.querySelector('.analysisSettings #analysisCenter')&&!!document.querySelector('.analysisSettings #periodEnd');
    choose('rel');selectConv('massive');checks.unified=byId('massScale').parentElement.contains(byId('mass'))&&byId('rvScale').parentElement.contains(byId('rv'));
    byId('massScale').focus();byId('massScale').dispatchEvent(new Event('input',{bubbles:true}));checks.unitFocus=document.activeElement===byId('massScale');
    await wait(350);checks.resultUnitFit=[...document.querySelectorAll('#relOut .staticResultUnit')].every(n=>n.getBoundingClientRect().left>=n.parentElement.querySelector('b').getBoundingClientRect().right-1);
    choose('smith');const original=JSON.stringify(smithSource),oldReference=smithSource.reference,display=oldReference===75?50:75;
    byId('smithDisplayReference').value=display;byId('smithApplyReference').click();
    checks.smithReference=smithImport.reference===display&&smithPoints.length===smithSource.count&&JSON.stringify(smithSource)===original&&byId('smithMetadata').textContent.includes('Display reference '+display);
    const valid=smithImport;byId('smithDisplayReference').value=0;byId('smithApplyReference').click();checks.invalidReference=smithImport===valid&&!byId('smithReferenceError').hidden;
    byId('smithResetReference').click();checks.fileReference=smithImport.reference===oldReference&&JSON.stringify(smithSource)===original;
    choose('particle');selectP(catalog.findIndex(p=>p.mcid===23));checks.branchReason=byId('branchValues').children.length>0&&!byId('branchPieEmpty').hidden&&byId('branchPieEmpty').textContent.includes('未収録');
    choose('periodic');checks.periodic=document.querySelectorAll('#ptableGrid button').length===118&&byId('elNumber').classList.contains('atomicNumber');
    return checks;
  })()`);
  if(Object.values(screenChecks).some(value=>!value))throw Error('Screen handoff checks: '+JSON.stringify(screenChecks));
  result.screenHandoff=screenChecks;
  result.integrated=integratedChecks;
  await win.webContents.executeJavaScript(`choose('gantt')`);await new Promise(resolve=>setTimeout(resolve,400));
  const statusCheck=await languageChild.executeJavaScript(`(()=>{
    const status=document.querySelector('[class*="_pill_2wdop_"]'),name=status?.closest('[class*="_row_x1weo_"]')?.querySelector('[class*="_name_x1weo_"]');
    if(!status||!name)return {available:false};
    return {available:true,statusRight:status.getBoundingClientRect().right,nameLeft:name.getBoundingClientRect().left,fit:status.getBoundingClientRect().right<=name.getBoundingClientRect().left+1};
  })()`);
  if(!statusCheck.available||!statusCheck.fit)throw Error('Gantt English status spacing: '+JSON.stringify(statusCheck));
  result.ganttStatusSpacing=statusCheck;
  await win.webContents.executeJavaScript(`(async()=>{
    const values=Array.from({length:81},(_,i)=>{const t=i/80,q=.4+4.5*t,r=.55+.12*Math.sin(t*Math.PI);return (.6+.6*t)+' '+r*Math.cos(q)+' '+r*Math.sin(q);});
    await sampleFile(new File(['# GHz S RI R 50'+String.fromCharCode(10)+values.join(String.fromCharCode(10))],'synthetic-reference-example.s1p'));
  })()`);
  for(const theme of ['light','dark']){
    await win.webContents.executeJavaScript(`window.iDeskTheme.set('${theme}');window.iDeskLanguage.set('en')`);
    for(const id of ['plot','calc','rel','analysis','smith','particle','periodic','gantt']){
      await win.webContents.executeJavaScript(`choose('${id}');if('${id}'==='smith'){document.getElementById('smithDisplayReference').value=75;document.getElementById('smithApplyReference').click();document.getElementById('openSmith').click();}`);
      await new Promise(resolve=>setTimeout(resolve,400));
      await fs.writeFile(join(smokeOutput,'screen-'+theme+'-'+id+'.png'),(await win.webContents.capturePage()).toPNG());
    }
  }
  await win.webContents.executeJavaScript(`choose('plot');document.querySelector('.plotRowColor').click()`);
  await new Promise(resolve=>setTimeout(resolve,200));
  await fs.writeFile(join(smokeOutput,'screen-color-compact.png'),(await win.webContents.capturePage()).toPNG());
  console.log('Smoke: compact color capture complete');
  await win.webContents.executeJavaScript(`document.getElementById('colorAdvanced').open=true;document.querySelector('.plotAxes').open=true`);
  await new Promise(resolve=>setTimeout(resolve,350));
  await fs.writeFile(join(smokeOutput,'screen-color-advanced.png'),(await win.webContents.capturePage()).toPNG());
  console.log('Smoke: advanced color capture complete');
  await win.webContents.executeJavaScript(`document.getElementById('colorCancel').click();document.querySelector('.plotAxes').scrollIntoView({block:'end'})`);
  await new Promise(resolve=>setTimeout(resolve,300));
  await fs.writeFile(join(smokeOutput,'screen-axes.png'),(await win.webContents.capturePage()).toPNG());
  await win.webContents.executeJavaScript(`window.scrollTo(0,0)`);
  win.setSize(760,640);await new Promise(resolve=>setTimeout(resolve,200));win.webContents.setZoomFactor(1.25);
  await new Promise(resolve=>setTimeout(resolve,200));
  await win.webContents.executeJavaScript(`document.querySelector('.plotRowColor').click();document.getElementById('colorAdvanced').open=true`);
  console.log('Smoke: short viewport requested');
  await new Promise(resolve=>setTimeout(resolve,500));
  const colorViewport=await Promise.race([
    win.webContents.executeJavaScript(`(()=>{const r=document.getElementById('colorDialog').getBoundingClientRect();return r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()`),
    new Promise((_,reject)=>setTimeout(()=>reject(Error('Color viewport check timed out')),5000)),
  ]);
  if(!colorViewport)throw Error('Advanced color panel is outside the short viewport');
  result.colorPanelViewport=true;
  console.log('Smoke: short color bounds PASS');
  await win.webContents.executeJavaScript(`document.getElementById('colorCancel').click()`);
  win.webContents.setZoomFactor(1);
  await win.webContents.executeJavaScript(`window.iDeskTheme.set('light')`);
  await win.webContents.executeJavaScript(`window.iDeskLanguage.set('ja')`);
  await fs.writeFile(join(smokeOutput,'smoke-result.json'),JSON.stringify(result,null,2));
  console.log('Desktop smoke PASS:', process.platform, process.arch, JSON.stringify(result));
  if(process.argv.includes('--smoke-preview')){win.show();return;}
  app.exit(0);
}

if(!smoke&&!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(setupGantt).then(run).catch(err => { console.error(err); app.exit(1); });
app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.show();mainWindow.focus();}});
app.on('activate', () => {
  if (!mainWindow && !smoke) run().catch(err => { console.error(err); app.exit(1); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
