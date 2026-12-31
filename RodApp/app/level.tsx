import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LevelList } from '../components/LevelList';
import { Sky } from '../components/Sky';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { goBack } from '../utils/conversation_routes';
import { changeLevel, useLevel } from '../utils/use_level';

/** Nivå: change how RoD talks to you. */
export default function LevelScreen() {
  const { level: texts } = useTexts();
  const { bottom } = useSafeAreaInsets();
  const level = useLevel();
  const [isNotSaved, setIsNotSaved] = useState(false);
  const choose = async (chosen: string) => {
    if (chosen === level) return;
    setIsNotSaved(false);
    try {
      await changeLevel(chosen);
    } catch (e) {
      console.warn('Could not save the level', e);
      setIsNotSaved(true);
    }
  };
  return (
    <View style={styles.screen}>
      <Sky brightness={0.35} />
      <TopBar title={texts.title} onBack={goBack} />
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: bottom + 24 }]}>
        <LevelList texts={texts.about} chosen={level} onChoose={choose} />
        <Text accessibilityLiveRegion="polite" style={[type.hint, styles.note, isNotSaved && styles.notSaved]}>
          {isNotSaved ? texts.notSaved : texts.note}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { marginTop: 28, paddingHorizontal: 24 },
  note: { color: colors.textSoft, marginTop: 22 },
  notSaved: { color: colors.text },
});
