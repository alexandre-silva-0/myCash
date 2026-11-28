import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, View } from "react-native";
import { IconButton, Text, TouchableRipple } from "react-native-paper";

import type { Category, Transaction } from "@/domain/types";
import { moneyText } from "@/theme";
import { useAppTheme } from "@/theme/use-app-theme";
import { shortDate, todayIso } from "@/utils/dates";
import { formatMoney } from "@/utils/format";

import { CategoryIcon } from "./category-icon";

export function transactionTag(t: Transaction): string | null {
  if (t.installmentNumber && t.installmentTotal)
    return `${t.installmentNumber}/${t.installmentTotal}`;
  if (t.recurringId) return t.type === "income" ? "Mensal" : "Fixo";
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
  const income = t.type === "income";
  const tag = transactionTag(t);
  const overdue = !t.paid && t.date < todayIso();
  const pendingLabel = income ? "A receber" : overdue ? "Atrasado" : "A pagar";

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
                  showDate ? shortDate(t.date) : null,
                  category?.name ?? "Sem categoria",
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
              {formatMoney(t.amountCents)}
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
              ? `Marcar como não ${income ? "recebido" : "pago"}`
              : `Marcar como ${income ? "recebido" : "pago"}`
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
  tag: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  right: { alignItems: "flex-end", gap: 2 },
  amount: { fontWeight: "700" },
  pending: { flexDirection: "row", alignItems: "center", gap: 3 },
  check: { margin: 0, marginRight: 8 },
});
