import { nextAppearance, type Appearance, type ResolvedTheme } from '../../lib/appearance';
import { GlassButton } from '../glass/GlassButton';

interface Props {
  theme: ResolvedTheme;
  onChange: (appearance: Appearance) => void;
}

export function ThemeToggle({ theme, onChange }: Props) {
  const isDark = theme === 'dark';
  const label = isDark ? 'ライトモードに切り替え' : 'ダークモードに切り替え';
  return (
    <GlassButton
      square
      aria-label={label}
      title={label}
      onClick={() => onChange(nextAppearance(theme))}
    >
      {isDark ? (
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="9" cy="9" r="3.5" />
          <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.7 3.7l1.4 1.4M12.9 12.9l1.4 1.4M3.7 14.3l1.4-1.4M12.9 5.1l1.4-1.4" />
        </svg>
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M14.5 11.2A6 6 0 0 1 6.8 3.5a6 6 0 1 0 7.7 7.7z" />
        </svg>
      )}
    </GlassButton>
  );
}
