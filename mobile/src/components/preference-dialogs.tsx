import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, RadioButton, Text, TextInput } from 'react-native-paper';

import { useAuth } from '@/auth/auth-context';
import { clearSalary, findSalaryLikeRule, setSalary } from '@/domain/preferences';
import { applyClosingDay } from '@/domain/transactions';
import type { LanguageCode, Preferences, RecurringRule } from '@/domain/types';
import { CURRENCIES, LANGUAGES, useI18n, usePreferences, type CurrencyCode, type Dict } from '@/i18n';
import type { Formatters } from '@/i18n/format';
import { DICT_NAMES } from '@/i18n/names';
import { useAppTheme } from '@/theme/use-app-theme';
import { closingPeriod, currentMonth } from '@/utils/dates';

import { MoneyInput } from './money-input';

/** Diálogos das preferências da conta (Ajustes › Preferências). */

export function CurrencyDialog({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const { s, f } = useI18n();
  const { save } = usePreferences();
  const theme = useAppTheme();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{s.settings.currencyTitle}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView>
            <Text variant="bodySmall" style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
              {s.settings.currencyWarning}
            </Text>
            <RadioButton.Group
              value={f.currency}
              onValueChange={(v) => {
                onDismiss();
                void save({ currency: v });
              }}>
              {CURRENCIES.map((c) => (
                <RadioButton.Item key={c} value={c} label={`${s.currencies[c]} (${c})`} labelVariant="bodyLarge" />
              ))}
            </RadioButton.Group>
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{s.common.close}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

export function LanguageDialog({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const { s, lang } = useI18n();
  const { save } = usePreferences();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{s.settings.languageTitle}</Dialog.Title>
        <Dialog.Content>
          <RadioButton.Group
            value={lang}
            onValueChange={(v) => {
              onDismiss();
              void save({ language: v as LanguageCode });
            }}>
            {/* Cada idioma aparece no próprio idioma, para quem não lê o atual achar o seu. */}
            {LANGUAGES.map((l) => (
              <RadioButton.Item key={l} value={l} label={DICT_NAMES[l]} labelVariant="bodyLarge" />
            ))}
          </RadioButton.Group>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{s.common.close}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

export function HourlyRateDialog({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const { s } = useI18n();
  const { prefs, save } = usePreferences();
  const theme = useAppTheme();
  const [cents, setCents] = useState(0);
  const [wasVisible, setWasVisible] = useState(false);
  const [error, setError] = useState(false);

  // Ao abrir: começa com o valor salvo.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setCents(prefs?.hourlyRateCents ?? 0);
      setError(false);
    }
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{s.settings.hourlyTitle}</Dialog.Title>
        <Dialog.Content style={styles.gap}>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {s.settings.hourlyText}
          </Text>
          <MoneyInput label={s.settings.hourlyRate} cents={cents} onChange={setCents} error={error} autoFocus />
          {error ? <HelperText type="error">{s.form.hourlyRateError}</HelperText> : null}
        </Dialog.Content>
        <Dialog.Actions>
          {prefs?.hourlyRateCents ? (
            <Button
              textColor={theme.colors.error}
              onPress={() => {
                onDismiss();
                void save({ hourlyRateCents: null });
              }}>
              {s.settings.hourlyClear}
            </Button>
          ) : null}
          <Button onPress={onDismiss}>{s.common.cancel}</Button>
          <Button
            mode="contained"
            onPress={() => {
              if (cents <= 0) {
                setError(true);
                return;
              }
              onDismiss();
              void save({ hourlyRateCents: cents });
            }}>
            {s.common.save}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

export function SalaryDialog({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const { s } = useI18n();
  const { prefs } = usePreferences();
  const { user } = useAuth();
  const theme = useAppTheme();
  const [cents, setCents] = useState(0);
  const [day, setDay] = useState('5');
  const [errors, setErrors] = useState<{ amount?: boolean; day?: boolean }>({});
  const [linkCandidate, setLinkCandidate] = useState<RecurringRule | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [wasVisible, setWasVisible] = useState(false);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setCents(prefs?.salaryCents ?? 0);
      setDay(String(prefs?.salaryDay ?? 5));
      setErrors({});
      setLinkCandidate(null);
      setConfirmRemove(false);
    }
  }

  const dayNum = Number(day);

  async function apply(linkRuleId?: string) {
    if (!user) return;
    setSaving(true);
    try {
      await setSalary(user.id, prefs, { amountCents: cents, day: dayNum, name: s.settings.salaryRuleName, linkRuleId });
      onDismiss();
    } finally {
      setSaving(false);
    }
  }

  async function submit() {
    const e = { amount: cents <= 0, day: !Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31 };
    setErrors(e);
    if (e.amount || e.day) return;
    // Primeira vez: se já existe uma receita fixa "Salário", oferece usar a mesma.
    if (!prefs?.salaryRuleId) {
      const existing = await findSalaryLikeRule();
      if (existing) {
        setLinkCandidate(existing);
        return;
      }
    }
    await apply();
  }

  async function remove() {
    if (!user) return;
    setSaving(true);
    try {
      await clearSalary(user.id, prefs);
      onDismiss();
    } finally {
      setSaving(false);
    }
  }

  // Três diálogos (principal, vincular, remover): o Dialog do Paper não aceita fragmentos como filhos.
  return (
    <Portal>
      <Dialog visible={visible && !!linkCandidate} onDismiss={() => setLinkCandidate(null)} style={styles.dialog}>
        <Dialog.Title>{s.settings.salaryLinkTitle}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">{s.settings.salaryLinkText(linkCandidate?.description ?? '')}</Text>
        </Dialog.Content>
        <Dialog.Actions style={styles.column}>
          <Button mode="contained" loading={saving} disabled={saving} onPress={() => void apply(linkCandidate?.id)}>
            {s.settings.salaryLink}
          </Button>
          <Button disabled={saving} onPress={() => void apply()}>
            {s.settings.salaryCreateNew}
          </Button>
          <Button onPress={() => setLinkCandidate(null)}>{s.common.cancel}</Button>
        </Dialog.Actions>
      </Dialog>

      <Dialog visible={visible && confirmRemove} onDismiss={() => setConfirmRemove(false)} style={styles.dialog}>
        <Dialog.Title>{s.settings.salaryRemove}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">{s.settings.salaryRemoveText}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={() => setConfirmRemove(false)}>{s.common.cancel}</Button>
          <Button textColor={theme.colors.error} loading={saving} disabled={saving} onPress={() => void remove()}>
            {s.common.remove}
          </Button>
        </Dialog.Actions>
      </Dialog>

      <Dialog visible={visible && !linkCandidate && !confirmRemove} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{s.settings.salaryTitle}</Dialog.Title>
        <Dialog.Content style={styles.gap}>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {s.settings.salaryText}
          </Text>
          <View>
            <MoneyInput label={s.settings.salaryNet} cents={cents} onChange={setCents} error={errors.amount} />
            {errors.amount ? <HelperText type="error">{s.common.enterAmount}</HelperText> : null}
          </View>
          <View>
            <TextInput
              mode="outlined"
              label={s.settings.salaryDay}
              value={day}
              onChangeText={(t) => setDay(t.replace(/\D/g, '').slice(0, 2))}
              keyboardType="number-pad"
              left={<TextInput.Icon icon="calendar-today" />}
              error={errors.day}
            />
            <HelperText type={errors.day ? 'error' : 'info'}>
              {errors.day ? s.settings.salaryDayError : s.settings.salaryDayHelp}
            </HelperText>
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          {prefs?.salaryCents ? (
            <Button textColor={theme.colors.error} onPress={() => setConfirmRemove(true)}>
              {s.settings.salaryRemove}
            </Button>
          ) : null}
          <Button onPress={onDismiss}>{s.common.cancel}</Button>
          <Button mode="contained" loading={saving} disabled={saving} onPress={() => void submit()}>
            {s.common.save}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

/**
 * Dia de fechamento da receita por hora: lançamentos por hora com data depois dele contam
 * para o mês seguinte. Ao salvar, os lançamentos por hora já feitos mudam de mês se preciso.
 */
export function ClosingDayDialog({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const { s, f } = useI18n();
  const { prefs, save } = usePreferences();
  const theme = useAppTheme();
  const [day, setDay] = useState('');
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [wasVisible, setWasVisible] = useState(false);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDay(prefs?.closingDay ? String(prefs.closingDay) : '5');
      setError(false);
    }
  }

  const dayNum = Number(day);
  const valid = Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31;
  const month = currentMonth();
  const period = valid ? closingPeriod(month, dayNum) : null;

  async function apply(closingDay: number | null) {
    setSaving(true);
    try {
      await save({ closingDay });
      await applyClosingDay(closingDay);
      onDismiss();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{s.settings.closingTitle}</Dialog.Title>
        <Dialog.Content style={styles.gap}>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {s.settings.closingText}
          </Text>
          <View>
            <TextInput
              mode="outlined"
              label={s.settings.closingDayLabel}
              value={day}
              onChangeText={(t) => {
                setDay(t.replace(/\D/g, '').slice(0, 2));
                setError(false);
              }}
              keyboardType="number-pad"
              left={<TextInput.Icon icon="calendar-end" />}
              error={error}
              autoFocus
            />
            <HelperText type={error ? 'error' : 'info'}>
              {error || !period
                ? s.settings.salaryDayError
                : s.settings.closingExample(f.month(month), f.shortDate(period.start), f.shortDate(period.end))}
            </HelperText>
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          {prefs?.closingDay ? (
            <Button textColor={theme.colors.error} disabled={saving} onPress={() => void apply(null)}>
              {s.settings.closingClear}
            </Button>
          ) : null}
          <Button onPress={onDismiss}>{s.common.cancel}</Button>
          <Button
            mode="contained"
            loading={saving}
            disabled={saving}
            onPress={() => {
              if (!valid) {
                setError(true);
                return;
              }
              void apply(dayNum);
            }}>
            {s.common.save}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

/** Texto da linha de Ajustes para cada preferência. */
export function preferenceSummaries(s: Dict, f: Formatters, prefs: Preferences | null) {
  return {
    currency: `${s.currencies[f.currency as CurrencyCode] ?? f.currency} (${f.symbol})`,
    hourly: prefs?.hourlyRateCents ? `${f.money(prefs.hourlyRateCents)}/h` : s.settings.notSet,
    closingDay: prefs?.closingDay ? s.settings.closingDaySummary(prefs.closingDay) : s.settings.closingDayDesc,
    salary:
      prefs?.salaryCents && prefs.salaryDay ? s.settings.salaryDesc(f.money(prefs.salaryCents), prefs.salaryDay) : s.settings.notSet,
  };
}

const styles = StyleSheet.create({
  dialog: { maxWidth: 520, width: '92%', alignSelf: 'center', maxHeight: '90%' },
  scrollArea: { paddingHorizontal: 0, maxHeight: 420 },
  note: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 4 },
  gap: { gap: 8 },
  column: { flexDirection: 'column', alignItems: 'flex-end' },
});
