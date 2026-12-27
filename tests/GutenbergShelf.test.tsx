/**
 * [INPUT]: 本地精选元数据、书架合成窗口和下载回执。
 * [OUTPUT]: 核对分类、单本导入、检索、分页和窗口布局。
 * [POS]: 通过 Shelf.tsx 隔离网络。真实版本核验由 scripts/verify-gutenberg.py 执行。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { open, test, expect } from "nsh/test";
import { bookKey } from "../src/utils/bookSearch";
import { genres, gutenbergOnShelf, matchingPicks, pageSize } from "../src/utils/gutenbergShelf";

test("古腾堡精选书号、书名、分类和格式互相一致", () => {
  const all = matchingPicks("", "all", "all");
  expect(all.length).toBe(500);
  expect(new Set(all.map(b => b.id)).size).toBe(500);
  expect(new Set(all.map(b => bookKey(b.title))).size).toBe(500);
  expect(all.every(b => /^\d+$/.test(b.id) && b.kib > 0 && b.kib < 35840 && b.title && b.author)).toBe(true);
  for (const language of ["zh", "en"] as const) {
    const group = matchingPicks("", language, "all");
    expect(group.length).toBe(language === "zh" ? 160 : 340);
    if (language === "en") expect(group.every(b => !!b.alias)).toBe(true);
    const counts = genres.map(g => matchingPicks("", language, g).length);
    expect(counts.every(n => n > 0)).toBe(true);
    expect(counts.reduce((n, m) => n + m, 0)).toBe(group.length);
  }
  expect(matchingPicks("石头记", "zh", "fiction")[0].id).toBe("24264");
  expect(matchingPicks("時間機器", "en", "fantasy")[0].id).toBe("35");
  expect(matchingPicks("Austen", "en", "fiction").length).toBe(6);
  expect(matchingPicks("1342", "zh", "all").length).toBe(0);
  expect(matchingPicks("l.zh", "all", "all").length).toBe(160);
  const fileName = "Pride and Prejudice (Gutenberg 1342).epub";
  const lookup = gutenbergOnShelf([{ id: "a", fileName, sourceTag: "gutenberg" }, { id: "b", fileName, sourceTag: "user" }]);
  expect(lookup.get("1342")).toBe("a");
  expect(gutenbergOnShelf([{ id: "sample", sourceTag: "starter", starterId: "11", fileName: "11.epub" }]).get("11")).toBe("sample");
});

test("古腾堡精选按语种和类别浏览、检索、下载与重新进入", async () => {
  using app = await open("./Shelf.tsx", { platform: "macos", locale: "zh-CN" });
  await app.setViewport(1100, 820);
  await app.waitFor("id:shelf-discover");
  await app.press("id:shelf-discover");
  const tab = "id:discover-tab-gutenberg";
  await app.waitFor(tab);
  await app.press(tab);
  await app.waitFor("id:pick-item-24264");
  await app.waitFor("text:500 本");
  const next = matchingPicks("", "all", "all")[pageSize];
  expect(app.shows("id:pick-item-" + next.id)).toBe(false);
  const first = app.layout("id:pick-item-24264")!;
  const second = app.layout("id:pick-item-1342")!;
  expect(second.x >= first.x + first.width).toBe(true);
  try { await app.screenshot(".nsh/gutenberg-wide.png"); } catch {}
  await app.press("id:pick-source-24264");
  expect(app.openedUrls().includes("https://www.gutenberg.org/ebooks/24264")).toBe(true);
  await app.press("id:pick-next");
  await app.waitFor("id:pick-item-" + next.id);
  await app.press("id:pick-filter-en");
  await app.waitFor("text:340 本");
  await app.press("id:pick-filter-fantasy");
  await app.waitFor("id:pick-item-84");
  expect(app.shows("id:pick-item-23962")).toBe(false);
  const field = "id:discover-book-query";
  await app.type(field, "时间机器");
  await app.waitFor("id:pick-item-35");
  expect(app.shows("id:pick-next")).toBe(false);
  await app.press("id:pick-filter-zh");
  await app.waitFor("id:pick-reset");
  await app.press("id:pick-reset");
  await app.waitFor("id:pick-download-24264");
  await app.press("id:pick-download-24264");
  await app.waitFor("id:pick-read-24264");
  await app.press("id:discover-tab-hackerbooks");
  await app.press(tab);
  await app.waitFor("id:pick-read-24264");
  await app.setViewport(545, 800);
  await app.waitUntil(() => app.layout("id:pick-item-1342")!.y > app.layout("id:pick-item-24264")!.y);
  const narrow = app.layout("id:pick-item-24264")!;
  const action = app.layout("id:pick-read-24264")!;
  expect(action.x + action.width <= narrow.x + narrow.width + 1).toBe(true);
  try { await app.screenshot(".nsh/gutenberg-narrow.png"); } catch {}
});
