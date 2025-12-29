from django.contrib import admin
from .models import User, UserSession


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('id', 'login', 'email', 'active', 'user_role', 'must_change_password')
    list_filter = ('active', 'user_role', 'must_change_password')
    search_fields = ('login', 'email')
    readonly_fields = ('id',)


@admin.register(UserSession)
class UserSessionAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'session_token', 'login_at', 'logout_at', 'is_active')
    list_filter = ('is_active', 'login_at')
    search_fields = ('user__login', 'session_token')
    readonly_fields = ('id', 'session_token', 'login_at')

