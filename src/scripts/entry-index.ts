export type EntryIndexRow = {
  t: string;
  u: string;
  s: string;
  c: string;
  k?: string;
  o?: string;
  r?: string;
  f?: string;
  m?: string;
  n: string[];
};

let index: Promise<EntryIndexRow[]> | undefined;

/** 检索与悬浮预览共用一份按需加载的公开索引。 */
export function loadEntryIndex(): Promise<EntryIndexRow[]> {
  if (!index) {
    index = fetch('/search-index.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<EntryIndexRow[]>;
      })
      .catch(() => {
        index = undefined;
        return [];
      });
  }
  return index;
}
