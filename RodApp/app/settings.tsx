import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Row, SwitchRow } from '../components/Row';
import { Sky } from '../components/Sky';
import { TopBar } from '../components/TopBar';
import { useTexts } from '../constants/texts';
import { colors, type } from '../constants/theme';
import { goBack } from '../utils/conversation_routes';
import { useSkyMoves } from '../utils/use_calm';
import { useLevel } from '../utils/use_level';
import { useSavedSwitch } from '../utils/use_saved_switch';
import { VOICE_KEY } from '../utils/use_voice';

const version = Constants.expoConfig?.version?.replace(/\.0$/, ''); // 0.10.0 is called 0.10

/** Innstillinger. Only settings that work. */
export default function SettingsScreen() {
  const { settings: texts } = useTexts();
  const { bottom } = useSafeAreaInsets();
  const level = useLevel();
  const sky = useSkyMoves();
  const [readsAloud, setReadsAloud] = useSavedSwitch(VOICE_KEY, false); // The same choice as the button in Skriv
  return (
    <View style={styles.screen}>
      <Sky brightness={0.35} />
      <TopBar title={texts.title} onBack={goBack} />
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: Math.max(32, bottom + 16) }]}>
        <Text accessibilityRole="header" style={[type.groupTitle, styles.group]}>{texts.language}</Text>
        <Row title={texts.level} value={level ?? ''} arrow onPress={() => router.navigate('/level')} />
        <Text accessibilityRole="header" style={[type.groupTitle, styles.group, styles.next]}>{texts.soundAndMotion}</Text>
        <SwitchRow title={texts.readAloud} on={readsAloud} onChange={setReadsAloud} />
        <SwitchRow title={texts.skyMoves} on={sky.isOn} onChange={sky.change} />
        <Text style={[type.label, styles.version]}>RoD {version}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { flexGrow: 1, paddingHorizontal: 24 },
  group: { color: colors.textSoft, marginTop: 22, marginBottom: 4 },
  next: { marginTop: 30 },
  version: { color: colors.textQuiet, marginTop: 'auto', paddingTop: 24 },
});
