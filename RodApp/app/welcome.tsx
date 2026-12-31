import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { LevelList } from '../components/LevelList';
import { Floating, Sky } from '../components/Sky';
import { useExtraTop } from '../components/TabTitle';
import { firstLaunch as texts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { useStart } from '../utils/use_start';
import { changeLevel } from '../utils/use_level';

/** The first thing a new user sees. In English, because we don't know their level yet. */
export default function WelcomeScreen() {
  const { bottom } = useSafeAreaInsets();
  const extraTop = useExtraTop();
  const { levelIsChosen } = useStart();
  const [level, setLevel] = useState<string | null>(null);
  const [state, setState] = useState<'choosing' | 'saving' | 'failed'>('choosing');
  const start = async () => {
    if (!level) return;
    setState('saving');
    try {
      await changeLevel(level);
      await levelIsChosen();
    } catch (e) {
      console.warn('Could not save the level', e);
      setState('failed');
    }
  };
  return (
    <View style={styles.screen}>
      <Sky brightness={0.5} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.page, { paddingTop: 84 + extraTop }]}>
        <Floating move={12}>
          <Text accessibilityRole="header" style={[type.headline, styles.text]}>
            <Text style={styles.quiet}>{texts.hello}</Text>{`\n${texts.question}`}
          </Text>
        </Floating>
        <View style={styles.levels}>
          <LevelList texts={texts.about} chosen={level} onChoose={setLevel} />
        </View>
        <Text accessibilityLiveRegion="polite" style={[type.hint, styles.note, state === 'failed' && styles.text]}>
          {state === 'failed' ? texts.notSaved : texts.note}
        </Text>
      </ScrollView>
      <Button
        text={level ? texts.start(level) : texts.choose}
        disabled={!level || state === 'saving'}
        onPress={start}
        style={[styles.button, { marginBottom: Math.max(28, bottom + 12) }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { paddingHorizontal: 24, paddingBottom: 16 },
  levels: { marginTop: 49 },
  text: { color: colors.text },
  quiet: { color: colors.textQuiet },
  note: { color: colors.textSoft, marginTop: 20 },
  button: { marginHorizontal: 16 },
});
