from django.contrib import admin
from .models import Invoice, InvoiceLine, ClosedInvoice


class InvoiceLineInline(admin.TabularInline):
    model = InvoiceLine
    extra = 1
    readonly_fields = ('product_vat', 'product_price', 'value', 'value_with_vat')


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ('id', 'customer', 'creation_date', 'status', 'value', 'value_with_vat')
    list_filter = ('status', 'creation_date')
    search_fields = ('customer__name', 'customer__fiscal_id')
    readonly_fields = ('id', 'value', 'value_with_vat')
    inlines = [InvoiceLineInline]
    date_hierarchy = 'creation_date'


@admin.register(InvoiceLine)
class InvoiceLineAdmin(admin.ModelAdmin):
    list_display = ('id', 'invoice', 'order', 'product', 'quantity', 'value', 'value_with_vat')
    list_filter = ('invoice',)
    readonly_fields = ('product_vat', 'product_price', 'value', 'value_with_vat')


@admin.register(ClosedInvoice)
class ClosedInvoiceAdmin(admin.ModelAdmin):
    list_display = ['id', 'original_invoice_id', 'customer', 'date_paid', 'total_value_with_vat', 'archived_at']
    list_filter = ['archived_at', 'date_paid']
    search_fields = ['customer__name', 'customer__fiscal_id', 'original_invoice_id']
    readonly_fields = ['archived_at']
    date_hierarchy = 'archived_at'
