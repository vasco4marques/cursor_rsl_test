from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Customer, CustomerVIP
from .serializers import (
    CustomerSerializer,
    CustomerCreateSerializer,
    CustomerUpdateSerializer,
    CustomerVIPSerializer
)


class CustomerViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing Customers.
    Provides Create, Read, Update, Delete actions.
    """
    queryset = Customer.objects.all()
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action."""
        if self.action == 'create':
            return CustomerCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return CustomerUpdateSerializer
        return CustomerSerializer
    
    def get_serializer_context(self):
        """Add request to serializer context for image URLs."""
        context = super().get_serializer_context()
        context['request'] = self.request
        return context
    
    @action(detail=False, methods=['get'])
    def browse(self, request):
        """Browse customers endpoint."""
        customers = self.get_queryset()
        serializer = self.get_serializer(customers, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def make_vip(self, request, pk=None):
        """Make a customer VIP."""
        customer = self.get_object()
        
        if hasattr(customer, 'customervip'):
            return Response(
                {'error': 'Customer is already VIP'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        discount_rate = request.data.get('discount_rate', 20.00)
        vip = CustomerVIP.objects.create(
            customer=customer,
            discount_rate=discount_rate
        )
        
        serializer = CustomerVIPSerializer(vip)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def remove_vip(self, request, pk=None):
        """Remove VIP status from a customer."""
        customer = self.get_object()
        
        if not hasattr(customer, 'customervip'):
            return Response(
                {'error': 'Customer is not VIP'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        customer.customervip.delete()
        return Response(
            {'message': 'VIP status removed'},
            status=status.HTTP_200_OK
        )
    
    @action(detail=True, methods=['patch'])
    def update_vip_discount(self, request, pk=None):
        """Update VIP discount rate."""
        customer = self.get_object()
        
        if not hasattr(customer, 'customervip'):
            return Response(
                {'error': 'Customer is not VIP'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        discount_rate = request.data.get('discount_rate')
        if discount_rate is None:
            return Response(
                {'error': 'discount_rate is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        customer.customervip.discount_rate = discount_rate
        customer.customervip.save()
        
        serializer = CustomerVIPSerializer(customer.customervip)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def print(self, request, pk=None):
        """
        Get customer data for printing (customer profile report).
        """
        customer = self.get_object()
        serializer = CustomerSerializer(customer, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)


class CustomerVIPViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing CustomerVIP records.
    """
    queryset = CustomerVIP.objects.select_related('customer').all()
    serializer_class = CustomerVIPSerializer
