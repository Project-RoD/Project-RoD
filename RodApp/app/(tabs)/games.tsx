import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../../components/Button';
import { Sky } from '../../components/Sky';
import { TabTitle } from '../../components/TabTitle';
import { useTexts } from '../../constants/texts';
import { colors } from '../../constants/theme';

/** Spill. Only Ordle for now. */
export default function GamesScreen() {
  const texts = useTexts();
  return (
    <View style={styles.screen}>
      <Sky brightness={0.8} />
      <TabTitle title={texts.menu.games} />
      <Button text={texts.ordle.title} onPress={() => router.navigate('/ordle')} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  button: { marginHorizontal: 24, marginTop: 'auto', marginBottom: 18 },
});
