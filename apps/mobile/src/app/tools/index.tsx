import { TOOL_CATEGORIES, type ToolCategory, type ToolItem } from "@vigas/core";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, ScrollView, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  BackButton,
  Headline,
  IconPill,
  Kicker,
  PillButton,
  PillIcon,
  SectionTitle,
  TopBar,
} from "@/components/chrome";
import { Icon } from "@/components/icons";
import { Monogram } from "@/components/monogram";
import { PressableScale } from "@/components/pressable";
import { Refresher } from "@/components/screen";
import { SkeletonRow } from "@/components/skeleton";
import { EmptyState, OfflineNote } from "@/components/states";
import { Span, T } from "@/components/text";
import { intl, roman } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useTools, useToolVote } from "@/lib/tools";
import { makeStyles, useTheme } from "@/theme";

type Cat = "All" | ToolCategory;

const CATS: { id: Cat; label: string }[] = [
  { id: "All", label: "All" },
  ...TOOL_CATEGORIES.map((c) => ({ id: c, label: c })),
];

const openTool = (slug: string) =>
  router.push({ pathname: "/tools/[slug]", params: { slug } });

/** Tools directory: this week's leaders, new launches and the full list with upvotes. */
export default function ToolsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const tools = useTools();
  const vote = useToolVote();
  const [cat, setCat] = useState<Cat>("All");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);

  const all = tools.data?.items ?? [];
  const q = query.trim().toLowerCase();
  const list = all.filter(
    (t) =>
      (cat === "All" || t.category === cat) &&
      (!q || `${t.name} ${t.tagline} ${t.category}`.toLowerCase().includes(q)),
  );
  const browsing = cat === "All" && !q;
  const [first, ...runners] = all.slice(0, 4);
  const fresh = all.filter((t) => t.isNew).slice(0, 8);

  const header = (
    <View style={styles.header}>
      <View style={styles.hero}>
        <Kicker live>{`Tools directory · ${intl(all.length)} tools`}</Kicker>
        <Headline lead={"The AI tools\n"} em="worth your time." size={42} />
      </View>

      {searching ? (
        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.ink2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${all.length || ""} tools`}
            placeholderTextColor={colors.ink3}
            accessibilityLabel="Search tools"
            autoFocus
            autoCorrect={false}
            selectionColor={colors.orange}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => setQuery("")}
            >
              <Icon name="close" size={16} color={colors.ink3} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {browsing && first ? (
        <>
          <WeekLeader tool={first} onVote={() => void vote(first)} />
          <View style={styles.runners}>
            {runners.map((t, i) => (
              <PressableScale
                key={t.slug}
                accessibilityLabel={`#${i + 2} ${t.name}`}
                onPress={() => openTool(t.slug)}
                style={styles.runner}
              >
                <T f="serif" size={22} lh={1} color={colors.sand}>
                  {roman(i + 2)}
                </T>
                <Monogram
                  letter={t.letter}
                  color={t.color}
                  size={36}
                  radius={11}
                />
                <T f="sansSemi" size={13} lh={1.2} numberOfLines={1}>
                  {t.name}
                </T>
                <T f="mono" size={11} color={colors.ink3}>
                  ▲ {intl(t.votes)}
                </T>
              </PressableScale>
            ))}
          </View>
        </>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.filters}
      >
        {CATS.map((c) => {
          const on = c.id === cat;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setCat(c.id)}
              style={[styles.filter, on && styles.filterOn]}
            >
              <T
                f="sansMedium"
                size={14}
                lh={1.2}
                color={on ? colors.ink : colors.ink2}
              >
                {c.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      {browsing && fresh.length > 0 ? (
        <View style={styles.freshWrap}>
          <SectionTitle lead="New " em="this week" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.freshRow}
          >
            {fresh.map((t) => (
              <PressableScale
                key={t.slug}
                accessibilityLabel={`New: ${t.name}`}
                onPress={() => openTool(t.slug)}
                style={styles.freshCard}
              >
                <View style={styles.rowBetween}>
                  <Monogram
                    letter={t.letter}
                    color={t.color}
                    size={34}
                    radius={10}
                  />
                  <View style={styles.newTag}>
                    <T f="monoMedium" size={9} ls={0.1} color={colors.green}>
                      NEW
                    </T>
                  </View>
                </View>
                <T f="sansSemi" size={14} lh={1.2} numberOfLines={1}>
                  {t.name}
                </T>
                <T size={12} lh={1.35} color={colors.ink2} numberOfLines={2}>
                  {t.tagline}
                </T>
              </PressableScale>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.listHead}>
        <SectionTitle
          lead={browsing ? "All " : `${cat === "All" ? "Results" : cat} `}
          em={browsing ? "tools" : `· ${list.length}`}
        />
      </View>
      {tools.offline ? (
        <OfflineNote onRetry={() => void tools.refresh()} />
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <TopBar
        left={<BackButton fallback="/explore" />}
        right={
          <IconPill>
            <PillIcon
              icon={searching ? "close" : "search"}
              accessibilityLabel={searching ? "Close search" : "Search tools"}
              onPress={() => {
                if (searching) setQuery("");
                setSearching(!searching);
              }}
            />
          </IconPill>
        }
      />
      <FlatList
        data={list}
        keyExtractor={(t) => t.slug}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        refreshControl={
          <Refresher
            refreshing={tools.refreshing}
            onRefresh={() => void tools.refresh()}
          />
        }
        renderItem={({ item, index }) => (
          <ToolRow tool={item} index={index} onVote={() => void vote(item)} />
        )}
        ListEmptyComponent={
          tools.pending ? (
            <View style={styles.skeletons}>
              {[0, 1, 2, 3].map((i) => (
                <SkeletonRow key={i} square={48} />
              ))}
            </View>
          ) : (
            <EmptyState
              title="No tools match"
              body="Try another category or a shorter search."
            />
          )
        }
        ListFooterComponent={<BringKey />}
      />
    </View>
  );
}

function WeekLeader({ tool, onVote }: { tool: ToolItem; onVote: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Animated.View entering={FadeInDown.duration(380)} style={styles.leader}>
      <PressableScale
        accessibilityLabel={`This week's number one: ${tool.name}`}
        onPress={() => openTool(tool.slug)}
        style={styles.leaderTap}
        scaleTo={0.985}
      >
        <View style={styles.rowBetween}>
          <T f="monoMedium" size={11} ls={0.14} color={colors.onOrange}>
            THIS WEEK · #1
          </T>
          <T f="serif" size={34} lh={1} color={colors.onOrange}>
            I
          </T>
        </View>
        <View style={styles.leaderMain}>
          <View style={styles.leaderMark}>
            <T f="serif" size={30} lh={1} color={colors.orange}>
              {tool.letter}
            </T>
          </View>
          <View style={styles.flex}>
            <T
              f="serif"
              size={30}
              lh={1.05}
              color={colors.onOrange}
              numberOfLines={1}
            >
              {tool.name}
            </T>
            <T
              size={13}
              lh={1.4}
              color={colors.onOrange}
              numberOfLines={2}
              style={styles.soft}
            >
              {tool.tagline}
            </T>
          </View>
        </View>
      </PressableScale>
      <View style={styles.rowBetween}>
        <T f="mono" size={12} color={colors.onOrange} style={styles.soft}>
          {tool.category} · {tool.pricing} · ★ {tool.rating.toFixed(1)}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Upvote ${tool.name}`}
          accessibilityState={{ selected: !!tool.voted }}
          onPress={onVote}
          style={[styles.leaderVote, tool.voted && styles.leaderVoteOn]}
        >
          <Icon
            name="chevronUp"
            size={15}
            color={tool.voted ? colors.orange : colors.onOrange}
          />
          <T
            f="monoSemi"
            size={12}
            color={tool.voted ? colors.orange : colors.onOrange}
          >
            {intl(tool.votes)}
          </T>
        </Pressable>
      </View>
    </Animated.View>
  );
}

function ToolRow({
  tool,
  index,
  onVote,
}: {
  tool: ToolItem;
  index: number;
  onVote: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Animated.View
      entering={
        index < 10 ? FadeInDown.duration(320).delay(index * 35) : undefined
      }
      style={styles.rowWrap}
    >
      <View style={styles.row}>
        <PressableScale
          accessibilityLabel={`${tool.name}: ${tool.tagline}`}
          onPress={() => openTool(tool.slug)}
          style={styles.rowMain}
          scaleTo={0.985}
        >
          <Monogram
            letter={tool.letter}
            color={tool.color}
            size={48}
            radius={14}
          />
          <View style={styles.flex}>
            <T f="sansSemi" numberOfLines={1}>
              {tool.name}
              {tool.runsOnVigas ? (
                <Span color={colors.orangeText}>{"  ·  Vigas key"}</Span>
              ) : null}
            </T>
            <T size={13} lh={1.35} color={colors.ink2} numberOfLines={2}>
              {tool.tagline}
            </T>
            <T f="mono" size={12} color={colors.ink3}>
              {tool.category} · {tool.pricing} ·{" "}
              <Span color={colors.sand}>★ {tool.rating.toFixed(1)}</Span>
            </T>
          </View>
        </PressableScale>
        <PressableScale
          accessibilityLabel={`Upvote ${tool.name}`}
          accessibilityState={{ selected: !!tool.voted }}
          onPress={onVote}
          scaleTo={0.9}
          style={[
            styles.upvote,
            tool.voted ? styles.upvoteOn : styles.upvoteOff,
          ]}
        >
          <Icon
            name="chevronUp"
            size={16}
            color={tool.voted ? colors.orangeText : colors.ink}
          />
          <T
            f="monoSemi"
            size={12}
            lh={1.2}
            color={tool.voted ? colors.orangeText : colors.ink}
          >
            {intl(tool.votes)}
          </T>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

function BringKey() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { token } = useSession();
  return (
    <View style={styles.bring}>
      <Kicker color={colors.invInk2}>Bring your Vigas key</Kicker>
      <T f="serif" size={28} lh={1.1} color={colors.invInk}>
        Tools marked{" "}
        <Span f="serifItalic" color={colors.orange}>
          Vigas key
        </Span>{" "}
        run on your credits.
      </T>
      <T size={13} lh={1.45} color={colors.invInk2}>
        Paste one key into Cursor, Cline, Continue and more. Every model, one
        balance.
      </T>
      <PillButton
        label={token ? "Get an API key" : "Sign in for a key"}
        icon="keyRound"
        onPress={() =>
          token ? router.navigate("/wallet") : router.push("/sign-in")
        }
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, minWidth: 0 },
  soft: { opacity: 0.82 },
  header: { paddingHorizontal: 16, gap: 16, paddingTop: 6 },
  hero: { gap: 10 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  search: {
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line2,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 46,
    color: colors.ink,
    fontSize: 15,
  },
  leader: {
    backgroundColor: colors.orange,
    borderRadius: 26,
    padding: 18,
    gap: 16,
  },
  leaderTap: { gap: 16 },
  leaderMain: { flexDirection: "row", alignItems: "center", gap: 14 },
  leaderMark: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.onOrange,
    alignItems: "center",
    justifyContent: "center",
  },
  leaderVote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "rgba(10,10,11,0.35)",
  },
  leaderVoteOn: {
    backgroundColor: colors.onOrange,
    borderColor: colors.onOrange,
  },
  runners: { flexDirection: "row", gap: 8 },
  runner: {
    flex: 1,
    minWidth: 0,
    gap: 8,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  filters: { paddingHorizontal: 16, gap: 6 },
  filter: {
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 11,
    justifyContent: "center",
  },
  filterOn: {
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  freshWrap: { gap: 12 },
  freshRow: { paddingHorizontal: 16, gap: 10 },
  freshCard: {
    width: 164,
    gap: 8,
    padding: 14,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  newTag: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.greenSoft,
  },
  listHead: { marginTop: 4 },
  skeletons: { paddingHorizontal: 16, gap: 16, paddingTop: 8 },
  rowWrap: { paddingHorizontal: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.lineSoft,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  upvote: {
    width: 52,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  upvoteOn: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  upvoteOff: { backgroundColor: colors.surface, borderColor: colors.line2 },
  bring: {
    margin: 16,
    marginTop: 28,
    padding: 20,
    gap: 12,
    borderRadius: 26,
    backgroundColor: colors.invBg,
  },
}));
