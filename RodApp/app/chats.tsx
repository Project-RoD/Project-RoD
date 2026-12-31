import { useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView, Pressable, SectionList, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { Changing } from '../components/Changing';
import { Icon } from '../components/Icon';
import { Loading } from '../components/Loading';
import { Sky } from '../components/Sky';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { whenText } from '../utils/dates';
import { goBack, useTalkInstead } from '../utils/conversation_routes';
import { openChat, startNewChat } from '../utils/current_chat';
import { Chat, useChats } from '../utils/use_chats';

const toSkriv = () => router.dismissTo('/chat');

/** Samtaler: every chat, with the one you used last at the top. */
export default function ChatsScreen() {
  const { chats: texts, talk, write } = useTexts();
  const { bottom } = useSafeAreaInsets();
  const talkInstead = useTalkInstead();
  const { phase, groups, isRenaming, writing, ...chats } = useChats();
  const isEmpty = phase === 'ready' && groups.length === 0;

  const list = useRef<SectionList<Chat, typeof groups[number]>>(null);
  const place = groups.flatMap(({ data }, sectionIndex) => (
    data.flatMap(({ id }, itemIndex) => (id === writing?.id ? [{ sectionIndex, itemIndex }] : []))
  ))[0];
  const [section, item] = [place?.sectionIndex, place?.itemIndex];
  useEffect(() => {
    if (section === undefined || item === undefined) return;
    // When the keyboard is up, or it could hide the name you are writing
    const timer = setTimeout(() => {
      list.current?.scrollToLocation({ sectionIndex: section, itemIndex: item + 1, viewPosition: 0.5 });
    }, 350);
    return () => clearTimeout(timer);
  }, [section, item]);

  const press = async (chat: Chat) => {
    if (isRenaming) return chats.startName(chat);
    await openChat(chat.id);
    toSkriv();
  };
  const startNew = async () => {
    await startNewChat();
    toSkriv();
  };

  return (
    <View style={styles.screen}>
      <Sky brightness={0.4} />
      <TopBar title={isRenaming ? texts.rename : texts.title} onBack={goBack}>
        {phase === 'ready' && !isEmpty && (
          <IconButton icon="pen" label={isRenaming ? texts.finished : texts.renameChats} onPress={chats.switchRenaming}>
            <Changing
              isChanged={isRenaming}
              before={<Icon name="pen" size={22} />}
              after={<Icon name="check" color={colors.text} lineWidth={1.8} />}
            />
          </IconButton>
        )}
        <IconButton icon="plus" label={texts.newChat} onPress={startNew} />
      </TopBar>

      {phase === 'loading' && <Loading label={texts.loading} />}
      {phase === 'failed' && (
        <CalmMessage {...texts.failed}><Button text={talk.tryAgain} onPress={chats.load} /></CalmMessage>
      )}
      {isEmpty && <CalmMessage {...texts.empty}><Button text={write.talk} onPress={talkInstead} /></CalmMessage>}
      {phase === 'ready' && !isEmpty && (
        <KeyboardAvoidingView behavior="padding" style={styles.list}>
          <SectionList
            ref={list}
            sections={groups}
            extraData={[isRenaming, writing]}
            keyExtractor={(chat) => String(chat.id)}
            renderSectionHeader={({ section: { group } }) => (
              <Text accessibilityRole="header" style={[type.groupTitle, styles.group]}>{texts[group]}</Text>
            )}
            renderItem={({ item: chat }) => (
              <ChatRow
                chat={chat}
                isRenaming={isRenaming}
                name={writing?.id === chat.id ? writing.name : null}
                onPress={() => press(chat)}
                onWrite={chats.writeName}
                onFinish={chats.finishName}
                onSaveAgain={() => chats.saveAgain(chat)}
              />
            )}
            stickySectionHeadersEnabled={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScrollToIndexFailed={() => {}}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: bottom + 24 }}
          />
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

type ChatRowProps = {
  chat: Chat;
  isRenaming: boolean;
  /** The name you are writing right now, or null */
  name: string | null;
  onPress: () => void;
  onWrite: (name: string) => void;
  onFinish: () => void;
  onSaveAgain: () => void;
};

function ChatRow({ chat, isRenaming, name, onPress, onWrite, onFinish, onSaveAgain }: ChatRowProps) {
  const { chats: texts, talk, dates } = useTexts();
  const { lastMessage, lastUsed, notSaved } = chat;
  const title = chat.title ?? texts.newChat;
  const when = whenText(lastUsed, dates);
  const fade = (shown: boolean) => ({
    opacity: shown ? 1 : 0, transitionProperty: 'opacity' as const, transitionDuration: '0.3s' as const,
  });
  return (
    <Pressable
      accessible={name === null}
      accessibilityRole="button"
      accessibilityLabel={isRenaming ? `${texts.rename}: ${title}` : `${title}, ${when}. ${lastMessage}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && name === null && styles.pressed]}
    >
      <View style={styles.words}>
        {name === null ? <Text numberOfLines={1} style={[type.chatName, styles.name]}>{title}</Text> : (
          <TextInput
            autoFocus
            value={name}
            onChangeText={onWrite}
            onSubmitEditing={onFinish}
            placeholder={texts.newChat}
            placeholderTextColor={colors.textQuiet}
            maxLength={LONGEST_NAME}
            accessibilityLabel={texts.nameOfChat}
            returnKeyType="done"
            cursorColor={colors.text}
            selectionColor={colors.textQuiet}
            keyboardAppearance="dark"
            style={[type.chatName, styles.name, styles.input]}
          />
        )}
        {notSaved ? (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onSaveAgain}>
            <Text accessibilityLiveRegion="polite" style={[type.lastMessage, styles.quiet]}>
              {texts.notSaved} <Text style={styles.name}>{talk.tryAgain}</Text>
            </Text>
          </Pressable>
        ) : <Text numberOfLines={1} style={[type.lastMessage, styles.quiet]}>{lastMessage}</Text>}
      </View>
      <View style={styles.right}>
        <Animated.View style={fade(!isRenaming)}><Text style={[type.label, styles.quiet]}>{when}</Text></Animated.View>
        <Animated.View style={[styles.pen, fade(isRenaming)]}><Icon name="pen" size={21} color={colors.text} /></Animated.View>
      </View>
    </Pressable>
  );
}

const LONGEST_NAME = 60;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  group: { marginTop: 22, marginBottom: 4, color: colors.textSoft },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pressed: { opacity: 0.7 },
  words: { flex: 1 },
  name: { color: colors.text },
  // 4 higher than the name it replaces, so the line under it doesn't move the row
  input: {
    height: 28, marginTop: -4, paddingTop: 4, paddingBottom: 0, paddingHorizontal: 0,
    borderBottomWidth: 1.5, borderColor: colors.text,
  },
  quiet: { color: colors.textQuiet },
  right: { minWidth: 60, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  pen: { position: 'absolute', right: -12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
