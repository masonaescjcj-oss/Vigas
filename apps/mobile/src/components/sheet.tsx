import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dirProps, useI18n } from '@/i18n';
import { makeStyles, useTheme } from '@/theme';

import { IconButton } from './pressable';
import { Heading } from './text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Cap the sheet height (lists). */
  maxHeight?: `${number}%`;
}

/** Bottom sheet on a dimmed backdrop. Back button and backdrop tap close it. */
export function Sheet({ visible, onClose, title, children, maxHeight = '88%' }: SheetProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { dir, t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView {...dirProps(dir)} behavior="padding" style={[styles.root, { direction: dir }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={onClose} style={styles.backdrop} />
        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(200)}
          style={[styles.sheet, { maxHeight, paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
        >
          <View style={styles.handle} />
          {title ? (
            <View style={styles.head}>
              <Heading size={26} style={styles.title}>
                {title}
              </Heading>
              <IconButton icon="close" accessibilityLabel={t('Close')} onPress={onClose} color={colors.ink2} />
            </View>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.backdrop },
  sheet: {
    backgroundColor: colors.surface,
    borderTopStartRadius: 28,
    borderTopEndRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.line2,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line3,
    marginBottom: 6,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 20,
    paddingEnd: 8,
  },
  title: { flex: 1 },
}));
