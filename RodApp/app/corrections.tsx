import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { Loading } from '../components/Loading';
import { Sky } from '../components/Sky';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { goBack, useTalkInstead } from '../utils/conversation_routes';
import { compare, Correction, SavedCorrection } from '../utils/corrections';
import { markSeen } from '../utils/seen_corrections';
import { getCorrections } from '../utils/talk_api';

type Item = SavedCorrection & { correction: Correction };

async function getItems(chat: string | undefined): Promise<Item[] | 'failed'> {
  try {
    const saved = chat === 'new' ? [] : await getCorrections(chat ? Number(chat) : null);
    return saved.flatMap((one) => {
      const correction = compare(one);
      return correction ? [{ ...one, correction }] : [];
    });
  } catch (e) {
    console.warn('Could not get the corrections', e);
    return 'failed';
  }
}

/** Rettelser: from the chat you came from, or from all of them. The newest first. */
export default function CorrectionsScreen() {
  const { corrections: texts, talk, write } = useTexts();
  const { bottom } = useSafeAreaInsets();
  const talkInstead = useTalkInstead();
  const { chat } = useLocalSearchParams<{ chat?: string }>(); // "new" for a chat without messages, nothing for all chats
  const [items, setItems] = useState<Item[] | 'loading' | 'failed'>('loading');

  useEffect(() => { getItems(chat).then(setItems); }, [chat]);
  useEffect(() => {
    if (Array.isArray(items)) markSeen(items.map(({ messageId }) => messageId));
  }, [items]);
  const tryAgain = () => {
    setItems('loading');
    getItems(chat).then(setItems);
  };

  return (
    <View style={styles.screen}>
      <Sky brightness={0.4} />
      <TopBar title={texts.title} onBack={goBack} />
      {items === 'loading' ? <Loading label={texts.loading} /> : items === 'failed' ? (
        <CalmMessage {...texts.failed}><Button text={talk.tryAgain} onPress={tryAgain} /></CalmMessage>
      ) : items.length === 0 ? (
        <CalmMessage {...texts.empty}><Button text={write.talk} onPress={talkInstead} /></CalmMessage>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.messageId)}
          renderItem={({ item, index }) => <CorrectionRow item={item} isFirst={index === 0} />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
        />
      )}
    </View>
  );
}

function CorrectionRow({ item: { said, correction, reason }, isFirst }: { item: Item; isFirst: boolean }) {
  const { talk, write } = useTexts();
  const right = correction.right.map((word) => word.right).join(' ');
  return (
    <View
      accessible
      accessibilityLabel={`${talk.youSaid} ${said} ${write.rightVersion} ${right} ${reason}`}
      style={[styles.row, !isFirst && styles.line]}
    >
      <Text style={[type.said, styles.said]}>{said}</Text>
      <Text style={[type.rightVersion, styles.right]}>
        {correction.right.map((word, i) => (
          <Text key={i} style={word.isMistake && styles.changed}>{i > 0 && ' '}{word.right}</Text>
        ))}
      </Text>
      <Text style={[type.description, styles.reason]}>{reason}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { paddingTop: 10, paddingHorizontal: 24 },
  row: { paddingTop: 18, paddingBottom: 20 },
  line: { borderTopWidth: 1, borderColor: colors.line },
  said: { color: colors.textQuiet },
  right: { color: colors.text, marginTop: 3 },
  changed: { color: colors.correction },
  reason: { color: colors.textSoft, marginTop: 7 },
});
