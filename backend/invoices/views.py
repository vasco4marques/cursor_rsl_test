from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.http import HttpResponse
from django.core.management import call_command
from django.db import transaction
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from datetime import datetime
from .models import Invoice, InvoiceLine, InvoiceStatusKind, ClosedInvoice
from .serializers import (
    InvoiceSerializer,
    InvoiceCreateSerializer,
    InvoiceUpdateSerializer,
    InvoiceLineSerializer,
    InvoiceLineCreateSerializer,
    ClosedInvoiceSerializer
)
from users.auth_utils import get_user_from_session


class InvoiceViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing Invoices.
    Provides Create, Read, Update, Delete actions.
    Excludes archived invoices from the list.
    """
    queryset = Invoice.objects.select_related('customer').prefetch_related('invoice_lines__product').exclude(status=InvoiceStatusKind.ARCHIVE)
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action."""
        if self.action == 'create':
            return InvoiceCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return InvoiceUpdateSerializer
        return InvoiceSerializer
    
    @action(detail=False, methods=['get'])
    def browse(self, request):
        """Browse invoices endpoint."""
        invoices = self.get_queryset()
        serializer = self.get_serializer(invoices, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def add_line(self, request, pk=None):
        """Add an invoice line to an invoice."""
        invoice = self.get_object()
        serializer = InvoiceLineCreateSerializer(data={**request.data, 'invoice': invoice.id})
        
        if serializer.is_valid():
            serializer.save(invoice=invoice)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['delete'], url_path='lines/(?P<line_id>[^/.]+)')
    def remove_line(self, request, pk=None, line_id=None):
        """Remove an invoice line from an invoice."""
        invoice = self.get_object()
        try:
            line = invoice.invoice_lines.get(id=line_id)
            line.delete()
            return Response({'message': 'Invoice line deleted'}, status=status.HTTP_200_OK)
        except InvoiceLine.DoesNotExist:
            return Response(
                {'error': 'Invoice line not found'},
                status=status.HTTP_404_NOT_FOUND
            )
    
    def destroy(self, request, *args, **kwargs):
        """Delete invoice - only allowed if status is Pending."""
        invoice = self.get_object()
        
        if invoice.status != InvoiceStatusKind.PEND:
            return Response(
                {'error': 'Only pending invoices can be deleted'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        return super().destroy(request, *args, **kwargs)
    
    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        """Approve invoice (Manager only, from Pending status)."""
        invoice = self.get_object()
        session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = get_user_from_session(session_token)
        
        if not user:
            return Response(
                {'error': 'Authentication required'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        if user.user_role not in ['Manager', 'Admin']:
            return Response(
                {'error': 'Only Managers and Admins can approve invoices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        if invoice.status != InvoiceStatusKind.PEND:
            return Response(
                {'error': 'Only pending invoices can be approved'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        invoice.status = InvoiceStatusKind.APPROVED
        invoice.approval_date = timezone.now().date()
        invoice.save()
        
        serializer = self.get_serializer(invoice)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        """Reject invoice (Manager only, from Pending status)."""
        invoice = self.get_object()
        session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = get_user_from_session(session_token)
        
        if not user:
            return Response(
                {'error': 'Authentication required'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        if user.user_role not in ['Manager', 'Admin']:
            return Response(
                {'error': 'Only Managers and Admins can reject invoices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        if invoice.status != InvoiceStatusKind.PEND:
            return Response(
                {'error': 'Only pending invoices can be rejected'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        invoice.status = InvoiceStatusKind.REJ
        invoice.approval_date = timezone.now().date()
        invoice.save()
        
        serializer = self.get_serializer(invoice)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def issue(self, request, pk=None):
        """Issue invoice (Operator+, from Approved status)."""
        invoice = self.get_object()
        
        if invoice.status != InvoiceStatusKind.APPROVED:
            return Response(
                {'error': 'Only approved invoices can be issued'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        invoice.status = InvoiceStatusKind.ISSUED
        invoice.date_issue = timezone.now().date()
        invoice.save()
        
        serializer = self.get_serializer(invoice)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def register_payment(self, request, pk=None):
        """Register payment (Operator+, from Issued status)."""
        invoice = self.get_object()
        
        if invoice.status != InvoiceStatusKind.ISSUED:
            return Response(
                {'error': 'Only issued invoices can have payment registered'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        invoice.status = InvoiceStatusKind.PAID
        invoice.paid_date = timezone.now().date()
        invoice.save()
        
        serializer = self.get_serializer(invoice)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=False, methods=['get'])
    def pending_approval(self, request):
        """List invoices pending approval (for Managers)."""
        session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = get_user_from_session(session_token)
        
        if not user:
            return Response(
                {'error': 'Authentication required'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        if user.user_role not in ['Manager', 'Admin']:
            return Response(
                {'error': 'Only Managers and Admins can view pending invoices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        invoices = self.get_queryset().filter(status=InvoiceStatusKind.PEND).exclude(status=InvoiceStatusKind.ARCHIVE)
        serializer = self.get_serializer(invoices, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def print(self, request, pk=None):
        """
        Get invoice data for printing (validates precondition).
        Only invoices with status Approved, Issued, or Paid can be printed.
        """
        invoice = self.get_object()
        
        # Validate precondition: Invoice.state in {'Approved', 'Issued', 'Paid'}
        if invoice.status not in [InvoiceStatusKind.APPROVED, InvoiceStatusKind.ISSUED, InvoiceStatusKind.PAID]:
            return Response(
                {'error': f'Invoice with status "{invoice.status}" cannot be printed. Only Approved, Issued, or Paid invoices can be printed.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Return invoice data formatted for printing
        serializer = self.get_serializer(invoice)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    @action(detail=False, methods=['post'])
    def export(self, request):
        """
        Export selected invoices to xlsx file (local download).
        Accepts list of invoice IDs in request body.
        """
        invoice_ids = request.data.get('invoice_ids', [])
        
        if not invoice_ids:
            return Response(
                {'error': 'No invoices selected for export'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get selected invoices
        invoices = self.get_queryset().filter(id__in=invoice_ids).order_by('id')
        
        if not invoices.exists():
            return Response(
                {'error': 'No valid invoices found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = "Invoices"
        
        # Define styles
        header_fill = PatternFill(start_color="366092", end_color="366092", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=11)
        border_side = Side(style='thin', color="000000")
        border = Border(left=border_side, right=border_side, top=border_side, bottom=border_side)
        center_align = Alignment(horizontal='center', vertical='center')
        
        # Headers
        headers = [
            'Invoice ID', 'Customer Name', 'Customer Fiscal ID', 'Creation Date',
            'Approval Date', 'Issue Date', 'Paid Date', 'Status',
            'Total (w/o VAT)', 'Total (w/ VAT)', 'Number of Lines'
        ]
        
        for col_num, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col_num)
            cell.value = header
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = center_align
            cell.border = border
        
        # Data rows
        row_num = 2
        for invoice in invoices:
            ws.cell(row=row_num, column=1, value=invoice.id).border = border
            ws.cell(row=row_num, column=2, value=invoice.customer.name).border = border
            ws.cell(row=row_num, column=3, value=invoice.customer.fiscal_id).border = border
            ws.cell(row=row_num, column=4, value=str(invoice.creation_date)).border = border
            ws.cell(row=row_num, column=5, value=str(invoice.approval_date) if invoice.approval_date else '').border = border
            ws.cell(row=row_num, column=6, value=str(invoice.date_issue) if invoice.date_issue else '').border = border
            ws.cell(row=row_num, column=7, value=str(invoice.paid_date) if invoice.paid_date else '').border = border
            ws.cell(row=row_num, column=8, value=invoice.status).border = border
            ws.cell(row=row_num, column=9, value=float(invoice.value)).border = border
            ws.cell(row=row_num, column=10, value=float(invoice.value_with_vat)).border = border
            ws.cell(row=row_num, column=11, value=invoice.invoice_lines.count()).border = border
            row_num += 1
        
        # Auto-adjust column widths
        column_widths = [12, 25, 18, 12, 12, 12, 12, 12, 15, 15, 15]
        for col_num, width in enumerate(column_widths, 1):
            ws.column_dimensions[ws.cell(row=1, column=col_num).column_letter].width = width
        
        # Create response
        response = HttpResponse(
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        filename = f'invoices_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        
        wb.save(response)
        return response


class ClosedInvoiceViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing archived ClosedInvoice records.
    Read-only access to archived invoices.
    """
    queryset = ClosedInvoice.objects.select_related('customer').all()
    serializer_class = ClosedInvoiceSerializer
    
    @action(detail=False, methods=['post'])
    def archive(self, request):
        """
        Archive paid invoices from the previous year.
        Admin only action that can be triggered manually.
        """
        session_token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = get_user_from_session(session_token)
        
        if not user:
            return Response(
                {'error': 'Authentication required'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        if user.user_role not in ['Admin']:
            return Response(
                {'error': 'Only Admins can archive invoices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        year = request.data.get('year', None)
        
        try:
            # Call the management command
            from io import StringIO
            from django.core.management import call_command
            
            output = StringIO()
            cmd_kwargs = {'stdout': output}
            if year:
                cmd_kwargs['year'] = int(year)
            
            call_command('archive_paid_invoices', **cmd_kwargs)
            output_str = output.getvalue()
            
            return Response({
                'message': 'Archiving completed',
                'output': output_str
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {'error': f'Archiving failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['post'])
    def export(self, request):
        """
        Export closed invoices to xlsx file (local download).
        Accepts optional year filter.
        """
        year = request.data.get('year', None)
        
        # Get closed invoices
        queryset = self.get_queryset()
        if year:
            queryset = queryset.filter(archived_at__year=int(year))
        
        closed_invoices = queryset.order_by('-archived_at', '-id')
        
        if not closed_invoices.exists():
            return Response(
                {'error': 'No closed invoices found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = "Closed Invoices"
        
        # Define styles
        header_fill = PatternFill(start_color="366092", end_color="366092", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=11)
        border_side = Side(style='thin', color="000000")
        border = Border(left=border_side, right=border_side, top=border_side, bottom=border_side)
        center_align = Alignment(horizontal='center', vertical='center')
        
        # Headers
        headers = [
            'ID', 'Original Invoice ID', 'Customer Name', 'Customer Fiscal ID',
            'Creation Date', 'Approval Date', 'Paid Date', 'Deleted Date',
            'Total (w/o VAT)', 'Total (w/ VAT)', 'Archived At'
        ]
        
        for col_num, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col_num)
            cell.value = header
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = center_align
            cell.border = border
        
        # Data rows
        row_num = 2
        for closed_invoice in closed_invoices:
            ws.cell(row=row_num, column=1, value=closed_invoice.id).border = border
            ws.cell(row=row_num, column=2, value=closed_invoice.original_invoice_id or '').border = border
            ws.cell(row=row_num, column=3, value=closed_invoice.customer.name).border = border
            ws.cell(row=row_num, column=4, value=closed_invoice.customer.fiscal_id).border = border
            ws.cell(row=row_num, column=5, value=str(closed_invoice.date_creation)).border = border
            ws.cell(row=row_num, column=6, value=str(closed_invoice.date_approval) if closed_invoice.date_approval else '').border = border
            ws.cell(row=row_num, column=7, value=str(closed_invoice.date_paid) if closed_invoice.date_paid else '').border = border
            ws.cell(row=row_num, column=8, value=str(closed_invoice.date_deleted) if closed_invoice.date_deleted else '').border = border
            ws.cell(row=row_num, column=9, value=float(closed_invoice.total_value_without_vat)).border = border
            ws.cell(row=row_num, column=10, value=float(closed_invoice.total_value_with_vat)).border = border
            ws.cell(row=row_num, column=11, value=str(closed_invoice.archived_at)).border = border
            row_num += 1
        
        # Auto-adjust column widths
        column_widths = [8, 18, 25, 18, 12, 12, 12, 12, 15, 15, 20]
        for col_num, width in enumerate(column_widths, 1):
            ws.column_dimensions[ws.cell(row=1, column=col_num).column_letter].width = width
        
        # Create response
        response = HttpResponse(
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        filename = f'closed_invoices_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
        if year:
            filename = f'closed_invoices_{year}_export_{timezone.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        
        wb.save(response)
        return response


class InvoiceLineViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing InvoiceLines.
    """
    queryset = InvoiceLine.objects.select_related('invoice', 'product').all()
    serializer_class = InvoiceLineSerializer
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action."""
        if self.action in ['create', 'update', 'partial_update']:
            return InvoiceLineCreateSerializer
        return InvoiceLineSerializer
