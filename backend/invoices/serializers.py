from rest_framework import serializers
from decimal import Decimal
from .models import Invoice, InvoiceLine, InvoiceStatusKind, ClosedInvoice
from customers.models import Customer
from customers.serializers import CustomerCreateSerializer
from products.models import Product


class InvoiceLineSerializer(serializers.ModelSerializer):
    """Serializer for InvoiceLine (read operations with derived fields)."""
    
    product_id = serializers.IntegerField(source='product.id', read_only=True)
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_vat = serializers.DecimalField(
        max_digits=3,
        decimal_places=1,
        read_only=True
    )
    product_price = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    value = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    value_with_vat = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    
    class Meta:
        model = InvoiceLine
        fields = [
            'id', 'order', 'product_id', 'product_name', 
            'quantity', 'product_vat', 'product_price', 
            'value', 'value_with_vat'
        ]
        read_only_fields = ['id', 'product_vat', 'product_price', 'value', 'value_with_vat']


class InvoiceLineCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating InvoiceLine."""
    
    product_id = serializers.IntegerField(write_only=True)
    
    class Meta:
        model = InvoiceLine
        fields = ['id', 'order', 'product_id', 'quantity']
        read_only_fields = ['id']
    
    def validate_product_id(self, value):
        """Validate product exists."""
        try:
            Product.objects.get(id=value)
        except Product.DoesNotExist:
            raise serializers.ValidationError(f'Product with id {value} does not exist')
        return value
    
    def create(self, validated_data):
        """Create invoice line with product."""
        product_id = validated_data.pop('product_id')
        invoice = validated_data.pop('invoice')
        product = Product.objects.get(id=product_id)
        return InvoiceLine.objects.create(invoice=invoice, product=product, **validated_data)


class InvoiceSerializer(serializers.ModelSerializer):
    """Serializer for Invoice (read operations with derived fields and lines)."""
    
    customer_id = serializers.IntegerField(source='customer.id', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    customer_fiscal_id = serializers.CharField(source='customer.fiscal_id', read_only=True)
    value = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    value_with_vat = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    invoice_lines = InvoiceLineSerializer(many=True, read_only=True)
    
    class Meta:
        model = Invoice
        fields = [
            'id', 'customer_id', 'customer_name', 'customer_fiscal_id',
            'creation_date', 'approval_date', 'date_issue', 'paid_date',
            'status', 'value', 'value_with_vat', 'invoice_lines'
        ]
        read_only_fields = ['id', 'value', 'value_with_vat']


class InvoiceCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating Invoice with nested lines and optional customer creation."""
    
    customer_id = serializers.IntegerField(required=False, write_only=True)
    customer_data = CustomerCreateSerializer(required=False, write_only=True)
    invoice_lines = InvoiceLineCreateSerializer(many=True, required=False)
    
    class Meta:
        model = Invoice
        fields = [
            'id', 'customer_id', 'customer_data', 'creation_date',
            'approval_date', 'date_issue', 'paid_date', 'status', 'invoice_lines'
        ]
        read_only_fields = ['id']
    
    def validate(self, data):
        """Validate that either customer_id or customer_data is provided."""
        if not data.get('customer_id') and not data.get('customer_data'):
            raise serializers.ValidationError(
                'Either customer_id or customer_data must be provided'
            )
        if data.get('customer_id') and data.get('customer_data'):
            raise serializers.ValidationError(
                'Provide either customer_id or customer_data, not both'
            )
        return data
    
    def create(self, validated_data):
        """Create invoice with optional customer creation and invoice lines."""
        invoice_lines_data = validated_data.pop('invoice_lines', [])
        customer_data = validated_data.pop('customer_data', None)
        customer_id = validated_data.pop('customer_id', None)
        
        # Create customer if customer_data provided
        if customer_data:
            customer_serializer = CustomerCreateSerializer(data=customer_data)
            customer_serializer.is_valid(raise_exception=True)
            customer = customer_serializer.save()
        else:
            customer = Customer.objects.get(id=customer_id)
        
        # Create invoice
        invoice = Invoice.objects.create(customer=customer, **validated_data)
        
        # Create invoice lines
        for line_data in invoice_lines_data:
            product_id = line_data.pop('product_id')
            product = Product.objects.get(id=product_id)
            InvoiceLine.objects.create(
                invoice=invoice,
                product=product,
                **line_data
            )
        
        return invoice


class InvoiceUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating Invoice."""
    
    customer_id = serializers.IntegerField(source='customer.id', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    value = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    value_with_vat = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        read_only=True
    )
    invoice_lines = InvoiceLineSerializer(many=True, read_only=True)
    
    class Meta:
        model = Invoice
        fields = [
            'id', 'customer_id', 'customer_name',
            'creation_date', 'approval_date', 'date_issue', 'paid_date',
            'status', 'value', 'value_with_vat', 'invoice_lines'
        ]
        read_only_fields = ['id', 'customer_id', 'customer_name', 'value', 'value_with_vat']
    
    def validate_status(self, value):
        """Validate status is one of the allowed values."""
        if value not in [choice[0] for choice in InvoiceStatusKind.choices]:
            raise serializers.ValidationError(
                f"Status must be one of: {', '.join([c[0] for c in InvoiceStatusKind.choices])}"
            )
        return value


class ClosedInvoiceSerializer(serializers.ModelSerializer):
    """Serializer for ClosedInvoice (read-only archive records)."""
    
    customer_id = serializers.IntegerField(source='customer.id', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    customer_fiscal_id = serializers.CharField(source='customer.fiscal_id', read_only=True)
    
    class Meta:
        model = ClosedInvoice
        fields = [
            'id', 'customer_id', 'customer_name', 'customer_fiscal_id',
            'date_creation', 'date_approval', 'date_paid', 'date_deleted',
            'total_value_without_vat', 'total_value_with_vat',
            'original_invoice_id', 'archived_at'
        ]
        read_only_fields = [
            'id', 'customer_id', 'customer_name', 'customer_fiscal_id',
            'date_creation', 'date_approval', 'date_paid', 'date_deleted',
            'total_value_without_vat', 'total_value_with_vat',
            'original_invoice_id', 'archived_at'
        ]

