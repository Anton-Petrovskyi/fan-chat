import { ActivityIndicator, View } from 'react-native'

import type { ProductCatalog } from '@/features/paywall/model/purchase-flow'
import type { Product } from '@/shared/api'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, Icon } from '@/shared/ui'

export type ProductCardProps = {
  status: ProductCatalog['status']
  product: Product | null
  onReload: () => void
}

/** The product as the store describes it: title, price and period, and what it unlocks. */
export function ProductCard({ status, product, onReload }: ProductCardProps) {
  const { colors } = useTheme()
  const styles = useStyles()

  if (product === null) {
    return (
      <View style={[styles.card, styles.placeholder]}>
        {status === 'failed' ? (
          <>
            <AppText tone="secondary">{copy.failed}</AppText>
            <Button variant="ghost" label={copy.reload} icon="refresh" onPress={onReload} />
          </>
        ) : (
          <>
            <ActivityIndicator size="small" color={colors.textSecondary} />
            <AppText tone="secondary">{copy.loading}</AppText>
          </>
        )}
      </View>
    )
  }

  return (
    <View style={styles.card} accessible accessibilityLabel={copy.summary(product)}>
      <View style={styles.row}>
        <AppText variant="title" tone="foreground" style={styles.name}>
          {product.title}
        </AppText>
        <AppText variant="headline" tone="foreground">
          {product.displayPrice}
        </AppText>
      </View>
      <AppText variant="caption" tone="secondary" style={styles.period}>
        {copy.period(product.period)}
      </AppText>
      <View style={styles.divider} />
      <View style={styles.benefit}>
        <Icon name="tick-circle" variant="Bold" color={colors.accent} />
        <AppText tone="default">{product.description}</AppText>
      </View>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  card: {
    gap: t.spacing.xs,
    padding: t.spacing.lg,
    borderRadius: t.radius['2xl'],
    borderWidth: t.sizes.border,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  placeholder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  name: { flex: 1 },
  period: { alignSelf: 'flex-end' },
  divider: { height: t.sizes.hairline, marginVertical: t.spacing.sm, backgroundColor: t.colors.border },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}))

const copy = {
  loading: 'Loading the price…',
  failed: 'The price could not be loaded.',
  reload: 'Try again',
  period: (period: Product['period']) => `per ${period}`,
  summary: ({ title, displayPrice, period, description }: Product) =>
    `${title}, ${displayPrice} per ${period}. ${description}.`,
} as const
