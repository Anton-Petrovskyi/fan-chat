import { View } from 'react-native'

import { CREATOR } from '@/entities/creator'
import { canRestore, getPurchaseButton, getPurchaseNotice } from '@/features/paywall/lib/purchase-status'
import type { ProductCatalog } from '@/features/paywall/model/purchase-flow'
import { useEntitlement } from '@/features/paywall/model/use-entitlement'
import { useProductCatalog } from '@/features/paywall/model/use-product-catalog'
import { usePurchaseFlow } from '@/features/paywall/model/use-purchase-flow'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, Icon, IconButton, Pill } from '@/shared/ui'

import { ProductCard } from './product-card'
import { PurchaseButton } from './purchase-button'
import { PurchaseNotice } from './purchase-notice'

export type PaywallPanelProps = {
  onClose: () => void
}

/**
 * The subscription offer and its purchase state. "Simulated billing" is always on screen; the
 * button says what the purchase is doing and the notice says why it stopped.
 */
export function PaywallPanel({ onClose }: PaywallPanelProps) {
  const flow = usePurchaseFlow()
  const button = useEntitlement(getPurchaseButton)
  const notice = useEntitlement(getPurchaseNotice)
  const restoreEnabled = useEntitlement(canRestore)
  const catalogStatus = useProductCatalog(selectStatus)
  const product = useProductCatalog(selectProduct)
  const { colors, sizes } = useTheme()
  const styles = useStyles()

  const handlePrimary = () => {
    if (button === 'try-again') void flow.resumePending()
    else if (product) void flow.purchase(product.id)
  }

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        {/* Pill aligns itself to the top; the wrapper centers it against the close button. */}
        <View>
          <Pill label={copy.simulated} icon="info-circle" />
        </View>
        <IconButton icon="close-circle" accessibilityLabel={copy.close} onPress={onClose} />
      </View>
      <View style={styles.hero}>
        <View style={styles.badge}>
          <Icon name="crown" variant="Bold" size={sizes.icon.lg} color={colors.accent} />
        </View>
        <AppText variant="headline" tone="foreground" accessibilityRole="header">
          {copy.title}
        </AppText>
        <AppText tone="secondary">{copy.subtitle(CREATOR.name)}</AppText>
      </View>
      <ProductCard status={catalogStatus} product={product} onReload={() => void flow.loadProducts()} />
      {notice ? <PurchaseNotice kind={notice} /> : null}
      <View style={styles.actions}>
        <PurchaseButton
          kind={button}
          price={product ? copy.price(product.displayPrice, product.period) : null}
          onPress={handlePrimary}
        />
        <Button
          variant="ghost"
          label={copy.restore}
          disabled={!restoreEnabled}
          onPress={() => void flow.restore()}
        />
      </View>
    </View>
  )
}

const selectStatus = (catalog: ProductCatalog) => catalog.status
const selectProduct = (catalog: ProductCatalog) => catalog.products[0] ?? null

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.lg, paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.lg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { gap: t.spacing.xs },
  badge: {
    width: t.sizes.control,
    height: t.sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accentSoft,
  },
  actions: { gap: t.spacing.sm, alignItems: 'center' },
}))

const copy = {
  simulated: 'Simulated billing',
  close: 'Close',
  title: 'Message without limits',
  subtitle: (creator: string) => `Subscribe to keep the conversation going with ${creator}.`,
  price: (displayPrice: string, period: string) => `${displayPrice}/${period}`,
  restore: 'Restore purchases',
} as const
