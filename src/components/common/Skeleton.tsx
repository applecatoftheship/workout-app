// スケルトンスクリーン（2026年11月30日）：読み込み中に「読み込み中...」の文字の代わりに出す骨組み。
// 見た目は src/styles/motion.css の .skeleton。読み上げでは「読み込み中」と伝える。
type SkeletonProps = {
  width?: number | string
  height?: number | string
  circle?: boolean
}

export function Skeleton({ width = '100%', height = 14, circle = false }: SkeletonProps) {
  return <span className={circle ? 'skeleton skeleton--circle' : 'skeleton'} style={{ width, height }} aria-hidden="true" />
}

type SkeletonLinesProps = {
  /** 行の数 */
  lines?: number
  /** 読み上げで伝える文 */
  label?: string
}

/** 文の行を並べた骨組み。最後の行だけ短くする */
export function SkeletonLines({ lines = 3, label = '読み込み中' }: SkeletonLinesProps) {
  return (
    <span className="skeleton-group" role={label ? 'status' : undefined} aria-label={label || undefined}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} width={index === lines - 1 && lines > 1 ? '60%' : '100%'} />
      ))}
    </span>
  )
}
