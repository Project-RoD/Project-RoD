import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, withTiming } from 'react-native-reanimated';
import { Button, TextButton } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { FloatingWords } from '../components/FloatingWords';
import { Icon } from '../components/Icon';
import { Loading, TwinklingStars } from '../components/Loading';
import { Sky, SkyFade } from '../components/Sky';
import { Fading, TalkButtons } from '../components/TalkButtons';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { leaveConversation, switchToWriting } from '../utils/conversation_routes';
import { useCorrections } from '../utils/use_corrections';
import { useScreenOn } from '../utils/use_screen_on';
import { useScrolling } from '../utils/use_scrolling';
import { useTalking } from '../utils/use_talking';

/** Snakk: when you talk, everything else fades away and only the words are left. */
export default function TalkScreen() {
  const texts = useTexts().talk;
  const level = useSharedValue(0);
  const talk = useTalking({
    greeting: texts.greeting,
    onLevel: (strength) => level.set(withTiming(strength, { duration: 160 })),
  });
  const keepScreenOn = useScreenOn(talk.phase);

  if (talk.phase === 'loading') {
    return <View style={styles.screen}><Sky /><Loading label={texts.loading} /></View>;
  }
  if (talk.phase === 'failed') {
    return (
      <View style={styles.screen}>
        <Sky clearBottom={320} />
        <TopBar onBack={leaveConversation} />
        <CalmMessage {...texts.failed}><Button text={texts.tryAgain} onPress={talk.load} /></CalmMessage>
      </View>
    );
  }
  if (talk.phase === 'noMic') {
    return (
      <View style={styles.screen}>
        <Sky clearBottom={320} />
        <TopBar onBack={leaveConversation} />
        <CalmMessage title={texts.noMic.title} text={texts.noMic.text}>
          <Button text={texts.noMic.open} onPress={() => Linking.openSettings()} />
          <TextButton text={texts.write} onPress={switchToWriting} />
        </CalmMessage>
      </View>
    );
  }
  return <Conversation talk={talk} level={level} onTouch={keepScreenOn} />;
}

type ConversationProps = {
  talk: ReturnType<typeof useTalking>;
  level: ReturnType<typeof useSharedValue<number>>;
  onTouch: () => void;
};

function Conversation({ talk, level, onTouch }: ConversationProps) {
  const texts = useTexts().talk;
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [translationHeight, setTranslationHeight] = useState(0);
  const { phase, messages, problem, quiet } = talk;

  const newest = messages.findLast(({ you, id }) => you && id !== undefined)?.id;
  const corrections = useCorrections(talk.conversationId, newest);

  const ready = phase === 'ready';
  const listening = phase === 'listening';
  const thinking = phase === 'thinking';
  const waiting = listening || phase === 'hearing' || thinking;

  // Drawn on a phone without a system bar, so everything moves up if there is a tall one
  const systemBar = Math.max(0, insets.bottom + 24 - 48);
  const titleTop = Math.max(40, insets.top + 4);
  const translation = messages.at(-1)?.translation;
  const lift = ready && translation ? Math.max(0, translationHeight - ROOM_FOR_TRANSLATION) : 0;
  const bottom = (size?.height ?? 0) - systemBar;
  const newestEnds = bottom - (waiting ? 363 : 278);

  // Not while you speak, because then a tap means that you're done
  const canScroll = ready || phase === 'rodSpeaks';
  const scrolling = useScrolling(canScroll, (key) => {
    const id = messages.find((message) => message.key === key)?.id;
    return id !== undefined && !!corrections[id];
  });
  const isBack = canScroll && scrolling.big > 0;
  const speak = () => {
    if (isBack) scrolling.toMessage(0);
    talk.press();
  };

  const atMessage = messages.at(-1 - scrolling.big);
  const reason = canScroll && scrolling.isStill && atMessage?.id !== undefined && scrolling.opened.includes(atMessage.key)
    ? corrections[atMessage.id]?.reason ?? null : null;
  const [reasonHeight, setReasonHeight] = useState(0);
  const raise = reason ? Math.max(0, reasonHeight - ROOM_FOR_REASON) : 0;

  const hint = listening ? (quiet ? texts.stillThere : texts.listening)
    : problem === 'notHeard' ? texts.notHeard : texts.ready;

  return (
    // The finger can be anywhere when you let go of the button
    <View
      style={styles.screen}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      onTouchStart={onTouch}
      onTouchEnd={talk.release}
      onTouchCancel={talk.release}
    >
      <Sky>
        {size && (
          <FloatingWords
            messages={messages}
            wordsShown={phase === 'yourWords' || phase === 'rodSpeaks' ? talk.wordsShown : null}
            space={{ screenWidth: size.width, top: titleTop + 64, bottom: newestEnds, lift, raise, waiting }}
            scrolling={scrolling}
            corrections={corrections}
            hidesNewer={reason !== null}
          />
        )}
        {size && <SkyFade from={bottom - 198} to={bottom - 252} />}
        <SkyFade from={titleTop + 18} to={titleTop + 64} />
      </Sky>

      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        <GestureDetector gesture={scrolling.gesture}>
          <View style={StyleSheet.absoluteFill} />
        </GestureDetector>
      </GestureHandlerRootView>

      <View pointerEvents="none" style={[styles.title, { top: titleTop }]}>
        <Fading opacity={ready ? 1 : 0}>
          <Text accessibilityRole="header" style={[type.smallTitle, styles.titleText]}>{texts.title}</Text>
        </Fading>
      </View>

      {!!translation && size && (
        <Animated.Text
          accessibilityLanguage="en"
          pointerEvents="none"
          onLayout={(e) => setTranslationHeight(e.nativeEvent.layout.height)}
          style={[type.body, styles.translation, {
            top: newestEnds - lift + 16,
            opacity: ready && !scrolling.moved ? 1 : 0,
            transitionProperty: 'opacity',
            transitionDuration: '0.6s',
          }]}
        >
          {translation}
        </Animated.Text>
      )}

      {size && <TalkReason text={reason} top={newestEnds - raise + 18} onHeight={setReasonHeight} />}

      <View style={[styles.stars, thinking ? styles.rodSide : styles.yourSide, { bottom: 293 + systemBar }]}>
        <Fading opacity={waiting ? 1 : 0} duration={0.5}>
          <TwinklingStars label={thinking ? texts.rodThinks : texts.rodListens} />
        </Fading>
      </View>

      {listening && <FinishAnywhere label={texts.finished} onPress={talk.finish} />}

      <View style={[styles.bottom, { bottom: 48 + systemBar }]} pointerEvents="box-none">
        <View style={styles.hint} pointerEvents="box-none">
          {ready && !isBack && problem === 'notSent' ? (
            <NotSent onPress={talk.tryAgain} />
          ) : (
            <Fading opacity={(ready && !isBack) || listening ? 1 : 0}>
              <Text
                accessibilityLiveRegion="polite"
                style={[type.hint, styles.hintText, problem === 'notHeard' && ready && styles.important]}
              >
                {hint}
              </Text>
            </Fading>
          )}
        </View>
        <View style={styles.toNewest} pointerEvents="box-none">
          <Fading opacity={isBack ? 1 : 0} duration={0.3}>
            <ToNewest onPress={() => scrolling.toMessage(0)} />
          </Fading>
        </View>
        <TalkButtons
          state={ready ? 'ready' : listening ? 'listening' : 'busy'}
          quiet={quiet}
          level={level}
          onMic={speak}
          onWrite={switchToWriting}
          onLeave={leaveConversation}
          onCancel={talk.cancel}
        />
      </View>
    </View>
  );
}

type TalkReasonProps = { text: string | null; top: number; onHeight: (height: number) => void };

/** Why it's better that way, under the big message. */
function TalkReason({ text, top, onHeight }: TalkReasonProps) {
  const [last, setLast] = useState(text); // Still there while it fades out
  if (text !== null && text !== last) setLast(text);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" // Screen readers get it together with the message
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      style={[styles.reason, {
        top,
        opacity: text === null ? 0 : 1,
        transitionProperty: 'opacity',
        transitionDuration: text === null ? '0.3s' : '0.5s',
        transitionDelay: text === null ? '0s' : '0.35s', // First the newer messages go away
      }]}
    >
      <Text style={[type.body, styles.reasonText]}>{text ?? last}</Text>
    </Animated.View>
  );
}

function ToNewest({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.toNewestButton, pressed && styles.pressed]}
    >
      <Text style={[type.textButton, styles.toNewestText]}>{useTexts().talk.toNewest}</Text>
      <Icon name="down" size={18} color={colors.text} lineWidth={1.8} />
    </Pressable>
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

const ROOM_FOR_REASON = 75; // Three lines, above "Til siste melding"
const ROOM_FOR_TRANSLATION = 75; // Three lines, above the hint
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  titleText: { color: colors.textSoft },
  translation: { position: 'absolute', left: 30, right: 40, color: colors.textSoft },
  reason: { position: 'absolute', left: 0, right: 28, alignItems: 'flex-end' },
  reasonText: { maxWidth: 290, textAlign: 'right', color: colors.correction },
  stars: { position: 'absolute' },
  rodSide: { left: 32 },
  yourSide: { right: 20 },
  bottom: { position: 'absolute', left: 0, right: 0 },
  hint: { minHeight: 24, marginBottom: 20, marginHorizontal: 40, justifyContent: 'flex-end' },
  hintText: { color: colors.textQuiet, textAlign: 'center' },
  important: { color: colors.textSoft },
  toNewest: { position: 'absolute', left: 0, right: 0, bottom: 90, alignItems: 'center' },
  toNewestButton: { minWidth: 200, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  toNewestText: { color: colors.text },
  pressed: { opacity: 0.7 },
  notSent: { minHeight: 44, marginVertical: -10, justifyContent: 'center' },
  tryAgain: { color: colors.text },
});
