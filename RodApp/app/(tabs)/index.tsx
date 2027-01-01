import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { IconButton } from '../../components/Button';
import { DayDots } from '../../components/DayDots';
import { Icon } from '../../components/Icon';
import { Floating, Sky } from '../../components/Sky';
import { useExtraTop } from '../../components/TabTitle';
import { Texts, useTexts } from '../../constants/texts';
import { colors, type } from '../../constants/theme';
import { longDate } from '../../utils/dates';
import { Game, isFinished } from '../../utils/ordle';
import type { Article } from '../../utils/talk_api';
import { useLevel } from '../../utils/use_level';
import { inBokmal, useNews } from '../../utils/use_news';
import { useOnOpen } from '../../utils/use_on_open';
import { useOrdle } from '../../utils/use_ordle';
import { useStreak } from '../../utils/use_streak';

/** Hjem: talk or write, read the news, or play today's Ordle. */
export default function HomeScreen() {
  const { home: texts, ordle, write, dates } = useTexts();
  const extraTop = useExtraTop();
  const streak = useStreak();
  const level = useLevel();
  const { articles, refresh, choose, setLevel } = useNews();
  const { game } = useOrdle();
  const [today, setToday] = useState(() => new Date());
  useOnOpen(() => {
    setToday(new Date());
    refresh();
  });

  const article = Array.isArray(articles) && level !== undefined ? pickArticle(articles, level) : undefined;
  const openNews = () => {
    if (article) {
      setLevel(null); // Or it could be hidden by the level that was chosen last time
      choose(article.link);
    }
    router.navigate('/media');
  };

  return (
    <View style={styles.screen}>
      <Sky clearBottom={320} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
        <View style={[styles.top, { marginTop: 36 + extraTop }]}>
          <Text style={[type.label, styles.soft]}>{longDate(today, dates)}</Text>
          {streak !== null && <DayDots days={streak} />}
        </View>

        <Floating move={12} style={styles.headline}>
          <Text accessibilityRole="header" style={[type.headline, styles.text]}>
            <Text style={styles.quiet}>{texts.hello}</Text>{`\n${texts.practise}`}
          </Text>
        </Floating>
        <View style={styles.field}>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/chat')} style={styles.write}>
            <Text style={[type.body, styles.soft]}>{texts.field}</Text>
          </Pressable>
          <IconButton icon="sound" look="light" label={write.talk} onPress={() => router.navigate('/talk')}>
            <Icon name="sound" size={22} color={colors.buttonText} lineWidth={2} />
          </IconButton>
        </View>

        <View style={styles.list}>
          <HomeRow
            label={texts.news}
            title={article?.title ?? (articles === 'failed' ? texts.noNews : ' ')}
            value={article?.level}
            onPress={openNews}
          />
          <HomeRow label={ordle.title} {...describe(game, ordle)} onPress={() => router.navigate('/ordle')} />
        </View>
      </ScrollView>
    </View>
  );
}

/** The newest in bokmål at the user's level, or just the newest in bokmål. NRK writes nothing at A1, so A1 gets A2. */
function pickArticle(articles: Article[], level: string | null): Article {
  const newsLevel = level === 'A1' ? 'A2' : level;
  const toPickFrom = inBokmal(articles);
  return toPickFrom.find((article) => article.level === newsLevel) ?? toPickFrom[0];
}

function describe(game: Game | null, texts: Texts['ordle']) {
  if (!game) return { title: ' ' };
  if (isFinished(game)) return { title: texts.tomorrow };
  return { title: texts.waiting, value: game.guesses.length > 0 ? texts.used(game.guesses.length) : undefined };
}

type HomeRowProps = { label: string; title: string; value?: string | null; onPress: () => void };

function HomeRow({ label, title, value, onPress }: HomeRowProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.words}>
        <Text style={[type.label, styles.quiet]}>{label}</Text>
        <Text numberOfLines={2} style={[type.row, styles.text]}>{title}</Text>
      </View>
      {value && <Text style={[type.label, styles.soft]}>{value}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { flexGrow: 1, paddingBottom: 36 },
  top: { minHeight: 24, marginHorizontal: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headline: { marginTop: 'auto', paddingTop: 32, marginHorizontal: 24, marginBottom: 46 },
  field: {
    minHeight: 58, marginHorizontal: 16, paddingRight: 7, borderRadius: 29, backgroundColor: colors.field,
    flexDirection: 'row', alignItems: 'center',
  },
  write: { flex: 1, minHeight: 58, paddingLeft: 22, justifyContent: 'center' },
  list: { marginTop: 34, marginHorizontal: 24 },
  row: {
    minHeight: 69, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 14,
    borderTopWidth: 1, borderColor: colors.line,
  },
  words: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
  text: { color: colors.text },
  soft: { color: colors.textSoft },
  quiet: { color: colors.textQuiet },
});
