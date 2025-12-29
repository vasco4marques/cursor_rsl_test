from django.db import models
from django.utils import timezone
from decimal import Decimal
from customers.models import Customer
from products.models import Product


class InvoiceStatusKind(models.TextChoices):
    PEND = 'PEND', 'Pending'
    APPROVED = 'Approved', 'Approved'
    REJ = 'REJ', 'Rejected'
    ISSUED = 'Issued', 'Issued'
    PAID = 'Paid', 'Paid'
    DELETED = 'Deleted', 'Deleted'
    ARCHIVE = 'Archive', 'Archive'


class Invoice(models.Model):
    """Invoice entity with derived totals."""
    
    id = models.AutoField(primary_key=True)
    customer = models.ForeignKey(
        Customer,
        on_delete=models.PROTECT,
        related_name='invoices',
        help_text='Customer'
    )
    creation_date = models.DateField(
        default=timezone.now,
        help_text='Creation Date'
    )
    approval_date = models.DateField(
        null=True,
        blank=True,
        help_text='Approval Date'
    )
    date_issue = models.DateField(
        null=True,
        blank=True,
        help_text='Issue Date'
    )
    paid_date = models.DateField(
        null=True,
        blank=True,
        help_text='Paid Date'
    )
    status = models.CharField(
        max_length=20,
        choices=InvoiceStatusKind.choices,
        default=InvoiceStatusKind.PEND,
        help_text='Invoice Status'
    )
    
    class Meta:
        db_table = 'invoices'
        verbose_name = 'Invoice'
        verbose_name_plural = 'Invoices'
        ordering = ['-creation_date', '-id']
    
    @property
    def value(self):
        """Derived field: Sum of all InvoiceLine->Value for this invoice."""
        total = Decimal('0')
        for line in self.invoice_lines.all():
            if line.value is not None:
                total += line.value
        return total
    
    @property
    def value_with_vat(self):
        """Derived field: Sum of all InvoiceLine->ValueWithVAT for this invoice."""
        total = Decimal('0')
        for line in self.invoice_lines.all():
            if line.value_with_vat is not None:
                total += line.value_with_vat
        return total
    
    def __str__(self):
        return f"Invoice #{self.id} - {self.customer.name} ({self.status})"


class InvoiceLine(models.Model):
    """Invoice Line entity with derived fields."""
    
    id = models.AutoField(primary_key=True)
    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.CASCADE,
        related_name='invoice_lines',
        db_column='invoiceID',
        help_text='Invoice'
    )
    order = models.IntegerField(
        help_text='Line Order'
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name='invoice_lines',
        db_column='productID',
        help_text='Product'
    )
    quantity = models.IntegerField(
        help_text='Quantity'
    )
    
    class Meta:
        db_table = 'invoice_lines'
        verbose_name = 'Invoice Line'
        verbose_name_plural = 'Invoice Lines'
        ordering = ['order']
        unique_together = [['invoice', 'order']]
    
    @property
    def product_vat(self):
        """Derived field: product->VATCode->Value."""
        if self.product and self.product.vat_code:
            return self.product.vat_code.value
        return Decimal('0')
    
    @property
    def product_price(self):
        """Derived field: product->Value."""
        if self.product:
            return self.product.value
        return Decimal('0')
    
    @property
    def value(self):
        """Derived field: quantity * productPrice."""
        if self.quantity is not None and self.product_price is not None:
            return Decimal(str(self.quantity)) * self.product_price
        return Decimal('0')
    
    @property
    def value_with_vat(self):
        """Derived field: Value * (1 + productVAT/100)."""
        if self.value is not None and self.product_vat is not None:
            return self.value * (Decimal('1') + (self.product_vat / Decimal('100')))
        return Decimal('0')
    
    def __str__(self):
        return f"Line {self.order}: {self.product.name} x{self.quantity}"


class ClosedInvoice(models.Model):
    """Closed Invoice entity for archiving paid invoices."""
    
    id = models.AutoField(primary_key=True)
    customer = models.ForeignKey(
        Customer,
        on_delete=models.PROTECT,
        related_name='closed_invoices',
        db_column='customerID',
        help_text='Customer'
    )
    date_creation = models.DateField(
        default=timezone.now,
        db_column='dateCreation',
        help_text='Creation Date'
    )
    date_approval = models.DateField(
        null=True,
        blank=True,
        db_column='dateApproval',
        help_text='Approval Date'
    )
    date_paid = models.DateField(
        null=True,
        blank=True,
        db_column='datePaid',
        help_text='Paid Date'
    )
    date_deleted = models.DateField(
        null=True,
        blank=True,
        db_column='dateDeleted',
        help_text='Deleted Date'
    )
    total_value_without_vat = models.DecimalField(
        max_digits=18,
        decimal_places=2,
        db_column='totalValueWithoutVAT',
        help_text='Total Value Without VAT'
    )
    total_value_with_vat = models.DecimalField(
        max_digits=18,
        decimal_places=2,
        db_column='totalValueWithVAT',
        help_text='Total Value With VAT'
    )
    original_invoice_id = models.IntegerField(
        null=True,
        blank=True,
        help_text='Original Invoice ID (for reference)'
    )
    archived_at = models.DateTimeField(
        default=timezone.now,
        help_text='When this invoice was archived'
    )
    
    class Meta:
        db_table = 'closed_invoices'
        verbose_name = 'Closed Invoice'
        verbose_name_plural = 'Closed Invoices'
        ordering = ['-archived_at', '-id']
    
    def __str__(self):
        return f"Closed Invoice #{self.id} - {self.customer.name} (Archived: {self.archived_at.date()})"
