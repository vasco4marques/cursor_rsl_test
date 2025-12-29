from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import models
import secrets
import string
from .models import User, UserSession
from .serializers import UserSerializer, UserCreateSerializer, UserUpdateSerializer
from .auth_utils import get_user_from_session


class UserViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing users.
    Provides Create, Read, Update, Delete actions.
    """
    queryset = User.objects.all()
    
    def get_queryset(self):
        """Filter queryset based on search and filter parameters."""
        queryset = User.objects.all()
        
        # Search by login or email
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(
                models.Q(login__icontains=search) | 
                models.Q(email__icontains=search)
            )
        
        # Filter by role
        role = self.request.query_params.get('role', None)
        if role:
            queryset = queryset.filter(user_role=role)
        
        # Filter by active status
        active = self.request.query_params.get('active', None)
        if active is not None:
            active_bool = active.lower() == 'true'
            queryset = queryset.filter(active=active_bool)
        
        return queryset
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action."""
        if self.action == 'create':
            return UserCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return UserUpdateSerializer
        return UserSerializer
    
    @action(detail=False, methods=['get'])
    def browse(self, request):
        """Browse users endpoint."""
        users = self.get_queryset()
        serializer = self.get_serializer(users, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def generate_initial_password(self, request, pk=None):
        """
        Reset/Generate password for a user.
        Sets must_change_password flag and returns the generated password (for local handover only).
        """
        user = self.get_object()
        
        # Generate a random password (12 characters: letters, digits, and special chars)
        alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
        password = ''.join(secrets.choice(alphabet) for i in range(12))
        
        # Set the password and must_change_password flag
        user.password = password
        user.must_change_password = True
        user.save()
        
        return Response({
            'id': user.id,
            'login': user.login,
            'initial_password': password,
            'message': 'Password generated. User must change password on next login. Please provide this password securely to the user.'
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """Activate a user."""
        user = self.get_object()
        user.active = True
        user.save()
        return Response({
            'id': user.id,
            'login': user.login,
            'active': user.active,
            'message': 'User activated successfully'
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Deactivate a user."""
        user = self.get_object()
        
        # Check if this is the last Admin
        if user.user_role == 'Admin':
            admin_count = User.objects.filter(user_role='Admin', active=True).count()
            if admin_count <= 1:
                return Response({
                    'error': 'Cannot deactivate the last Admin user'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        user.active = False
        user.save()
        return Response({
            'id': user.id,
            'login': user.login,
            'active': user.active,
            'message': 'User deactivated successfully'
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def change_role(self, request, pk=None):
        """Change user role with guard: cannot remove the last Admin."""
        user = self.get_object()
        new_role = request.data.get('user_role')
        
        if not new_role:
            return Response({
                'error': 'user_role is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        from .models import UserRoleKind
        if new_role not in [choice[0] for choice in UserRoleKind.choices]:
            return Response({
                'error': f'Invalid role. Must be one of: {", ".join([c[0] for c in UserRoleKind.choices])}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Guard: cannot remove the last Admin
        if user.user_role == 'Admin' and new_role != 'Admin':
            admin_count = User.objects.filter(user_role='Admin', active=True).count()
            if admin_count <= 1:
                return Response({
                    'error': 'Cannot change role of the last Admin user'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        user.user_role = new_role
        user.save()
        
        return Response({
            'id': user.id,
            'login': user.login,
            'user_role': user.user_role,
            'message': 'User role changed successfully'
        }, status=status.HTTP_200_OK)

