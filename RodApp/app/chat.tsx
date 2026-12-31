import { ReactNode, useEffect, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bubble, WaitingBubble } from '../components/Bubble';
import { Button, ChangingIconButton, IconButton } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { Icon } from '../components/Icon';
import { Loading } from '../components/Loading';
import { Sky } from '../components/Sky';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { goBack, switchToTalking } from '../utils/conversation_routes';
import { useCorrections } from '../utils/use_corrections';
import { useHasNew } from '../utils/seen_corrections';
import { useVoice } from '../utils/use_voice';
import { useWriting, WrittenMessage } from '../utils/use_writing';

const WAITING = 'waiting';

/** Skriv: the same conversation as in Snakk, but in writing. */
export default function WriteScreen() {
  const { talk, write } = useTexts();
  const voice = useVoice();
  const writing = useWriting({
    greeting: talk.greeting,
    articleQuestion: write.articleQuestion,
    onAnswer: voice.read,
  });
  const { phase, messages, waiting } = writing;
  const conversationId = writing.chat?.conversationId ?? null;
  const newest = messages.findLast(({ you, id }) => you && id !== undefined)?.id;
  const corrections = useCorrections(conversationId, newest);
  const hasNew = useHasNew(corrections);

  const send = () => {
    voice.stop();
    writing.send();
  };

  // The list is upside down, so it starts at the newest message and stays there when the keyboard opens
  const newestFirst: (WrittenMessage | typeof WAITING)[] = [...messages].reverse();
  if (waiting) newestFirst.unshift(WAITING);

  return (
    <View style={styles.screen}>
      <Sky brightness={0.4} />
      <TopBar onBack={goBack} title={<VoiceSwitch isOn={voice.isOn} onPress={voice.toggle} />}>
        <IconButton icon="list" label={write.chats} onPress={() => router.push('/history')} />
        <IconButton
          icon="lightbulb"
          label={hasNew ? write.newCorrection : write.corrections}
          onPress={() => router.push(conversationId === null ? '/corrections?chat=new' : `/corrections?chat=${conversationId}`)}
        >
          <Changing
            isChanged={hasNew}
            before={<Icon name="lightbulb" />}
            after={<Icon name="lightbulb" color={colors.correction} />}
          />
        </IconButton>
      </TopBar>

      {phase === 'loading' && <Loading label={talk.loading} />}
      {phase === 'failed' && (
        <CalmMessage {...talk.failed}><Button text={talk.tryAgain} onPress={writing.load} /></CalmMessage>
      )}
      {phase === 'ready' && (
        <KeyboardAvoidingView behavior="padding" style={styles.conversation}>
          <FlatList
            inverted
            data={newestFirst}
            keyExtractor={(item) => (item === WAITING ? WAITING : item.key)}
            renderItem={({ item }) => (
              item === WAITING ? <WaitingBubble /> : (
                <Bubble
                  message={item}
                  correction={item.id === undefined ? null : corrections[item.id]}
                  onSendAgain={writing.sendAgain}
                />
              )
            )}
            extraData={corrections}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.messages}
          />
          <WriteField text={writing.draft} onChange={writing.write} canSend={writing.canSend} onSend={send} />
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

/** "RoD" at the top. Tap it to turn his voice on or off. */
function VoiceSwitch({ isOn, onPress }: { isOn: boolean; onPress: () => void }) {
  const texts = useTexts();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      accessibilityLabel={texts.write.voice}
      onPress={onPress}
      style={({ pressed }) => [styles.voice, pressed && styles.pressed]}
    >
      <Text style={[type.button, styles.voiceText]}>{texts.talk.title}</Text>
      <Changing
        isChanged={isOn}
        before={<Icon name="speakerOff" size={22} color={colors.textQuiet} />}
        after={<Icon name="speakerOn" size={22} color={colors.text} />}
      />
    </Pressable>
  );
}

/** Fades from one icon to another in the same place. */
function Changing({ isChanged, before, after }: { isChanged: boolean; before: ReactNode; after: ReactNode }) {
  const fade = (shown: boolean) => ({
    opacity: shown ? 1 : 0, transitionProperty: 'opacity' as const, transitionDuration: '0.3s' as const,
  });
  return (
    <View>
      <Animated.View style={fade(!isChanged)}>{before}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, fade(isChanged)]}>{after}</Animated.View>
    </View>
  );
}

type WriteFieldProps = { text: string; onChange: (text: string) => void; canSend: boolean; onSend: () => void };

function WriteField({ text, onChange, canSend, onSend }: WriteFieldProps) {
  const texts = useTexts().write;
  const { bottom } = useSafeAreaInsets();
  const keyboardIsOpen = useKeyboardIsOpen();
  const hasText = !!text.trim();
  return (
    <View style={[styles.field, { marginBottom: keyboardIsOpen ? 12 : Math.max(28, bottom + 12) }]}>
      <TextInput
        multiline
        value={text}
        onChangeText={onChange}
        placeholder={texts.placeholder}
        placeholderTextColor={colors.textQuiet}
        accessibilityLabel={texts.placeholder}
        cursorColor={colors.text}
        selectionColor={colors.textQuiet}
        keyboardAppearance="dark"
        returnKeyType="send"
        submitBehavior="submit"
        onSubmitEditing={onSend}
        style={[type.body, styles.input]}
      />
      <View style={styles.fieldButton}>
        <ChangingIconButton
          icons={['sound', 'send']}
          isChanged={hasText}
          label={hasText ? texts.send : texts.talk}
          disabled={hasText && !canSend}
          onPress={hasText ? onSend : switchToTalking}
        />
      </View>
    </View>
  );
}

function useKeyboardIsOpen() {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    // iPhones tell it before the keyboard moves, Android only after
    const [opens, closes] = Platform.OS === 'ios'
      ? ['keyboardWillShow', 'keyboardWillHide'] as const : ['keyboardDidShow', 'keyboardDidHide'] as const;
    const listeners = [
      Keyboard.addListener(opens, () => setIsOpen(true)), Keyboard.addListener(closes, () => setIsOpen(false)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return isOpen;
}

const LINE = type.body.lineHeight!;
const FIELD = 60;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  conversation: { flex: 1 },
  // Upside down, so paddingTop is at the bottom
  messages: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 12, gap: 10 },
  // The padding makes room for the speaker, so that "RoD" is almost in the middle
  voice: { height: 44, paddingLeft: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceText: { color: colors.text },
  pressed: { opacity: 0.7 },
  field: {
    minHeight: FIELD,
    marginHorizontal: 16,
    paddingLeft: 20,
    paddingRight: 8,
    borderRadius: FIELD / 2,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: colors.field,
  },
  input: {
    flex: 1,
    minHeight: FIELD,
    maxHeight: FIELD + 3 * LINE, // 4 lines. After that it scrolls
    paddingVertical: (FIELD - LINE) / 2,
    paddingHorizontal: 0,
    color: colors.bubbleYouText,
  },
  fieldButton: { marginBottom: 8 },
});
