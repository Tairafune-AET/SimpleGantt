import { z } from 'zod';
import { isValidISODate, toDayNumber } from '../lib/date';
import { SCHEMA_VERSION, type GanttFile } from './types';

// 読込時と保存時のスキーマ検証（SPEC 2 章・11 章）。
// parse の出力はスキーマに書いた順でキーが並ぶので、そのまま JSON にすればキー順が固定される。

const isoDate = z
  .string()
  .refine(isValidISODate, { message: 'YYYY-MM-DD の実在する日付ではありません' });

export const ThemeSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  color: z.enum(['c1', 'c2', 'c3', 'c4']),
  order: z.number().int(),
  collapsed: z.boolean(),
});

export const TaskSchema = z
  .object({
    id: z.string().min(1),
    themeId: z.string().min(1),
    name: z.string(),
    kind: z.enum(['task', 'milestone']),
    start: isoDate,
    end: isoDate,
    status: z.enum(['todo', 'doing', 'hold', 'done']),
    notes: z.string().optional(),
    order: z.number().int(),
  })
  .superRefine((t, ctx) => {
    if (!isValidISODate(t.start) || !isValidISODate(t.end)) return;
    if (toDayNumber(t.start) > toDayNumber(t.end)) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'start ≤ end ではありません' });
    }
    if (t.kind === 'milestone' && t.start !== t.end) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'milestone は start = end です' });
    }
  });

export const SettingsSchema = z.object({
  appearance: z.enum(['system', 'light', 'dark']),
  zoom: z.enum(['day', 'week', 'month', 'quarter']),
});

export const GanttFileSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    revision: z.number().int().nonnegative(),
    workspace: z.object({
      name: z.string(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
    themes: z.array(ThemeSchema),
    tasks: z.array(TaskSchema),
    settings: SettingsSchema,
  })
  .superRefine((f, ctx) => {
    const themeIds = new Set<string>();
    f.themes.forEach((th, i) => {
      if (themeIds.has(th.id)) {
        ctx.addIssue({ code: 'custom', path: ['themes', i, 'id'], message: 'ID が重複しています' });
      }
      themeIds.add(th.id);
    });
    const taskIds = new Set<string>();
    f.tasks.forEach((t, i) => {
      if (taskIds.has(t.id)) {
        ctx.addIssue({ code: 'custom', path: ['tasks', i, 'id'], message: 'ID が重複しています' });
      }
      taskIds.add(t.id);
      if (!themeIds.has(t.themeId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['tasks', i, 'themeId'],
          message: '存在しないテーマを参照しています',
        });
      }
    });
  });

// 手書きの型とスキーマがずれたらここで型エラーになる
type Equals<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _schemaMatchesTypes: Equals<z.infer<typeof GanttFileSchema>, GanttFile> = true;
void _schemaMatchesTypes;

/** 検証してキー順を揃えた GanttFile を返す。不正なら ZodError */
export function parseGanttFile(raw: unknown): GanttFile {
  return GanttFileSchema.parse(raw);
}

/** git diff を読みやすくするため 2 スペースインデント・キー順固定・LF 改行・末尾改行 */
export function serializeGanttFile(file: GanttFile): string {
  return JSON.stringify(parseGanttFile(file), null, 2) + '\n';
}

export function formatZodError(err: z.ZodError): string {
  return err.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
}
