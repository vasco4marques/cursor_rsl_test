from rest_framework import serializers
from .models import User, UserRoleKind


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User entity (read operations)."""
    
    class Meta:
        model = User
        fields = ['id', 'login', 'email', 'active', 'user_role', 'must_change_password']
        read_only_fields = ['id']
    
    def validate_user_role(self, value):
        """Validate user role is one of the allowed values."""
        if value not in [choice[0] for choice in UserRoleKind.choices]:
            raise serializers.ValidationError(
                f"User role must be one of: {', '.join([c[0] for c in UserRoleKind.choices])}"
            )
        return value


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating User entity."""
    
    password = serializers.CharField(
        write_only=True,
        required=True,
        help_text='Password (will be encrypted)'
    )
    
    class Meta:
        model = User
        fields = ['id', 'login', 'password', 'email', 'active', 'user_role']
        read_only_fields = ['id']
    
    def validate_user_role(self, value):
        """Validate user role is one of the allowed values."""
        if value not in [choice[0] for choice in UserRoleKind.choices]:
            raise serializers.ValidationError(
                f"User role must be one of: {', '.join([c[0] for c in UserRoleKind.choices])}"
            )
        return value
    
    def create(self, validated_data):
        """Create a new user with encrypted password."""
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.password = password  # Will be encrypted in save()
        user.save()
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating User entity."""
    
    password = serializers.CharField(
        write_only=True,
        required=False,
        help_text='Password (will be encrypted if provided)'
    )
    
    class Meta:
        model = User
        fields = ['id', 'login', 'password', 'email', 'active', 'user_role']
        read_only_fields = ['id']
    
    def validate_user_role(self, value):
        """Validate user role is one of the allowed values."""
        if value not in [choice[0] for choice in UserRoleKind.choices]:
            raise serializers.ValidationError(
                f"User role must be one of: {', '.join([c[0] for c in UserRoleKind.choices])}"
            )
        return value
    
    def update(self, instance, validated_data):
        """Update user, handling password if provided."""
        password = validated_data.pop('password', None)
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        if password is not None:
            instance.password = password  # Will be encrypted in save()
        
        instance.save()
        return instance

