from django.db import models
from django.core.validators import RegexValidator, EmailValidator
from decimal import Decimal
import re


def validate_fiscal_id(value):
    """Validate fiscal ID format."""
    # Basic validation - can be enhanced based on country-specific rules
    if not value or len(value) < 9 or len(value) > 12:
        raise models.ValidationError('Fiscal ID must be between 9 and 12 characters')
    if not re.match(r'^[A-Z0-9]+$', value.upper()):
        raise models.ValidationError('Fiscal ID must contain only letters and numbers')
    return value.upper()


def validate_bank_id(value):
    """Validate bank ID format (IBAN format)."""
    if not value:
        return value
    # Basic IBAN validation - should start with 2 letters (country code) followed by 2 digits and alphanumeric
    if not re.match(r'^[A-Z]{2}[0-9]{2}[A-Z0-9]{4,30}$', value.replace(' ', '').upper()):
        raise models.ValidationError('Bank ID must be in valid IBAN format (e.g., PT50003506510000000000000)')
    return value.replace(' ', '').upper()


class Customer(models.Model):
    """Customer entity."""
    
    id = models.AutoField(primary_key=True)
    name = models.CharField(
        max_length=50,
        help_text='Customer Name'
    )
    fiscal_id = models.CharField(
        max_length=12,
        unique=True,
        validators=[validate_fiscal_id],
        help_text='Fiscal ID (Unique)'
    )
    bank_id = models.CharField(
        max_length=34,
        blank=True,
        null=True,
        validators=[RegexValidator(
            regex=r'^[A-Z]{2}[0-9]{2}[A-Z0-9]{4,30}$',
            message='Bank ID must be in valid IBAN format'
        )],
        help_text='Bank ID (IBAN format)'
    )
    email = models.EmailField(
        blank=True,
        null=True,
        help_text='Email'
    )
    phone = models.CharField(
        max_length=12,
        help_text='Phone Number'
    )
    image = models.ImageField(
        upload_to='customer_images/',
        blank=True,
        null=True,
        help_text='Customer Image'
    )
    
    class Meta:
        db_table = 'customers'
        verbose_name = 'Customer'
        verbose_name_plural = 'Customers'
        ordering = ['name']
    
    def clean(self):
        """Additional validation."""
        super().clean()
        if self.bank_id:
            self.bank_id = validate_bank_id(self.bank_id)
        if self.fiscal_id:
            self.fiscal_id = validate_fiscal_id(self.fiscal_id)
    
    def save(self, *args, **kwargs):
        """Override save to run clean validation."""
        self.full_clean()
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.name} ({self.fiscal_id})"
    
    @property
    def is_vip(self):
        """Check if customer is VIP."""
        return hasattr(self, 'customervip')


class CustomerVIP(models.Model):
    """CustomerVIP entity - extends Customer with discount rate."""
    
    customer = models.OneToOneField(
        Customer,
        on_delete=models.CASCADE,
        related_name='customervip',
        primary_key=True,
        help_text='Customer'
    )
    discount_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('20.00'),
        help_text='Discount Rate (%)'
    )
    
    class Meta:
        db_table = 'customer_vip'
        verbose_name = 'Customer VIP'
        verbose_name_plural = 'Customers VIP'
    
    def __str__(self):
        return f"{self.customer.name} (VIP - {self.discount_rate}% discount)"
