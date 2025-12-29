from rest_framework import serializers
from .models import Customer, CustomerVIP
from decimal import Decimal


class CustomerSerializer(serializers.ModelSerializer):
    """Serializer for Customer (read operations)."""
    
    is_vip = serializers.BooleanField(read_only=True)
    discount_rate = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        read_only=True,
        source='customervip.discount_rate'
    )
    image_url = serializers.SerializerMethodField()
    
    class Meta:
        model = Customer
        fields = [
            'id', 'name', 'fiscal_id', 'bank_id', 'email', 
            'phone', 'image', 'image_url', 'is_vip', 'discount_rate'
        ]
        read_only_fields = ['id', 'is_vip', 'image_url']
    
    def get_image_url(self, obj):
        """Get image URL if image exists."""
        if obj.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return None


class CustomerCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating Customer."""
    
    class Meta:
        model = Customer
        fields = ['id', 'name', 'fiscal_id', 'bank_id', 'email', 'phone', 'image']
        read_only_fields = ['id']
    
    def validate_fiscal_id(self, value):
        """Validate fiscal ID."""
        from .models import validate_fiscal_id
        return validate_fiscal_id(value)
    
    def validate_bank_id(self, value):
        """Validate bank ID."""
        if value:
            from .models import validate_bank_id
            return validate_bank_id(value)
        return value


class CustomerUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating Customer."""
    
    is_vip = serializers.BooleanField(read_only=True)
    discount_rate = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        read_only=True,
        source='customervip.discount_rate'
    )
    image_url = serializers.SerializerMethodField()
    
    class Meta:
        model = Customer
        fields = [
            'id', 'name', 'fiscal_id', 'bank_id', 'email', 
            'phone', 'image', 'image_url', 'is_vip', 'discount_rate'
        ]
        read_only_fields = ['id', 'fiscal_id', 'is_vip', 'image_url']
    
    def validate_bank_id(self, value):
        """Validate bank ID."""
        if value:
            from .models import validate_bank_id
            return validate_bank_id(value)
        return value
    
    def get_image_url(self, obj):
        """Get image URL if image exists."""
        if obj.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return None


class CustomerVIPSerializer(serializers.ModelSerializer):
    """Serializer for CustomerVIP."""
    
    customer_id = serializers.IntegerField(source='customer.id', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    customer_fiscal_id = serializers.CharField(source='customer.fiscal_id', read_only=True)
    
    class Meta:
        model = CustomerVIP
        fields = ['customer_id', 'customer_name', 'customer_fiscal_id', 'discount_rate']
        read_only_fields = ['customer_id', 'customer_name', 'customer_fiscal_id']
    
    def validate_discount_rate(self, value):
        """Validate discount rate is between 0 and 100."""
        if value < Decimal('0') or value > Decimal('100'):
            raise serializers.ValidationError('Discount rate must be between 0 and 100')
        return value



