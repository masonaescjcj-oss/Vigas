import { FlatList, Pressable, View } from 'react-native';

import { useI18n } from '@/i18n';
import { deleteChatSession, useChatSessions, type ChatSession } from '@/lib/chat-sessions';
import { ago } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { GUTTER, makeStyles, useTheme } from '@/theme';

import { modelSlug } from './chat';
import { Icon } from './icons';
import { IconButton } from './pressable';
import { Sheet } from './sheet';
import { T } from './text';

export interface ChatHistoryProps {
  visible: boolean;
  onClose: () => void;
  activeId: string;
  onOpen: (session: ChatSession) => void;
  onNew: () => void;
}

/** Saved conversations: open one to continue it with its full context, start a new one, or delete. */
export function ChatHistory({ visible, onClose, activeId, onOpen, onNew }: ChatHistoryProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const sessions = useChatSessions();

  return (
    <Sheet visible={visible} onClose={onClose} title={t('Chats')} maxHeight="85%">
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          haptics.select();
          onNew();
        }}
        android_ripple={{ color: colors.hover }}
        style={styles.newRow}
      >
        <View style={styles.newIcon}>
          <Icon name="plus" size={18} color={colors.onOrange} strokeWidth={2} />
        </View>
        <T f="sansSemi" size={15}>
          {t('New chat')}
        </T>
      </Pressable>

      <FlatList
        data={sessions}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="history" size={22} color={colors.ink3} />
            <T size={14} color={colors.ink2} align="center">
              {t('Your conversations are saved here. Open one to continue where you left off.')}
            </T>
          </View>
        }
        renderItem={({ item }) => {
          const active = item.id === activeId;
          const turns = item.messages.filter((m) => m.role === 'user').length;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                haptics.select();
                onOpen(item);
              }}
              android_ripple={{ color: colors.hover }}
              style={[styles.row, active && styles.rowOn]}
            >
              <View style={styles.flex}>
                <T f="sansMedium" size={15} numberOfLines={1}>
                  {item.title || t('Untitled chat')}
                </T>
                <T f="mono" size={11} color={colors.ink3} numberOfLines={1}>
                  {modelSlug(item.model)} · {t('{n} messages', { n: turns })} · {ago(new Date(item.updatedAt).toISOString())}
                </T>
              </View>
              <IconButton
                icon="trash"
                iconSize={17}
                color={colors.ink3}
                accessibilityLabel={t('Delete chat')}
                onPress={() => {
                  haptics.tap();
                  deleteChatSession(item.id);
                }}
              />
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0, gap: 3 },
  list: { paddingBottom: 8 },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingVertical: 12 },
  newIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingStart: GUTTER, paddingEnd: 8, paddingVertical: 10, minHeight: 60 },
  rowOn: { backgroundColor: colors.raised },
  empty: { alignItems: 'center', gap: 10, paddingHorizontal: 40, paddingVertical: 32 },
}));
