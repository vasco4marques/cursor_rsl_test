from django.contrib import admin
from .models import Customer, CustomerVIP


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'fiscal_id', 'email', 'phone', 'is_vip')
    search_fields = ('name', 'fiscal_id', 'email')
    readonly_fields = ('id',)


@admin.register(CustomerVIP)
class CustomerVIPAdmin(admin.ModelAdmin):
    list_display = ('customer', 'discount_rate')
    search_fields = ('customer__name', 'customer__fiscal_id')
