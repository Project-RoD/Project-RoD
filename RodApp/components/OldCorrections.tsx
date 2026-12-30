import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ENDPOINTS } from '../constants/config';
import { getOrCreateUserId } from '../utils/user_manager';

interface FeedbackItem {
  user_text: string;
  correction: string;
  explanation: string;
}

type OldCorrectionsProps = { conversationId: number | null; onClose: () => void };

/** The corrections in the old look, moved here from the old chat. Goes away when Rettelser (#54) is ready. */
export function OldCorrections({ conversationId, onClose }: OldCorrectionsProps) {
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [loadingFeedback, setLoadingFeedback] = useState(false);

  useEffect(() => {
    if (conversationId === null) return;
    const load = async () => {
      setLoadingFeedback(true);
      try {
        const { id: userId } = await getOrCreateUserId();
        const res = await fetch(`${ENDPOINTS.FEEDBACK}/${conversationId}?user_id=${userId}`);
        if (!res.ok) throw new Error('Backend Error');
        const data = await res.json();
        setFeedbackList(data.feedback || []);
      } catch {
        Alert.alert("Error", "Could not fetch feedback.");
      } finally {
        setLoadingFeedback(false);
      }
    };
    load();
  }, [conversationId]);

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Feedback</Text>
                  <TouchableOpacity onPress={onClose}>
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
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  modalContent: { height: '60%', backgroundColor: 'white', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  closeText: { color: '#007AFF', fontSize: 16, fontWeight: 'bold' },
  emptyText: { textAlign: 'center', color: '#888', marginTop: 30, fontSize: 16 },
  feedbackCard: { backgroundColor: '#F9F9F9', padding: 15, borderRadius: 10, marginBottom: 15, borderWidth: 1, borderColor: '#EEE' },
  fbOriginal: { fontSize: 16, color: '#FF3B30', textDecorationLine: 'line-through', marginBottom: 5 },
  fbCorrection: { fontSize: 16, color: '#34C759', fontWeight: 'bold', marginBottom: 5 },
  fbExplanation: { fontSize: 14, color: '#555' },
});
