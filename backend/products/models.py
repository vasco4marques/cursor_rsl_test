from django.db import models
from decimal import Decimal


class VATRateKind(models.TextChoices):
    STANDARD = 'Standard', 'Standard'
    REDUCED = 'Reduced', 'Reduced'
    SPECIAL = 'Special', 'Special'


class VAT(models.Model):
    """VAT Category reference data."""
    
    code = models.IntegerField(
        primary_key=True,
        help_text='VAT Code'
    )
    rate = models.CharField(
        max_length=20,
        choices=VATRateKind.choices,
        help_text='VAT Rate Kind'
    )
    name = models.CharField(
        max_length=30,
        help_text='VAT Category Name'
    )
    value = models.DecimalField(
        max_digits=3,
        decimal_places=1,
        help_text='VAT Value (percentage)'
    )
    
    class Meta:
        db_table = 'vat'
        verbose_name = 'VAT Category'
        verbose_name_plural = 'VAT Categories'
        ordering = ['code']
    
    def __str__(self):
        return f"{self.code} - {self.name} ({self.value}%)"


class Product(models.Model):
    """Product entity with VAT and derived fields."""
    
    id = models.AutoField(primary_key=True)
    name = models.CharField(
        max_length=50,
        help_text='Product Name'
    )
    description = models.CharField(
        max_length=50,
        blank=True,
        null=True,
        help_text='Product Description'
    )
    vat_code = models.ForeignKey(
        VAT,
        on_delete=models.PROTECT,
        related_name='products',
        db_column='vat_code',
        help_text='VAT Code (Foreign Key)'
    )
    value = models.DecimalField(
        max_digits=16,
        decimal_places=2,
        help_text='Price Without VAT'
    )
    
    class Meta:
        db_table = 'products'
        verbose_name = 'Product'
        verbose_name_plural = 'Products'
        ordering = ['name']
    
    @property
    def vat_value(self):
        """Derived field: VAT Value from VAT category."""
        return self.vat_code.value
    
    @property
    def value_with_vat(self):
        """Derived field: Price With VAT = Value * (1 + VATValue/100)."""
        if self.value is not None and self.vat_code is not None:
            return self.value * (Decimal('1') + (self.vat_code.value / Decimal('100')))
        return None
    
    def __str__(self):
        return f"{self.name} (€{self.value})"
