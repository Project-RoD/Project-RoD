import { router } from 'expo-router';

// Snakk and Skriv show the same conversation, so they take each other's place. Going back then always leads to where
// the conversation was opened, also with the phone's own back button.

export const switchToTalking = () => router.replace('/talk');
export const switchToWriting = () => router.replace('/chat');

export function leaveConversation() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
