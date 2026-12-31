import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Row } from '../../components/Row';
import { Sky } from '../../components/Sky';
import { TabTitle } from '../../components/TabTitle';
import { useTexts } from '../../constants/texts';
import { colors } from '../../constants/theme';

/** Deg. */
export default function YouScreen() {
  const { menu, settings } = useTexts();
  return (
    <View style={styles.screen}>
      <Sky brightness={0.55} />
      <TabTitle title={menu.you} />
      <View style={styles.list}>
        <Row title={settings.title} arrow onPress={() => router.navigate('/settings')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { marginTop: 'auto', marginBottom: 24, marginHorizontal: 24 },
});
