from rest_framework import serializers
from .models import VAT, Product, VATRateKind
from decimal import Decimal


class VATSerializer(serializers.ModelSerializer):
    """Serializer for VAT Category."""
    
    class Meta:
        model = VAT
        fields = ['code', 'rate', 'name', 'value']
        read_only_fields = ['code']
    
    def validate_rate(self, value):
        """Validate rate is one of the allowed values."""
        if value not in [choice[0] for choice in VATRateKind.choices]:
            raise serializers.ValidationError(
                f"Rate must be one of: {', '.join([c[0] for c in VATRateKind.choices])}"
            )
        return value
    
    def validate_value(self, value):
        """Validate VAT value is between 0 and 100."""
        if value < Decimal('0') or value > Decimal('100'):
            raise serializers.ValidationError('VAT value must be between 0 and 100')
        return value


class ProductSerializer(serializers.ModelSerializer):
    """Serializer for Product (read operations with derived fields)."""
    
    vat_code = serializers.IntegerField(source='vat_code.code', read_only=True)
    vat_value = serializers.SerializerMethodField()
    value_with_vat = serializers.SerializerMethodField()
    vat_name = serializers.CharField(source='vat_code.name', read_only=True)
    
    class Meta:
        model = Product
        fields = ['id', 'name', 'description', 'vat_code', 'vat_value', 'vat_name', 'value', 'value_with_vat']
        read_only_fields = ['id', 'vat_value', 'value_with_vat']
    
    def get_vat_value(self, obj):
        """Get VAT value from VAT category."""
        return float(obj.vat_code.value) if obj.vat_code else None
    
    def get_value_with_vat(self, obj):
        """Calculate value with VAT."""
        if obj.value is not None and obj.vat_code is not None:
            return float(obj.value * (Decimal('1') + (obj.vat_code.value / Decimal('100'))))
        return None


class ProductCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating Product."""
    
    vat_code = serializers.IntegerField(write_only=True)
    
    class Meta:
        model = Product
        fields = ['id', 'name', 'description', 'vat_code', 'value']
        read_only_fields = ['id']
    
    def validate_vat_code(self, value):
        """Validate VAT code exists."""
        try:
            VAT.objects.get(code=value)
        except VAT.DoesNotExist:
            raise serializers.ValidationError(f'VAT with code {value} does not exist')
        return value
    
    def create(self, validated_data):
        """Create product with VAT code."""
        vat_code = validated_data.pop('vat_code')
        vat = VAT.objects.get(code=vat_code)
        product = Product.objects.create(vat_code=vat, **validated_data)
        return product


class ProductUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating Product."""
    
    vat_code = serializers.IntegerField(required=False, write_only=True)
    vat_value = serializers.SerializerMethodField()
    value_with_vat = serializers.SerializerMethodField()
    vat_name = serializers.CharField(source='vat_code.name', read_only=True)
    
    class Meta:
        model = Product
        fields = ['id', 'name', 'description', 'vat_code', 'vat_value', 'vat_name', 'value', 'value_with_vat']
        read_only_fields = ['id', 'vat_value', 'value_with_vat']
    
    def validate_vat_code(self, value):
        """Validate VAT code exists."""
        if value is not None:
            try:
                VAT.objects.get(code=value)
            except VAT.DoesNotExist:
                raise serializers.ValidationError(f'VAT with code {value} does not exist')
        return value
    
    def get_vat_value(self, obj):
        """Get VAT value from VAT category."""
        return float(obj.vat_code.value) if obj.vat_code else None
    
    def get_value_with_vat(self, obj):
        """Calculate value with VAT."""
        if obj.value is not None and obj.vat_code is not None:
            return float(obj.value * (Decimal('1') + (obj.vat_code.value / Decimal('100'))))
        return None
    
    def to_representation(self, instance):
        """Override to properly serialize vat_code in response."""
        representation = super().to_representation(instance)
        representation['vat_code'] = instance.vat_code.code if instance.vat_code else None
        return representation
    
    def update(self, instance, validated_data):
        """Update product, handling VAT code if provided."""
        vat_code = validated_data.pop('vat_code', None)
        
        if vat_code is not None:
            vat = VAT.objects.get(code=vat_code)
            instance.vat_code = vat
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        instance.save()
        return instance

