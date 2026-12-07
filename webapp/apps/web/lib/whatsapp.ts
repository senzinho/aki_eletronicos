import { chargeFor, type Charge } from './card-fees';
import { formatPrice } from './format';

export interface WhatsAppMessageItem {
  name: string;
  brandName?: string | null;
  variantLabel?: string | null;
  quantity: number;
  /** The Pix (net) price of one unit; the card price is calculated from it. */
  unitPricePix: number;
  condition: 'pix' | 'parcelado';
  installments?: number | null;
  productUrl: string;
  /** Pre-owned item: the shop must know, since a new one may have the same name. */
  isSeminovo?: boolean;
}

export function buildWhatsAppLink(phoneDigitsOnly: string, message: string): string {
  const number = phoneDigitsOnly.replace(/\D/g, '');
  return `https://api.whatsapp.com/send/?phone=${number}&text=${encodeURIComponent(message)}&type=phone_number&app_absent=0`;
}

function chargeOf(item: WhatsAppMessageItem): Charge {
  return chargeFor(item.unitPricePix, item.quantity, item.condition, item.installments);
}

function formatCondition(item: WhatsAppMessageItem, charge: Charge): string {
  if (item.condition === 'pix') return 'À vista no Pix';
  if (charge.installment !== null && charge.installments > 1) {
    return `Cartão, parcelado em ${charge.installments}x de ${formatPrice(charge.installment)}`;
  }
  return 'Cartão, à vista';
}

export function buildSingleProductMessage(item: WhatsAppMessageItem): string {
  const charge = chargeOf(item);
  const lines = [
    'Olá! Vim pelo site da Aki Eletrônicos e gostaria de consultar a disponibilidade deste produto.',
    '',
    `Produto: *${item.name}*`,
  ];
  if (item.isSeminovo) lines.push('Estado: *Seminovo*');
  if (item.brandName) lines.push(`Marca: ${item.brandName}`);
  if (item.variantLabel) lines.push(`Variante: ${item.variantLabel}`);
  lines.push(`Quantidade: ${item.quantity}`);
  // On the card the fee is charged on the whole sale, so a per-unit price would not add up to the total.
  if (item.condition === 'pix') lines.push(`Preço unitário: ${formatPrice(item.unitPricePix)}`);
  lines.push(
    `*Total: ${formatPrice(charge.total)}*`,
    `Pagamento escolhido: ${formatCondition(item, charge)}`,
    '',
    `Link do produto: ${item.productUrl}`,
    '',
    'Poderiam confirmar a disponibilidade e as condições para finalizar a compra?',
  );
  return lines.join('\n');
}

export function buildCartMessage(items: WhatsAppMessageItem[]): string {
  const lines = [
    'Olá! Vim pelo site da Aki Eletrônicos e gostaria de consultar a disponibilidade destes produtos.',
    '',
  ];

  let grandTotal = 0;
  items.forEach((item, index) => {
    const charge = chargeOf(item);
    grandTotal += charge.total;
    const variant = item.variantLabel ? ` — ${item.variantLabel}` : '';
    lines.push(`*${index + 1}) ${item.name}${variant}${item.isSeminovo ? ' (Seminovo)' : ''}*`);
    lines.push(`   Quantidade: ${item.quantity}`);
    if (item.condition === 'pix') lines.push(`   Preço unitário: ${formatPrice(item.unitPricePix)}`);
    lines.push(`   Total: ${formatPrice(charge.total)}`);
    lines.push(`   Pagamento: ${formatCondition(item, charge)}`);
    lines.push(`   Link: ${item.productUrl}`);
    lines.push('');
  });

  lines.push(`*Total geral: ${formatPrice(grandTotal)}*`);
  lines.push('');
  lines.push('Poderiam confirmar a disponibilidade e as condições para finalizar a compra?');

  return lines.join('\n');
}
