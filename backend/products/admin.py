from django.contrib import admin
from .models import VAT, Product


@admin.register(VAT)
class VATAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'rate', 'value')
    list_filter = ('rate',)
    search_fields = ('name', 'code')
    ordering = ('code',)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'description', 'vat_code', 'value', 'vat_value', 'value_with_vat')
    list_filter = ('vat_code',)
    search_fields = ('name', 'description')
    readonly_fields = ('vat_value', 'value_with_vat')
