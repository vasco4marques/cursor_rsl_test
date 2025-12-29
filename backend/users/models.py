from django.db import models
from django.core.validators import RegexValidator
from django.contrib.auth.hashers import make_password, check_password
import secrets
import string
from datetime import datetime


class UserRoleKind(models.TextChoices):
    ADMIN = 'Admin', 'Admin'
    MANAGER = 'Manager', 'Manager'
    OPERATOR = 'Operator', 'Operator'


class User(models.Model):
    """User entity with login, password, email, active status, and role."""
    
    login_validator = RegexValidator(
        regex=r'^[\w.@+-]+$',
        message='Login must contain only letters, numbers, and @/./+/-/_ characters.'
    )
    
    password_validator = RegexValidator(
        regex=r'.+',
        message='Password is required.'
    )
    
    id = models.AutoField(primary_key=True)
    login = models.CharField(
        max_length=150,
        unique=True,
        validators=[login_validator],
        help_text='Login'
    )
    password = models.CharField(
        max_length=128,
        validators=[password_validator],
        help_text='Password (encrypted)'
    )
    email = models.EmailField(
        unique=True,
        help_text='Email'
    )
    active = models.BooleanField(
        default=True,
        help_text='IsActive'
    )
    user_role = models.CharField(
        max_length=20,
        choices=UserRoleKind.choices,
        help_text='User Role'
    )
    must_change_password = models.BooleanField(
        default=False,
        help_text='Must change password on next login'
    )
    
    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
    
    def save(self, *args, **kwargs):
        """Encrypt password before saving."""
        if not self.password.startswith('pbkdf2_') and not self.password.startswith('bcrypt'):
            self.password = make_password(self.password)
        super().save(*args, **kwargs)
    
    def check_password(self, raw_password):
        """Check if the provided password matches."""
        return check_password(raw_password, self.password)
    
    def __str__(self):
        return f"{self.login} ({self.user_role})"


class UserSession(models.Model):
    """User session entity for authentication."""
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='sessions',
        help_text='User'
    )
    session_token = models.CharField(
        max_length=64,
        unique=True,
        help_text='Session token'
    )
    login_at = models.DateTimeField(
        auto_now_add=True,
        help_text='Login timestamp'
    )
    logout_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text='Logout timestamp'
    )
    is_active = models.BooleanField(
        default=True,
        help_text='Is session active'
    )
    
    class Meta:
        db_table = 'user_sessions'
        verbose_name = 'User Session'
        verbose_name_plural = 'User Sessions'
        ordering = ['-login_at']
    
    @staticmethod
    def generate_token():
        """Generate a secure session token."""
        alphabet = string.ascii_letters + string.digits
        return ''.join(secrets.choice(alphabet) for i in range(64))
    
    def invalidate(self):
        """Invalidate the session."""
        from django.utils import timezone
        self.logout_at = timezone.now()
        self.is_active = False
        self.save()
    
    def __str__(self):
        return f"Session for {self.user.login} ({self.session_token[:16]}...)"

