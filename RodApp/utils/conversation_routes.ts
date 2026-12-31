import { router, useNavigation } from 'expo-router';

// Snakk and Skriv show the same conversation, so they take each other's place. Going back then always leads to where
// the conversation was opened, also with the phone's own back button.

export const switchToTalking = () => router.replace('/talk');
export const switchToWriting = () => router.replace('/chat');

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * For Rettelser and Samtaler. Snakk takes the place of the list, and of Skriv if that is under it.
 * From Deg, the menu is under the list, and that has to stay.
 */
export function useTalkInstead() {
  const navigation = useNavigation();
  return () => {
    const stack = navigation.getState();
    if (stack?.routes[stack.index - 1]?.name === 'chat') router.back();
    router.replace('/talk');
  };
}
