import React, { useState, useRef, useLayoutEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList, KeyboardAvoidingView,
  Platform, ActivityIndicator, TouchableOpacity, Alert, AppState, Image, Modal, ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync,
  useAudioPlayer, useAudioRecorder
} from 'expo-audio';
import { File } from 'expo-file-system';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, useRouter, useFocusEffect } from 'expo-router';
import { DeviceEventEmitter } from 'react-native';

import { ENDPOINTS } from '../../constants/config';
import { getOrCreateUserId } from '../../utils/user_manager';
import { chatWasUsed, CurrentChat, getCurrentChat, isSameChat, startNewChat } from '../../utils/current_chat';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface FeedbackItem {
  user_text: string;
  correction: string;
  explanation: string;
}

export default function ChatScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chat, setChat] = useState<CurrentChat | null>(null);
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const shownChat = useRef<CurrentChat | null>(null); // The chat on the screen right now
  const waitingFor = useRef(new Set<CurrentChat>()); // Chats where RoD hasn't replied yet
  const latestLoad = useRef(0);

  const flatListRef = useRef<FlatList>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer(null);
  const [isRecording, setIsRecording] = useState(false);
  const micHeld = useRef(false);

  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [loadingFeedback, setLoadingFeedback] = useState(false);

  // 1. HEADER INJECTION
  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <View style={styles.headerLeftContainer}>
          <TouchableOpacity onPress={() => router.push('/history')} style={styles.headerButton}>
            <Image source={require('../../assets/icons/menu_icon.png')} style={styles.menuIcon} />
          </TouchableOpacity>
          <TouchableOpacity onPress={startAndShowNewChat} accessibilityLabel="New chat">
            <Ionicons name="create-outline" size={28} color="black" />
          </TouchableOpacity>
        </View>
      ),
      headerRight: () => (
        <View style={styles.headerRightContainer}>
          <TouchableOpacity onPress={openFeedback} style={styles.headerButton}>
             <Image 
                source={require('../../assets/icons/lightbulb_icon.png')} 
                style={styles.headerIconOriginal} 
             />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.navigate('/you')}>
             <Image 
                source={require('../../assets/icons/profile_icon.png')} 
                style={styles.profileIcon} 
             />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, chat]);

  // 2. OPEN THE RIGHT CHAT
  // The user can open another chat, and come back, while RoD is replying
  const isShown = (target: CurrentChat) => shownChat.current !== null && isSameChat(target, shownChat.current);

  const showCurrentChat = async () => {
    const current = await getCurrentChat();
    const shown = shownChat.current;
    if (current.key === shown?.key) {
      if (current.lastUsed === shown.lastUsed || isWaiting()) return; // Already on the screen
      shownChat.current = current;
      setChat(current);
      return loadMessages(current); // The user has talked in Snakk since then
    }

    shownChat.current = current;
    setChat(current);
    setMessages([]);
    setFeedbackList([]);
    setIsLoading(isWaiting());

    if (current.conversationId !== null) {
      loadMessages(current);
    } else {
      setHistoryStatus('ready');
      if (current.article) sendMessage(current, "Hva handler denne artikkelen om?", 'text');
    }
  };

  const isWaiting = () => [...waitingFor.current].some(isShown);

  const loadMessages = async (target: CurrentChat) => {
    // An older answer must not replace a newer one
    const load = ++latestLoad.current;
    const isLatest = () => load === latestLoad.current && isShown(target);
    setHistoryStatus('loading');
    try {
      const { id: userId } = await getOrCreateUserId();
      const res = await fetch(`${ENDPOINTS.GET_CHAT}/${target.conversationId}?user_id=${userId}`);
      if (res.status === 404) { // It no longer exists
        if (isLatest()) startAndShowNewChat();
        return;
      }
      if (!res.ok) throw new Error('Backend Error');
      const data = await res.json();
      if (!isLatest()) return;
      setMessages(data.messages);
      setHistoryStatus('ready');
    } catch (e) {
      console.error("Failed to load history", e);
      if (!isLatest()) return;
      setMessages([]); // Makes room for "Try again"
      setHistoryStatus('failed');
    }
  };

  const startAndShowNewChat = async () => {
    await startNewChat();
    showCurrentChat();
  };

  // Runs when the user comes to this screen, and when they come back to the app
  const onOpen = useRef(showCurrentChat);
  useFocusEffect(
    useCallback(() => {
      onOpen.current();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') onOpen.current();
      });
      return () => subscription.remove();
    }, [])
  );

  // 4. FEEDBACK
  const openFeedback = async () => {
    setFeedbackVisible(true);
    if (!chat?.conversationId) return;

    setLoadingFeedback(true);
    try {
      const { id: userId } = await getOrCreateUserId();
      const res = await fetch(`${ENDPOINTS.FEEDBACK}/${chat.conversationId}?user_id=${userId}`);
      if (!res.ok) throw new Error('Backend Error');
      const data = await res.json();
      setFeedbackList(data.feedback || []);
    } catch (e) {
      Alert.alert("Error", "Could not fetch feedback.");
    } finally {
      setLoadingFeedback(false);
    }
  };

  // 5. AUDIO & SEND
  async function playResponseAudio(text: string) {
    try {
        player.pause();
        if (text.split(' ').length < 2 && !text.includes('?')) return;
        const response = await fetch(ENDPOINTS.SYNTHESIZE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: text }),
        });
        if (!response.ok) return;
        const result = await response.json();
        if (result.url) {
            player.replace({ uri: result.url });
            player.play();
        }
    } catch (e) { console.error(e); }
  }

  const startRecording = async () => {
    micHeld.current = true;
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert('Permission needed', 'Microphone permission is required.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      // The button may have been released while we asked for permission
      if (!micHeld.current) {
        await recorder.stop();
        return;
      }
      recorder.record();
      setIsRecording(true);
    } catch (err) { console.error(err); }
  };

  const stopRecording = async () => {
    micHeld.current = false;
    if (!recorder.isRecording) return;
    setIsRecording(false);
    try {
      await recorder.stop();
      // Without playsInSilentMode, Android turns it off and RoD is mute on vibrate
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (chat && recorder.uri) transcribeAudio(chat, recorder.uri);
    } catch (err) { console.error(err); }
  };

  const transcribeAudio = async (target: CurrentChat, fileUri: string) => {
    waitingFor.current.add(target);
    setIsLoading(isWaiting());
    const formData = new FormData();
    formData.append('audio_file', new File(fileUri) as any);
    try {
      const response = await fetch(ENDPOINTS.TRANSCRIBE, { method: 'POST', body: formData });
      if (!response.ok) throw new Error('STT Failed');
      const result = await response.json();
      if (!result.text) throw new Error('No text');
      sendMessage(target, result.text, 'speech');
    } catch (error) {
      Alert.alert('Error', 'Could not understand audio.');
      waitingFor.current.delete(target);
      setIsLoading(isWaiting());
    }
  };

  const sendMessage = async (target: CurrentChat, text: string, source: 'text' | 'speech') => {
    waitingFor.current.add(target);
    if (isShown(target)) {
      setMessages((prev) => [...prev, { role: 'user', content: text }]);
      setIsLoading(true);
    }

    try {
      const { id: userId } = await getOrCreateUserId();
      const isNewChat = target.conversationId === null;

      const response = await fetch(ENDPOINTS.CHAT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          message: text,
          conversation_id: target.conversationId,
          force_new: isNewChat,
          context_data: isNewChat ? target.article : null,
        }),
      });

      if (!response.ok) throw new Error('Backend Error');

      DeviceEventEmitter.emit('streakUpdate');

      const data = await response.json();
      const used = await chatWasUsed(target.key, data.conversation_id);

      const answered = used ?? { ...target, conversationId: data.conversation_id };
      if (!isShown(answered)) return;

      if (shownChat.current?.key === target.key) {
        shownChat.current = answered;
        setChat(answered);
        setMessages((prev) => [...prev, { role: 'assistant', content: data.content }]);
      } else {
        loadMessages(answered); // Left and opened again, so get everything that was saved
      }

      if (source === 'speech') playResponseAudio(data.content);

    } catch (error) {
      console.error("Failed to send", error);
      if (isShown(target)) setMessages((prev) => [...prev, { role: 'assistant', content: "Connection failed." }]);
    } finally {
      waitingFor.current.delete(target);
      setIsLoading(isWaiting());
    }
  };

  const canSend = chat !== null && historyStatus === 'ready' && !isLoading;

  const handleSend = () => {
    if (!canSend || inputText.trim() === '') return;
    setInputText('');
    sendMessage(chat, inputText, 'text');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 150 : 100}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          style={styles.chatLog}
          contentContainerStyle={styles.chatLogContent}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.aiBubble]}>
              <Text style={item.role === 'user' ? styles.userText : styles.aiText}>{item.content}</Text>
            </View>
          )}
          ListEmptyComponent={
            historyStatus === 'loading' ? (
              <ActivityIndicator size="large" color="#007AFF" style={styles.emptyChat} />
            ) : historyStatus === 'failed' ? (
              <View style={styles.emptyChat}>
                <Text style={styles.emptyChatText}>Couldn&apos;t load your messages.</Text>
                <TouchableOpacity onPress={() => chat && loadMessages(chat)}>
                  <Text style={styles.closeText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emptyChat}>
                <Text style={styles.emptyChatTitle}>New chat</Text>
                <Text style={styles.emptyChatText}>Say hei to RoD! Your earlier chats are in the menu.</Text>
              </View>
            )
          }
          keyExtractor={(_, index) => index.toString()}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
        />

        {isLoading && (
          <View style={styles.typingIndicator}>
             <Text style={styles.typingText}>{isRecording ? 'Listening...' : 'Rod is typing...'}</Text>
             <ActivityIndicator size="small" color="#888" />
          </View>
        )}

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Message..."
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity style={[styles.iconButton, !canSend && styles.disabled]} onPress={handleSend} disabled={!canSend}>
            <Image source={require('../../assets/icons/send_icon.png')} style={styles.icon} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.iconButton, !canSend && styles.disabled]} onPressIn={startRecording} onPressOut={stopRecording} disabled={!canSend}>
            <Image source={require('../../assets/icons/mic_icon.png')} style={[styles.icon, isRecording && styles.iconRecording]} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={feedbackVisible}
        onRequestClose={() => setFeedbackVisible(false)}
      >
        <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Feedback</Text>
                    <TouchableOpacity onPress={() => setFeedbackVisible(false)}>
                        <Text style={styles.closeText}>Close</Text>
                    </TouchableOpacity>
                </View>
                
                {loadingFeedback ? (
                    <ActivityIndicator size="large" color="#007AFF" style={{marginTop: 20}} />
                ) : (
                    <ScrollView contentContainerStyle={{paddingBottom: 20}}>
                        {feedbackList.length === 0 ? (
                            <Text style={styles.emptyText}>No feedback available yet.</Text>
                        ) : (
                            feedbackList.map((item, index) => (
                                <View key={index} style={styles.feedbackCard}>
                                    <Text style={styles.fbOriginal}>&quot;{item.user_text}&quot;</Text>
                                    <Text style={styles.fbCorrection}>✅ {item.correction}</Text>
                                    <Text style={styles.fbExplanation}>ℹ️ {item.explanation}</Text>
                                </View>
                            ))
                        )}
                    </ScrollView>
                )}
            </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: 'white' },
  container: { flex: 1 },
  headerLeftContainer: { flexDirection: 'row', alignItems: 'center', marginLeft: 15 },
  menuIcon: { width: 28, height: 28, tintColor: 'black' },
  headerRightContainer: { flexDirection: 'row', alignItems: 'center', marginRight: 15 },
  headerButton: { marginRight: 15 },
  headerIconOriginal: { width: 28, height: 28 }, 
  profileIcon: { width: 30, height: 30, tintColor: 'black' },
  chatLog: { flex: 1 },
  chatLogContent: { padding: 10, paddingBottom: 20 },
  emptyChat: { marginTop: 60, alignItems: 'center', paddingHorizontal: 30 },
  emptyChatTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 6 },
  emptyChatText: { fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 12 },
  bubble: { padding: 12, borderRadius: 18, marginBottom: 10, maxWidth: '80%' },
  userBubble: { backgroundColor: '#007AFF', alignSelf: 'flex-end', borderBottomRightRadius: 2 },
  aiBubble: { backgroundColor: '#F2F2F7', alignSelf: 'flex-start', borderBottomLeftRadius: 2 },
  userText: { color: 'white', fontSize: 16 },
  aiText: { color: 'black', fontSize: 16 },
  typingIndicator: { padding: 10, paddingLeft: 20, flexDirection: 'row', alignItems: 'center', width: '100%' },
  typingText: { color: '#333', fontSize: 14, marginRight: 8, fontWeight: '500' },
  inputContainer: { flexDirection: 'row', padding: 10, borderTopWidth: 1, borderColor: '#E5E5EA', backgroundColor: 'white', alignItems: 'center' },
  textInput: { flex: 1, height: 40, backgroundColor: '#F2F2F7', borderRadius: 20, paddingHorizontal: 15 },
  iconButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', marginLeft: 5 },
  icon: { width: 24, height: 24, tintColor: '#007AFF' },
  disabled: { opacity: 0.3 },
  iconRecording: { tintColor: 'red' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  modalContent: { height: '60%', backgroundColor: 'white', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  closeText: { color: '#007AFF', fontSize: 16, fontWeight: 'bold' },
  emptyText: { textAlign: 'center', color: '#888', marginTop: 30, fontSize: 16 },
  feedbackCard: { backgroundColor: '#F9F9F9', padding: 15, borderRadius: 10, marginBottom: 15, borderWidth: 1, borderColor: '#EEE' },
  fbOriginal: { fontSize: 16, color: '#FF3B30', textDecorationLine: 'line-through', marginBottom: 5 },
  fbCorrection: { fontSize: 16, color: '#34C759', fontWeight: 'bold', marginBottom: 5 },
  fbExplanation: { fontSize: 14, color: '#555' }
});