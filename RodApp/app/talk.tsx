import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, withTiming } from 'react-native-reanimated';
import { Button, TextButton } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { FloatingWords } from '../components/FloatingWords';
import { Loading, TwinklingStars } from '../components/Loading';
import { Sky, SkyFade } from '../components/Sky';
import { Fading, TalkButtons } from '../components/TalkButtons';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { useTalking } from '../utils/use_talking';

const leave = () => router.dismissTo('/');
const write = () => router.dismissTo('/chat');

/** Snakk: when you talk, everything else fades away and only the words are left. */
export default function TalkScreen() {
  const texts = useTexts().talk;
  const level = useSharedValue(0);
  const talk = useTalking({
    greeting: texts.greeting,
    onLevel: (strength) => level.set(withTiming(strength, { duration: 160 })),
  });

  if (talk.phase === 'loading') {
    return <View style={styles.screen}><Sky /><Loading label={texts.loading} /></View>;
  }
  if (talk.phase === 'failed') {
    return (
      <View style={styles.screen}>
        <Sky clearBottom={320} />
        <TopBar onBack={leave} />
        <CalmMessage {...texts.failed}><Button text={texts.tryAgain} onPress={talk.load} /></CalmMessage>
      </View>
    );
  }
  if (talk.phase === 'noMic') {
    return (
      <View style={styles.screen}>
        <Sky clearBottom={320} />
        <TopBar onBack={leave} />
        <CalmMessage title={texts.noMic.title} text={texts.noMic.text}>
          <Button text={texts.noMic.open} onPress={() => Linking.openSettings()} />
          <TextButton text={texts.write} onPress={write} />
        </CalmMessage>
      </View>
    );
  }
  return <Conversation talk={talk} level={level} />;
}

type ConversationProps = { talk: ReturnType<typeof useTalking>; level: ReturnType<typeof useSharedValue<number>> };

function Conversation({ talk, level }: ConversationProps) {
  const texts = useTexts().talk;
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [translationHeight, setTranslationHeight] = useState(0);
  const { phase, messages, problem, quiet } = talk;

  const ready = phase === 'ready';
  const listening = phase === 'listening';
  const thinking = phase === 'thinking';
  const waiting = listening || phase === 'hearing' || thinking;

  // Drawn on a phone without a system bar, so everything moves up if there is a tall one
  const systemBar = Math.max(0, insets.bottom + 24 - 48);
  const titleTop = Math.max(40, insets.top + 4);
  const translation = messages.at(-1)?.translation;
  const lift = ready && translation ? Math.max(0, translationHeight - ROOM_FOR_TRANSLATION) : 0;
  const newestEnds = (size?.height ?? 0) - systemBar - (waiting ? 363 : 278 + lift);

  const hint = listening ? (quiet ? texts.stillThere : texts.listening)
    : problem === 'notHeard' ? texts.notHeard : texts.ready;

  return (
    // The finger can be anywhere when you let go of the button
    <View
      style={styles.screen}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      onTouchEnd={talk.release}
      onTouchCancel={talk.release}
    >
      <Sky>
        {size && (
          <FloatingWords
            messages={messages}
            wordsShown={phase === 'yourWords' || phase === 'rodSpeaks' ? talk.wordsShown : null}
            screenWidth={size.width}
            bottom={newestEnds}
            waiting={waiting}
          />
        )}
        <SkyFade from={titleTop + 18} to={titleTop + 64} />
      </Sky>

      <View style={[styles.title, { top: titleTop }]}>
        <Fading opacity={ready ? 1 : 0}>
          <Text accessibilityRole="header" style={[type.smallTitle, styles.titleText]}>{texts.title}</Text>
        </Fading>
      </View>

      {!!translation && size && (
        <Animated.Text
          accessibilityLanguage="en"
          onLayout={(e) => setTranslationHeight(e.nativeEvent.layout.height)}
          style={[type.body, styles.translation, {
            top: newestEnds + 16, opacity: ready ? 1 : 0, transitionProperty: 'opacity', transitionDuration: '0.6s',
          }]}
        >
          {translation}
        </Animated.Text>
      )}

      <View style={[styles.stars, thinking ? styles.rodSide : styles.yourSide, { bottom: 293 + systemBar }]}>
        <Fading opacity={waiting ? 1 : 0} duration={0.5}>
          <TwinklingStars label={thinking ? texts.rodThinks : texts.rodListens} />
        </Fading>
      </View>

      {listening && <FinishAnywhere label={texts.finished} onPress={talk.finish} />}

      <View style={[styles.bottom, { bottom: 48 + systemBar }]} pointerEvents="box-none">
        <View style={styles.hint} pointerEvents="box-none">
          {ready && problem === 'notSent' ? (
            <NotSent onPress={talk.tryAgain} />
          ) : (
            <Fading opacity={ready || listening ? 1 : 0}>
              <Text
                accessibilityLiveRegion="polite"
                style={[type.hint, styles.hintText, problem === 'notHeard' && ready && styles.important]}
              >
                {hint}
              </Text>
            </Fading>
          )}
        </View>
        <TalkButtons
          state={ready ? 'ready' : listening ? 'listening' : 'busy'}
          quiet={quiet}
          level={level}
          onMic={talk.press}
          onWrite={write}
          onLeave={leave}
          onCancel={talk.cancel}
        />
      </View>
    </View>
  );
}

function NotSent({ onPress }: { onPress: () => void }) {
  const texts = useTexts().talk;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.notSent}>
      <Text accessibilityLiveRegion="polite" style={[type.hint, styles.hintText]}>
        {texts.notSent} <Text style={[type.textButton, styles.tryAgain]}>{texts.tryAgain}</Text>
      </Text>
    </Pressable>
  );
}

/** While you speak, a tap anywhere means that you're done. */
function FinishAnywhere({ label, onPress }: { label: string; onPress: () => void }) {
  const byFinger = useRef(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={StyleSheet.absoluteFill}
      onPressIn={() => { byFinger.current = true; onPress(); }}
      onPress={() => { if (!byFinger.current) onPress(); }}
    />
  );
}

const ROOM_FOR_TRANSLATION = 75; // Three lines, above the hint
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  titleText: { color: colors.textSoft },
  translation: { position: 'absolute', left: 30, right: 40, color: colors.textSoft },
  stars: { position: 'absolute' },
  rodSide: { left: 32 },
  yourSide: { right: 20 },
  bottom: { position: 'absolute', left: 0, right: 0 },
  hint: { minHeight: 24, marginBottom: 20, marginHorizontal: 40, justifyContent: 'flex-end' },
  hintText: { color: colors.textQuiet, textAlign: 'center' },
  important: { color: colors.textSoft },
  notSent: { minHeight: 44, marginVertical: -10, justifyContent: 'center' },
  tryAgain: { color: colors.text },
});
