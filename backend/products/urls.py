from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import VATViewSet, ProductViewSet

router = DefaultRouter()
router.register(r'vat', VATViewSet, basename='vat')
router.register(r'products', ProductViewSet, basename='product')

urlpatterns = [
    path('', include(router.urls)),
]



