import { ComponentRef, useCallback, useEffect, useRef } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { useReducedMotion } from 'react-native-reanimated';
import { Button } from '../../components/Button';
import { CalmMessage } from '../../components/CalmMessage';
import { Loading } from '../../components/Loading';
import { Sky } from '../../components/Sky';
import { TabTitle, useExtraTop } from '../../components/TabTitle';
import { useTexts } from '../../constants/texts';
import { colors, type } from '../../constants/theme';
import { startNewChat } from '../../utils/current_chat';
import { isToday, publishedText } from '../../utils/dates';
import type { Article } from '../../utils/talk_api';
import { useNews } from '../../utils/use_news';

// Only for the news: NRK writes nothing at A1. Songs, videos and books can be easier
const NEWS_LEVELS = ['A2', 'B1', 'B2', 'C1'];

/** Medier. Only the news for now. */
export default function MediaScreen() {
  const { news: texts, talk } = useTexts();
  const { articles, refresh, tryAgain } = useNews();
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const isReady = Array.isArray(articles);
  return (
    <View style={styles.screen}>
      <Sky brightness={isReady ? 0.3 : 0.6} />
      {isReady ? <News articles={articles} /> : (
        <>
          <TabTitle title={texts.title} />
          {articles === 'loading' ? <Loading label={texts.loading} /> : (
            <CalmMessage aboveMenu {...texts.failed}><Button text={talk.tryAgain} onPress={tryAgain} /></CalmMessage>
          )}
        </>
      )}
    </View>
  );
}

function News({ articles }: { articles: Article[] }) {
  const { news: texts, dates } = useTexts();
  const { chosen, choose, level, setLevel } = useNews();
  const extraTop = useExtraTop();
  const calm = useReducedMotion();

  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { page.current?.scrollTo({ y: 0, animated: !calm }); }, [chosen, calm]);

  const matching = articles.filter((article) => !level || article.level === level);
  const big = matching.find(({ link }) => link === chosen?.link) ?? matching[0] ?? articles[0];
  const others = matching.filter((article) => article !== big);
  const published = big.published && publishedText(big.published, dates);

  const discuss = async () => {
    await startNewChat({ title: big.title, summary: big.summary });
    router.navigate('/chat');
  };
  const read = () => Linking.openURL(big.link).catch((e) => console.warn('Could not open the article', e));

  return (
    <ScrollView ref={page} showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
      <View aria-hidden style={[styles.picture, { height: PICTURE + extraTop }]}>
        {big.picture && (
          <>
            <Image source={big.picture} contentFit="cover" transition={600} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, styles.shade]} />
          </>
        )}
      </View>
      <TabTitle title={texts.title} />

      <View style={styles.content}>
        <View style={styles.headline}>
          <Text accessibilityRole="header" style={[type.newsHeadline, styles.text]}>{big.title}</Text>
        </View>
        <Text style={[type.published, styles.about]}>
          {[big.level, big.published && isToday(big.published) ? `${dates.today} ${published}` : published]
            .filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.buttons}>
          <Button text={texts.discuss} onPress={discuss} style={[styles.button, styles.discuss]} />
          <Button second text={texts.read} onPress={read} style={styles.button} />
        </View>

        <View accessibilityRole="radiogroup" accessibilityLabel={texts.level} style={styles.levels}>
          {[null, ...NEWS_LEVELS].map((choice) => (
            <Pressable
              key={choice}
              accessibilityRole="radio"
              accessibilityState={{ checked: choice === level }}
              hitSlop={{ left: 12, right: 12 }}
              onPress={() => setLevel(choice)}
              style={styles.level}
            >
              <Text style={[type.textButton, choice === level ? styles.text : styles.quiet]}>{choice ?? texts.all}</Text>
            </Pressable>
          ))}
        </View>

        {others.map((article) => (
          <Pressable
            key={article.link}
            accessibilityRole="button"
            onPress={() => choose(article.link)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text style={[type.row, styles.rowTitle]}>{article.title}</Text>
            <View style={styles.right}>
              {article.level && <Text style={[type.label, styles.soft]}>{article.level}</Text>}
              {article.published && (
                <Text style={[type.label, styles.quiet]}>{publishedText(article.published, dates)}</Text>
              )}
            </View>
          </Pressable>
        ))}
        {others.length === 0 && level && (
          <Text style={[type.description, styles.nothing]}>{matching.length ? texts.noMore(level) : texts.none(level)}</Text>
        )}
      </View>
    </ScrollView>
  );
}

const PICTURE = 250;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { paddingBottom: 24 },
  picture: { position: 'absolute', top: 0, left: 0, right: 0 },
  shade: {
    backgroundImage: `linear-gradient(180deg, rgba(${colors.picture}, 0.72), rgba(${colors.picture}, 0) 52%, `
      + `rgb(${colors.picture}) 100%)`,
  },
  content: { marginHorizontal: 24, marginTop: 148 },
  headline: { minHeight: 70, justifyContent: 'flex-end' },
  text: { color: colors.text },
  soft: { color: colors.textSoft },
  quiet: { color: colors.textQuiet },
  about: { color: colors.textSoft, marginTop: 6, marginBottom: 16 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 50, paddingHorizontal: 0 },
  discuss: { flex: 1.5 },
  levels: { flexDirection: 'row', gap: 26, marginTop: 18, marginBottom: 4 },
  level: { minWidth: 28, minHeight: 44, justifyContent: 'center' },
  row: {
    minHeight: 62, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 14,
    borderTopWidth: 1, borderColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  rowTitle: { flex: 1, color: colors.text },
  right: { alignItems: 'flex-end' },
  nothing: { color: colors.textQuiet, paddingVertical: 18, borderTopWidth: 1, borderColor: colors.line },
});
