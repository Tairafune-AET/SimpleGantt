import { useSegmentThumb } from '../../hooks/useSegmentThumb';
import { useUiStore, type AddKind } from '../../store/useUiStore';
import styles from './AddKindSwitch.module.css';

const KINDS: ReadonlyArray<{ key: AddKind; label: string }> = [
  { key: 'task', label: 'タスク' },
  { key: 'milestone', label: 'マイルストーン' },
];

interface Props {
  onAdd?: () => void;
  /** テーマが 0 件の間は「＋」を使えない（SPEC A3）。切替は使える */
  canAdd: boolean;
}

/**
 * ツールバーの「＋ タスク」（ユーザー指定、DECISIONS.md）。「＋」とその右の「タスク｜マイルストーン」の
 * 切替を 1 つのボタンの形にまとめる。「＋」は切替で選んだ種類を作り、切替は種類を選ぶだけ
 */
export function AddKindSwitch({ onAdd, canAdd }: Props) {
  const value = useUiStore((s) => s.addKind);
  const what = value === 'milestone' ? 'マイルストーン' : 'タスク';
  // 選んだ面は、つまみが前の位置から滑って移る（ユーザー指定、DECISIONS.md）
  const { groupRef, thumbClass, thumbStyle } = useSegmentThumb(value);
  return (
    <div className={styles.control}>
      <button
        type="button"
        className={styles.plus}
        aria-label={`＋ ${what}`}
        title={`${what}を追加`}
        disabled={!canAdd}
        onClick={onAdd}
      >
        ＋
      </button>
      <div ref={groupRef} role="group" aria-label="追加する種類" className={styles.group}>
        <span aria-hidden="true" className={thumbClass} style={thumbStyle} />
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            className={styles.item}
            aria-pressed={value === k.key}
            onClick={() => useUiStore.getState().setAddKind(k.key)}
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}
