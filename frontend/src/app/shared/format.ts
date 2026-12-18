export function formatEuro(value: number, fractionDigits = 2): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function getInitials(name: string | null | undefined): string {
  const value = (name ?? '').trim();

  if (!value) {
    return '?';
  }

  const parts = value.split(/[\s._-]+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return (parts[0][0] + parts[1][0]).toUpperCase();
}
