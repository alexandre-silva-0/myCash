import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, View } from "react-native";
import { IconButton, Text, TouchableRipple } from "react-native-paper";

import type { Category, Transaction } from "@/domain/types";
import { useI18n, type I18n } from "@/i18n";
import { moneyText } from "@/theme";
import { useAppTheme } from "@/theme/use-app-theme";
import { todayIso } from "@/utils/dates";

import { CategoryIcon } from "./category-icon";

/** Etiqueta curta: parcela "3/12", "Fixo"/"Mensal" ou horas "12h30 × R$ 50". */
export function transactionTag(t: Transaction, { s, f }: I18n): string | null {
  if (t.installmentNumber && t.installmentTotal)
    return `${t.installmentNumber}/${t.installmentTotal}`;
  if (t.recurringId) return t.type === "income" ? s.item.monthly : s.item.fixed;
  if (t.workedMinutes && t.hourlyRateCents)
    return s.item.hours(f.hours(t.workedMinutes), f.money(t.hourlyRateCents));
  return null;
}

/** Linha de lançamento: ícone da categoria, descrição, valor e situação (pago/pendente). */
export function TransactionItem({
  transaction: t,
  category,
  onPress,
  onTogglePaid,
  showDate,
}: {
  transaction: Transaction;
  category?: Category;
  onPress: () => void;
  onTogglePaid?: () => void;
  showDate?: boolean;
}) {
  const theme = useAppTheme();
  const i18n = useI18n();
  const { s, f } = i18n;
  const income = t.type === "income";
  const tag = transactionTag(t, i18n);
  const overdue = !t.paid && t.date < todayIso();
  const pendingLabel = income ? s.item.toReceive : overdue ? s.item.overdue : s.item.toPay;

  return (
    <View style={styles.outer}>
      <TouchableRipple
        onPress={onPress}
        accessibilityRole="button"
        style={styles.flex}
      >
        <View style={[styles.row, onTogglePaid && styles.rowWithCheck]}>
          <CategoryIcon icon={category?.icon} color={category?.color} />
          <View style={styles.middle}>
            <Text variant="bodyLarge" numberOfLines={1} style={styles.title}>
              {t.description}
            </Text>
            <View style={styles.meta}>
              <Text
                variant="bodySmall"
                numberOfLines={1}
                style={{ color: theme.colors.onSurfaceVariant, flexShrink: 1 }}
              >
                {[
                  showDate ? f.shortDate(t.date) : null,
                  category?.name ?? s.common.noCategory,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              {tag && (
                <View
                  style={[
                    styles.tag,
                    { backgroundColor: theme.colors.secondaryContainer },
                  ]}
                >
                  <Text
                    variant="labelSmall"
                    numberOfLines={1}
                    style={{ color: theme.colors.onSecondaryContainer }}
                  >
                    {tag}
                  </Text>
                </View>
              )}
            </View>
          </View>
          <View style={styles.right}>
            <Text
              variant="titleSmall"
              style={[
                styles.amount,
                moneyText,
                {
                  color: income ? theme.finance.income : theme.colors.onSurface,
                },
              ]}
            >
              {income ? "+ " : "− "}
              {f.money(t.amountCents)}
            </Text>
            {!t.paid && (
              <View style={styles.pending}>
                <MaterialCommunityIcons
                  name={
                    overdue && !income
                      ? "alert-circle-outline"
                      : "clock-outline"
                  }
                  size={12}
                  color={
                    overdue && !income
                      ? theme.finance.expense
                      : theme.finance.warning
                  }
                />
                <Text
                  variant="labelSmall"
                  style={{
                    color:
                      overdue && !income
                        ? theme.finance.expense
                        : theme.finance.warning,
                  }}
                >
                  {pendingLabel}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableRipple>
      {/* Fora do TouchableRipple: botão dentro de botão não é permitido (web). */}
      {onTogglePaid && (
        <IconButton
          icon={t.paid ? "check-circle" : "checkbox-blank-circle-outline"}
          iconColor={t.paid ? theme.finance.income : theme.colors.outline}
          size={22}
          style={styles.check}
          onPress={onTogglePaid}
          accessibilityLabel={
            t.paid
              ? income ? s.item.markUnreceived : s.item.markUnpaid
              : income ? s.item.markReceived : s.item.markPaid
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flexDirection: "row", alignItems: "center" },
  flex: { flex: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 12,
  },
  rowWithCheck: { paddingRight: 4 },
  middle: { flex: 1, gap: 2 },
  title: { fontWeight: "500" },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  tag: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, flexShrink: 1 },
  right: { alignItems: "flex-end", gap: 2 },
  amount: { fontWeight: "700" },
  pending: { flexDirection: "row", alignItems: "center", gap: 3 },
  check: { margin: 0, marginRight: 8 },
});
