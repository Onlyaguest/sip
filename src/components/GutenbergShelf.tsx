/**
 * [INPUT]: DiscoverBooksPanel 提供查询词、下载动作和书架状态。gutenbergShelf 筛选随包书目。
 * [OUTPUT]: GutenbergShelf 展示按语种和分类筛选的书格、原站链接与翻页按钮。
 * [POS]: 公版书库浏览页。每页只为可见的十二本书挂载 ShelfJacket。索引更新由父级控制。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { computed, linkedSignal, openUrl, signal, Text, View } from "nsh";
import { resolvedUiLocale, t } from "../utils/i18n";
import { genres, matchingPicks, pageSize, type Genre, type PickLanguage, type GutenbergPick } from "../utils/gutenbergShelf";
import { BookOpen, ChevronLeft, ChevronRight, Download, ExternalLink, Ico } from "./Icons";
import { ShelfJacket } from "./ShelfJacket";
import { SipButton } from "./SipButton";

interface Props {
  query: () => string;
  clear: () => void;
  imported: (id: string) => string | undefined;
  busy: () => string | null;
  download: (item: GutenbergPick) => void;
  read: (id: string) => void;
}

function fileSize(kib: number) {
  return kib < 1024 ? kib + " KB" : (kib / 1024).toFixed(1) + " MB";
}

export function GutenbergShelf(p: Props) {
  const language = signal<PickLanguage>("all");
  const category = signal<Genre | "all">("all");
  const page = linkedSignal(() => {
    void p.query();
    void language();
    void category();
    return 0;
  });
  const width = signal(0);
  const columns = () => Math.min(4, Math.max(1, Math.floor((width() + 16) / 312)));
  const cellWidth = () => Math.floor((width() + 16) / columns()) - 16;
  const rows = computed(() => matchingPicks(p.query(), language(), category()));
  const pages = () => Math.ceil(rows().length / pageSize);
  const visible = computed(() => rows().slice(page() * pageSize, (page() + 1) * pageSize));
  function reset() {
    language.set("all");
    category.set("all");
    p.clear();
  }

  function option(id: string, label: () => string, active: () => boolean, select: () => void) {
    return (
      <View testID={"pick-filter-" + id} role="button" accessibilityLabel={label()}
        accessibilityState={{ selected: active() }} onPress={select}
        style={{ cursor: "pointer", minHeight: 30 }}
        class={active()
          ? "items-center justify-center px-2.5 rounded-lg bg-foreground"
          : "items-center justify-center px-2.5 rounded-lg hover:bg-accent"}>
        <Text class={active() ? "text-[12.5px] font-semibold text-background" : "text-[12.5px] text-muted-foreground"}>
          {label()}
        </Text>
      </View>
    );
  }
  const turn = (delta: number) => {
    const prev = delta < 0;
    const blocked = () => prev ? page() === 0 : page() + 1 >= pages();
    return (
      <View role="button" testID={prev ? "pick-prev" : "pick-next"}
        accessibilityLabel={prev ? t("gutenbergShelf.prev") : t("gutenbergShelf.next")}
        accessibilityState={{ disabled: blocked() }}
        onPress={() => { if (!blocked()) page.set(page() + delta); }}
        style={{ width: 34, height: 32, cursor: blocked() ? "default" : "pointer" }}
        class={blocked() ? "items-center justify-center opacity-30" : "items-center justify-center hover:bg-accent rounded-lg"}>
        <Ico icon={prev ? ChevronLeft : ChevronRight} size={16} class="text-foreground" />
      </View>
    );
  };

  return (
    <View testID="gutenberg-picks" class="gap-3">
      <View class="flex-row items-center flex-wrap gap-2 justify-between">
        <View class="flex-row gap-2 items-center">
          <Text class="text-[18px] font-semibold text-foreground">{t("gutenbergShelf.heading")}</Text>
          <Text testID="pick-total" class="text-[13px] text-muted-foreground">{t("gutenbergShelf.total", { n: rows().length })}</Text>
        </View>
        <View class="flex-row items-center flex-wrap gap-2">
          <View class="flex-row items-center bg-muted rounded-xl p-0.5">
            {option("languages", () => t("gutenbergShelf.all"), () => language() === "all", () => language.set("all"))}
            {option("zh", () => t("bookSearch.chinese"), () => language() === "zh", () => language.set("zh"))}
            {option("en", () => t("bookSearch.english"), () => language() === "en", () => language.set("en"))}
          </View>
          <If when={pages() > 1}>
            <View class="flex-row items-center">
              {turn(-1)}
              <Text class="text-[12px] font-medium text-muted-foreground text-center" style={{ width: 51 }}>
                {page() + 1} / {pages()}
              </Text>
              {turn(1)}
            </View>
          </If>
        </View>
      </View>
      <View class="flex-row flex-wrap items-center gap-1">
        {option("genres", () => t("gutenbergShelf.allGenres"), () => category() === "all", () => category.set("all"))}
        {genres.map(genre => option(genre, () => t(`gutenbergShelf.${genre}`), () => category() === genre, () => category.set(genre)))}
      </View>
      <Text class="text-[12px] text-muted-foreground">{t("bookSearch.catalog")}</Text>
      <If when={!rows().length}>
        <View class="items-center gap-3 py-6">
          <Text class="text-[13px] text-muted-foreground">{t("gutenbergShelf.empty")}</Text>
          <SipButton size="sm" testID="pick-reset" label={t("gutenbergShelf.reset")} onPress={reset} />
        </View>
      </If>
      <View class="flex-row flex-wrap" style={{ gap: 16 }}
        onLayout={e => { if (e.bounds.size.width > 0) width.set(Math.floor(e.bounds.size.width)); }}>
        <Each of={visible()}>
          {(row) => {
            const imported = () => p.imported(row().id);
            const busy = () => p.busy() === row().id;
            const showAlias = () => Boolean(row().alias) && resolvedUiLocale().startsWith("zh");
            const title = () => showAlias() ? row().alias : row().title;
            const visit = () => void openUrl("https://www.gutenberg.org/ebooks/" + row().id);
            return (
              <View testID={"pick-item-" + row().id} class="flex-row gap-3 items-center py-2"
                style={{ width: width() ? cellWidth() : 272 }}>
                <View testID={"pick-source-" + row().id} role="button" accessibilityLabel={t("gutenbergShelf.source", { title: title() })}
                  class="rounded-md overflow-hidden active:opacity-75" onPress={visit}
                  style={{ width: 90, height: 126, flexShrink: 0, cursor: "pointer" }}>
                  <ShelfJacket id={"pg-" + row().id} width={90} title={row().title}
                    author={row().language === "zh" || row().title.length < 14 ? row().author : ""} />
                </View>
                <View class="flex-1 min-w-0 justify-between" style={{ height: 126 }}>
                  <View class="gap-1">
                    <View class="flex-row items-center gap-1" onPress={visit} role="button"
                      accessibilityLabel={t("gutenbergShelf.source", { title: row().title })} style={{ cursor: "pointer" }}>
                      <Text class="text-foreground text-[14px] leading-[18px] font-semibold line-clamp-2 min-w-0 flex-1">{title()}</Text>
                      <Ico icon={ExternalLink} size={12} class="text-muted-foreground" />
                    </View>
                    <If when={showAlias()}>
                      <Text class="text-[12px] text-muted-foreground line-clamp-1">{row().title}</Text>
                    </If>
                    <Text class="text-muted-foreground text-[12px] line-clamp-1">{row().author}</Text>
                    <Text class="text-[11px] text-muted-foreground line-clamp-1">
                      {row().language === "zh" ? t("bookSearch.chinese") : t("bookSearch.english")} · EPUB · {fileSize(row().kib)}
                    </Text>
                  </View>
                  <View class="flex-row">
                    <If when={Boolean(imported())} else={
                      <SipButton testID={"pick-download-" + row().id} size="sm" variant="secondary" icon={Download}
                        label={t("gutenbergShelf.download")} loadingLabel={t("gutenbergShelf.downloading")}
                        accessibilityLabel={() => t("gutenbergShelf.download") + " " + title()}
                        loading={busy} disabled={() => Boolean(p.busy()) && !busy()}
                        onPress={() => p.download(row())} />
                    }>
                      <SipButton testID={"pick-read-" + row().id} size="sm" variant="accent" icon={BookOpen}
                        label={t("gutenbergShelf.open")} onPress={() => p.read(imported()!)} />
                    </If>
                  </View>
                </View>
              </View>
            );
          }}
        </Each>
      </View>
    </View>
  );
}
