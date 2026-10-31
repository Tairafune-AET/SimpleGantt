/** 背景のぼかしブロブ（静止要素） */
export function Background() {
  return (
    <div className="bg-blobs" aria-hidden="true">
      <div className="bg-blob bg-blob-c1" />
      <div className="bg-blob bg-blob-c3" />
      <div className="bg-blob bg-blob-c4" />
    </div>
  );
}
