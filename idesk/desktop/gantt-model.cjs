// Generated from core/gantt-model.ts.
"use strict";
// Compatible with SimpleGantt cd1619a schemaVersion 2. No automatic v1 migration.
function parseGantt(raw         ) {
  const fail = (path        )        => { throw Error('Ganttデータが不正です: ' + path); };
  const obj = (value         , path        , keys          )                      => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(path);
    const o = value                       ;
    if (Object.keys(o).some(key => !keys.includes(key))) return fail(path + '（未対応の項目）');
    return o;
  };
  const str = (v         , path        , nonempty = false)         =>
    typeof v === 'string' && (!nonempty || v.length > 0) ? v : fail(path);
  const integer = (v         , path        )         => Number.isSafeInteger(v) ? v           : fail(path);
  const member = (v         , values          , path        )         =>
    typeof v === 'string' && values.includes(v) ? v : fail(path);
  const date = (v         , path        )         => {
    const value = str(v, path), match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return fail(path);
    const [year, month, day] = match.slice(1).map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month-1]) return fail(path);
    return value;
  };
  const data = obj(raw, 'root', ['schemaVersion','revision','workspace','themes','tasks','settings']);
  if (data.schemaVersion !== 2) throw Error('対応するGantt形式は schemaVersion 2 です。自動移行は行いません。');
  const revision = integer(data.revision, 'revision');
  if (revision < 0 || revision >= Number.MAX_SAFE_INTEGER) fail('revision');
  const workspace = obj(data.workspace, 'workspace', ['name','createdAt','updatedAt']);
  const settings = obj(data.settings, 'settings', ['appearance','zoom']);
  if (!Array.isArray(data.themes) || !Array.isArray(data.tasks)) fail('themes/tasks');
  const themeIds = new Set        (), taskIds = new Set        ();
  const themes = data.themes.map((value         ) => {
    const t = obj(value, 'theme', ['id','name','color','order','collapsed']);
    const id = str(t.id, 'theme.id', true);
    if (themeIds.has(id)) fail('theme.id（重複）');
    themeIds.add(id);
    if (typeof t.collapsed !== 'boolean') fail('theme.collapsed');
    return {id, name:str(t.name,'theme.name'), color:member(t.color,['c1','c2','c3','c4'],'theme.color'),
      order:integer(t.order,'theme.order'), collapsed:t.collapsed           };
  });
  const tasks = data.tasks.map((value         ) => {
    const t = obj(value, 'task', ['id','themeId','name','kind','start','end','status','notes','order']);
    const id = str(t.id, 'task.id', true), themeId = str(t.themeId, 'task.themeId', true);
    if (taskIds.has(id) || !themeIds.has(themeId)) fail('task.id/themeId（重複または参照先なし）');
    taskIds.add(id);
    const kind = member(t.kind,['task','milestone'],'task.kind');
    const start = date(t.start,'task.start'), end = date(t.end,'task.end');
    if (start > end || (kind === 'milestone' && start !== end)) fail('task.start/end');
    const result = {id,themeId,name:str(t.name,'task.name'),kind,start,end,
      status:member(t.status,['todo','doing','hold','done'],'task.status'),order:integer(t.order,'task.order')};
    return t.notes === undefined ? result : {...result,notes:str(t.notes,'task.notes')};
  });
  return {schemaVersion:2,revision,workspace:{name:str(workspace.name,'workspace.name'),
    createdAt:str(workspace.createdAt,'workspace.createdAt'),updatedAt:str(workspace.updatedAt,'workspace.updatedAt')},
    themes,tasks,settings:{appearance:member(settings.appearance,['system','light','dark'],'settings.appearance'),
      zoom:member(settings.zoom,['day','week','month','quarter'],'settings.zoom')}};
}

function initialGantt(now = new Date().toISOString()) {
  return parseGantt({schemaVersion:2,revision:1,workspace:{name:'Workspace1',createdAt:now,updatedAt:now},
    themes:[],tasks:[],settings:{appearance:'system',zoom:'week'}});
}

function decodeGantt(text        ) {
  if (typeof text !== 'string' || Buffer.byteLength(text,'utf8') > 8 * 1024 * 1024)
    throw Error('Ganttファイルは8 MiB以内にしてください。');
  return parseGantt(JSON.parse(text.replace(/^\uFEFF/,'')));
}

module.exports = { parseGantt, initialGantt, decodeGantt };
