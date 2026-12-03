import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Dialog, HelperText, List, Portal, SegmentedButtons, Text, useTheme } from 'react-native-paper';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { AndroidAppPanel } from '@/components/android-app';
import { AppUpdateDialog, buildLabel } from '@/components/app-update';
import {
  ClosingDayDialog,
  CurrencyDialog,
  HourlyRateDialog,
  LanguageDialog,
  SalaryDialog,
  preferenceSummaries,
} from '@/components/preference-dialogs';
import { useI18n, usePreferences, type Dict } from '@/i18n';
import type { Formatters } from '@/i18n/format';
import { syncNow, useSyncState, type SyncState } from '@/sync/sync-manager';
import { useThemePreference, type ThemePreference } from '@/theme/theme-preference';
import { TourTarget, useTour } from '@/tour/tour';
import { useAndroidApk } from '@/utils/android-app';
import { checkForUpdate, installedBuild, useAppUpdate } from '@/utils/app-update';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

function describeSync(sync: SyncState, s: Dict, f: Formatters): string {
  if (sync.status === 'syncing') return s.sync.syncingLong;
  if (sync.status === 'offline') return s.sync.offlineLong;
  if (sync.status === 'error') return s.sync.errorLong(sync.error ?? s.sync.failed);
  if (!sync.lastSyncedAt) return s.sync.never;
  const d = new Date(sync.lastSyncedAt);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = f.time(d);
  return sameDay ? s.sync.syncedToday(time) : s.sync.syncedOn(f.date(d.toISOString()), time);
}

type PrefDialog = 'currency' | 'language' | 'hourly' | 'closing' | 'salary' | null;

export default function SettingsScreen() {
  const theme = useTheme();
  const { s, f } = useI18n();
  const { prefs } = usePreferences();
  const tour = useTour();
  const { preference, setPreference } = useThemePreference();
  const { user, signOut, deleteAccount } = useAuth();
  const sync = useSyncState();
  const apk = useAndroidApk();
  const appUpdate = useAppUpdate();
  const installed = installedBuild();
  const [updating, setUpdating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<PrefDialog>(null);

  if (!user) return null;

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
    } catch (err) {
      setDeleteError(err instanceof ApiError && err.isNetwork ? s.settings.deleteOffline : s.settings.deleteFailed);
      setDeleting(false);
    }
  }

  function handleSignOut() {
    // Ao sair, o banco local é apagado: avisa se há alterações que ainda não foram para o servidor.
    if (sync.pending > 0) setConfirmSignOut(true);
    else void signOut();
  }

  const group = [styles.group, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }];
  const summary = preferenceSummaries(s, f, prefs);
  const chevron = (props: { color: string }) => <List.Icon {...props} icon="chevron-right" />;
  const close = () => setDialog(null);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card mode="contained" style={group}>
        <Card.Title
          title={user.name}
          subtitle={user.email}
          left={(props) => <Avatar.Text {...props} label={initials(user.name)} />}
        />
      </Card>

      <List.Section>
        <List.Subheader>{s.settings.organization}</List.Subheader>
        <View style={group}>
          <List.Item
            title={s.screens.categories}
            description={s.settings.categoriesDesc}
            left={(props) => <List.Icon {...props} icon="shape-outline" />}
            right={chevron}
            onPress={() => router.push('/categories')}
          />
          <List.Item
            title={s.screens.recurring}
            description={s.settings.recurringDesc}
            left={(props) => <List.Icon {...props} icon="repeat" />}
            right={chevron}
            onPress={() => router.push('/recurring')}
          />
        </View>
      </List.Section>

      <List.Section>
        <List.Subheader>{s.settings.preferences}</List.Subheader>
        <TourTarget id="settings-preferences" style={group}>
          <List.Item
            title={s.settings.salary}
            description={summary.salary}
            left={(props) => <List.Icon {...props} icon="cash-multiple" />}
            right={chevron}
            onPress={() => setDialog('salary')}
          />
          <List.Item
            title={s.settings.hourlyRate}
            description={prefs?.hourlyRateCents ? summary.hourly : s.settings.hourlyRateDesc}
            left={(props) => <List.Icon {...props} icon="clock-outline" />}
            right={chevron}
            onPress={() => setDialog('hourly')}
          />
          <List.Item
            title={s.settings.closingDay}
            description={summary.closingDay}
            left={(props) => <List.Icon {...props} icon="calendar-end" />}
            right={chevron}
            onPress={() => setDialog('closing')}
          />
          <List.Item
            title={s.settings.currency}
            description={summary.currency}
            left={(props) => <List.Icon {...props} icon="currency-usd" />}
            right={chevron}
            onPress={() => setDialog('currency')}
          />
          <List.Item
            title={s.settings.language}
            description={s.languageName}
            left={(props) => <List.Icon {...props} icon="translate" />}
            right={chevron}
            onPress={() => setDialog('language')}
          />
        </TourTarget>
      </List.Section>

      <List.Section>
        <List.Subheader>{s.settings.appearance}</List.Subheader>
        <View style={styles.indent}>
          <SegmentedButtons
            value={preference}
            onValueChange={(v) => setPreference(v as ThemePreference)}
            buttons={[
              { value: 'system', label: s.settings.themeSystem, icon: 'theme-light-dark' },
              { value: 'light', label: s.settings.themeLight, icon: 'white-balance-sunny' },
              { value: 'dark', label: s.settings.themeDark, icon: 'weather-night' },
            ]}
          />
        </View>
      </List.Section>

      {apk && (
        <List.Section>
          <List.Subheader>{s.settings.androidApp}</List.Subheader>
          <View style={[group, styles.panel]}>
            <AndroidAppPanel info={apk} />
          </View>
        </List.Section>
      )}

      {/* App Android instalado pelo APK: versão e atualização. */}
      {installed && (
        <List.Section>
          <List.Subheader>{s.update.section}</List.Subheader>
          <View style={group}>
            <List.Item
              title={s.update.installed}
              description={buildLabel(installed, f)}
              left={(props) => <List.Icon {...props} icon="cellphone-information" />}
            />
            {appUpdate.status === 'available' && appUpdate.update ? (
              <List.Item
                title={s.update.availableTitle}
                description={s.update.availableDesc(buildLabel(appUpdate.update.builtAt, f))}
                titleStyle={{ color: theme.colors.primary }}
                left={(props) => <List.Icon {...props} icon="cellphone-arrow-down" color={theme.colors.primary} />}
                right={chevron}
                onPress={() => setUpdating(true)}
              />
            ) : (
              <List.Item
                title={s.update.check}
                description={
                  appUpdate.status === 'checking'
                    ? s.update.checking
                    : appUpdate.status === 'upToDate'
                      ? s.update.upToDate
                      : appUpdate.status === 'error'
                        ? s.update.checkFailed
                        : undefined
                }
                left={(props) => <List.Icon {...props} icon="update" />}
                disabled={appUpdate.status === 'checking'}
                onPress={() => void checkForUpdate(true)}
              />
            )}
          </View>
          {appUpdate.update && (
            <AppUpdateDialog update={appUpdate.update} visible={updating} onDismiss={() => setUpdating(false)} />
          )}
        </List.Section>
      )}

      <List.Section>
        <List.Subheader>{s.settings.sync}</List.Subheader>
        <View style={[group, styles.groupPad]}>
          <List.Item
            title={describeSync(sync, s, f)}
            titleNumberOfLines={2}
            description={sync.pending > 0 ? s.sync.waiting(sync.pending) : s.sync.allOnServer}
            left={(props) => (
              <List.Icon
                {...props}
                icon={sync.status === 'offline' ? 'cloud-off-outline' : sync.status === 'error' ? 'cloud-alert-outline' : 'cloud-check-outline'}
                color={sync.status === 'error' ? theme.colors.error : props.color}
              />
            )}
          />
          {sync.rejected > 0 && (
            <HelperText type="error" style={styles.indent}>
              {s.sync.rejected(sync.rejected)}
            </HelperText>
          )}
          <Button
            mode="outlined"
            icon="sync"
            onPress={() => void syncNow()}
            loading={sync.status === 'syncing'}
            disabled={sync.status === 'syncing'}
            style={styles.indent}>
            {s.sync.syncNow}
          </Button>
        </View>
      </List.Section>

      <List.Section>
        <List.Subheader>{s.tour.help}</List.Subheader>
        <View style={group}>
          <List.Item
            title={s.tour.replay}
            description={s.tour.replayDesc}
            left={(props) => <List.Icon {...props} icon="school-outline" />}
            right={chevron}
            onPress={() => tour?.start()}
          />
        </View>
      </List.Section>

      <List.Section>
        <List.Subheader>{s.settings.account}</List.Subheader>
        <View style={group}>
          <List.Item
            title={s.settings.signOut}
            description={s.settings.signOutDesc}
            left={(props) => <List.Icon {...props} icon="logout" />}
            onPress={handleSignOut}
          />
          <List.Item
            title={s.settings.deleteAccount}
            description={s.settings.deleteAccountDesc}
            titleStyle={{ color: theme.colors.error }}
            left={(props) => <List.Icon {...props} icon="delete-outline" color={theme.colors.error} />}
            onPress={() => setConfirmDelete(true)}
          />
        </View>
      </List.Section>

      <CurrencyDialog visible={dialog === 'currency'} onDismiss={close} />
      <LanguageDialog visible={dialog === 'language'} onDismiss={close} />
      <HourlyRateDialog visible={dialog === 'hourly'} onDismiss={close} />
      <ClosingDayDialog visible={dialog === 'closing'} onDismiss={close} />
      <SalaryDialog visible={dialog === 'salary'} onDismiss={close} />

      <Portal>
        <Dialog visible={confirmSignOut} onDismiss={() => setConfirmSignOut(false)}>
          <Dialog.Icon icon="cloud-upload-outline" />
          <Dialog.Title style={styles.center}>{s.settings.unsyncedTitle}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{s.settings.unsyncedText(sync.pending)}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmSignOut(false)}>{s.common.cancel}</Button>
            <Button
              textColor={theme.colors.error}
              onPress={() => {
                setConfirmSignOut(false);
                void signOut();
              }}>
              {s.settings.signOutAnyway}
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={confirmDelete} onDismiss={() => !deleting && setConfirmDelete(false)}>
          <Dialog.Icon icon="alert-outline" color={theme.colors.error} />
          <Dialog.Title style={styles.center}>{s.settings.deleteTitle}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{s.settings.deleteText}</Text>
            <HelperText type="error" visible={!!deleteError}>
              {deleteError}
            </HelperText>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)} disabled={deleting}>
              {s.common.cancel}
            </Button>
            <Button textColor={theme.colors.error} onPress={handleDelete} loading={deleting} disabled={deleting}>
              {s.common.delete}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { textAlign: 'center' },
  indent: { marginHorizontal: 16 },
  group: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  groupPad: { paddingBottom: 16 },
  panel: { padding: 16 },
});
