/**
 * [INPUT]: gutenbergPicks 保存精选书号、书名、作者、语种和 EPUB 大小。bookSearch 统一查询词。
 * [OUTPUT]: 精选目录按语种和题材筛选。书架文件名提供已下载书号。
 * [POS]: 公版书库和搜索结果共用入架状态。浏览不访问网络或完整索引。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import data from "./gutenbergPicks.json";
import { bookKey, bookMatcher } from "./bookSearch";
import type { BookItem } from "../types";

export const genres = ["fiction", "adventure", "mystery", "fantasy", "children",
  "poetry", "thought", "history", "essays", "science"] as const;
export type Genre = typeof genres[number];
export type PickLanguage = "all" | "zh" | "en";
export type GutenbergPick = typeof data[number];
export const pageSize = 12;

let entries: { pick: GutenbergPick; key: string }[] | undefined;

export function matchingPicks(query: string, language: PickLanguage, genre: Genre | "all") {
  const q = query.trim();
  const matches = q ? bookMatcher(q) : null;
  if (!entries) entries = data.map(pick => ({
    pick, key: bookKey([pick.title, pick.alias, pick.author].join(" ")),
  }));
  return entries.filter(({pick, key}) =>
    (language === "all" || language === pick.language)
    && (genre === "all" || genre === pick.genre)
    && (!matches || matches(key) || q === pick.id || q.toLowerCase() === "l." + pick.language)
  ).map(row => row.pick);
}

// 对应 book_discovery.rs 的下载文件名。不同版本只按古腾堡书号关联。
export function gutenbergOnShelf(items: Pick<BookItem, "sourceTag" | "starterId" | "fileName" | "id">[]) {
  const imported = new Map<string, string>();
  for (const item of items) {
    if (item.sourceTag === "starter" && item.starterId && !imported.has(item.starterId)) {
      imported.set(item.starterId, item.id);
    }
    if (item.sourceTag !== "gutenberg") continue;
    const match = /\(Gutenberg (\d+)\)(?: \(\d+\))?\.epub$/i.exec(item.fileName);
    if (match) imported.set(match[1], item.id);
  }
  return imported;
}
