import { useState } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PriceAlertModal } from '@/components/price-alert-modal';
import type { AlertProduct } from '@/services/alert-service';
import { useTranslations } from '@/stores/ui-store';

interface PriceAlertButtonProps {
  product: AlertProduct;
  className?: string;
}

export function PriceAlertButton({ product, className }: PriceAlertButtonProps) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslations();

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="sm"
        className={className}
        onClick={() => setOpen(true)}
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.product.setAlert}</span>
      </Button>
      <PriceAlertModal
        product={product}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
