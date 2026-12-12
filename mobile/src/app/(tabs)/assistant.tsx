import React, { useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  providerUsed?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string | null;
}

const STARTERS = [
  'How much protein have I consumed today?',
  'What should I eat for dinner to reach my protein goal?',
  'Suggest a high-protein vegetarian meal.',
  'Compare my nutrition this week with last week.',
];

export default function AssistantScreen() {
  const { colors } = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;

    const next: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    if (!override) setInput('');
    setSending(true);
    setError(null);

    try {
      const res = await apiRequest<{
        reply: string;
        providerUsed: string;
        fallbackUsed: boolean;
        fallbackReason?: string | null;
      }>('/ai/assistant', {
        method: 'POST',
        body: {
          messages: next.map((m) => ({ role: m.role, content: m.content })),
        },
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          providerUsed: res.providerUsed,
          fallbackUsed: res.fallbackUsed,
          fallbackReason: res.fallbackReason ?? null,
        },
      ]);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Assistant request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ScreenShell
      showBack
      title="AI Nutrition Assistant"
      subtitle="Grounded in your real daily meals & weekly nutrition stats."
    >
      {error ? (
        <View
          style={[
            styles.errBox,
            { backgroundColor: colors.dangerBg, borderColor: colors.danger },
          ]}
        >
          <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
        </View>
      ) : null}

      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {messages.length === 0 ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Bot size={18} color={colors.primary} />
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                Try asking:
              </Text>
            </View>
            {STARTERS.map((q) => (
              <Pressable
                key={q}
                onPress={() => sendMessage(q)}
                style={[
                  styles.starterChip,
                  { backgroundColor: colors.cardMuted, borderColor: colors.border },
                ]}
              >
                <Sparkles size={13} color={colors.primary} />
                <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>{q}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {messages.map((m, idx) => (
              <View
                key={idx}
                style={[
                  styles.bubble,
                  {
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    backgroundColor: m.role === 'user' ? colors.primary : colors.cardMuted,
                  },
                ]}
              >
                <Text
                  style={{
                    color: m.role === 'user' ? colors.primaryText : colors.text,
                    fontSize: 13,
                    lineHeight: 19,
                  }}
                >
                  {m.content}
                </Text>
                {m.providerUsed ? (
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: 10,
                      marginTop: 6,
                    }}
                  >
                    {m.providerUsed.toUpperCase()}
                    {m.fallbackUsed ? ' (fallback)' : ''}
                    {m.fallbackReason ? ` — ${m.fallbackReason}` : ''}
                  </Text>
                ) : null}
              </View>
            ))}
            {sending ? <ActivityIndicator color={colors.primary} /> : null}
          </View>
        )}

        <View style={[styles.inputRow, { borderTopColor: colors.border }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask about protein, dinner ideas..."
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />
          <Pressable
            onPress={() => sendMessage()}
            disabled={sending || !input.trim()}
            style={[styles.sendBtn, { backgroundColor: colors.primary }]}
          >
            <Send size={16} color={colors.primaryText} />
          </Pressable>
        </View>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  errBox: { borderWidth: 1, borderRadius: 12, padding: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 14 },
  starterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: 16,
    padding: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
