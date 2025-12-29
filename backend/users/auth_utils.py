from .models import UserSession


def get_user_from_session(session_token):
    """
    Get user from session token.
    Returns user if session is valid, None otherwise.
    """
    if not session_token:
        return None
    
    try:
        session = UserSession.objects.get(
            session_token=session_token,
            is_active=True
        )
        return session.user
    except UserSession.DoesNotExist:
        return None


def require_auth(view_func):
    """
    Decorator to require authentication for a view.
    """
    def wrapper(request, *args, **kwargs):
        session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = get_user_from_session(session_token)
        
        if not user:
            from rest_framework.response import Response
            from rest_framework import status
            return Response(
                {'error': 'Authentication required'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        request.user = user
        return view_func(request, *args, **kwargs)
    
    return wrapper



