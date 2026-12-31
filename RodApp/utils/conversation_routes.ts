import { router } from 'expo-router';

// Snakk and Skriv show the same conversation, so they take each other's place. Going back then always leads to where
// the conversation was opened, also with the phone's own back button.

export const switchToTalking = () => router.replace('/talk');
export const switchToWriting = () => router.replace('/chat');

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** From a screen on top of the conversation, such as Rettelser. Snakk takes the place of what is under it. */
export function talkInstead() {
  if (router.canGoBack()) router.back();
  router.replace('/talk');
}
