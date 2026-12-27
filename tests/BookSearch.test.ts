/**
 * [INPUT]: 使用真实简繁字表和离线别名。网络请求和模型只读合成样本。
 * [OUTPUT]: 验证别名、拼音、请求上限、鉴权、换词和不同版本。
 * [POS]: 书架与发现页共用规则的回归测试。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { test, expect } from "nsh/test";
import { bookKey, bookMatcher, bookTerms, createAliasLookup, searchVariants } from "../src/utils/bookSearch";

test("智能搜书在本机匹配繁体、别名、全角、拼音和作者词序", () => {
  for (const [query, title] of [
    ["紅樓夢", "石头记"], ["三国演义", "三國志演義"], ["傲慢与偏见", "Pride and Prejudice"],
    ["魯迅", "Lu, Xun, 1881-1936"], ["鲁迅", "周樹人"], ["張愛玲", "张爱玲"],
    ["王小明", "Wang, Xiaoming"], ["ＡＵＳＴＥＮ Jane", "Austen, Jane"],
    ["《朝花夕拾》", "朝花夕拾"], ["简·爱", "Jane Eyre"],
  ]) expect(bookMatcher(query)(bookKey(title))).toBe(true);
  expect(bookMatcher("三国演义")(bookKey("西游记"))).toBe(false);
  expect(bookTerms("徐志摩").includes("徐誌摩")).toBe(false);
  expect(bookTerms("出版").length).toBe(1);
  expect(bookTerms("l.zh").length).toBe(1);
  expect(bookTerms("红楼梦").includes("紅樓夢")).toBe(true);
});

test("智能搜书只在空结果时补查，去重保留两个版本", async () => {
  const calls: string[] = [];
  const page = await searchVariants("三国演义", async term => {
    calls.push(term);
    return { results: term === "三國志演義" ? [1, 1, 2] : [] };
  }, id => id, () => true);
  expect(page.results.join(",")).toBe("1,2");
  expect(calls.join(",")).toBe("三国演义,三國志演義");
  let count = 0;
  await searchVariants<number>("红楼梦", async () => {
    count++;
    return { results: [] };
  }, id => id, () => true);
  expect(count).toBe(3);
});

test("智能搜书在登录要求和查询失效后停止补查", async () => {
  let count = 0;
  const auth = await searchVariants<number>("红楼梦", async () => {
    count++;
    return { results: [], authRequired: true };
  }, id => id, () => true);
  expect(auth.authRequired).toBe(true);
  expect(count).toBe(1);
  let current = true;
  await searchVariants<number>("傲慢与偏见", async () => {
    current = false;
    count++;
    return { results: [] };
  }, id => id, () => current);
  expect(count).toBe(2);
});

test("智能搜书多书源共享一次模型回执，已知别名不调用模型", async () => {
  let count = 0;
  const model = createAliasLookup(async () => {
    count++;
    return { aliases: ["The Missing Book"] };
  });
  await model.get("红楼梦");
  expect(count).toBe(0);
  const search = () => searchVariants("未命中的合成书名", async term =>
    ({ results: term === "The Missing Book" ? [42] : [] }), id => id, () => true, model.get);
  const [a,b] = await Promise.all([search(),search()]);
  expect(a.results[0]).toBe(42);
  expect(b.results[0]).toBe(42);
  expect(count).toBe(1);
  model.reset();
  await search();
  expect(count).toBe(2);
});
