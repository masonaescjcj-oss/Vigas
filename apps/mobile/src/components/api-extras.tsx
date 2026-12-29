import { useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';

import { useI18n } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { GUTTER, makeStyles, radius, useTheme } from '@/theme';

import { CodeWell, Led, Tag } from './boxes';
import { KeyButton } from './buttons';
import { CostCalculator } from './cost-calculator';
import { Icon } from './icons';
import { Label, Span, T } from './text';

type ConnectClient = 'cursor' | 'cline' | 'claude' | 'n8n';

const CONNECT_TABS: { id: ConnectClient; label: string; snippet: string; note: string }[] = [
  {
    id: 'cursor',
    label: 'Cursor',
    note: 'Settings → Models → OpenAI API Key → Override Base URL',
    snippet: 'Base URL: https://vigas.app/api/v1\nAPI Key:  vg_live_••••••••\nModel:    anthropic/claude-fable-5.2',
  },
  {
    id: 'cline',
    label: 'Cline',
    note: 'API Provider: OpenAI Compatible',
    snippet: 'Base URL: https://vigas.app/api/v1\nAPI Key:  vg_live_••••••••\nModel ID: deepseek/v4.1-flash',
  },
  {
    id: 'claude',
    label: 'Claude Code',
    note: 'Drop into ~/.zshrc or .env',
    snippet: 'export ANTHROPIC_BASE_URL="https://vigas.app/api"\nexport ANTHROPIC_API_KEY="vg_live_••••••••"',
  },
  {
    id: 'n8n',
    label: 'n8n',
    note: 'OpenAI Credential → Base URL override',
    snippet: 'Base URL: https://vigas.app/api/v1\nAPI Key:  vg_live_••••••••\nAuto:     vigas/auto',
  },
];

/** 30-second IDE Connect LCD box + full Cost Estimator inside the API Console tab. */
export function ConnectIdePanel({ onOpenConsole }: { onOpenConsole: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [tab, setTab] = useState<ConnectClient>('cursor');
  const active = CONNECT_TABS.find((c) => c.id === tab) ?? CONNECT_TABS[0]!;

  return (
    <View style={[styles.section, styles.pad, styles.connectStack]}>
      <View style={styles.connectBox}>
        <View style={styles.connectHead}>
          <View style={styles.flex}>
            <Label color={colors.sand}>{t('§ Connect in 30 seconds')}</Label>
            <T f="serif" size={26} lh={1.08} style={styles.connectTitle}>
              {t('Use your Vigas key in')}{' '}
              <Span f="serifItalic" color={colors.sand}>
                {t('any IDE.')}
              </Span>
            </T>
          </View>
          <Led color={colors.green} size={7} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.connectPills}>
          {CONNECT_TABS.map((item) => {
            const on = item.id === tab;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  haptics.select();
                  setTab(item.id);
                }}
                style={[styles.connectPill, on && styles.connectPillOn]}
              >
                <T f="monoMedium" size={12} color={on ? colors.onOrange : colors.ink2}>
                  {item.label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <CodeWell caption={t(active.note)} meta={<Tag text="OPENAI V1" color={colors.green} />}>
          <T f="mono" size={11.5} lh={1.55} color={colors.codeInk} selectable>
            {active.snippet}
          </T>
        </CodeWell>
        <View style={styles.connectActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void Share.share({ message: active.snippet }).catch(() => undefined)}
            style={styles.connectGhost}
          >
            <Icon name="share" size={15} color={colors.ink} />
            <T f="monoMedium" size={12} color={colors.ink}>
              {t('Share config')}
            </T>
          </Pressable>
          <KeyButton
            label={t('Manage API keys')}
            height={38}
            radius={11}
            fontSize={13}
            icon={<Icon name="key" size={14} color={colors.onOrange} />}
            onPress={onOpenConsole}
          />
        </View>
      </View>

      <CostCalculator />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0 },
  pad: { paddingHorizontal: GUTTER },
  section: { marginTop: 18 },
  connectStack: { gap: 18 },
  connectBox: {
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line2,
    gap: 12,
  },
  connectHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  connectTitle: { marginTop: 4 },
  connectPills: { gap: 7 },
  connectPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.bg2,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  connectPillOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  connectActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  connectGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.line2,
  },
}));
