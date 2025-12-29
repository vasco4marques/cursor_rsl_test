from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from django.utils import timezone
from .models import User, UserSession


@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    """
    Authenticate user with login + password.
    Creates a session and returns session token.
    """
    login_name = request.data.get('login')
    password = request.data.get('password')
    
    if not login_name or not password:
        return Response(
            {'error': 'Login and password are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        user = User.objects.get(login=login_name)
    except User.DoesNotExist:
        return Response(
            {'error': 'Invalid credentials'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    # Check if user is active
    if not user.active:
        return Response(
            {'error': 'User account is inactive'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    # Check password
    if not user.check_password(password):
        return Response(
            {'error': 'Invalid credentials'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    # Create session
    session_token = UserSession.generate_token()
    session = UserSession.objects.create(
        user=user,
        session_token=session_token,
        login_at=timezone.now()
    )
    
    return Response({
        'session_token': session_token,
        'user': {
            'id': user.id,
            'login': user.login,
            'email': user.email,
            'user_role': user.user_role,
            'must_change_password': user.must_change_password
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def logout(request):
    """
    End current session and return to Login.
    """
    session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
    
    if not session_token:
        return Response(
            {'error': 'Session token required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        session = UserSession.objects.get(
            session_token=session_token,
            is_active=True
        )
        session.invalidate()
        return Response(
            {'message': 'Logged out successfully'},
            status=status.HTTP_200_OK
        )
    except UserSession.DoesNotExist:
        return Response(
            {'error': 'Invalid session'},
            status=status.HTTP_401_UNAUTHORIZED
        )


@api_view(['GET'])
def current_user(request):
    """
    Get current authenticated user information.
    """
    session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
    
    if not session_token:
        return Response(
            {'error': 'Session token required'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    try:
        session = UserSession.objects.get(
            session_token=session_token,
            is_active=True
        )
        user = session.user
        
        return Response({
            'id': user.id,
            'login': user.login,
            'email': user.email,
            'user_role': user.user_role,
            'active': user.active,
            'must_change_password': user.must_change_password
        }, status=status.HTTP_200_OK)
    except UserSession.DoesNotExist:
        return Response(
            {'error': 'Invalid or expired session'},
            status=status.HTTP_401_UNAUTHORIZED
        )



