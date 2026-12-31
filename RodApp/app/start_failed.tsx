import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { CalmMessage } from '../components/CalmMessage';
import { Sky } from '../components/Sky';
import { useTexts } from '../constants/texts';
import { colors } from '../constants/theme';
import { useStart } from '../utils/use_start';

/** When the user's ID can't be read or saved. Without it, nothing else works. */
export default function StartFailedScreen() {
  const { startFailed, talk } = useTexts();
  const { tryAgain } = useStart();
  return (
    <View style={styles.screen}>
      <Sky brightness={0.6} />
      <CalmMessage {...startFailed}><Button text={talk.tryAgain} onPress={tryAgain} /></CalmMessage>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
