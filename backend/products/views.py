from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import VAT, Product
from .serializers import (
    VATSerializer,
    ProductSerializer,
    ProductCreateSerializer,
    ProductUpdateSerializer
)


class VATViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing VAT Categories.
    Provides Create, Read, Update, Delete actions.
    """
    queryset = VAT.objects.all()
    serializer_class = VATSerializer
    lookup_field = 'code'


class ProductViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing Products.
    Provides Create, Read, Update, Delete actions.
    """
    queryset = Product.objects.select_related('vat_code').all()
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action."""
        if self.action == 'create':
            return ProductCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return ProductUpdateSerializer
        return ProductSerializer
    
    @action(detail=False, methods=['get'])
    def browse(self, request):
        """Browse products endpoint."""
        products = self.get_queryset()
        serializer = self.get_serializer(products, many=True)
        return Response(serializer.data)
