import { memo, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import type { WrittenMessage } from '../utils/use_writing';
import { TwinklingStars } from './Loading';

type BubbleProps = {
  message: WrittenMessage;
  /** For a message that wasn't sent */
  onSendAgain: (message: WrittenMessage) => void;
};

/** One message in Skriv. RoD is on the left, you on the right. */
export const Bubble = memo(function Bubble({ message, onSendAgain }: BubbleProps) {
  const texts = useTexts().talk;
  const { you, text, translation, notSent = false } = message;
  if (!you) {
    return (
      <RodBubble>
        <Text accessibilityLabel={`${texts.rodSaid} ${text}`} style={[type.body, styles.rodText]}>{text}</Text>
        {!!translation && (
          <Text accessibilityLanguage="en" style={[type.description, styles.translation]}>{translation}</Text>
        )}
      </RodBubble>
    );
  }
  const again = () => onSendAgain(message);
  return (
    <View style={styles.yours}>
      <Pressable accessible={false} disabled={!notSent} onPress={again}>
        <Animated.View
          style={[styles.bubble, styles.you, {
            opacity: notSent ? 0.55 : 1, transitionProperty: 'opacity', transitionDuration: '0.4s',
          }]}
        >
          <Text accessibilityLabel={`${texts.youSaid} ${text}`} style={[type.body, styles.yourText]}>{text}</Text>
        </Animated.View>
      </Pressable>
      {notSent && (
        <Pressable accessibilityRole="button" onPress={again} style={styles.notSent}>
          <Text accessibilityLiveRegion="polite" style={[type.label, styles.notSentText]}>
            {texts.notSent} <Text style={[type.labelStrong, styles.tryAgain]}>{texts.tryAgain}</Text>
          </Text>
        </Pressable>
      )}
    </View>
  );
});

/** RoD is writing an answer. */
export function WaitingBubble() {
  return <RodBubble waiting><TwinklingStars label={useTexts().write.rodWrites} /></RodBubble>;
}

function RodBubble({ waiting = false, children }: { waiting?: boolean; children: ReactNode }) {
  return <View style={[styles.bubble, styles.rod, waiting && styles.waiting]}>{children}</View>;
}

const styles = StyleSheet.create({
  bubble: { maxWidth: 286, paddingHorizontal: 17, paddingVertical: 12, borderRadius: 22 },
  rod: { alignSelf: 'flex-start', borderBottomLeftRadius: 6, backgroundColor: colors.bubbleRod },
  you: { borderBottomRightRadius: 6, backgroundColor: colors.bubbleYou },
  rodText: { color: colors.bubbleRodText },
  yourText: { color: colors.bubbleYouText },
  translation: { color: colors.textSoft, marginTop: 6 },
  waiting: { paddingTop: 12, paddingBottom: 11, paddingHorizontal: 14 }, // The glow of the stars takes up some room too
  yours: { alignSelf: 'flex-end', alignItems: 'flex-end', gap: 6 },
  notSent: { minHeight: 44, marginVertical: -8, justifyContent: 'center' },
  notSentText: { color: colors.textSoft },
  tryAgain: { color: colors.text },
});
