import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  getRecordingPermissionsAsync, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder,
} from 'expo-audio';
import type { CurrentChat } from './current_chat';
import { toWords } from './floating_words';
import { listen, startListening } from './listening';
import { readAloud, wait } from './read_aloud';
import { askRod, forgetNotSent, openConversation } from './sending';
import { getVoice, getWords } from './talk_api';

export type Message = {
  key: string;
  /** The number it's saved with. Not there until RoD has answered */
  id?: number;
  you: boolean;
  text: string;
  /** English, only for RoD's newest reply at A1 */
  translation?: string | null;
  notSent?: boolean;
};

/**
 * One round of talking:
 * ready -> listening (you speak) -> hearing (we find the words) -> yourWords (they light up)
 * -> thinking -> rodSpeaks -> ready
 */
export type Phase =
  | 'loading' | 'failed' | 'noMic' // Before you can talk
  | 'ready' | 'listening' | 'hearing' | 'yourWords' | 'thinking' | 'rodSpeaks';

const YOUR_WORD_EVERY = 130;
const LET_IT_GLOW = 900; // After the last word
const MAKE_ROOM = 400; // The older messages need this long to move out of the way of a long one
const HOLD = 450; // Longer than this is holding the button, not tapping it
const MEASURE_EVERY = 100;

// Without playsInSilentMode, RoD is silent when the phone is on vibrate
const SPEAKER = { allowsRecording: false, playsInSilentMode: true };
const MICROPHONE = { allowsRecording: true, playsInSilentMode: true };

const newKey = (() => { let n = 0; return () => `new-${n++}`; })();

type Options = {
  /** What RoD says in a new chat. Only shown on the screen, so it costs nothing */
  greeting: { text: string; translation: string | null };
  /** Gets the strength of the light, from 0 to 1, many times a second */
  onLevel: (level: number) => void;
};

export function useTalking({ greeting, onLevel }: Options) {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const [phase, setPhaseState] = useState<Phase>('loading');
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [wordsShown, setWordsShown] = useState(0); // Of the newest message, while it lights up
  const [quiet, setQuiet] = useState(false);
  const [problem, setProblem] = useState<'notHeard' | 'notSent' | null>(null);

  const now = useRef<Phase>('loading'); // The phase right now, also between two renders
  const isOpen = useRef(true);
  const chat = useRef<CurrentChat | null>(null);
  const micIsBusy = useRef(false); // Turning on or off
  const pressedAt = useRef<number | null>(null);
  const measuring = useRef<ReturnType<typeof setInterval>>(undefined);
  const stopVoice = useRef<(() => void) | null>(null);
  const sendAgain = useRef<(() => void) | null>(null);
  const notSentKey = useRef<string | null>(null); // The message on the screen that wasn't sent

  const setPhase = (next: Phase) => {
    now.current = next;
    setPhaseState(next);
  };

  const load = async () => {
    setPhase('loading');
    try {
      const { chat: current, saved } = await openConversation();
      const { status } = await getRecordingPermissionsAsync();
      if (!isOpen.current) return;
      chat.current = current;
      setConversationId(current.conversationId);
      setMessages(saved.length
        ? saved.map(({ id, role, content, translation }, i) => ({
          key: `saved-${i}`, id, you: role === 'user', text: content, translation: i === saved.length - 1 ? translation : null,
        }))
        : [{ key: 'greeting', you: false, ...greeting }]);
      setPhase(status === 'denied' ? 'noMic' : 'ready');
    } catch (e) {
      console.warn('Could not open the chat', e);
      if (isOpen.current) setPhase('failed');
    }
  };

  // Turns off the microphone. Gives back where the recording is
  const stopRecording = async () => {
    clearInterval(measuring.current);
    setQuiet(false);
    onLevel(0);
    await recorder.stop();
    await setAudioModeAsync(SPEAKER);
    return recorder.uri;
  };

  const start = async () => {
    if (now.current !== 'ready' || micIsBusy.current) return;
    micIsBusy.current = true;
    try {
      if (!(await getRecordingPermissionsAsync()).granted) {
        pressedAt.current = null; // Answering the phone's question isn't holding the button
        const { granted } = await requestRecordingPermissionsAsync();
        if (!isOpen.current) return;
        if (!granted) return setPhase('noMic');
      }
      await setAudioModeAsync(MICROPHONE);
      await recorder.prepareToRecordAsync();
      if (!isOpen.current) {
        await setAudioModeAsync(SPEAKER);
        return;
      }
      recorder.record();
      setProblem(null);
      setPhase('listening');

      let heard = startListening();
      onLevel(heard.level);
      measuring.current = setInterval(() => {
        heard = listen(heard, recorder.getStatus().metering);
        onLevel(heard.level);
        setQuiet(heard.quiet);
        if (heard.stop === 'send') finish();
        if (heard.stop === 'close') cancel();
      }, MEASURE_EVERY);
    } catch (e) {
      console.warn('Could not start the microphone', e);
      if (isOpen.current) setProblem('notHeard');
    } finally {
      micIsBusy.current = false;
    }
  };

  const cancel = async () => {
    if (now.current !== 'listening') return;
    setPhase('ready');
    micIsBusy.current = true;
    await stopRecording().catch((e) => console.warn('Could not stop the recording', e));
    micIsBusy.current = false;
  };

  const finish = async () => {
    if (now.current !== 'listening') return;
    setPhase('hearing');
    try {
      const recording = await stopRecording();
      if (!recording) throw new Error('There is no recording');
      await sendRecording(recording);
    } catch (e) {
      console.warn('The recording failed', e);
      if (isOpen.current) notHeard();
    }
  };

  const notHeard = () => {
    setProblem('notHeard');
    setPhase('ready');
  };

  const notSent = (tryAgain: () => void) => {
    sendAgain.current = tryAgain;
    setProblem('notSent');
    setPhase('ready');
  };

  const sendRecording = async (recording: string) => {
    let text: string | null;
    try {
      text = await getWords(recording);
    } catch (e) {
      console.warn('Could not send the recording', e);
      if (isOpen.current) notSent(() => { setPhase('hearing'); sendRecording(recording); });
      return;
    }
    if (!isOpen.current) return;
    if (!text) return notHeard();

    const message = { key: newKey(), you: true, text };
    // Say something new instead of trying again, and the message that wasn't sent goes away
    setMessages((before) => [...before.filter((old) => !old.notSent), message]);
    if (notSentKey.current) forgetNotSent(chat.current!, notSentKey.current);
    notSentKey.current = null;
    setWordsShown(0);
    setPhase('yourWords');
    await sendMessage(message, lightUp(text));
  };

  // The words of the user, one by one
  const lightUp = async (text: string) => {
    const count = toWords(text).length;
    if (text.length > 70) await wait(MAKE_ROOM);
    for (let n = 1; n <= count && isOpen.current; n++) {
      await wait(YOUR_WORD_EVERY);
      if (isOpen.current) setWordsShown(n);
    }
    await wait(LET_IT_GLOW);
    if (isOpen.current && now.current === 'yourWords') setPhase('thinking');
  };

  const sendMessage = async (message: Message, wordsAreShown: Promise<void>) => {
    try {
      const target = chat.current!;
      const [reply] = await Promise.all([getReply(target, message), wordsAreShown]);
      if (!isOpen.current) return;
      chat.current = { ...target, conversationId: reply.conversationId };
      setConversationId(reply.conversationId);
      setMessages((before) => [
        ...before.map((old) => ({ ...old, id: old.key === message.key ? reply.messageId : old.id, translation: null })),
        { key: newKey(), you: false, text: reply.text, translation: reply.translation },
      ]);
      setWordsShown(0);
      setPhase('rodSpeaks');
      if (reply.text.length > 70) await wait(MAKE_ROOM);
      if (!isOpen.current) return;
      const voice = readAloud({ text: reply.text, voice: reply.voice, onWord: setWordsShown });
      stopVoice.current = voice.stop;
      await voice.done;
      await wait(LET_IT_GLOW);
      if (isOpen.current) setPhase('ready');
    } catch (e) {
      console.warn('Could not send the message', e);
      await wordsAreShown;
      if (!isOpen.current) return;
      markNotSent(message.key, true);
      notSentKey.current = message.key;
      notSent(() => {
        markNotSent(message.key, false);
        setPhase('thinking');
        sendMessage(message, Promise.resolve());
      });
    }
  };

  const getReply = async (target: CurrentChat, message: Message) => {
    const answer = await askRod(target, message, { talking: true });
    if (!isOpen.current) return { ...answer, voice: null }; // Nobody is listening, so don't pay for the voice
    const voice = await getVoice(answer.text).catch((e) => {
      console.warn('The voice failed, so RoD only writes', e);
      return null;
    });
    return { ...answer, voice };
  };

  const markNotSent = (key: string, isNotSent: boolean) => {
    setMessages((before) => before.map((old) => (old.key === key ? { ...old, notSent: isNotSent } : old)));
  };

  const press = () => {
    if (now.current === 'listening') return finish();
    pressedAt.current = Date.now();
    return start();
  };

  const release = () => {
    const held = pressedAt.current !== null && Date.now() - pressedAt.current > HOLD;
    pressedAt.current = null;
    if (held) finish();
  };

  const tryAgain = () => {
    if (now.current !== 'ready') return;
    setProblem(null);
    sendAgain.current?.();
  };

  // The phone's settings can be changed while the app is in the background
  const checkMic = async () => {
    if (now.current !== 'noMic') return;
    const { granted } = await getRecordingPermissionsAsync();
    if (granted && isOpen.current) setPhase('ready');
  };

  const latest = useRef({ load, cancel, checkMic });
  useEffect(() => { latest.current = { load, cancel, checkMic }; });

  useEffect(() => {
    isOpen.current = true;
    latest.current.load();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') latest.current.checkMic();
      else latest.current.cancel(); // Never record while you can't see it
    });
    return () => {
      isOpen.current = false;
      app.remove();
      stopVoice.current?.();
      clearInterval(measuring.current); // The recorder stops by itself when the screen closes
      if (now.current === 'listening') setAudioModeAsync(SPEAKER);
    };
  }, []);

  return {
    phase, conversationId, messages, wordsShown, quiet, problem, press, release, finish, cancel, tryAgain, load,
  };
}
