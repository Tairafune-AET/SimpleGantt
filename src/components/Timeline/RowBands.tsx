import { themeColorVars } from '../../lib/colors';
import type { Row, TimeScale } from '../../lib/layout';
import band from '../rowBand.module.css';
import styles from './Timeline.module.css';

interface Props {
  rows: readonly Row[];
  scale: TimeScale;
  selection: readonly string[];
}

/** 週末の網掛け・行の背景帯と罫線・縦グリッド。ツリーと同じ行位置・同じ色で全幅に敷く */
export function RowBands({ rows, scale, selection }: Props) {
  return (
    <>
      {scale.weekends.map((w) => (
        <div
          key={w.key}
          aria-hidden="true"
          className={styles.weekend}
          style={{ left: w.left, width: w.width }}
        />
      ))}
      {rows.map((row) => {
        const classes = [styles.rowBand];
        if (row.kind === 'theme') classes.push(styles.rowBandTheme);
        if (row.kind === 'task') {
          classes.push(styles.rowBandTask, band.band);
          const status = band[row.task.status];
          if (status) classes.push(status);
          if (selection.includes(row.task.id) && band.selected) classes.push(band.selected);
        }
        return (
          <div
            key={row.key}
            aria-hidden="true"
            className={classes.join(' ')}
            style={{ top: row.top, height: row.height, ...themeColorVars(row.theme.color) }}
          />
        );
      })}
      {scale.gridLines.map((g) => (
        <div key={g.key} aria-hidden="true" className={styles.gridLine} style={{ left: g.left }} />
      ))}
    </>
  );
}
