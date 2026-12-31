import { memo, ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import type { Correction } from '../utils/corrections';
import type { WrittenMessage } from '../utils/use_writing';
import { Corrected, Reason } from './Corrected';
import { TwinklingStars } from './Loading';

type BubbleProps = {
  message: WrittenMessage;
  /** For one of your messages with a mistake in it. Tap the message to see the right version */
  correction?: Correction | null;
  /** For a message that wasn't sent */
  onSendAgain: (message: WrittenMessage) => void;
};

/** One message in Skriv. RoD is on the left, you on the right. */
export const Bubble = memo(function Bubble({ message, correction, onSendAgain }: BubbleProps) {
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
  if (correction) return <CorrectedBubble text={text} correction={correction} />;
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

function CorrectedBubble({ text, correction }: { text: string; correction: Correction }) {
  const texts = useTexts().write;
  const [isOpen, setIsOpen] = useState(false);
  const right = correction.right.map((word) => word.right).join(' ');
  return (
    <View style={[styles.yours, styles.corrected]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        accessibilityLabel={isOpen ? `${texts.rightVersion} ${right}` : `${texts.saidWithMistake} ${text}`}
        onPress={() => setIsOpen(!isOpen)}
        style={[styles.bubble, styles.you, styles.withStar]}
      >
        <Corrected correction={correction} isOpen={isOpen} maxWidth={WIDEST - 2 * PADDING}>
          <Text style={[type.body, styles.yourText]}>{text}</Text>
        </Corrected>
      </Pressable>
      <Reason text={correction.reason} isOpen={isOpen} />
    </View>
  );
}

/** RoD is writing an answer. */
export function WaitingBubble() {
  return <RodBubble waiting><TwinklingStars label={useTexts().write.rodWrites} /></RodBubble>;
}

function RodBubble({ waiting = false, children }: { waiting?: boolean; children: ReactNode }) {
  return <View style={[styles.bubble, styles.rod, waiting && styles.waiting]}>{children}</View>;
}

const WIDEST = 286;
const PADDING = 17;
const styles = StyleSheet.create({
  bubble: { maxWidth: WIDEST, paddingHorizontal: PADDING, paddingVertical: 12, borderRadius: 22 },
  rod: { alignSelf: 'flex-start', borderBottomLeftRadius: 6, backgroundColor: colors.bubbleRod },
  you: { borderBottomRightRadius: 6, backgroundColor: colors.bubbleYou },
  rodText: { color: colors.bubbleRodText },
  yourText: { color: colors.bubbleYouText },
  translation: { color: colors.textSoft, marginTop: 6 },
  waiting: { paddingTop: 12, paddingBottom: 11, paddingHorizontal: 14 }, // The glow of the stars takes up some room too
  yours: { alignSelf: 'flex-end', alignItems: 'flex-end', gap: 6 },
  withStar: { maxWidth: '100%', overflow: 'hidden' }, // A star after the last word may need a little more room
  corrected: { alignSelf: 'stretch', gap: 0 },
  notSent: { minHeight: 44, marginVertical: -8, justifyContent: 'center' },
  notSentText: { color: colors.textSoft },
  tryAgain: { color: colors.text },
});
