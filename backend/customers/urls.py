from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CustomerViewSet, CustomerVIPViewSet

router = DefaultRouter()
router.register(r'customers', CustomerViewSet, basename='customer')
router.register(r'customers-vip', CustomerVIPViewSet, basename='customer-vip')

urlpatterns = [
    path('', include(router.urls)),
]



